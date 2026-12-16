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

def load(name, ch=1):
    p = RAW / f"{name}.mp3"
    if not p.exists():
        p = Path(sorted(glob.glob(str(LAB / "*" / f"{name}.mp3")))[0])
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(b, np.float32).astype(np.float64); return x if ch == 1 else x.reshape(-1, 2)

# 1次元＝モノラル、(標本, 2)＝ステレオ。どの関数も両方を受け取れる
n = lambda s: int(round(s * SR))
db = lambda v: 10 ** (v / 20)
col = lambda g, x: g if x.ndim == 1 else g[:, None]
st = lambda x: x if x.ndim == 2 else np.stack([x, x], 1)
each = lambda x, f: f(x) if x.ndim == 1 else np.stack([f(x[:, c]) for c in range(2)], 1)
def cut(x, a, b=None): return x[n(a): None if b is None else n(b)].copy()
def flt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output="sos"), x, axis=0)
hp = lambda x, f, o=2: flt(x, "highpass", f, o)
lp = lambda x, f, o=2: flt(x, "lowpass", f, o)
bp = lambda x, a, b, o=2: flt(x, "bandpass", [a, b], o)
def fade(x, i=.004, o=.03):
    g = np.ones(len(x)); i, o = min(n(i), len(x)), min(n(o), len(x))
    if i: g[:i] *= np.linspace(0, 1, i)
    if o: g[-o:] *= np.linspace(1, 0, o) ** 1.5
    return x * col(g, x)
def rate(x, r): return each(x, lambda y: np.interp(np.arange(0, len(y) - 1, r), np.arange(len(y)), y))       # 速さと高さを一緒に変える
def glide(x, r0, r1):                                                                                          # 途中で高さが変わる
    m = int(len(x) / ((r0 + r1) / 2)); pos = np.cumsum(np.linspace(r0, r1, m)); pos = pos[pos < len(x) - 1]; return each(x, lambda y: np.interp(pos, np.arange(len(y)), y))
def peak(x, d): return x * (db(d) / (np.abs(x).max() + 1e-9))
def rms(x, d): return x * (db(d) / (np.sqrt(np.mean(x ** 2)) + 1e-9))
def sat(x, g): return np.tanh(x * g) / np.tanh(g)
def env(x, pts): t, v = zip(*pts); return x * col(np.interp(np.arange(len(x)) / SR, t, v), x)
def mix(length, *parts):
    two = any(x.ndim == 2 for _, x in parts); y = np.zeros((n(length), 2) if two else n(length))
    for at, x in parts:
        x = st(x) if two else x; a = n(at); m = min(len(x), len(y) - a)
        if m > 0: y[a:a + m] += x[:m]
    return y
def noise(d, ch=1): return rng.standard_normal(n(d) if ch == 1 else (n(d), 2))
def ir(dur, decay, lo, hi, pre=.0, early=()):
    """残響。左右で違う響きにして広がりを出す。early＝壁からの最初の跳ね返り(秒, 強さ)"""
    t = np.arange(n(dur)) / SR; h = bp(noise(dur, 2), lo, hi) * np.exp(-decay * t)[:, None]; h /= np.sqrt(np.sum(h ** 2, 0))
    for i, (at, g) in enumerate(early): h[n(at), i % 2] += g; h[n(at * 1.13), 1 - i % 2] += g * .7
    return np.concatenate([np.zeros((n(pre), 2)), h])
IR_CAB = ir(.38, 15, 160, 5200, 0, [(.0047, .5), (.0081, .42), (.0113, .34), (.0154, .26)])     # かご：金属の小さな箱
IR_HALL = ir(2.6, 2.7, 110, 3600, .014, [(.011, .3), (.023, .26), (.041, .2), (.067, .14)])      # 廊下：長く暗い
def verb(x, h, wet, tail=None):
    x = st(x); y = np.stack([signal.fftconvolve(x[:, c], h[:, c]) for c in range(2)], 1)[:len(x) + (len(h) if tail is None else n(tail))] * wet; y[:len(x)] += x; return y

def loop(x, length, xf=.6):
    """前後を重ねて、継ぎ目の分からない繰り返し用にする"""
    L, F = n(length), n(xf); y = x[:L].copy(); t = np.linspace(0, 1, F); y[:F] = x[:F] * col(np.sqrt(t), x) + x[L:L + F] * col(np.sqrt(1 - t), x); return y
