# 深潜器的零件。S(舱号, 零件) 放进固定部分；N('名字', 原点, 舱号, 零件) 是会动的节点，零件坐标相对原点
import json, os, math, random
import numpy as np
from lib import *
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
L = json.loads(open(os.path.join(ROOT, 'js/sub/layout.js')).read().split('\nexport default', 1)[1].strip().rstrip(';')); C = L['comps']; CUT = L['cut']
STAT = []; NODES = {}; LAMPS = []; REDS = []; DECALS = []; random.seed(7)
def S(k, *ps):
    for p in ps: STAT.append((k, p))
def N(name, pos, k, *ps, group='main', parent=None): NODES[name] = dict(pos=[float(x) for x in pos], comp=k, piece=join(*ps), group=group, parent=parent)
def W(k, x, y, z=0): return (C[k]['c'][0] + x, C[k]['c'][1] + y, z)
def put(k, p, x=0, y=0, z=0, **r): S(k, p.at(**r).at(*W(k, x, y, z)))
def wallz(k, x, y, d=0): return -math.sqrt(max(0, (C[k]['ri'] - d) ** 2 - x * x - y * y))
rad = math.radians

# ---------- 耐压球 ----------
def sphere_uv(center):  # 从背面极点等距展开
    def f(p):
        a = np.array(p.v) - np.array(center); r = np.linalg.norm(a, axis=1); th = np.arccos(np.clip(-a[:, 2] / r, -1, 1)); ph = np.arctan2(a[:, 1], a[:, 0]); R = np.median(r)
        p.uv = [[(float(th[i] * math.cos(ph[i]) * R), float(th[i] * math.sin(ph[i]) * R)) for i in q] for q in p.f]; p.isl = [0] * len(p.f); return p
    return f
def shell(r, seg, n, zc):  # 从背面极点到剖切面的球壳
    n = n if LOD >= 1 else 28; t1 = math.acos(-zc / r); return lathe([(r * math.sin(i / n * t1), -r * math.cos(i / n * t1)) for i in range(n + 1)], seg, 'ti', split=9)
def skin(p, R):  # 球壳是开口曲面，布尔会把刀具的侧面也留下，只保留落在球面上的面
    d = np.linalg.norm(np.array(p.v), axis=1); ok = [i for i, f in enumerate(p.f) if min(d[j] for j in f) > R - .012]; p.f, p.uv, p.isl, p.mat = [[a[i] for i in ok] for a in (p.f, p.uv, p.isl, p.mat)]; return p
def front(p, z):  # 埋在浮力块里的那半边不留；SUB_FULL=1 时留着，给斜着看的大图用
    if os.environ.get('SUB_FULL'): return p
    ok = [i for i, f in enumerate(p.f) if max(p.v[j][2] for j in f) > z]; p.f, p.uv, p.isl, p.mat = [[a[i] for i in ok] for a in (p.f, p.uv, p.isl, p.mat)]; u = sorted({j for f in p.f for j in f}); m = {j: i for i, j in enumerate(u)}; p.v = [p.v[j] for j in u]; p.f = [tuple(m[j] for j in f) for f in p.f]; return p
