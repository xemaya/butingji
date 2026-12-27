# 阿岚（开飞机的）和老周（开潜艇的）的头像。和小机器人、V8 的小野是一家的：圆润、亮面漆、大眼睛
# Blender -b -P people.py -- 输出目录 人-表情,人-表情 边长 采样    人：lan zhou lin    表情：calm 平常  shout 喊  panic 慌  joy 笑
import bpy, os, sys, math, numpy as np
from mathutils import Vector
from math import pi, sin, cos
def hexc(h): v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v] + [1]
def mat(name, col, rough=.35, metal=0, coat=0, emit=None, es=0, trans=0, sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = hexc(col); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal; b['Coat Weight'].default_value = coat; b['Coat Roughness'].default_value = .06; b['Transmission Weight'].default_value = trans; b['Subsurface Weight'].default_value = sss; b['Subsurface Scale'].default_value = .08
    if emit: b['Emission Color'].default_value = hexc(emit); b['Emission Strength'].default_value = es
    return m
def obj(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in v], [], f); me.update(); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); C.objects.link(o); return o
class H:  # 超椭球：p=2 是椭球，越大越方
    def __init__(s, a, b, c, p, loc): s.a, s.b, s.c, s.p, s.l = a, b, c, p, np.array(loc, float)
    def front(s, x, z): return -s.b * max(1e-6, 1 - abs(x / s.a) ** s.p - abs(z / s.c) ** s.p) ** (1 / s.p)
    def at(s, x, z, off=0): n = s.nrm(x, z); return s.l + np.array([x, s.front(x, z), z]) + n * off
    def nrm(s, x, z): y = s.front(x, z); g = np.array([np.sign(x) * abs(x / s.a) ** (s.p - 1) / s.a, np.sign(y) * abs(y / s.b) ** (s.p - 1) / s.b, np.sign(z) * abs(z / s.c) ** (s.p - 1) / s.c]); return g / np.linalg.norm(g)
def pn(h, m, n=72):
    v, f = [], []
    for ax in range(3):
        for sg in (-1, 1):
            o = len(v)
            for i in range(n + 1):
                for j in range(n + 1):
                    q = [0, 0, 0]; q[ax] = sg; q[(ax + 1) % 3] = math.tan((i / n - .5) * pi / 2); q[(ax + 2) % 3] = math.tan((j / n - .5) * pi / 2); q = np.array(q); t = sum(abs(q[k] / (h.a, h.b, h.c)[k]) ** h.p for k in range(3)) ** (-1 / h.p); v.append(h.l + q * t)
            for i in range(n):
                for j in range(n): a = o + i * (n + 1) + j; q = (a, a + n + 1, a + n + 2, a + 1); f.append(q if sg > 0 else q[::-1])
    o = obj('pn', v, f, m); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-4; return o