def steady(x, length, hop=.25):
    """その中で一番むらのない区間を探す（異変のない階で変な音を鳴らさないため）"""
    h = n(.05); e = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, len(x) - h, h)]); w = int(length / .05); best, at = 9e9, 0
    for i in range(0, len(e) - w, int(hop / .05)):
        s = 20 * np.log10(e[i:i + w] + 1e-7); v = s.std() + .5 * (s.max() - s.mean())
        if v < best: best, at = v, i * .05
    print(f"   むらの少ない区間 {at:.2f}s〜 (ばらつき {best:.1f}dB)"); return cut(x, at, at + length)

def tame(x, over=1.6):
    """飛び出した音（遠くの足音など）を周りの大きさにならす"""
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x); e = np.sqrt(signal.sosfiltfilt(signal.butter(2, 12, "lowpass", fs=SR, output="sos"), m ** 2).clip(1e-12)); r = np.median(e) * over; return x * col(np.minimum(1, r / e), x)

snd = {}
# ---------- 流れ続ける音（どの階でも同じ。異変の手がかりにはならない） ----------
loft = load("413341", 2)                       # 古い建物のエレベーターのかご内（モーターの唸りと昇降路の響き）
t = np.arange(n(9)) / SR
mains = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(100, 1, 0), (200, .5, 1), (300, .32, 2), (400, .14, 0), (600, .1, 1), (800, .05, 2)])   # 蛍光灯
still = hp(cut(loft, 28.9, 34.3), 50)          # 止まっているときのかごの中
snd["cabin"] = (rms(loop(rms(still, -30) + st(rms(mains, -45))[:len(still)], 4.7), -33), "loop")
u = load("地下通路", 2); hall = tame(steady(hp(u, 45), 15.8), 1.25)
th = np.arange(len(hall)) / SR; hm = sum(a * np.sin(2 * np.pi * f * th) for f, a in [(100, 1), (200, .6), (300, .4), (500, .12)])
draft = cut(load("風が吹く3", 2), 2, 17.8)        # 廊下の奥から来るすきま風
snd["hall"] = (rms(loop(rms(lp(hall, 2600), -30) + st(rms(hm, -44)) + rms(bp(draft, 90, 900), -33), 15), -30), "loop")
snd["run"] = (rms(loop(tame(hp(steady(cut(loft, 3, 14), 7.8), 45), 2), 7), -22), "loop")
# 地の底から響くような低音。風と金属のきしみを極端に遅くしたもの
wind, brake, fear = load("風が吹く3", 2), load("電車のブレーキ", 2), load("恐怖", 2)
low = lp(rate(wind, .33), 260)[:n(25)]; moan = lp(rate(hp(cut(brake, .5, 3.6), 300), .125), 420)[:n(25)]; breath = bp(rate(cut(fear, 1, 12), .5), 70, 700)[:n(25)]
th = np.arange(n(25)) / SR; sub = np.stack([np.sin(2 * np.pi * 41.2 * th) + .8 * np.sin(2 * np.pi * 43.65 * th + .4), np.sin(2 * np.pi * 41.2 * th + .9) + .8 * np.sin(2 * np.pi * 43.65 * th)], 1) * (.7 + .3 * np.sin(2 * np.pi * th / 12))[:, None]
snd["dread"] = (rms(loop(mix(25, (0, rms(low, -24)), (0, rms(moan, -29)), (0, rms(breath, -27)), (0, rms(sub, -27))), 24, 1), -26), "loop")
# ---------- エレベーター（実際の録音） ----------
door, hotel, old = load("637512", 2), load("825478"), load("209973", 2)
snd["open"] = verb(fade(peak(hp(cut(door, 5.38, 7.35), 55), -4), .01, .35), IR_CAB, .16, .25)
snd["close"] = verb(fade(peak(hp(cut(door, 11.4, 13.95), 55), -3), .02, .3), IR_CAB, .16, .25)
snd["start"] = verb(mix(1.2, (0, fade(peak(hp(cut(hotel, 5.85, 6.6), 45), -7), .006, .3)), (.1, fade(peak(lp(cut(old, 1.6, 2.6, ), 600), -16), .2, .4))), IR_CAB, .2, .25)
snd["stop"] = verb(fade(peak(hp(cut(hotel, 18.2, 19.5), 45), -5), .02, .5), IR_CAB, .2, .25)
snd["chime"] = verb(fade(peak(hp(cut(load("539574"), .03, 2.34), 250), -8), .001, .5), IR_CAB, .14, .25)
tap, heavy = load("849131"), load("719432")
snd["button"] = verb(mix(.62, (0, fade(peak(hp(cut(tap, 1.865, 2.36), 160), -7), .002, .1)), (.0, fade(peak(hp(cut(heavy, .36, .6), 110), -11), .003, .1))), IR_CAB, .22, .25)
# 走っている間に、昇降路のどこかで鳴る音（階を見定めている間には鳴らさない）
far = lambda x, w=.6: verb(lp(x, 1500), IR_HALL, w, 1.6)
snd["groan0"] = far(env(rate(cut(old, 1.6, 4.2), .8), [(0, 0), (.5, .7), (2.2, 1), (3.2, 0)]))
snd["groan1"] = far(fade(rate(hp(cut(brake, .7, 2.2), 250), .3), .6, 1.6)[:n(3.2)])
snd["groan2"] = far(mix(2.6, (0, fade(rate(hp(cut(loft, 76.05, 76.5), 80), .55), .002, .3)), (.62, fade(rate(hp(cut(loft, 76.05, 76.5), 80), .5), .002, .3) * .6), (1.45, fade(rate(hp(cut(loft, 76.05, 76.5), 80), .6), .002, .3) * .85)))
for k, v in [("groan0", -12), ("groan1", -14), ("groan2", -10)]: snd[k] = peak(snd[k], v)
iron, shut, sw = load("鉄の扉を閉める"), load("重いパンチ1"), load("スイッチを押す")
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
bone, ankle, worm, blood = load("骨を折る"), load("足首がグキッ"), load("うごめく触手"), load("血がたれる1")
girl, man, lion, gob, drown = load("黄色い悲鳴"), load("男性の悲鳴"), load("ライオンの鳴き声3"), load("ゴブリンの鳴き声3"), load("水中で溺れる")
def croak(src, d, f0, f1, g=.050):
    """喉を締めて「あ゛、あ゛、あ゛…」と鳴らす声。声の録音を細かな粒に切り、不規則な間隔で並べる"""
    y = np.zeros(n(d + .2)); at = 0.0; G = n(g); w = np.exp(-np.arange(G) / SR * 70) * np.minimum(1, np.arange(G) / n(.0012)); span = len(src) - G - 1
    while at < d:
        p = at / d; i = int(span * (.25 + .45 * p + .02 * rng.random())); y[n(at):n(at) + G] += src[i:i + G] / (np.abs(src[i:i + G]).max() + 1e-6) * w * (.55 + .45 * rng.random()); at += (1 / (f0 + (f1 - f0) * p)) * (1 + .5 * (rng.random() - .5)) * (2.2 if rng.random() < .05 else 1)
    v = sum(bp(y, f * .86, f * 1.16, 1) * a for f, a in [(310, 1), (720, 1.1), (1250, .8), (2600, .45), (3500, .25)]); return sat(peak(v, 0), 1.6)