def spheres():
    ports = {k: [] for k in range(5)}
    for a, b, ty in L['links']:
        A, B = np.array(C[a]['c']), np.array(C[b]['c']); d = B - A; ln = np.linalg.norm(d); d = d / ln; ports[a].append(d); ports[b].append(-d)
        # 过道：两个球之间的短筒，外面一圈法兰
        s0 = math.sqrt(C[a]['r'] ** 2 - .4 ** 2) - .02; s1 = ln - math.sqrt(C[b]['r'] ** 2 - .4 ** 2) + .02; m = (s0 + s1) / 2; z0 = -.22
        tb = lathe([(.33, s0), (.40, s0), (.40, s1), (.33, s1), (.33, s0)], 56, 'ti'); fl = join(ring(.40, .47, .05, 56, .008, 'steel').at(z=m - .055), ring(.40, .47, .05, 56, .008, 'steel').at(z=m + .005), bolts(.437, 18, .015, .014, m + .055, washer=False)); fl.add(bolts(.437, 18, .015, .014, 0, washer=False).at(ry=math.pi).at(z=m - .055))
        S(a, aim(join(tb, fl), (A[0], A[1], z0), (d[0], d[1], 0)))
    for k, c in enumerate(C):
        r, ri = c['r'], c['ri']; o = (*c['c'], 0); cutters = [aim(cyl(.33, 2.2, 56, .001), (0, 0, -.22), (d[0], d[1], 0)) for d in ports[k]]
        out = skin(cut(shell(r, 112, 56, CUT - .10), cutters, 'ti', sphere_uv((0, 0, 0))), r); inn = skin(cut(shell(ri, 112, 56, CUT - .02).flip(), cutters, 'liner', sphere_uv((0, 0, 0))), ri); S(k, front(out, -.40).at(*o)); S(k, inn.at(*o))
        # 剖口法兰：观察窗的压圈，一圈螺栓
        ro, rn = math.sqrt(r * r - CUT ** 2), math.sqrt(ri * ri - CUT ** 2); n = 28 if k < 4 else 36
        S(k, ring(rn - .035, ro + .055, .11, 112, .012, 'frame').at(z=CUT - .10).at(*o), ring(rn - .040, rn + .035, .03, 112, .006, 'cut').at(z=CUT + .01).at(*o), bolts((ro + rn) / 2 + .035, n, .024, .026, CUT + .01, off=TAU / n / 2).at(*o))
        if LOD >= 1: S(k, torus(r + .004, .014, 112, 8, 'ti').at(z=-.02).at(*o))  # 赤道焊缝
        S(k, torus(rn + .012, .010, 112, 6, 'rubber').at(z=CUT + .034).at(*o))  # 压圈和玻璃之间的密封条
        for d in ports[k]:  # 门框和门扇
            s = math.sqrt(ri * ri - .33 ** 2); S(k, aim(join(ring(.325, .375, .05, 48, .01, 'frame').at(z=s - .055), bolts(.352, 12, .013, .012, 0, washer=False).at(ry=math.pi).at(z=s - .055)), (o[0], o[1], -.22), (d[0], d[1], 0)))
        if k < 4:
            for zz, w_ in ((-.66, .055), (-.93, .04)): rr = math.sqrt(ri * ri - zz * zz); S(k, lathe([(rr - w_, -.014), (rr + .01, -.014), (rr + .01, .014), (rr - w_, .014), (rr - w_, -.014)], 80, 'liner').at(z=zz).at(*o))
            S(k, torus(math.sqrt(ri * ri - .80 ** 2) - .035, .016, 72, 8, 'steel').at(z=-.80).at(*o))
            rr = math.sqrt(ri * ri - .66 ** 2) - .028; S(k, *[rivet(.012).at(math.cos(t) * rr, math.sin(t) * rr, -.646).at(*o) for t in [(i + .5) / 30 * TAU for i in range(30)]])
            rr = math.sqrt(ri * ri - .80 ** 2) - .035; S(k, *[join(box(.085, .020, .010, .003, 1, 'steel'), sweep([(math.cos(a) * .020, 0, math.sin(a) * .020 + .012) for a in np.linspace(0, math.pi, 7)], .006, 6, 'steel'), bolt(.007, .006, washer=False).at(.033, 0, .005), bolt(.007, .006, washer=False).at(-.033, 0, .005)).at(rz=t).at(math.cos(t) * rr, math.sin(t) * rr, -.802).at(*o) for t in [(i + .3) / 9 * TAU for i in range(9)]])
            for t in ((2.7, 3.6, 5.6), (2.4, 3.7, 5.3), (2.2, 3.5, 5.7), (3.6, 5.0, 5.8))[k]: rr = math.sqrt(ri * ri - .80 ** 2) - .045; S(k, join(box(.15, .10, .07, .012, 2, 'enamel'), *[bolt(.009, .008, washer=False).at(a * .058, b * .034, .035) for a in (-1, 1) for b in (-1, 1)]).at(rz=t).at(math.cos(t) * rr, math.sin(t) * rr, -.77).at(*o))
        if k == 4:  # 载人球里的环肋
            for zz in (-.30, -.72, -1.12): rr = math.sqrt(ri * ri - zz * zz); S(k, lathe([(rr - .05, -.016), (rr + .01, -.016), (rr + .01, .016), (rr - .05, .016), (rr - .05, -.016)], 96, 'liner').at(z=zz).at(*o)); S(k, *[rivet(.012).at(math.cos(t) * (rr - .024), math.sin(t) * (rr - .024), zz + .015).at(*o) for t in [(i + .5) / 36 * TAU for i in range(36)] if zz > -1])
    # 门槛：横着相邻的两舱，门洞下半截是挡水板，上沿就是漫水线
    for a, b in ((0, 1), (2, 3)):
        for k, s_ in ((a, 1), (b, -1)):
            x = s_ * (math.sqrt(C[k]['ri'] ** 2 - .33 ** 2) - .035); hf = [(math.cos(t) * .335, math.sin(t) * .335) for t in [math.pi + i / 24 * math.pi for i in range(25)]]; S(k, join(box(.045, .045, .67, .010, 2, 'yellow'), plate(hf, [], .025, .006, 'yellow').at(ry=math.pi / 2)).at(*W(k, x, 0, -.22)))
    # 溢流口和出水口
    for i, e in enumerate(L['over']):
        if not e: continue
        a, b, _ = L['links'][i]
        for k, p, inn in ((a, e[0], 1), (b, e[1], 0)):
            p = np.array(p); d = np.array([p[0], p[1], 0]) / np.hypot(p[0], p[1]); o = join(cyl(.055, .30, 24, .006, 'sea').at(z=-.02), lathe([(.062, .02), (.105, -.05), (.112, -.05), (.070, .03)], 32, 'orange', split=.9), *[box(.20, .012, .012, .003, 1, 'steel').at(y=t, z=-.045) for t in (-.045, 0, .045)]) if inn else join(cyl(.055, .32, 24, .006, 'sea').at(z=-.02), ring(.045, .085, .04, 28, .008, 'brass').at(z=-.03)); S(k, aim(o, W(k, *p), d))
    # 门扇：每个舱朝每个过道一扇，封舱时合上
    for i, (a, b, ty) in enumerate(L['links']):
        A, B = np.array(C[a]['c']), np.array(C[b]['c']); d = (B - A) / np.linalg.norm(B - A)
        for e, (k, dd) in enumerate(((a, d), (b, -d))):
            if k == 4: continue
            s = math.sqrt(C[k]['ri'] ** 2 - .33 ** 2) - .075; q = np.array([C[k]['c'][0] + dd[0] * s, C[k]['c'][1] + dd[1] * s, -.22]); leaf = join(lathe([(0, .02), (.12, .018), (.27, -.012), (.30, -.012), (.345, -.02), (.345, .012), (.31, .02), (.26, .02), (.11, .055), (0, .058)][::-1], 48, 'frame', split=.9), torus(.325, .016, 48, 8, 'rubber').at(z=-.02), handwheel(.10, .012, 3, 'red', .02).at(z=-.055, ry=math.pi).at(z=-.02))
            N(f'leaf{i}{e}', q + np.array([0, 0, -.36]), k, aim(leaf.at(), (0, 0, 0), (dd[0], dd[1], 0)).at(z=.36), group='leaf')
    for k in range(4):  # 水密门手轮，装在压圈外沿
        q = rad(C[k]['wheel']); R = C[k]['r'] + .02; p = W(k, math.cos(q) * R, math.sin(q) * R, CUT + .16); N(f'wheel{k}', p, k, handwheel(.17, .021, 5, 'red', .035)); S(k, join(cyl(.075, .16, 24, .01, 'frame').at(z=-.20), cyl(.035, .10, 16, .004, 'bright').at(z=-.09), box(.26, .10, .07, .012, 2, 'frame').at(z=-.19).at(rz=q)).at(*p))

def lamp(k, x, y, z, w=.17):  # 防爆灯：灯座、灯管、护栏
    LAMPS.append((k, W(k, x, y - .10, z))); put(k, join(cyl(.10, .05, 28, .01, 'dark'), dome(.075, 24, 8, .9, 'lampw').at(z=.045), *[sweep([(math.cos(t) * .088, math.sin(t) * .088, .04), (math.cos(t) * .086, math.sin(t) * .086, .09), (math.cos(t) * .05, math.sin(t) * .05, .135), (0, 0, .15)], .0055, 6, 'steel') for t in [i * TAU / 5 for i in range(5)]], torus(.088, .006, 24, 6, 'steel').at(z=.08)), x, y, z, rx=math.pi / 2)
def beacon(k, x, y, z):
    REDS.append((k, W(k, x + (.05 if x < 0 else -.05), y, z + .06))); put(k, join(cyl(.055, .035, 20, .006, 'dark'), dome(.042, 20, 6, 1.35, 'lampr').at(z=.03), torus(.048, .005, 20, 6, 'steel').at(z=.04)), x, y, z)
def dial(k, r, x, y, z, kind='bar'): put(k, gauge(r), x, y, z); DECALS.append(dict(t='dial', k=k, kind=kind, p=[float(q) for q in W(k, x, y, z + .021)], s=r * .84))
def label(k, text, x, y, z, w, h, style='plate', rz=0, n=(0, 0, 1)): DECALS.append(dict(t='label', k=k, s=[w, h], text=text, style=style, rz=rz, n=[float(q) for q in n], p=[float(q) for q in W(k, x, y, z)]))
def gland(p, d, r, mat='brass'): return aim(join(cyl(r * 2.6, r * 1.6, 6, r * .3, mat).at(z=-r * .4), cyl(r * 1.7, r * 2.6, 16, r * .4, mat)), p, d)
def wire(k, pts, r=.012, mat='rubber'):
    q = [np.array(W(k, *p)) for p in pts]; S(k, cable(q, r, mat), gland(q[0], q[1] - q[0], r), gland(q[-1], q[-2] - q[-1], r))
