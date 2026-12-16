"""ゲームの音を作る。効果音ラボの録音（Macの ~/auto-video-edit/sfx/library）と
Freesound(CC0)のエレベーター録音を、切り出し・加工・重ね合わせて public/assets/audio/ に書き出す。
使い方: ~/auto-video-edit/.venv/bin/python tools/make_sounds.py
"""
import subprocess, glob, json
from pathlib import Path
import numpy as np
from scipy import signal

SR = 44100
ROOT = Path(__file__).resolve().parent.parent
LAB = Path.home() / "auto-video-edit/sfx/library/soundeffect-lab"
RAW = ROOT / "tools/raw"                       # Freesound の元録音（CC0）
OUT = ROOT / "public/assets/audio"
rng = np.random.default_rng(8)

def load(name):
    p = RAW / f"{name}.mp3"
    if not p.exists():
        p = Path(sorted(glob.glob(str(LAB / "*" / f"{name}.mp3")))[0])
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)

n = lambda s: int(round(s * SR))
db = lambda v: 10 ** (v / 20)
def cut(x, a, b=None): return x[n(a): None if b is None else n(b)].copy()
def flt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output="sos"), x)
hp = lambda x, f, o=2: flt(x, "highpass", f, o)
lp = lambda x, f, o=2: flt(x, "lowpass", f, o)
bp = lambda x, a, b, o=2: flt(x, "bandpass", [a, b], o)
def fade(x, i=.004, o=.03):
    x = x.copy(); i, o = min(n(i), len(x)), min(n(o), len(x))
    if i: x[:i] *= np.linspace(0, 1, i)
    if o: x[-o:] *= np.linspace(1, 0, o) ** 1.5
    return x
def rate(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)       # 速さと高さを一緒に変える
def glide(x, r0, r1):                                                                       # 途中で高さが変わる
    m = int(len(x) / ((r0 + r1) / 2)); pos = np.cumsum(np.linspace(r0, r1, m)); pos = pos[pos < len(x) - 1]; return np.interp(pos, np.arange(len(x)), x)
def peak(x, d): return x * (db(d) / (np.abs(x).max() + 1e-9))
def rms(x, d): return x * (db(d) / (np.sqrt(np.mean(x ** 2)) + 1e-9))
def sat(x, g): return np.tanh(x * g) / np.tanh(g)
def env(x, pts): t, v = zip(*pts); return x * np.interp(np.arange(len(x)) / SR, t, v)
def mix(length, *parts):
    y = np.zeros(n(length))
    for at, x in parts:
        a = n(at); m = min(len(x), len(y) - a)
        if m > 0: y[a:a + m] += x[:m]
    return y
def tone(f, d, a=.003, k=8): t = np.arange(n(d)) / SR; return np.sin(2 * np.pi * f * t) * np.exp(-k * t) * np.minimum(1, t / a)
def noise(d): return rng.standard_normal(n(d))
def ir(dur, decay, lo, hi, pre=.0):
    t = np.arange(n(dur)) / SR; h = bp(noise(dur), lo, hi) * np.exp(-decay * t); h = np.concatenate([np.zeros(n(pre)), h]); return h / np.sqrt(np.sum(h ** 2))
IR_CAB = ir(.45, 13, 180, 6000)                # かご：短く金属的
IR_HALL = ir(2.2, 3.1, 120, 4200, .012)        # 廊下：長く暗い
def verb(x, h, wet, tail=None): y = signal.fftconvolve(x, h)[:len(x) + (len(h) if tail is None else n(tail))]; y *= wet; y[:len(x)] += x; return y

def loop(x, length, xf=.6):
    """前後を重ねて、継ぎ目の分からない繰り返し用にする"""
    L, F = n(length), n(xf); y = x[:L].copy(); t = np.linspace(0, 1, F); y[:F] = x[:F] * np.sqrt(t) + x[L:L + F] * np.sqrt(1 - t); return y