throat = rate(cut(man, .3, 2.2), .55)
snd["rattle"] = verb(env(peak(croak(throat, 1.9, 30, 13), -8), [(0, 0), (.12, 1), (1.4, .9), (1.9, .2), (2.1, 0)]), IR_CAB, .3, .4)
snd["morph"] = verb(mix(1.5, (0, peak(bone[:n(1.2)], -7)), (.05, peak(rate(bone, .58)[:n(1.3)], -7)), (.13, peak(ankle, -11)), (.44, peak(rate(ankle, .7), -10)), (0, env(peak(lp(worm, 2200)[:n(1.2)], -15), [(0, .2), (.5, 1), (1.2, 0)])), (.3, peak(blood[:n(.9)], -17)), (.25, env(peak(croak(throat, 1.0, 16, 24), -13), [(0, 0), (.4, 1), (1.2, 0)]))), IR_HALL, .22)
trem = lambda x, f: x * (.62 + .38 * signal.sawtooth(2 * np.pi * (f + 3 * np.sin(np.arange(len(x)) / SR * 9)) * np.arange(len(x)) / SR, .3))      # 喉が震えるような濁り
# 首がゆっくり回る音
snd["neck"] = verb(mix(1.5, *[(at, fade(peak(lp(rate(cut(ankle, 0, .3), r), 3200), g), .001, .08)) for at, r, g in [(0, .75, -14), (.21, .9, -17), (.38, .68, -11), (.6, .85, -16), (.74, .62, -10)]]), IR_CAB, .3, .3)
# 本物の女性の笑い。笑うほど声が低く、遅くなっていく所を使い、後半だけ同じ声の低い影を重ねる
lg = hp(cut(load("511171"), 11.74, 14.15), 150, 3); lv = np.sqrt(signal.sosfiltfilt(signal.butter(2, 3, "lowpass", fs=SR, output="sos"), lg ** 2).clip(1e-9)); lg = fade(rate(lg * np.minimum(4, (lv.max() / lv) ** .55), .95), .03, .3); lg = sat(rms(lg, -15), 1.4)   # 消え入る後半も聞こえるように持ち上げる
def bend(x, pts):                                                                                              # 途中で速さと高さが変わっていく（点は 出力の秒, 速さ）
    t, v = zip(*pts); r = np.interp(np.arange(n(t[-1])) / SR, t, v); pos = np.cumsum(r); pos = pos[pos < len(x) - 1]; return np.interp(pos, np.arange(len(x)), x)