def pp(k, pts, r=.03, mat='pipe', joints=(), rad_=None, wall=''):  # wall 里写 'a'、'b'：这一头接到舱壁上，带壁座
    pts = [tuple(p) for p in pts]
    for e, i in (('a', 0), ('b', -1)):
        if e in wall: x, y, _ = pts[i]; q = (x, y, wallz(k, x, y) + .01); pts = [q] + pts if i == 0 else pts + [q]; S(k, join(cyl(r * 2.1, .035, 24, .006, 'steel'), bolts(r * 1.65, 6, r * .22, .010, .035, washer=False)).at(*W(k, *q)))
    S(k, pipe([W(k, *p) for p in pts], r, mat, rad_, joints=joints))
def flanges():
    for nm, F in (('flangeA', L['flange']), ('flangeB', L['flange2'])):
        for k, (x, y) in enumerate(F):
            z = wallz(k, x, y); mt = ('orange', 'air', 'sea', 'sea', 'air')[k]; h = math.hypot(x, y); ux, uy = x / h, y / h; ln = C[k]['r'] + .26
            S(k, join(cyl(.115, .05, 28, .008, 'steel').at(z=-.02), cyl(.062, .16, 24, .004, mt), bolts(.088, 6, .015, .014, .03, washer=False)).at(*W(k, x, y, z)))  # 舱壁座
            S(k, pipe([W(k, x * .99, y * .99, z), W(k, x * 1.02, y * 1.02, z - .26), W(k, ux * ln, uy * ln, z - .30)], .055, mt, .1))
            N(f'{nm}{k}', W(k, x, y, z + .14), k, join(cyl(.118, .055, 6, .012, 'brass'), ring(.05, .085, .10, 28, .008, 'brass'), torus(.085, .010, 28, 8, 'rubber').at(z=-.004), lathe([(.05, .03), (.05, .10), (.018, .13), (0, .13)], 20, 'bright')))

# ---------- 配电舱 ----------
def elec():
    k = 0; x, y, z = L['fuse']
    # 配电箱
    put(k, plate(rrect(1.02, .66, .04), [], .03, .006, 'enamel'), .06, .30, -.60); fr = plate(rrect(1.06, .70, .05), [rrect(.96, .60, .03)], .16, .008, 'enamel'); put(k, fr, .06, .30, -.52)
    for i, xx in enumerate((-.40, -.30, -.20)): put(k, box(.035, .54, .02, .004, 2, 'copper'), xx, .30, -.545)
    for yy in (.52, .06): put(k, box(.80, .032, .022, .004, 2, 'copper'), .02, yy, -.53)
    for xx in (-.36, -.24, .20, .34): put(k, bolt(.018, .016), xx, .52, -.515); put(k, bolt(.018, .016), xx, .06, -.515)
    # 保险座：上下各一对铜夹。中间那支会烧断
    for i, dx in enumerate((-.13, 0, .13)):
        put(k, box(.10, .50, .05, .01, 2, 'black'), x + dx, y, z - .235)
        for s in (-1, 1):
            put(k, join(box(.07, .05, .06, .006, 2, 'brass'), *[box(.012, .05, .15, .004, 2, 'brass').at(x=e * .042, z=.08) for e in (-1, 1)]), x + dx, y + s * .165, z - .19)
        if i != 1: put(k, fuse_body(), x + dx, y, z - .10)
    N('fuse', W(k, x, y, z + .03), k, fuse_body(1.12)); S(k, *[join(box(.012, .06, .20, .004, 2, 'brass').at(x=e * .052)).at(*W(k, x, y + s * .165, z - .02)) for s in (-1, 1) for e in (-1, 1)])
    # 总闸：两片铜刀，红手柄
    mx, my, mz = L['main']; put(k, box(.26, .56, .05, .012, 2, 'black'), mx, my, mz - .30); put(k, join(box(.22, .04, .10, .008, 2, 'brass').at(y=-.0), cyl(.022, .24, 16, .004, 'bright').at(z=-.12).at(ry=math.pi / 2)), mx, my, mz - .20)
    for s in (-1, 1): put(k, join(*[box(.014, .05, .09, .003, 2, 'copper').at(x=e) for e in (-.085, -.055, .055, .085)]), mx, my + s * .20, mz - .20)
    N('lever', W(k, mx, my, mz - .16), k, join(box(.016, .05, .24, .004, 2, 'copper').at(x=-.07, z=.11), box(.016, .05, .24, .004, 2, 'copper').at(x=.07, z=.11), box(.19, .045, .05, .008, 2, 'dark').at(z=.23), lathe([(.014, .23), (.02, .25), (.03, .30), (.034, .36), (.028, .40), (0, .41)], 20, 'red')))
    for i, gx in enumerate((-.05, .16)): dial(k, .082, gx, .50, -.40); put(k, cyl(.03, .10, 12, .003, 'dark'), gx, .50, -.50)
    # 电池组：架子上两排六块，铜排串起来
    cx, cy, cz = L['cell']; put(k, box(1.22, .035, .62, .008, 2, 'dark'), 0, cy - .25, -.33); put(k, box(1.10, .035, .50, .008, 2, 'dark'), 0, cy + .14, -.44)
    for i in range(5):
        bx = -.46 + i * .23
        for r_, (by, bz, hh) in enumerate(((cy - .07, -.24, .30), (cy + .26, -.52, .18))):
            if r_ and abs(bx) > .4: continue
            put(k, box(.205, hh, .40 - r_ * .1, .014, 2, 'cell'), bx, by, bz); put(k, box(.207, .03, .402 - r_ * .1, .008, 2, 'orange'), bx, by + hh / 2 - .03, bz)
            for s in (-1, 1): put(k, cyl(.018, .03, 14, .003, 'brass'), bx + s * .055, by + hh / 2 - .002, bz + .11, rx=-math.pi / 2)
            if r_ == 0:
                for g in range(4): put(k, box(.13, .010, .008, .002, 1, 'dark'), bx, by - .06 + g * .028, bz + .202)
        if i < 4: put(k, box(.13, .012, .035, .003, 2, 'copper'), bx + .115, cy + .105, -.13)
    for sx in (-.60, .60): put(k, box(.035, .50, .035, .006, 2, 'dark'), sx, cy - .02, -.06 if abs(sx) < .5 else -.10)
    N('cell', W(k, cx, cy - .05, -.03), k, join(box(.30, .20, .012, .004, 2, 'steel'), *[bolt(.012, .01).at(a * .13, b * .08, .006) for a in (-1, 1) for b in (-1, 1)]))
    for i in range(6): t = i * .028; wire(k, [(-.42 + t, -.02, -.50), (-.50 + t, -.16, -.30), (-.52 + t, -.30, -.12), (-.44 + t * 1.3, -.42, -.05)], .011, ('red', 'rubber', 'orange')[i % 3])
    for i in range(5): t = i * .03; wire(k, [(.52, .10 + t, -.44), (.70, .05 + t, -.38), (.82, -.06 + t, -.42), (.92, -.12 + t, -.50)], .012, ('rubber', 'orange')[i % 2])
    pp(k, [(-.18, .86, -.55), (-.18, .75, -.45), (.02, .75, -.45), (.02, .62, -.45)], .03, 'steel', rad_=.05); lamp(k, .30, .96, -.10); beacon(k, -.72, .52, -.42); put(k, box(1.5, .025, .7, .006, 2, 'grate'), 0, -.80, -.35)
