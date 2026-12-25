# 火箭的造型工具：旋转体、管子、螺栓这些基本形用深潜器那边现成的 ../sub/lib.py，这里只补火箭才有的几样
# 坐标和游戏一致：x 沿发动机中心线，喷口朝右；y 朝上；z 朝镜头。全部尺寸读 js/rocket/layout.js，不在这里另写一份
import os, sys, re, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
os.environ['SUB_LOD'] = os.environ.get('ROCKET_LOD', '1'); sys.path.insert(1, os.path.join(HERE, '../sub'))
import lib; _sg = lib.sg
if lib.LOD < 1: lib.sg = lambda n, lo=8, big=0: max(10 if n >= 14 and lo >= 8 else 1, _sg(n, lo, big))  # 手机档：少于十段的圆，边会被当成棱，圆管看着是八边形
from lib import *
from lib import sg
def sweep(pts, r, seg=12, *a, **k): return lib.sweep(pts, r, max(seg, 40) if LOD < 1 and callable(r) and max(r(i / 8) for i in range(9)) > .05 else seg, *a, **k)  # 蜗壳、集合环这种粗管留十四段
def torus(R, r, seg=48, sm=12, *a, **k): return lib.torus(R, r, seg, max(sm, 28) if LOD < 1 and r > .02 else sm, *a, **k)
import numpy as np
D2R = math.pi / 180; HP = math.pi / 2
def _layout():
    s = open(os.path.join(ROOT, 'js/rocket/layout.js')).read().split('export default', 1)[1]; s = re.sub(r'//[^\n]*', '', s).strip().rstrip(';').replace("'", '"')
    s = re.sub(r'0x([0-9a-fA-F]+)', lambda m: str(int(m[1], 16)), s); s = re.sub(r'([{,]\s*)([A-Za-z_]\w*)\s*:', r'\1"\2":', s); s = re.sub(r'(?<![\d])\.(\d)', r'0.\1', s); s = re.sub(r',(\s*[}\]])', r'\1', s); return json.loads(s)
L = _layout(); W = L['wall']; HULL = L['hull']; TANK = L['tank']; RI = HULL['r'] - HULL['t']; CUT = [a * D2R for a in L['cut']]
STAT = []; NODES = {}; LAMPS = []; DECALS = []; random.seed(11)
def S(den, *ps):  # den：贴图密度，0 最稀 6 最密
    for p in ps:
        if isinstance(p, (list, tuple)): S(den, *p)
        elif p is not None and p.f: STAT.append((den, p))
def N(name, pos, *ps, den=5, parent=None): NODES[name] = dict(pos=[float(x) for x in pos], den=den, piece=join(*ps), parent=parent)
def label(text, p, w, h, style='plate', n=(0, 0, 1), up=(0, 1, 0), **k): DECALS.append(dict(text=text, p=[round(float(x), 4) for x in p], s=[w, h], style=style, n=[round(float(x), 4) for x in n], u=[round(float(x), 4) for x in up], **k))

def rad(x):  # 外壁半径，和 js/rocket/body.js 的 rad() 是同一条曲线
    x = max(W[0][0], min(W[-1][0], x)); i = 0
    while i < len(W) - 2 and x > W[i + 1][0]: i += 1
    p = lambda j: W[max(0, min(len(W) - 1, j))]; a, b, c, d = p(i - 1), p(i), p(i + 1), p(i + 2); t = (x - b[0]) / (c[0] - b[0]); m0 = (c[1] - a[1]) / ((c[0] - a[0]) or 1) * (c[0] - b[0]); m1 = (d[1] - b[1]) / ((d[0] - b[0]) or 1) * (c[0] - b[0]); t2, t3 = t * t, t ** 3
    return b[1] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c[1] * (3 * t2 - 2 * t3) + m1 * (t3 - t2)
def skin(x, y, up=0): r = rad(x) + up; return np.array([x, y, math.sqrt(max(.0004, r * r - y * y))])