def steady(x, length, hop=.25):
    """その中で一番むらのない区間を探す（異変のない階で変な音を鳴らさないため）"""
    h = n(.05); e = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, len(x) - h, h)]); w = int(length / .05); best, at = 9e9, 0
    for i in range(0, len(e) - w, int(hop / .05)):
        s = 20 * np.log10(e[i:i + w] + 1e-7); v = s.std() + .5 * (s.max() - s.mean())
        if v < best: best, at = v, i * .05
    print(f"   むらの少ない区間 {at:.2f}s〜 (ばらつき {best:.1f}dB)"); return cut(x, at, at + length)

snd = {}
# ---------- 流れ続ける音 ----------
t = np.arange(n(9)) / SR
mains = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(100, 1, 0), (200, .5, 1), (300, .32, 2), (400, .14, 0), (600, .1, 1), (800, .05, 2)])   # 蛍光灯（50Hz地域）
air = lp(noise(9), 420) * 1.0 + bp(noise(9), 500, 2600, 1) * .10
snd["cabin"] = (rms(loop(rms(air, -30) + rms(mains, -43), 8), -33), "loop")
u = load("地下通路"); hall = steady(hp(u, 45), 12.8)
th = np.arange(len(hall)) / SR; hm = sum(a * np.sin(2 * np.pi * f * th) for f, a in [(100, 1), (200, .6), (300, .4), (500, .12)])
snd["hall"] = (rms(loop(rms(lp(hall, 2600), -30) + rms(hm, -41) + rms(lp(noise(12.8), 160), -33), 12), -30), "loop")
lift = steady(cut(load("hum"), 2.5), 6.8); mono = steady(load("モノレール走行中"), 6.8)
tr = np.arange(n(6.8)) / SR; whine = sum(a * np.sin(2 * np.pi * f * tr + .5 * np.sin(2 * np.pi * 5.1 * tr)) for f, a in [(148, 1), (296, .6), (444, .25), (740, .12)])
snd["run"] = (rms(loop(rms(hp(lift, 60), -24) + rms(bp(mono, 70, 900), -26) + rms(whine, -31), 6), -22), "loop")
# ---------- エレベーター ----------
sw, iron, shut = load("スイッチを押す"), load("鉄の扉を閉める"), load("重いパンチ1")
clunk = lambda f, g: peak(lp(hp(cut(iron, .28, .75), 50), f), g)
snd["start"] = verb(mix(.8, (0, peak(lp(sw, 1800), -9)), (.05, fade(clunk(500, -7), .002, .2))), IR_CAB, .35)
snd["stop"] = verb(mix(1.0, (0, fade(clunk(420, -6), .002, .25)), (.16, fade(peak(lp(cut(shut, .08, .5), 160), -12), .004, .25)), (.2, peak(lp(sw, 1200), -18))), IR_CAB, .35)
rec, train, slide = hp(load("door"), 110), load("電車のドアが開く1"), load("自動ドアが開く")
roll = rate(cut(rec, .9, 2.6), 1.35)
snd["open"] = verb(mix(1.9, (0, fade(peak(lp(sw, 1500), -14))), (.03, env(peak(roll, -10), [(0, 0), (.12, 1), (.7, .8), (1.2, 0)])), (.04, env(peak(lp(hp(train, 90), 2600), -13), [(0, 1), (.8, .5), (1.2, 0)])), (.1, peak(lp(slide, 2400), -19)), (.86, fade(clunk(700, -13), .003, .2))), IR_CAB, .4)
snd["close"] = verb(mix(2.1, (0, env(peak(roll[::-1], -10), [(0, 0), (.1, .7), (.9, 1), (1.12, 0)])), (.05, env(peak(lp(hp(train[::-1], 90), 2200), -15), [(0, .3), (.9, 1), (1.1, 0)])), (1.08, fade(clunk(900, -5), .002, .25)), (1.1, peak(cut(load("ドアを閉める2"), 0, .4), -12)), (1.13, peak(lp(sw, 2200), -15))), IR_CAB, .45)
bell = load("ding"); bell = hp(bell, 300)
snd["chime"] = verb(fade(peak(bell, -11), .002, .4), IR_CAB, .25, .4)
# 異変の到着音：同じ鐘が、逆再生で吸い込まれてから、低くよじれて鳴る
b2 = glide(bell, .80, .70); wob = np.sin(2 * np.pi * 6.5 * np.arange(len(b2)) / SR) * .35 + .75
snd["chimeBad"] = verb(mix(2.6, (0, fade(peak(rate(bell[::-1], 1.5)[-n(.5):], -17), .1, .01)), (.5, peak(b2 * wob, -11)), (.5, peak(glide(bell, .565, .53), -15))), IR_HALL, .3)
snd["button"] = verb(mix(.35, (0, peak(hp(sw, 120), -10)), (.012, peak(tone(1318, .16, .002, 22) + .3 * tone(2637, .16, .002, 34), -15))), IR_CAB, .2)
# ---------- 足音 ----------
def steps(name, count, length, pre=.012, thr=.3):
    x = load(name); h = 220; e = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, len(x) - h, h)]); pk, _ = signal.find_peaks(e, height=e.max() * thr, distance=60); r = []
    for p in pk:
        a = max(0, p * h / SR - pre)
        if a + length < len(x) / SR: r.append(cut(x, a, a + length))
    return r[:count]