def fuse_body(s=1): return join(cyl(.045 * s, .26, 28, .004, 'ceramic').at(z=-.13), cyl(.050 * s, .085, 28, .008, 'brass').at(z=-.205), cyl(.050 * s, .085, 28, .008, 'brass').at(z=.12), ring(.045 * s, .047 * s, .03, 28, .001, 'red').at(z=-.015)).at(rx=-math.pi / 2)

# ---------- 气舱 ----------
def bottle(r, h, mat):
    return join(lathe([(0, 0), (r * .5, .015), (r * .85, .06), (r, .14), (r, h - .20), (r * .93, h - .13), (r * .72, h - .06), (r * .4, h - .02), (r * .28, h), (r * .28, h + .05), (0, h + .05)], 40, mat, split=1.3), ring(r, r + .008, .05, 40, .002, 'steel').at(z=h * .32), ring(r, r + .008, .05, 40, .002, 'steel').at(z=h * .66), cyl(r * .34, .05, 6, .006, 'brass').at(z=h + .04), cyl(r * .22, .10, 16, .004, 'brass').at(z=h + .08)).at(rx=-math.pi / 2)
def gas():
    k = 1
    for i, (bx, bz) in enumerate(((-.70, -.42), (-.42, -.56), (-.14, -.62))): put(k, bottle(.135, .98, ('air', 'air', 'white')[i]), bx, -.52, bz); put(k, handwheel(.055, .009, 4, 'red', .008), bx, .62, bz, rx=-math.pi / 2); pp(k, [(bx, .555, bz), (bx, .555, bz + .16), (bx, .72, bz + .16)], .018, 'brass')
    pp(k, [(-.70, .72, -.36), (-.42, .72, -.38), (.10, .72, -.46), (.10, .52, -.46), (.30, .52, -.50)], .026, 'air', (.18, .6)); put(k, box(.85, .05, .10, .01, 2, 'dark'), -.42, -.50, -.45)
    put(k, join(box(.11, .15, .11, .015, 2, 'brass'), cyl(.05, .09, 20, .006, 'brass').at(z=.05)), -.42, .72, -.34)
    for i, (gx, gy) in enumerate(((-.55, .86), (-.27, .88))): dial(k, .072, gx, gy, -.22); put(k, cyl(.014, .20, 10, .002, 'brass'), gx, gy - .14, -.30, rx=-.6)
    # 二氧化碳吸收罐：外壳固定，罐体能拔
    x, y, z = L['can']; put(k, join(ring(.225, .275, .42, 48, .014, 'enamel').at(z=-.46), ring(.215, .305, .045, 48, .010, 'steel').at(z=-.05), bolts(.285, 8, .014, .014, -.005, washer=False), cyl(.26, .05, 40, .01, 'enamel').at(z=-.52), box(.36, .10, .32, .02, 2, 'enamel').at(y=-.29, z=-.32)), x, y, z)
    N('can', W(k, x, y, z), k, can_body())
    pp(k, [(x + .02, y + .22, z - .32), (x + .02, y + .40, z - .32), (x - .02, y + .52, z - .28)], .062, 'steel', rad_=.1); pp(k, [(x + .24, y - .06, z - .36), (x + .42, y - .10, z - .36), (x + .46, y - .30, z - .40)], .05, 'steel', rad_=.08)
    fx, fy, fz = .40, .46, -.30; put(k, join(ring(.185, .225, .16, 48, .012, 'enamel').at(z=-.08), *[sweep([(math.cos(t) * .2, math.sin(t) * .2, .085), (0, 0, .10)], .006, 6, 'bright') for t in [i * TAU / 6 for i in range(6)]], *[torus(r_, .0045, 40, 6, 'bright').at(z=.088 + (.2 - r_) * .06) for r_ in (.07, .11, .15, .19)], cyl(.06, .10, 20, .01, 'dark').at(z=-.08)), fx, fy, fz)
    bl = [];
    for i in range(7):
        t = i / 7 * TAU; b = Piece(); n = 5
        for j in range(n + 1):
            r_ = .045 + .13 * j / n; w = .055 + .03 * j / n; tw = .75 - .4 * j / n
            for s in (-1, 1): b.v.append((r_, s * w * math.cos(tw), s * w * math.sin(tw)))
        for j in range(n): q = (j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); u = [(b.v[a][0], b.v[a][1]) for a in q]; b.f += [q, q[::-1]]; b.uv += [u, u[::-1]]; b.isl += [0, 1]; b.mat += ['bright'] * 2
        bl.append(b.at(rz=t))
    N('fan', W(k, fx, fy, fz + .01), k, cyl(.05, .08, 24, .012, 'dark').at(z=-.04), *bl)
    lamp(k, -.10, 1.0, -.08); beacon(k, .74, .60, -.30); put(k, box(1.5, .025, .7, .006, 2, 'grate'), 0, -.80, -.35)
    put(k, box(.34, .22, .12, .015, 2, 'enamel'), .36, -.60, -.50); [put(k, box(.05, .02, .012, .003, 1, m), .26 + i * .07, -.57, -.435) for i, m in enumerate(('ledg', 'ledg', 'leda'))]
def can_body():
    h = [circle(0, 0, .035, 16)] + [circle(math.cos(t) * r_, math.sin(t) * r_, .0135, 8) for r_, n in ((.075, 10), (.115, 15), (.155, 20)) for t in [i / n * TAU for i in range(n)]]
    return join(cyl(.200, .42, 48, .012, 'canister').at(z=-.44), plate(circle(0, 0, .196, 48), h, .016, .002, 'bright', 1).at(z=.0), cyl(.18, .01, 32, .001, 'black').at(z=-.02), ring(.184, .212, .035, 48, .008, 'canister').at(z=-.018), sweep([(math.cos(t) * .098, math.sin(t) * .098 - .02, .040) for t in np.linspace(math.pi, 0, 15)] , .015, 10, 'red'), *[join(box(.034, .050, .034, .007, 2, 'steel'), axis(cyl(.010, .046, 10, .002, 'bolt').at(z=-.023), 'x').at(z=.010)).at(a * .098, -.028, .026) for a in (-1, 1)], *[box(.035, .05, .04, .008, 2, 'steel').at(x=.215).at(rz=t) for t in (.5, 2.6, 4.7)])