# ---------- 绕 x 轴的旋转体。角度从正后方往上数：0 后，90 上，180 前，270 下 ----------
def rev(prof, a0=0., a1=360., seg=72, mat='steel', split=.6): return lathe([(r, x) for x, r in prof], seg, mat, a0 * D2R, a1 * D2R, split).at(ry=HP)  # prof 是 (x, 半径)，x 往右走法线朝外
def back(prof, seg=64, mat='steel', split=.6): return rev(prof, -90, 90, seg, mat, split)  # 背着镜头的半圈
def on(x, a, r=None): r = RI if r is None else r; a *= D2R; return np.array([x, r * math.sin(a), -r * math.cos(a)])  # 箭壳内壁上的一点
def stick(p, x, a, r):  # 把“底朝 -z、面朝 +z”的零件贴到内壁上：面朝轴心
    return p.at(rx=a * D2R).at(*on(x, a, r))
def xaxis(p, x=0, y=0, z=0): return p.at(ry=HP).at(x, y, z)
def capface(prof, a, mat):  # 旋转体被切开的那一面：prof 是闭合的 (x, r) 外形，a 是角度
    n = len(prof); P = Piece([tuple(on(x, a, r)) for x, r in prof], [tuple(range(n))], [[(x, r) for x, r in prof]], [0], mat); return P
def strip(pts0, pts1, mat, two=False):  # 两条折线之间拉一张面
    n = len(pts0); P = Piece(); P.v = [tuple(p) for p in pts0] + [tuple(p) for p in pts1]; s = [0]
    for i in range(1, n): s.append(s[-1] + float(np.linalg.norm(np.array(pts0[i]) - np.array(pts0[i - 1]))))
    for i in range(n - 1):
        w0 = float(np.linalg.norm(np.array(pts0[i]) - np.array(pts1[i]))); P.f.append((i, i + 1, n + i + 1, n + i)); P.uv.append([(s[i], 0), (s[i + 1], 0), (s[i + 1], w0), (s[i], w0)]); P.isl.append(0); P.mat.append(mat)
    return P

# ---------- 管子上的东西 ----------
def spiral(R, a0, a1, r0, r1, n=56, z=0): return [(R(t) * math.cos(a0 + (a1 - a0) * t), R(t) * math.sin(a0 + (a1 - a0) * t), z) for t in (i / n for i in range(n + 1))], (lambda s: r0 + (r1 - r0) * min(1, s))
def bellows(p0, p1, r, n=7, mat='steel', amp=.16):  # 波纹管：一道道圆鼓的褶
    p0, p1 = np.array(p0, float), np.array(p1, float); l = float(np.linalg.norm(p1 - p0)); pr = []; m = sg(8, 4)
    for i in range(n * m + 1): t = i / (n * m); pr.append((r * (1 + amp * (.5 - .5 * math.cos(t * n * TAU))), t * l))
    q = join(lathe(pr, 32, mat, split=9), ring(r * .98, r * 1.24, l * .06, 32, .004, 'bright').at(z=-l * .03), ring(r * .98, r * 1.24, l * .06, 32, .004, 'bright').at(z=l * .97)); return aim(q, p0, p1 - p0)
def weld(R, w=.006, seg=48, mat='weld'): return torus(R, w, seg, 6, mat)  # 一圈焊缝，鱼鳞纹在材质里
def flangepair(pos, d, r, k=1.7, w=.036, n=8, mat='steel', gap=.010, b=.016):  # 一对法兰，螺栓两头都看得见
    R = r * k; q = join(cyl(R, w, 40, .006, mat).at(z=-w - gap / 2), cyl(R, w, 40, .006, mat).at(z=gap / 2), cyl(R * .93, gap, 32, 0, 'rubber').at(z=-gap / 2), weld(r * 1.02).at(z=-w - gap / 2 - .002), weld(r * 1.02).at(z=w + gap / 2 + .002))
    rb = (r + R) / 2 + .004; q.add(bolts(rb, n, b, b * .8, w + gap / 2), bolts(rb, n, b, b * .8, 0).at(ry=math.pi).at(z=-w - gap / 2)); return aim(q, pos, d)