def outl(w, hh, q=2.6, n=128): return [(w * np.sign(cos(t)) * abs(cos(t)) ** (2 / q), hh * np.sign(sin(t)) * abs(sin(t)) ** (2 / q)) for t in np.linspace(0, 2 * pi, n, endpoint=False)]
def patch(h, ol, cx, cz, off, m, rings=20, bulge=0, skirt=.05):
    v = [h.at(cx, cz, off + bulge)]; n = len(ol); f = []
    for r in range(1, rings + 1):
        k = r / rings; v += [h.at(cx + x * k, cz + z * k, off + bulge * (1 - k ** 3)) for x, z in ol]
    v += [h.at(cx + x, cz + z, off - skirt) for x, z in ol]
    f += [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for r in range(rings): a = 1 + r * n; f += [(a + i, a + (i + 1) % n, a + n + (i + 1) % n, a + n + i) for i in range(n)]
    return obj('patch', v, [q[::-1] for q in f], m)
def tube(pts, r, m, cyc=False, taper=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True; s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*map(float, p), 1); s.points[i].radius = taper[i] if taper else 1
    s.use_cyclic_u = cyc; s.use_smooth = True; c.materials.append(m); o = bpy.data.objects.new('t', c); C.objects.link(o); return o
def ball(p, r, m): return pn(H(r, r, r, 2, p), m, 20)
def stroke(h, pts, r, off, m):
    q = [h.at(x, z, off) for x, z in pts]; tube(q, r, m); ball(q[0], r, m); ball(q[-1], r, m)
def lathe(pr, loc, dirv, m, n=96):
    v, f = [], []; q = Vector(dirv).to_track_quat('Z', 'Y')
    for r, z in pr:
        for i in range(n): a = 2 * pi * i / n; v.append(np.array(q @ Vector((r * cos(a), r * sin(a), z))) + np.array(loc))
    for k in range(len(pr) - 1): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    return obj('l', v, f, m)
def rnd_prof(R, z0, z1, r, inner=0):  # 圆角圆柱的母线
    p = [(inner, z0)] + [(R - r + r * sin(t), z0 + r - r * cos(t)) for t in np.linspace(0, pi / 2, 8)] + [(R - r + r * cos(t), z1 - r + r * sin(t)) for t in np.linspace(0, pi / 2, 8)] + [(inner, z1)]; return p
def join(o):  # 把修改器算完，变成普通网格
    d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d)); q = bpy.data.objects.new(o.name, me); C.objects.link(q); bpy.data.objects.remove(o, do_unlink=True); return q
def prism(ol, y0, y1, m):  # 从正面看是 ol 这个形状的一根柱子，拿去挖洞
    n = len(ol); v = [(x, y0, z) for x, z in ol] + [(x, y1, z) for x, z in ol]; return obj('prism', v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], m, False)
def shell_cap(h, off, x1, z0, z1, m, nx=80, nz=30, thick=.03):  # 贴着头盔的一块弧面：左右各 x1 弧度，高低 z0 到 z1 弧度
    v, f = [], []
    for o2 in (off + thick, off):
        for j in range(nz + 1):
            for i in range(nx + 1):
                u = -x1 + 2 * x1 * i / nx; e = abs(u / x1); a = z0 + (z1 - z0) * j / nz; mid = (z0 + z1) / 2; a = mid + (a - mid) * (1 - e ** 4 * .42)
                d = np.array([sin(u) * cos(a), -cos(u) * cos(a), sin(a)]); t = sum(abs(d[k] / (h.a, h.b, h.c)[k]) ** h.p for k in range(3)) ** (-1 / h.p); v.append(h.l + d * (t + o2))
    N = (nx + 1) * (nz + 1); g = lambda s, j, i: s * N + j * (nx + 1) + i
    for j in range(nz):
        for i in range(nx): f += [(g(0, j, i), g(0, j, i + 1), g(0, j + 1, i + 1), g(0, j + 1, i)), (g(1, j, i), g(1, j + 1, i), g(1, j + 1, i + 1), g(1, j, i + 1))]
    for i in range(nx): f += [(g(1, 0, i), g(1, 0, i + 1), g(0, 0, i + 1), g(0, 0, i)), (g(0, nz, i), g(0, nz, i + 1), g(1, nz, i + 1), g(1, nz, i))]
    for j in range(nz): f += [(g(0, j, 0), g(0, j + 1, 0), g(1, j + 1, 0), g(1, j, 0)), (g(1, j, nx), g(1, j + 1, nx), g(0, j + 1, nx), g(0, j, nx))]
    return obj('cap', v, f, m)