# ---------- 推进舱 ----------
def motor():
    k = 2; my, mz, R = 0, -.38, .36
    # 定子外壳：散热片，中段开窗露出绕组和转子
    a0, a1 = rad(206), rad(462)  # 开口朝玩家偏上
    def arc(prof, mat, seg=52): return axis(lathe(prof, seg, mat, a0, a1), 'x')
    st = join(arc([(R - .05, -.40), (R, -.40), (R, .28), (R - .05, .28), (R - .05, -.40)], 'enamel'), *[arc([(R - .005, z_), (R + .042, z_ + .004), (R + .042, z_ + .012), (R - .005, z_ + .016)], 'enamel', 40) for z_ in np.linspace(-.37, .24, 15)])
    for t in (a0, a1): st.add(axis(box(.055, .016, .68, .004, 2, 'cut').at(R - .025, 0, -.06).at(rz=t), 'x'))
    st.add(axis(ring(.07, R + .02, .06, 56, .012, 'enamel').at(z=-.46), 'x'), axis(ring(.07, R + .02, .06, 56, .012, 'enamel').at(z=.28), 'x'), axis(bolts(R - .03, 10, .018, .016, .34), 'x'), axis(bolts(R - .03, 10, .018, .016, 0).at(ry=math.pi).at(z=-.46), 'x'))
    st.add(axis(lathe([(.245, -.30), (.305, -.30), (.305, .18), (.245, .18), (.245, -.30)], 52, 'dark', a0, a1), 'x'))
    for i in range(18):
        t = a0 + (a1 - a0) * (i + .5) / 18
        for s, e in ((-.30, -1), (.18, 1)): st.add(axis(sweep(spline([(.265, -.02, 0), (.285, 0, e * .055), (.265, .03, e * .075), (.255, .06, 0)], 4), .016, 6, 'copper').at(rz=t).at(z=s), 'x'))
    put(k, st, -.16, my, mz)
    rt = join(axis(cyl(.225, .46, 40, .008, 'steel').at(z=-.29), 'x'), *[axis(box(.03, .012, .47, .003, 1, 'copper').at(.224, 0, -.06).at(rz=i / 20 * TAU), 'x') for i in range(20)], axis(cyl(.052, 1.35, 24, .004, 'bright').at(z=-.98), 'x'), axis(cyl(.09, .05, 24, .006, 'brass').at(z=.19), 'x')); N('rotor', W(k, -.16, my, mz), k, rt)
    # 机座、接线盒、轴封
    put(k, box(.70, .06, .52, .012, 2, 'cast'), -.18, -.42, mz); [put(k, box(.10, .16, .40, .012, 2, 'cast'), xx, -.36, mz) for xx in (-.42, .06)]; put(k, join(box(.26, .16, .18, .016, 2, 'enamel'), *[bolt(.012, .01).at(a * .10, b * .055, .09) for a in (-1, 1) for b in (-1, 1)]), -.12, .44, mz + .06)
    for i in range(3): wire(k, [(-.20 + i * .08, .50, mz + .10), (-.22 + i * .08, .64, mz + .10), (-.30 + i * .06, .78, mz - .10), (-.36 + i * .06, .90, mz - .20)], .019, 'orange')
    put(k, join(axis(ring(.055, .15, .10, 40, .012, 'brass').at(z=-.05), 'x'), axis(bolts(.12, 6, .016, .014, .05), 'x'), axis(ring(.055, .20, .05, 40, .01, 'steel').at(z=-.12), 'x')), -.80, my, mz)
    # 齿轮箱，前面是曲柄盘和油杯
    x, y, z = L['bear']; put(k, box(.44, .52, .34, .035, 3, 'cast'), x, y, z - .32); put(k, join(ring(.235, .275, .05, 48, .01, 'steel').at(z=-.12), bolts(.255, 8, .013, .012, -.075, washer=False)), x, y, z); put(k, box(.10, .10, .10, .01, 2, 'cast'), x, y - .30, z - .32); put(k, box(.36, .06, .40, .012, 2, 'cast'), x, y - .37, z - .30)
    cr = join(cyl(.222, .035, 48, .008, 'steel').at(z=-.075), cyl(.05, .10, 24, .008, 'bright').at(z=-.08), *[cyl(.032, .004, 20, .001, 'dark').at(math.cos(t) * .13, math.sin(t) * .13, -.041) for t in (1.6, 2.6, 3.7, 4.7)], cyl(.045, .05, 24, .006, 'brass').at(L['bearR'], 0, -.05), lathe([(.030, 0), (.052, .012), (.055, .055), (.046, .055), (.043, .02), (0, .02)], 24, 'brass').at(L['bearR'], 0, 0)); N('crank', W(k, x, y, z), k, cr)
    dial(k, .072, .30, .56, -.24); pp(k, [(.30, .52, -.30), (.30, .37, -.36), (.45, .37, -.38), (.45, .20, -.38)], .014, 'brass', rad_=.04); pp(k, [(.70, -.12, -.36), (.80, -.12, -.40), (.80, -.42, -.44), (.55, -.62, -.50)], .030, 'sea', (.4,), wall='b')
    lamp(k, .42, .92, -.08); beacon(k, -.66, .62, -.42); put(k, box(1.5, .025, .7, .006, 2, 'grate'), 0, -.78, -.35)