def clip(pos, d, r, up=(0, 0, -1), l=.10, mat='bright'):  # 管卡：一圈薄带、一只耳朵、一颗螺丝
    d = np.array(d, float); d /= np.linalg.norm(d); q = join(ring(r, r + .007, .032, 24, .002, mat).at(z=-.016), ring(r - .004, r + .001, .040, 24, .001, 'rubber').at(z=-.020)); return join(aim(q, pos, d), rod(np.array(pos) + np.array(up) * (r + .004), np.array(pos) + np.array(up) * (r + l), .010, 'steel'))
def rod(a, b, r, mat='steel', seg=12): return sweep([a, b], r, seg, mat)
def frame_of(d, up=(0, 1, 0)):  # 局部坐标 z 朝 d、y 尽量朝 up 的旋转矩阵
    z = np.array(d, float); z /= np.linalg.norm(z); x = np.cross(np.array(up, float), z); x /= np.linalg.norm(x); return np.stack([x, np.cross(z, x), z], 1)
def turn(p, M, pos=(0, 0, 0)): a = np.array(p.v, float).reshape(-1, 3) @ np.array(M).T + np.array(pos); p.v = [tuple(q) for q in a]; return p
def bend(p, R, a0=0., sgn=1):  # 平放的薄板弯到半径 R 的内壁上：x 不变，y 是弧长，z 是离内壁多高
    a = np.array(p.v, float); t = a[:, 1] / R + a0 * D2R; r = R - a[:, 2]; p.v = [(x, float(q * math.sin(w)), float(-q * math.cos(w))) for x, q, w in zip(a[:, 0], r, t)]; return p
def hexnut(r, h, mat='bright', hole=.5):  # 正对镜头的大六角螺母：倒角、垫圈、露出来的螺杆
    q = lathe([(r * hole, h * .96), (r * hole * 1.12, h), (r * .82, h), (r, h * .80), (r, h * .20), (r * .86, 0), (0, 0)][::-1], 6, mat, split=.35); return q
def fins(w, h, d, n, mat, t=.35):  # 散热片
    p = w / n; return join(*[box(p * t, h, d, .002, 1, mat).at(x=-w / 2 + p * (i + .5)) for i in range(n)])
def thin(q): return q if LOD >= 1 else None  # 手机档省掉的小东西
def orient(p, d):  # 平面零件：法线和 d 反着就翻过来，烘焙才烘在朝外的一面
    a = np.array(p.v); n = np.zeros(3)
    for q in p.f:
        for i in range(1, len(q) - 1): n += np.cross(a[q[i]] - a[q[0]], a[q[i + 1]] - a[q[0]])
    return p.flip() if float(n @ np.array(d, float)) < 0 else p
def mirror(p):  # 上下翻个面
    p.v = [(x, -y, z) for x, y, z in p.v]; return p.flip()
def shape(pts, h, mat='steel', z=0, b=.004): return plate(pts, (), h, b, mat, 1).at(z=z)
def web(x, R, h, th, mat, cells, hr, a0=-90, a1=90, seg=16):  # 弯在机身里的腹板，一格一个减轻孔。先平着画再弯会把弦拉直，挡住整个舱，所以一格一格做
    P = Piece(); w = (a1 - a0) / cells
    for i in range(cells):
        c = (a0 + w * (i + .5)) * D2R; hw = w * D2R * R / 2; hh = h / 2; o, q = [], []
        for j in range(seg + 1):
            t = (j / seg + .5 / 4) * TAU; dx, dy = math.cos(t), math.sin(t); k = min(hw / max(1e-6, abs(dx)), hh / max(1e-6, abs(dy))); o.append((dx * k, hh + dy * k)); q.append((dx * hr, hh + dy * hr))
        at_ = lambda p, z: (x + z, (R - p[1]) * math.sin(c + p[0] / R), -(R - p[1]) * math.cos(c + p[0] / R))
        for z, s in ((th / 2, 1.), (-th / 2, -1.)): P.add(orient(strip([at_(p, z) for p in o], [at_(p, z) for p in q], mat), (s, 0, 0)))
        P.add(strip([at_(p, th / 2) for p in q], [at_(p, -th / 2) for p in q], mat))
    return P