def side(x, p, late=.0): g = np.stack([np.concatenate([x, np.zeros(n(.02))]) * np.sqrt((1 - p) / 2), np.concatenate([np.zeros(n(.0006 * abs(p))), x, np.zeros(n(.02) - n(.0006 * abs(p)))]) * np.sqrt((1 + p) / 2)], 1); return np.concatenate([np.zeros((n(late), 2)), g])
PRE, SPLIT = .4, 1.5                                                                                           # 笑い始め／口が裂ける時刻（秒）
own = peak(lg, -6); sink = bend(np.concatenate([own, own[n(.55):n(1.9)]]), [(0, 1), (.95, 1), (1.6, .62), (2.5, .40)])   # 笑いながら、人には出せない低さまで沈む
swell = verb(own[:n(.5)], IR_HALL, 1.4, 1.2)[::-1]; swell = env(swell[-n(PRE + .12):], [(0, 0), (.3, .5), (PRE, 1), (PRE + .12, 0)])     # 声より先に、残響だけが逆さに寄ってくる
kid, hag = hp(load("652992"), 250), hp(load("366099"), 180)
growl = trem(bend(own, [(0, .5), (1.2, .42), (2.4, .30)]), 21); gl = sat(peak(lp(growl, 1400), 0), 3)
near = mix(3.1, (0, peak(swell, -15)), (PRE, st(peak(sink, -6))),
    (PRE, env(side(peak(rate(lg, .80), -10), -.85, .11), [(0, 0), (.7, 0), (1.3, 1), (2.6, .9)])), (PRE, env(side(peak(rate(lg, 1.13), -12), .85, .19), [(0, 0), (.8, 0), (1.4, 1), (2.6, .8)])),
    (PRE, env(st(gl * db(-12)), [(0, 0), (.8, 0), (1.25, 1), (2.3, 1), (2.5, 0)])), (SPLIT, st(env(peak(croak(throat, 1.4, 12, 26), -14), [(0, 0), (.4, 1), (1.5, 1)]))))