# ---------- 泵舱：三缸柱塞泵 ----------
def pump():
    k = 3; xs = [-.26, .12, .50]; hy = .66
    put(k, box(1.08, .22, .30, .025, 3, 'cast'), .12, hy + .02, -.22); put(k, box(1.12, .05, .34, .012, 2, 'steel'), .12, hy + .15, -.22); [put(k, bolt(.022, .02), .12 + dx, hy + .175, -.22 + dz, rx=-math.pi / 2) for dx in (-.48, -.29, -.10, .10, .29, .48) for dz in (-.12, .12)]
    put(k, join(box(.33, .115, .012, .004, 1, 'dark'), *[cyl(.010, .05, 8, .001, 'steel').at(a * .13, 0, -.05) for a in (-1, 1)]), .405, .672, -.030)  # 铭牌支在缸体前面
    for i, xx in enumerate(xs):
        put(k, join(ring(.095, .150, .26, 40, .012, 'cast').at(z=0), ring(.09, .165, .035, 40, .008, 'brass').at(z=-.03), *[bolt(.012, .012, washer=False).at(math.cos(t) * .148, math.sin(t) * .148, .0).at(rx=math.pi).at(z=-.03) for t in [j / 6 * TAU for j in range(6)]]), xx, hy - .10, -.20, rx=-math.pi / 2)
        N(f'plg{i}', W(k, xx, .50, -.20), k, join(cyl(.088, .42, 32, .006, 'bright').at(z=-.16), cyl(.105, .06, 32, .01, 'steel').at(z=-.20), box(.05, .12, .09, .01, 2, 'steel').at(z=-.24)).at(rx=-math.pi / 2))
        N(f'rod{i}', W(k, xx, .28, -.20), k, join(box(.045, .30, .05, .012, 2, 'steel').at(y=-.15), axis(ring(.03, .06, .06, 24, .006, 'steel').at(z=-.03), 'x'), axis(ring(.055, .095, .07, 28, .008, 'steel').at(z=-.035), 'x').at(y=-.30)))
    # 曲轴：三个曲拐各差 120 度
    cp = join(axis(cyl(.05, 1.12, 24, .006, 'bright').at(z=-.56), 'x').at(.12))
    for i, xx in enumerate(xs):
        t = -i / 3 * TAU
        for s in (-1, 1): cp.add(box(.034, .27, .13, .02, 2, 'steel').at(y=.045).at(rx=t).at(xx + s * .058))
        cp.add(axis(cyl(.05, .09, 24, .004, 'bright').at(z=-.045), 'x').at(y=.12).at(rx=t).at(xx))
    N('pcrank', W(k, 0, .0, -.20), k, cp)
    for xx in (-.47, .71): put(k, join(box(.07, .20, .20, .02, 2, 'cast'), axis(ring(.05, .085, .09, 28, .008, 'brass').at(z=-.045), 'x')), xx, 0, -.20)
    put(k, box(1.20, .06, .30, .012, 2, 'cast'), .12, -.13, -.24)
    # 出水阀：前面这只会卡死
    x, y, z = L['valve']; put(k, join(cyl(.10, .16, 28, .012, 'cast').at(z=-.20), ring(.075, .125, .035, 32, .006, 'steel').at(z=-.06), bolts(.108, 6, .011, .010, -.025, washer=False)), x, y + .16, z); pp(k, [(x, y + .16, z - .10), (x, y + .02, z - .06), (x, y, z - .05)], .05, 'brass', rad_=.05)
    N('valve', W(k, x, y, z), k, join(cyl(.075, .09, 28, .01, 'brass').at(z=-.12), cyl(.092, .06, 6, .010, 'brass').at(z=-.04), cyl(.04, .05, 20, .006, 'bright').at(z=.015), cyl(.066, .03, 24, .008, 'red').at(z=.055)))
    # 滤筒
    x, y, z = L['drum']; R = L['drumR']; put(k, join(ring(R + .035, R + .085, .30, 56, .014, 'cast').at(z=-.32), bolts(R + .06, 12, .014, .012, -.02, washer=False), cyl(R + .07, .04, 48, .008, 'cast').at(z=-.35)), x, y, z)
    hs = [circle(math.cos(t) * r_, math.sin(t) * r_, .017, 8) for r_, n in ((.10, 9), (.155, 14), (.21, 19)) for t in [i / n * TAU for i in range(n)]]
    N('drum', W(k, x, y, z), k, join(plate(circle(0, 0, R, 56), hs, .014, .002, 'bright', 1).at(z=-.02), ring(R - .02, R + .012, .24, 56, .004, 'steel').at(z=-.25), cyl(R - .02, .01, 40, .001, 'black').at(z=-.12), cyl(.05, .07, 24, .01, 'steel').at(z=-.03), *[box(R * .92, .022, .02, .004, 2, 'steel').at(x=R * .5, z=-.002).at(rz=t) for t in (0, TAU / 3, TAU * 2 / 3)]))
    pp(k, [(-.46, -.44, -.26), (-.62, -.40, -.26), (-.66, -.10, -.30), (-.66, .52, -.30), (-.50, .66, -.28)], .055, 'sea', (.34, .72), .12); pp(k, [(.66, .66, -.28), (.80, .60, -.34), (.80, .16, -.40)], .048, 'sea', (.4,), .10, wall='b'); pp(k, [(.22, -.50, -.30), (.40, -.52, -.30), (.62, -.44, -.36), (.76, -.40, -.42)], .050, 'sea', (.30,), .10, wall='b')
    put(k, handwheel(.095, .012, 4, 'red', .02), .40, -.52, -.16); put(k, cyl(.02, .12, 12, .003, 'bright'), .40, -.52, -.28); dial(k, .075, -.48, .90, -.18); pp(k, [(-.48, .86, -.24), (-.48, .69, -.24), (-.40, .69, -.24)], .012, 'brass', rad_=.04)
    lamp(k, .20, .99, -.02); beacon(k, .76, -.10, -.34); put(k, box(1.5, .025, .7, .006, 2, 'grate'), 0, -.84, -.35)