def face(h, mood, hc='#5a3218', beard=None, *, eye_gap=.29, eye_scale=1, brow=.03, slope=0, smile=0, blush='#f08a66', skin=None):
    ink = mat('ink', '#1a1210', .12, 0, 1); lite = mat('lite', '#ffffff', .3, emit='#ffffff', es=1.2); hair = mat('hair', hc, .45, 0, .3); red = mat('red', '#8e1f1a', .5); tongue = mat('tongue', '#e8705f', .4); teeth = mat('teeth', '#fffaf0', .25, 0, .4); cheek = mat('cheek', blush, .6); drop = mat('drop', '#bfeaf6', .05, 0, 1, emit='#8fd8ee', es=.25); L = np.linspace; o = .010; dx, cz = eye_gap, .015
    for s in (-1, 1): patch(h, outl(.105, .062, 2, 48), s * .47, cz - .235, .002, cheek, 8, .004, .02)
    if mood == 'joy':
        for s in (-1, 1): stroke(h, [(s * dx + .150 * t, cz - .045 + .135 * (1 - t * t)) for t in L(-1, 1, 28)], .040, o, ink)
    else:
        k = eye_scale * {'shout': 1.22, 'panic': 1.32}.get(mood, 1.12 if not beard else .92); q = .78 if mood == 'panic' else 1
        for s in (-1, 1):
            patch(h, outl(.112 * k, .165 * k, 2.4, 72), s * dx, cz, o, ink, 10, .018, .02); patch(h, outl(.040 * q, .046 * q, 2, 32), s * dx - .038, cz + .070 * k, o + .020, lite, 5, .004, .01); patch(h, outl(.019, .021, 2, 24), s * dx + .040, cz - .072 * k, o + .018, lite, 4, .003, .01)
    for s in (-1, 1): # 眉毛：喊的时候往中间压，慌的时候往外耷
        if mood == 'shout': P = [(s * (dx + .005 + .155 * t), cz + .255 + .066 * t - .015 * t * t) for t in L(-1, 1, 16)]
        elif mood == 'panic': P = [(s * (dx + .150 * t), cz + .300 - .062 * t - .020 * t * t) for t in L(-1, 1, 16)]
        elif mood == 'joy': P = [(s * (dx + .15 * t), cz + .27 - .035 * t * t) for t in L(-1, 1, 16)]
        else: P = [(s * (dx + .15 * t), cz + .262 + (.012 + slope) * t - .040 * t * t) for t in L(-1, 1, 16)]
        stroke(h, P, .042 if beard else brow, .010, hair)
    n = h.at(0, cz - .135, .0); r = 1.5 if beard else 1; pn(H(.050 * r, .040 * r, .040 * r, 2, n), skin or bpy.data.materials['skin'], 24)
    z = cz - .33 - (.06 if beard else 0); T = L(0, 2 * pi, 96, endpoint=False)
    if mood == 'calm': stroke(h, [(.135 * t, z + .032 * t * t + smile*t) for t in L(-1, 1, 24)], .021, o + (.05 if beard else 0), ink)
    else:
        W, U, D, zz = {'shout': (.185, .085, .165, z - .005), 'panic': (.150, .075, .120, z - .020)}.get(mood, (.215, .030, .155, z + .040)); sp = lambda v, q: np.sign(v) * abs(v) ** q; ol = [(W * sp(cos(t), .85), (U if sin(t) > 0 else D) * sp(sin(t), .85)) for t in T]; patch(h, ol, 0, zz, .006, red, 12, .004, .02)
        patch(h, [(W * .62 * cos(t), .062 * sin(t)) for t in T], 0, zz - D + .066, .012, tongue, 8, .008, .02); up = U - .012; patch(h, [(x * .86, max(-.050, min(up, zv))) for x, zv in ol], 0, zz + (-.004 if mood == 'joy' else .004), .011, teeth, 8, .004, .02)
    if mood == 'panic': # 额角一滴汗
        c = h.at(.60, .30, .03); pn(H(.050, .040, .062, 2, c), drop, 20); tube([c + np.array([0, 0, .04]), c + np.array([-.006, -.01, .125])], .034, drop, taper=[1, .05])