behind = mix(3.1, (SPLIT + .05, side(peak(rate(cut(kid, 5.36, 6.5), .86), -13), .7)), (SPLIT + .3, side(peak(rate(cut(hag, 2.0, 3.3), .7), -13), -.7)))     # 背後の遠くで、別の誰かたちも笑っている
snd["chuckle"] = mix(3.5, (0, verb(near, IR_CAB, .15, .3)), (0, verb(behind, IR_HALL, 1.1, .4) * .8), (SPLIT, env(verb(near[n(SPLIT):], IR_HALL, .9, .3) - np.pad(near[n(SPLIT):], ((0, n(.3)), (0, 0))), [(0, 0), (.6, .55), (1.9, .55)])))   # 裂けた所から、狭いかごの中なのに広い場所の響きになる
snd["chuckle"] = sat(peak(snd["chuckle"], -3), 1.5) * .8
# 叫び：人の悲鳴を別々の遅さで重ね、獣の唸りと喉の震えを混ぜる
beast = np.concatenate([rate(lion, .62), rate(lion, .5)])
cry = lambda r, a=.3: rate(cut(girl, a, 2.7), r)
snd["scream"] = verb(sat(mix(1.9, (0, env(trem(peak(cry(.50), -7), 31), [(0, .5), (.08, 1), (1.9, .9)])), (.02, env(peak(cry(.71, .4), -10), [(0, .2), (.25, 1), (1.9, 1)])), (0, env(trem(peak(rate(cut(man, .2, 2.4), .62), -8), 24), [(0, .6), (.1, 1), (1.9, 1)])), (0, env(peak(beast, -8), [(0, 1), (1.9, .7)])), (.1, env(peak(cry(1.06, .35), -19), [(0, 0), (.5, 1), (1.8, 1)]))), 2.6) * .62, IR_CAB, .22, .25)
kick, knock, crack, squeal = load("ドアを蹴破る"), load("鉄のドアをノック1"), load("ガラスにひびが入る"), load("電車のブレーキ")
def bang(r, g): return mix(.8, (0, peak(rate(hp(kick, 45), r), g)), (.0, peak(rate(hp(knock, 70), r * .8), g - 6)), (.01, peak(lp(crack, 9000), g - 17)), (.02, fade(peak(lp(shut, 200), g - 2), .002, .3)))
snd["bang0"] = verb(bang(.92, -3), IR_CAB, .4); snd["bang1"] = verb(bang(1.06, -7), IR_CAB, .4)
snd["nails"] = verb(env(peak(glide(hp(cut(squeal, .6, 1.9), 1500), .78, .62), -20), [(0, 0), (.15, 1), (.9, .7), (1.8, 0)]), IR_CAB, .4)
run = load("学校の廊下を走る")
v1 = rate(cut(girl, .35, 2.6), .93); seg = np.array_split(v1, 12); v1 = np.concatenate([lp(s, f) for s, f in zip(seg, np.geomspace(5200, 420, 12))])
drag = lp(hp(load("じゅうたんの上を歩く"), 80), 900)
snd["taken"] = verb(mix(2.8, (0, fade(peak(lp(shut, 900), -5), .002, .3)), (0, peak(bone[:n(.5)], -12)), (.03, env(peak(v1, -7), [(0, 1), (.5, .8), (1.5, .3), (2.3, 0)])), (.1, env(peak(beast, -13), [(0, 1), (1.2, .4), (2, 0)])), (.12, env(peak(hp(run, 90)[:n(1.6)], -14), [(0, 1), (1.5, .2), (1.6, 0)])), (.1, env(peak(lp(rate(worm, .7), 900)[:n(1.6)], -15), [(0, 1), (1.6, 0)]))), IR_HALL, .55, 1.8)
snd["rush"] = verb(env(peak(mix(1.0, (0, rate(hp(run, 80), .8)[:n(1)]), (0, peak(croak(throat, .95, 14, 34), -9))), -8), [(0, .2), (.9, 1), (1, 0)]), IR_HALL, .5, .9)
# ---------- 結末 ----------
h3 = load("文字表示の衝撃音3")
snd["over"] = verb(mix(5.0, (0, peak(lp(rate(h3, .6), 1400), -5)), (0, peak(lp(shut, 260), -5)), (.12, env(peak(rate(cut(brake, .6, 3.4), .2), -17)[:n(4.4)], [(0, 0), (.9, 1), (4.2, 0)])), (1.25, peak(croak(throat, 1.5, 17, 8), -19))), IR_HALL, .4, 1.2)
morning = load("スズメが鳴く朝"); m = hp(cut(morning, 0, 9.5), 180)      # 8階：扉が開くと、外は朝
snd["clear"] = env(peak(m, -7), [(0, 0), (1.6, 1), (6.5, .9), (9.5, 0)])
snd["stamp"] = verb(mix(.5, (0, fade(peak(lp(shut, 700), -8), .001, .25)), (0, peak(lp(sw, 3000), -13))), IR_CAB, .25)
# ---------- 異変に添える音（見た目でも必ず分かる異変だけ） ----------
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
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(x.ndim), "-i", "-", "-codec:a", "libmp3lame", "-b:a", "128k" if x.ndim == 2 else "96k", str(OUT / f"{k}.mp3")], input=x.astype(np.float32).tobytes(), check=True)
    print(f"{k:9s} {len(x)/SR:5.2f}s peak {20*np.log10(np.abs(x).max()+1e-9):6.1f} rms {20*np.log10(np.sqrt(np.mean(x**2))+1e-9):6.1f}")
(OUT / "sounds.json").write_text(json.dumps({"names": list(snd), "loops": info}))