# ---------- 载人球 ----------
def crew():
    k = 4
    put(k, box(2.3, .035, 1.25, .010, 2, 'grate'), 0, -.86, -.42); [put(k, box(.05, .05, 1.2, .008, 2, 'dark'), xx, -.90, -.42) for xx in (-.9, -.45, 0, .45, .9)]
    # 两把座椅：头枕、靠背、安全带
    for sx, sz in ((-.46, -.42), (.14, -.60)):
        put(k, join(box(.40, .11, .42, .045, 3, 'seat').at(y=-.42), box(.12, .60, .40, .05, 3, 'seat').at(x=-.21, y=-.08, rz=0).at(rz=.16), box(.11, .17, .28, .045, 3, 'seat').at(-.285, .33, 0), *[cyl(.011, .16, 10, .002, 'bright').at(rx=-math.pi / 2).at(-.272, .15, e) for e in (-.07, .07)], box(.36, .04, .36, .01, 2, 'dark').at(y=-.50), cyl(.05, .32, 18, .006, 'steel').at(z=-.0).at(rx=-math.pi / 2).at(y=-.84), cyl(.18, .03, 28, .008, 'dark').at(rx=-math.pi / 2).at(y=-.85)), sx, 0, sz); [S(k, sweep(spline([W(k, sx - .30, .20, sz + s), W(k, sx - .16, .02, sz + s * .9), W(k, sx - .06, -.28, sz + s * .7), W(k, sx + .02, -.355, sz + s * .3)], 6), .013, 6, 'yellow')) for s in (-.11, .11)]
    # 后墙机柜：抽屉式模块、把手、指示灯
    for i, (rx_, w_, y0, y1) in enumerate(((-.82, .36, -.78, .28), (-.42, .40, -.78, .62), (.02, .44, -.78, .74), (.46, .40, -.78, .62))):
        rz_ = -1.02 if i in (1, 2) else -.93; put(k, box(w_ - .015, y1 - y0, .26, .014, 2, 'dark'), rx_, (y0 + y1) / 2, rz_); y = y0 + .03; j = 0
        while y < y1 - .10:
            h_ = min((.13, .20, .09, .16, .13)[(i * 2 + j) % 5], y1 - .02 - y); m = ('enamel', 'black', 'enamel', 'steel')[(i + j) % 4]; put(k, box(w_ - .045, h_ - .012, .03, .005, 2, m), rx_, y + h_ / 2, rz_ + .135); ty = (i * 3 + j) % 4
            for e in (-1, 1): put(k, sweep(fillet([(0, -h_ * .3, 0), (0, -h_ * .3, .028), (0, h_ * .3, .028), (0, h_ * .3, 0)], .012, 3), .0045, 6, 'bright'), rx_ + e * (w_ / 2 - .038), y + h_ / 2, rz_ + .148)
            if ty == 0: [put(k, cyl(.008, .008, 8, .002, ('ledg', 'leda', 'ledg', 'lamps')[(q + j) % 4]), rx_ - .11 + q * .028, y + h_ / 2, rz_ + .149) for q in range(8)]
            elif ty == 1: put(k, box(w_ - .16, h_ * .55, .006, .001, 1, f'scr{(i + j) % 3}'), rx_, y + h_ / 2, rz_ + .151)
            elif ty == 2: [put(k, box(.010, h_ * .55, .008, .002, 1, 'black'), rx_ - .10 + q * .022, y + h_ / 2, rz_ + .149) for q in range(10)]
            else: [put(k, join(cyl(.016, .018, 14, .004, 'black'), box(.004, .014, .004, .001, 1, 'white').at(y=.006, z=.019)), rx_ - .08 + q * .055, y + h_ / 2, rz_ + .149, rz=q * 1.7) for q in range(4)]
            y += h_; j += 1
    pp(k, [(.80, -.60, -.98), (.80, .30, -.98), (.66, .72, -.98)], .022, 'orange', rad_=.10, wall='b'); put(k, join(cyl(.07, .36, 28, .03, 'red'), cyl(.025, .08, 14, .006, 'black').at(z=.36), box(.02, .09, .03, .005, 2, 'black').at(y=.03, z=.44)), -1.16, -.80, -.52, rx=-math.pi / 2)
    # 操纵台：斜面板、三块屏、摇杆
    desk = [(-.02, -.80), (.42, -.80), (.42, -.10), (.36, .02), (.06, -.22), (-.02, -.34)]; put(k, plate(desk, [], .95, .02, 'enamel'), .66, 0, -.52); 
    for i, (sy, sz) in enumerate(((.22, -.84), (.24, -.48), (.20, -.12))): put(k, join(box(.05, .27, .33, .014, 2, 'black'), box(.006, .225, .285, .002, 1, f'scr{i}').at(x=-.027)).at(rz=-.12), .99, sy, sz)
    for j in range(3):
        for i in range(8): put(k, cyl(.012, .012, 10, .003, ('ledg', 'leda', 'lamps')[(i * 3 + j) % 3]).at(rx=0).at(ry=0), .72 + j * .075, -.16 + j * .060 + .012, -.90 + i * .105, rx=-math.pi / 2)
    for jz in (-.72, -.30): put(k, join(cyl(.045, .03, 20, .008, 'black'), cyl(.014, .12, 12, .003, 'steel').at(z=.02), lathe([(.016, .12), (.026, .15), (.028, .21), (.018, .24), (0, .245)], 18, 'black')), .66, -.24, jz, rx=-math.pi / 2 + .15)
    # 头顶开关面板、仪表
    put(k, box(.95, .10, .60, .02, 2, 'enamel'), -.05, 1.12, -.55); [put(k, join(cyl(.016, .012, 10, .002, 'steel'), cyl(.007, .05, 8, .002, 'bright').at(z=.01).at(rx=.3 * (-1) ** i)), -.42 + i * .105, 1.066, -.62 + j * .16, rx=math.pi / 2) for i in range(8) for j in range(3)]
    for i, (gx, gy) in enumerate(((-.92, .52), (-.92, .28), (-.70, .72))): dial(k, .095, gx, gy, wallz(k, gx, gy) + .28); put(k, cyl(.05, .24, 12, .003, 'dark'), gx, gy, wallz(k, gx, gy) + .02)
    # 船头观察窗：锥形窗座、亚克力、压圈，三个压块
    p0, p1, p2 = [np.array(q) for q in L['pane']]; c = np.array([1.30, -.03, .02]); d = np.array([1., -.02, .10]); d /= np.linalg.norm(d)
    put(k, aim(join(ring(.40, .60, .10, 64, .016, 'steel').at(z=-.14), lathe([(.40, -.08), (.44, -.08), (.35, .16), (.31, .16), (.40, -.08)], 64, 'bright'), ring(.36, .47, .05, 64, .012, 'cut').at(z=-.19)), (0, 0, 0), d), *c)
    for i, q in enumerate((p0, p1, p2)): N(f'pane{i}', W(k, *q), k, join(cyl(.075, .045, 6, .010, 'brass').at(z=-.01), cyl(.036, .04, 18, .005, 'bright').at(z=.03))); put(k, join(box(.22, .11, .05, .014, 2, 'steel').at(x=.05, z=-.04), cyl(.028, .22, 14, .004, 'bright').at(z=-.24)), *q)
    # 生活物件：氧气面罩、保温杯、照片、救生包
    wire(k, [(-.30, 1.02, -.30), (-.34, .84, -.20), (-.28, .72, -.16), (-.30, .60, -.14)], .012, 'air'); put(k, join(dome(.085, 24, 8, 1.1, 'yellow'), torus(.082, .012, 24, 8, 'rubber'), cyl(.03, .05, 14, .006, 'dark').at(z=.08)), -.30, .54, -.12, rx=1.2)
    put(k, join(cyl(.045, .17, 24, .01, 'steel'), cyl(.047, .05, 24, .01, 'red').at(z=.165)), .93, -.09, -.98 + .06, rx=-math.pi / 2); put(k, box(.42, .24, .20, .05, 3, 'orange'), -.86, -.70, -.40); put(k, box(.10, .025, .21, .01, 2, 'white'), -.86, -.58, -.40)
    pp(k, [(-.05, 1.24, -.72), (-.05, 1.02, -1.02), (-.60, .86, -.92), (-1.02, .60, -.76)], .030, 'air', (.5,), wall='b'); pp(k, [(.10, 1.20, -.72), (.42, 1.10, -.80), (.84, .84, -.78)], .024, 'orange', wall='b')
    for i in range(6): t = i * .026; wire(k, [(.98, .02, -.80 + t), (1.10, -.20, -.74 + t), (1.10, -.50, -.70 + t), (.90, -.78, -.62 + t)], .011, ('rubber', 'red', 'orange')[i % 3])
    lamp(k, .30, 1.30, -.05, .2); lamp(k, -.62, 1.18, -.10, .2); beacon(k, -1.12, .10, -.70)

def labels():
    for k, (t, x, y) in enumerate((('01  配电舱  ELEC', .56, .60), ('02  气舱  GAS', .10, .74), ('03  推进舱  MOTOR', -.02, -.695), ('04  泵舱  PUMP', .02, -.90))): label(k, t, x, y, wallz(k, x, y) + (.10, .035, .07, .035)[k], .50, .090)
    label(0, '高压 540 V', .06, .022, -.43, .34, .085, 'warn'); label(0, '主电池', .02, -.57, -.0225, .26, .11, 'plate'); label(1, 'O2', -.70, .02, -.283, .10, .075, 'plain'); label(1, 'O2', -.42, .02, -.423, .10, .075, 'plain'); label(1, 'He', -.14, .02, -.483, .10, .075, 'plain'); label(1, 'CO2 吸收', L['can'][0], L['can'][1] - .285, L['can'][2] - .157, .34, .085, 'warn'); label(2, '90 kW', -.12, .44, -.227, .19, .085, 'plate'); label(3, '主排水泵', .405, .672, -.0215, .30, .092, 'plate'); label(4, '载人球  CREW', -.05, 1.12, -.246, .60, .085, 'plate')