def lan(mood):
    fur = mat('fur', '#f0e2c4', .85); hide = mat('hide', '#8a4a22', .42, 0, .35); dark = mat('dark', '#5b2c13', .5, 0, .2); skin = mat('skin', '#ffc79c', .46, 0, .12, sss=.10); glass = mat('glass', '#1d5a66', .05, .1, 1); steel = mat('steel', '#d9b36a', .24, 1); gum = mat('gum', '#1b2322', .55); olive = mat('olive', '#75813a', .72); olive2 = mat('olive2', '#5d682c', .75); hair = mat('hairs', '#5a3218', .45, 0, .3)
    h = H(1.0, 1.04, 1.0, 2.12, (0, 0, .02)); ol = [(x * (1 + .06 * z), z - .13) for x, z in outl(.735, .640, 2.5, 160)]
    # 皮飞行帽：挖出脸，里面一圈毛边
    out = pn(h, hide, 90); cut = prism(ol, -3, -.22, gum); w = out.modifiers.new('b', 'BOOLEAN'); w.object = cut; w.operation = 'DIFFERENCE'; w.solver = 'EXACT'; out = join(out); out.data.polygons.foreach_set('use_smooth', [True] * len(out.data.polygons)); bpy.data.objects.remove(cut, do_unlink=True); out.modifiers.new('n', 'WEIGHTED_NORMAL')
    R = np.random.RandomState(4); P = [h.at(x, z, .0) for x, z in ol]; tube(P, .062, fur, True)
    for i in range(0, 160, 2): p = P[i]; r = .058 + .020 * R.rand(); pn(H(r, r, r, 2, p + (R.rand(3) - .5) * .035), fur, 9)
    # 帽顶的缝线、两边耳罩、扣带
    for s in (-1, 1): tube([h.at(s * .40 * (1 - .25 * t), .62 + .30 * t, .006) for t in np.linspace(0, 1, 14)], .014, dark)
    for s in (-1, 1): lathe(rnd_prof(.300, -.12, .085, .06), (s * .955, -.03, -.13), (s, 0, 0), dark); lathe(rnd_prof(.190, .05, .125, .035), (s * .955, -.03, -.13), (s, 0, 0), hide); lathe(rnd_prof(.070, .10, .150, .02), (s * .955, -.03, -.13), (s, 0, 0), steel)
    # 推到额头上的风镜
    def on(x, z, off): return h.at(x, z, off)
    for s in (-1, 1): tube([h.l + np.array([s * sin(u) * 1.03, -cos(u) * 1.07, .66 - .10 * abs(sin(u)) ** 2]) * np.array([.86, .86, 1]) for u in np.linspace(.62, 1.9, 40)], .070, gum)
    tube([h.at(x, .665 + .02 * (1 - (x / .07) ** 2), .12) for x in np.linspace(-.07, .07, 9)], .034, steel)
    for s in (-1, 1): e = outl(.235, .165, 2.6, 72); patch(h, [(x * 1.20, z * 1.24) for x, z in e], s * .270, .650, .085, steel, 10, .03, .12); patch(h, e, s * .270, .650, .105, glass, 12, .055, .03); patch(h, outl(.060, .022, 2, 24), s * .270 - .10, .730, .160, mat('gl', '#ffffff', .2, emit='#ffffff', es=.9), 4, .003, .01)
    f = H(.80, .80, .84, 2.2, (0, -.115, -.12)); pn(f, skin, 70); face(f, mood)
    for x0, w, l, b in ((.30, .20, .17, .12), (.02, .22, .15, .14), (-.28, .18, .13, .10)): # 毛边底下露出来的一点刘海
        n = 26; T = np.linspace(0, 1, n); mid = [(x0 - b * t ** 1.5 * 1.3, .50 - l * t) for t in T]; wd = [w * .5 * (1 - t ** 2.4) + .004 for t in T]; o2 = [(x + k, z) for (x, z), k in zip(mid, wd)] + [(x - k, z) for (x, z), k in zip(mid[::-1], wd[::-1])]; cx, c2 = sum(a for a, _ in o2) / len(o2), sum(c for _, c in o2) / len(o2); patch(f, [(a - cx, c - c2) for a, c in o2], cx, c2, .012, hair, 8, .030, .03)
    # 橄榄绿围巾：绕两圈，一头被风吹起来
    for r, z, a, m in ((.70, -1.00, .20, olive), (.80, -1.19, .21, olive2)): tube([(r * cos(t), r * .82 * sin(t) + .02, z + .045 * sin(t * 2 + r * 9)) for t in np.linspace(0, 2 * pi, 80, endpoint=False)], a, m, True)
    Q = np.linspace(0, 1, 26); tube([(.62 + .78 * t, -.30 + .15 * t, -1.03 + .16 * sin(t * 5.2) + .10 * t) for t in Q], .15, olive, taper=[1 - .25 * t for t in Q]); pn(H(1.0, .66, .46, 2.6, (0, .16, -1.55)), hide, 50)