for i, s in enumerate(steps("学校の廊下を歩く", 6, .34)): snd[f"step{i}"] = verb(fade(peak(hp(s, 90), -9), .002, .1), IR_HALL, .22, .9)
for i, s in enumerate(steps("じゅうたんの上を歩く", 4, .34)): snd[f"carpet{i}"] = verb(fade(peak(lp(hp(s, 60, 3), 1500), -13), .004, .12), IR_CAB, .2)
# ---------- 怪異 ----------
bone, ankle, worm = load("骨を折る"), load("足首がグキッ"), load("うごめく触手")
girl, man, vio, vio1 = load("黄色い悲鳴"), load("男性の悲鳴"), load("バイオリン恐怖音3"), load("バイオリン恐怖音1")
suck = rate(girl, .62)[::-1]
snd["morph"] = verb(mix(1.0, (0, peak(bone[:n(.9)], -7)), (.04, peak(rate(bone, .62)[:n(.9)], -7)), (.12, peak(ankle, -11)), (.0, env(peak(lp(worm, 2500)[:n(.9)], -15), [(0, .2), (.5, 1), (.9, 0)])), (0, env(peak(suck[:n(.46)], -13), [(0, 0), (.44, 1), (.46, 0)]))), IR_HALL, .25)
roar = lambda r: sat(rate(cut(girl, .3, 2.2), r), 3)
snd["scream"] = verb(mix(1.5, (0, env(peak(roar(.52), -6), [(0, .3), (.12, 1), (1.5, 1)])), (0, env(peak(roar(.40), -9), [(0, .3), (.15, 1), (1.5, 1)])), (0, peak(rate(cut(man, .2, 1.6), .72), -13)), (0, env(peak(cut(girl, .35, 1.8), -15), [(0, .2), (.3, 1), (1.5, 1)])), (0, peak(cut(vio, .75, 2.2), -13)), (0, env(peak(lp(load("重力魔法1"), 220), -9), [(0, 0), (.6, 1), (1.4, 1)]))), IR_CAB, .3)
kick, knock, crack, squeal = load("ドアを蹴破る"), load("鉄のドアをノック1"), load("ガラスにひびが入る"), load("電車のブレーキ")
def bang(r, g): return mix(.8, (0, peak(rate(hp(kick, 45), r), g)), (.0, peak(rate(hp(knock, 70), r * .8), g - 6)), (.01, peak(lp(crack, 9000), g - 17)), (.02, fade(peak(lp(shut, 200), g - 2), .002, .3)))
snd["bang0"] = verb(bang(.92, -3), IR_CAB, .4); snd["bang1"] = verb(bang(1.06, -7), IR_CAB, .4)
snd["nails"] = verb(env(peak(glide(hp(cut(squeal, .6, 1.9), 1500), .78, .62), -20), [(0, 0), (.15, 1), (.9, .7), (1.8, 0)]), IR_CAB, .4)
run = load("学校の廊下を走る")
far = lambda x: lp(x, 1500) * 1.0
v1 = rate(cut(girl, .35, 2.6), .93); seg = np.array_split(v1, 12); v1 = np.concatenate([lp(s, f) for s, f in zip(seg, np.geomspace(5200, 420, 12))])
snd["taken"] = verb(mix(2.6, (0, fade(peak(lp(shut, 900), -5), .002, .3)), (0, peak(bone[:n(.5)], -14)), (.03, env(peak(v1, -7), [(0, 1), (.5, .8), (1.5, .3), (2.3, 0)])), (.12, env(peak(hp(run, 90)[:n(1.6)], -13), [(0, 1), (1.5, .2), (1.6, 0)])), (.1, env(peak(lp(rate(worm, .7), 900)[:n(1.6)], -15), [(0, 1), (1.6, 0)]))), IR_HALL, .55, 1.8)
snd["rush"] = verb(env(peak(mix(1.0, (0, rate(hp(run, 80), .8)[:n(1)]), (0, peak(rate(cut(girl, .4, 1.4), .45), -12))), -9), [(0, .2), (.9, 1), (1, 0)]), IR_HALL, .5, .9)
# ---------- 結末 ----------
h3, curse = load("文字表示の衝撃音3"), load("呪いの旋律")
snd["over"] = verb(mix(4.4, (0, peak(h3, -4)), (0, peak(rate(h3, .6), -9)), (.35, env(peak(rate(curse, .5), -15), [(0, 0), (.8, 1), (3.5, 0)]))), IR_HALL, .35, 1.2)
morning = load("スズメが鳴く朝"); m = hp(cut(morning, 0, 9.5), 180)      # 8階：扉が開くと、外は朝
snd["clear"] = env(peak(m, -7), [(0, 0), (1.6, 1), (6.5, .9), (9.5, 0)])
snd["stamp"] = verb(mix(.5, (0, fade(peak(lp(shut, 700), -8), .001, .25)), (0, peak(lp(sw, 3000), -13))), IR_CAB, .25)
# ---------- 異変のときだけ鳴る音 ----------
mic = load("マイクノイズ")
for i in range(3):
    d = [.09, .16, .26][i]; tt = np.arange(n(d)) / SR; buzz = signal.sawtooth(2 * np.pi * 100 * tt) * (.6 + .4 * rng.random(len(tt))); snd[f"zap{i}"] = verb(fade(peak(hp(buzz, 400) + 1.2 * peak(hp(mic[n(1 + i):n(1 + i) + len(tt)], 1500), -6), -19), .001, .02), IR_CAB, .3)
drops = steps("水滴がポタポタ", 4, .25, .006, .25)
for i, s in enumerate(drops[:3]): snd[f"drip{i}"] = verb(fade(peak(hp(s, 500), -20), .001, .08), IR_CAB, .5)

OUT.mkdir(parents=True, exist_ok=True); info = {}
for k, v in snd.items():
    lp_ = isinstance(v, tuple); x = v[0] if lp_ else fade(v, .001, .05)
    if lp_: L = len(x); x = np.concatenate([x[-n(.2):], x, x[:n(.2)]]); info[k] = [round(.2, 4), round(.2 + L / SR, 4)]   # 圧縮で端が欠けても途切れないよう、前後を余分に書き出す
    if np.abs(x).max() > .97: x = peak(x, -.3)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "96k" if not lp_ else "112k", str(OUT / f"{k}.mp3")], input=x.astype(np.float32).tobytes(), check=True)
    print(f"{k:9s} {len(x)/SR:5.2f}s peak {20*np.log10(np.abs(x).max()+1e-9):6.1f} rms {20*np.log10(np.sqrt(np.mean(x**2))+1e-9):6.1f}")
(OUT / "sounds.json").write_text(json.dumps({"names": list(snd), "loops": info}))