# ---------- 主阀 ----------
def core():
    k = 5; cx, cy = L['core']['c']; R = L['core']['r']; Z = L['core']['z']
    def K(p, x=0, y=0, z=0, **r): S(k, p.at(**r).at(cx + x, cy + y, z))
    K(lathe([(.53, -.42), (R, -.42), (R, Z - .10), (R + .03, Z - .10), (R + .03, Z - .02), (.50, Z - .02), (.50, Z - .08), (.53, Z - .10), (.53, -.42)], 80, 'cast')); K(ring(.50, .565, .02, 80, .004, 'cut'), z=Z - .025); K(cyl(.55, .06, 64, .01, 'cast'), z=-.47)
    K(lathe([(.53, -.42), (.53, Z - .10)][::-1], 80, 'dark')); K(bolts(R - .012, 16, .018, .018, Z - .02, off=.2))
    # 阀体：一块厚板，四个阀孔并排。每个孔上面一只竖着的油缸，下面一条回油管；孔口平时拧着盖子
    q = L['spools']; X, y0, r, zf = q['x'], q['y'], q['r'], q['z']; hs = [circle(x, y0, r, 32) for x in X]
    K(plate(circle(0, 0, .492, 80), hs, .12, .010, 'cast'), z=zf - .06); K(cyl(.495, .03, 64, .004, 'dark'), z=-.16); K(lathe([(.495, -.13), (.495, zf - .10)][::-1], 64, 'dark')); K(bolts(.462, 20, .013, .014, zf, off=.16))
    for i, x in enumerate(X):
        top = .33 if abs(x) < .2 else .20; lo = y0 + r + .045
        K(ring(r, r + .024, .022, 40, .005, 'cut'), x, y0, zf - .002); K(lathe([(r, -.13), (r, zf - .01)][::-1], 32, 'steel'), x, y0)  # 孔口镶圈和孔壁
        K(axis(join(cyl(.074, top - lo, 36, .012, 'enamel'), ring(.060, .088, .030, 36, .006, 'steel').at(z=-.004), ring(.060, .088, .030, 36, .006, 'steel').at(z=top - lo - .026), cyl(.050, .040, 6, .006, 'brass').at(z=top - lo), cyl(.026, .075, 16, .004, 'copper').at(z=top - lo)), 'y').at(y=lo), x, 0, zf + .045)
        for s_ in (-1, 1): K(join(box(.030, .10, .034, .008, 2, 'cast'), bolt(.011, .010).at(z=.017)), x + s_ * .082, (lo + top) / 2, zf + .012)  # 油缸两边的压耳
        K(axis(join(cyl(.036, .030, 6, .005, 'brass'), cyl(.022, .10, 14, .003, 'steel')), 'y').at(rx=math.pi), x, y0 - r - .030, zf + .030)
        N(f'lid{i}', (cx + x, cy + y0, zf + .020), k, cyl(r + .020, .026, 44, .006, 'brass'), cyl(.054, .040, 6, .008, 'brass').at(z=.026), cyl(.020, .012, 20, .003, 'steel').at(z=.064), *[cyl(.007, .006, 8, .001, 'dark').at(math.cos(a) * .080, math.sin(a) * .080, .025) for a in [(j + .5) / 6 * TAU for j in range(6)]], group='disc')
        DECALS.append(dict(t='label', k=k, s=[.058, .058], text=str(i + 1), style='plate', rz=0, n=[0, 0, 1], p=[cx + x, cy + y0 - r - .125, zf + .012]))
    arc = lambda R_, a0, a1, z: [(math.cos(rad(a)) * R_, math.sin(rad(a)) * R_, z) for a in np.linspace(a0, a1, 15)]
    K(sweep(arc(.425, 24, 156, zf + .045), .024, 14, 'copper')); K(sweep(arc(.425, 212, 328, zf + .030), .020, 14, 'steel')); K(join(cyl(.040, .05, 6, .006, 'brass'), cyl(.030, .06, 20, .004, 'steel')), 0, .425, zf + .02)
    K(join(cyl(.036, .06, 24, .005, 'red'), cyl(.014, .075, 12, .003, 'bright')), 0, -.425, zf + .01)
    # 一只阀芯，盖子拧开以后从孔里看得见，摆到哪个孔由程序定
    sp = [(0, 0), (.040, 0), (.056, .012), (.056, .10), (.040, .11), (.040, .15), (.056, .16), (.056, .30), (.030, .31), (.030, .40), (0, .40)]; N('spool', (cx, cy, .02), k, axis(lathe(sp, 48, 'spool', split=.9), 'y'), axis(torus(.056, .006, 32, 6, 'rubber'), 'y').at(y=.055))
    # 护板：总注油口在左上，四颗螺栓和放水手轮跟着护板走
    ribs = [box(.42, .035, .03, .008, 2, 'yellow').at(x=.30, z=.05).at(rz=rad(90 * i)) for i in range(4)]; px, py, pz = L['port']; fx, fy, fz = L['flood']; cv = join(cyl(R + .01, .05, 80, .014, 'yellow').at(z=-.01), *ribs, ring(.13, .17, .03, 48, .006, 'yellow').at(z=.035), sweep(spline([(.18, .10, .04), (.20, .10, .12), (.26, .06, .14), (.26, -.06, .14), (.20, -.10, .12), (.18, -.10, .04)], 6), .018, 10, 'red').at(x=.09), cyl(R - .06, .02, 64, .004, 'dark').at(z=-.03))
    cv.add(*[bolt(.058, .05, 'bright').at(math.cos(rad(b)) * L['boltR'], math.sin(rad(b)) * L['boltR'], .05) for b in L['bolts']], handwheel(.095, .014, 4, 'sea', .015).at(fx, fy, fz - Z), cyl(.028, .09, 14, .003, 'bright').at(fx, fy, fz - Z - .09))
    cv.add(join(ring(.052, .092, .030, 40, .006, 'red'), cyl(.060, .040, 6, .007, 'brass'), cyl(.034, .070, 20, .005, 'brass'), cyl(.020, .092, 16, .005, 'bright'), torus(.027, .006, 24, 6, 'rubber').at(z=.072)).at(px, py, .040))
    N('cover', (cx - R, cy, Z), k, cv.at(x=R), join(*[box(.08, .12, .05, .01, 2, 'steel').at(-.01, y_, .02) for y_ in (-.18, .18)], axis(cyl(.02, .54, 14, .004, 'bright').at(z=-.27), 'y').at(-.03, 0, .035)), group='cover')
    for i in range(4):  # 四根总管从阀体伸向四个舱
        a = rad(45 + 90 * i); q = C[(1, 0, 2, 3)[i]]['c']; m = ('air', 'orange', 'sea', 'sea')[i]; S(k, pipe([(cx + math.cos(a) * .50, cy + math.sin(a) * .50, -.52), (cx + math.cos(a) * .62, cy + math.sin(a) * .62, -1.02), (cx + (q[0] - cx) * .62, cy + (q[1] - cy) * .62, -1.22)], .07, m, .14, joints=(.3,)))
        S(k, pipe([(cx + math.cos(a + .35) * .55, cy + math.sin(a + .35) * .55, -.50), (cx + math.cos(a + .30) * .74, cy + math.sin(a + .30) * .74, -.96), (cx + (q[0] - cx) * .72, cy + (q[1] - cy) * .55, -1.18)], .032, 'steel', .1))