def zhou(mood):
    skin = mat('skin', '#e9a87c', .5, 0, .12, sss=.10); navy = mat('navy', '#1d3556', .8); navy2 = mat('navy2', '#2a4a74', .8); grey = mat('grey', '#cfd3d2', .7); knit = mat('knit', '#e9e2cf', .85); gold = mat('gold', '#d9b36a', .24, 1)
    f = H(.90, .92, .96, 2.15, (0, 0, -.08)); pn(f, skin, 80); face(f, mood, '#c2c6c5', True); L = np.linspace; R = np.random.RandomState(7)
    for s in (-1, 1): pn(H(.13, .10, .18, 2, (s * .90, .03, -.12)), skin, 24)
    # 毛线帽：一圈翻边，竖着的罗纹
    def cap(z0, z1, r0, r1, n, m, amp):
        v, q = [], []; K = 24
        for j in range(K + 1):
            u = j / K; a = z0 + (z1 - z0) * u
            for i in range(n * 8): t = 2 * pi * i / (n * 8); c = r0 + (r1 - r0) * u; k = c * (1 + amp * abs(sin(t * n / 2)) ** .6); v.append((k * 1.0 * cos(t), k * 1.02 * sin(t), a))
        for j in range(K): q += [(j * n * 8 + i, j * n * 8 + (i + 1) % (n * 8), (j + 1) * n * 8 + (i + 1) % (n * 8), (j + 1) * n * 8 + i) for i in range(n * 8)]
        o = obj('cap', v, q, m); w = o.modifiers.new('s', 'SOLIDIFY'); w.thickness = .05; return o
    v, q, n, K = [], [], 288, 30
    for j in range(K + 1):
        a = pi / 2 * j / K
        for i in range(n): t = 2 * pi * i / n; k = .955 * cos(a) ** .82 * (1 + .030 * abs(sin(t * 18)) ** .6 * cos(a)); v.append((k * cos(t), k * 1.02 * sin(t), .36 + .74 * sin(a)))
    for j in range(K): q += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    obj('dome', v, q, navy); cap(.27, .52, .965, .985, 40, navy2, .035); lathe(rnd_prof(.105, 0, .035, .015), (0, -1.02, .40), (0, -1, .06), gold)
    # 白胡子：一团一团的，嘴巴露在外面；上唇两撇
    for i in range(210):
        t = pi * (1.02 + .96 * R.rand()) ; rr = .50 + .46 * R.rand(); x, z = .86 * rr * cos(t), -.30 + .80 * rr * sin(t); x = np.clip(x, -.80, .80); z = max(z, -.84)
        if abs(x) < .26 and -.60 < z < -.28: continue
        r = .10 + .045 * R.rand(); pn(H(r, r, r * 1.15, 2, f.at(x, z, .02)), grey, 12)
    for s in (-1, 1): tube([f.at(s * (.03 + .30 * t), -.235 - .10 * t ** 1.6, .055) for t in L(0, 1, 16)], .070, grey, taper=[.8 + .4 * sin(pi * t) - .55 * t ** 3 for t in L(0, 1, 16)])
    for r, z in ((.66, -1.02), (.70, -1.16)): tube([(r * cos(t), r * .85 * sin(t) + .03, z) for t in L(0, 2 * pi, 80, endpoint=False)], .15, knit, True)
    pn(H(1.05, .68, .46, 2.6, (0, .16, -1.55)), navy, 50)

def lin(mood):  # 林姐（守破译机的报务员）：齐肩短发、圆眼镜、耳机
    skin = mat('skin', '#f6be94', .46, 0, .12, sss=.10); hair = mat('hairL', '#40241c', .58, 0, .05); hair2 = mat('hair2', '#2a1511', .6); gold = mat('gold', '#d9a441', .22, 1); gum = mat('gum', '#1b2322', .42, 0, .3); steel = mat('steel', '#d9b36a', .24, 1); green = mat('green', '#1f6b55', .75); white = mat('white', '#f3ecdc', .7); L = np.linspace
    f = H(.86, .86, .92, 2.2, (0, -.06, -.10)); pn(f, skin, 80); face(f, 'shout' if mood == 'alert' else mood, '#3a211c')
    # 头发：一个大壳挖出脸，刘海往一边梳，两边垂到下巴
    h = H(.98, .97, 1.02, 2.35, (0, .06, -.02)); tilt = lambda x: .17 * x - .10 * x * x
    A = [(.69 * np.sign(cos(t)) * abs(cos(t)) ** .72, .06 + .40 * sin(t) ** .72 + tilt(.69 * cos(t))) for t in L(0, pi, 90)]
    ol = A + [(-.69 + .03 * t, A[-1][1] - (A[-1][1] + 1.45) * t) for t in L(.03, 1, 40)] + [(.69 - .03 * t, A[0][1] - (A[0][1] + 1.45) * t) for t in L(1, .03, 40)]
    out = pn(h, hair, 90); cut = prism(ol, -3, -.10, gum); w = out.modifiers.new('b', 'BOOLEAN'); w.object = cut; w.operation = 'DIFFERENCE'; w.solver = 'EXACT'; out = join(out); out.data.polygons.foreach_set('use_smooth', [True] * len(out.data.polygons)); bpy.data.objects.remove(cut, do_unlink=True); out.modifiers.new('n', 'WEIGHTED_NORMAL')
    dn = lambda s1: [(s1 * (.69 - .03 * t), A[0 if s1 > 0 else -1][1] - 1.0 * t) for t in L(.03, 1, 20)]; tube([h.at(x, z, -.025) for x, z in dn(1)[::-1] + A + dn(-1) if abs(z) < .93], .058, hair)
    for x1, z1, r0 in ((-.80, .10, .013), (-.60, .30, .014), (-.36, .42, .014), (-.10, .50, .013), (.18, .54, .012), (.62, .48, .012)): tube([h.at(.44 + (x1 - .44) * t, .80 + .06 * sin(pi * min(1, t * 1.3)) * (x1 < 0) + (z1 - .80) * t ** 1.7, .002) for t in L(0, 1, 30)], r0, hair2, taper=[.25 + .75 * sin(pi * t) for t in L(0, 1, 30)]) # 从头缝往两边梳的发丝
    # 圆眼镜
    dx, cz = .315, .02
    for s in (-1, 1): tube([f.at(s * dx + .238 * cos(t), cz + .232 * sin(t), .085) for t in L(0, 2 * pi, 64, endpoint=False)], .024, gold, True); tube([f.at(s * (dx + .235), cz + .03, .085), f.at(s * .70, cz + .05, .05), f.at(s * .80, cz + .06, .04)], .020, gold)
    tube([f.at(x, cz + .05 + .035 * (1 - (x / .085) ** 2), .095) for x in L(-.085, .085, 10)], .022, gold)
    # 耳机：头梁、两个耳罩、话筒杆
    tube([(1.03 * cos(t), .04, -.10 + 1.155 * sin(t)) for t in L(.06, pi - .06, 60)], .055, gum)
    for s in (-1, 1): lathe(rnd_prof(.285, -.10, .10, .06), (s * .97, .0, -.10), (s, 0, 0), gum); lathe(rnd_prof(.185, .06, .145, .03), (s * .97, .0, -.10), (s, 0, 0), steel)
    m = [np.array(p) for p in ((-1.03, -.18, -.26), (-.98, -.62, -.46), (-.72, -.92, -.60), (-.40, -1.02, -.64))]; tube([(1 - t) ** 3 * m[0] + 3 * t * (1 - t) ** 2 * m[1] + 3 * t * t * (1 - t) * m[2] + t ** 3 * m[3] for t in L(0, 1, 30)], .030, gum); pn(H(.095, .070, .070, 2.4, m[3]), gum, 20)
    # 墨绿毛衣，白衬衫领
    pn(H(.36, .34, .40, 2.4, (0, .05, -1.05)), skin, 24); bd = H(1.02, .66, .50, 2.5, (0, .14, -1.56)); pn(bd, green, 60); tube([(.44 * cos(t), .40 * sin(t) + .05, -1.13 - .05 * sin(t) * -1) for t in L(0, 2 * pi, 60, endpoint=False)], .085, white, True)
    for s in (-1, 1): o2 = [(0, .16), (.34, .20), (.40, .04), (.17, -.20)]; q = []; [q.extend([(o2[i][0] + (o2[(i + 1) % 4][0] - o2[i][0]) * t, o2[i][1] + (o2[(i + 1) % 4][1] - o2[i][1]) * t) for t in L(0, 1, 10, endpoint=False)]) for i in range(4)]; c = np.mean(q, 0); q = [(s * (x - c[0]), z - c[1]) for x, z in q]; patch(bd, q if s > 0 else q[::-1], s * (c[0] + .02), .20 + c[1], .035, white, 10, .012, .05)

def stage():
    def area(p, t, size, e, col, gl=True): l = bpy.data.lights.new('a', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = e; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); o.visible_glossy = gl; C.objects.link(o)
    area((-3.2, -4.6, 3.6), (0, 0, 0), 2.4, 400, '#fff4e4'); area((3.4, -4.4, .2), (0, 0, -.1), 3.4, 235, '#ffeede', False); area((0, -2.6, 5.2), (0, 0, .7), 2.2, 120, '#e8f6ff'); area((3.2, 3.0, 2.4), (0, 0, .2), 1.6, 330, '#8fe4ea'); area((-3.4, 2.8, 1.8), (0, 0, .1), 1.4, 260, '#ffd7b0')
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#3a4644'); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    c = bpy.data.cameras.new('c'); c.lens = 85; o = bpy.data.objects.new('c', c); a = math.radians(-14); D = 5.95; o.location = (D * sin(a), -D * cos(a), 1.05); o.rotation_euler = (Vector((0, 0, -.065)) - o.location).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o); S.camera = o
def render(people, *, lens=85):
    """Use the same camera, facial lighting and transparent background for each cast."""
    global S, C
    out, names, px, spp = sys.argv[sys.argv.index('--') + 1:][:4]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    C = S.collection
    r = S.render
    r.engine = 'CYCLES'
    S.cycles.samples = int(spp)
    S.cycles.use_denoising = True
    r.resolution_x = r.resolution_y = int(px)
    r.film_transparent = True
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    S.cycles.device = 'CPU'
    if os.environ.get('JH_BAKE_CPU') != '1':
        pf = bpy.context.preferences.addons['cycles'].preferences
        pf.compute_device_type = 'METAL'
        pf.refresh_devices()
        for device in pf.devices:
            device.use = device.type == 'METAL'
            if device.use:
                S.cycles.device = 'GPU'
    try:
        S.view_settings.view_transform = 'Khronos PBR Neutral'
    except Exception:
        S.view_settings.view_transform = 'Standard'
    for name in names.split(','):
        for o in list(C.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        who, mood = name.split('-')
        people[who](mood)
        stage()
        S.camera.data.lens = lens
        r.filepath = os.path.join(out, name + '.png')
        bpy.ops.render.render(write_still=True)
        print('DONE', r.filepath, flush=True)


if __name__ == '__main__':
    render({'lan': lan, 'zhou': zhou, 'lin': lin})
