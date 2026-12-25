import bpy, sys, math, numpy as np
from mathutils import Vector
from math import pi, sin, cos
arg = sys.argv[sys.argv.index('--') + 1:]; KIND, MOODS, RX, RY, SPP, OUT = arg[0], arg[1].split(','), int(arg[2]), int(arg[3]), int(arg[4]), arg[5]; CLOSE = len(arg) > 6 and arg[6] == 'close'; AZ = float(arg[7]) if len(arg) > 7 else -20
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection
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
def hoop(h, z0, z1, off, m, n=160):  # 绕身一圈的带子
    v, f = [], []; zs = np.linspace(z0, z1, 9)
    for j, z in enumerate(zs):
        e = off * (1 - abs(j / 8 * 2 - 1) ** 6) - .004
        for i in range(n):
            t = 2 * pi * i / n; s = ((1 - abs(z / h.c) ** h.p) / (abs(cos(t) / h.a) ** h.p + abs(sin(t) / h.b) ** h.p)) ** (1 / h.p) + e; v.append(h.l + np.array([s * cos(t), s * sin(t), z]))
    for j in range(8): f += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    return obj('hoop', v, f, m)
def strap(h, w, off, m, t0, t1, n=120):  # 从额头翻过头顶的带子
    v, f = [], []
    for j in range(9):
        x = w * (j / 4 - 1); e = off * (1 - abs(j / 4 - 1) ** 6) - .004
        for i in range(n):
            t = t0 + (t1 - t0) * i / (n - 1); s = ((1 - abs(x / h.a) ** h.p) / (abs(cos(t) / h.b) ** h.p + abs(sin(t) / h.c) ** h.p)) ** (1 / h.p) + e; v.append(h.l + np.array([x, -s * cos(t), s * sin(t)]))
    for j in range(8): f += [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for i in range(n - 1)]
    return obj('strap', v, f, m)
GLOW = {'calm': '#74e4f2', 'alert': '#ffc24a', 'panic': '#ff4b2b', 'joy': '#c9f26a'}
def eyes(h, mood, cz, dx, m, k=1, mouth=True, off=.012):
    L = np.linspace
    for s in (-1, 1):
        if mood == 'calm': patch(h, outl(.115 * k, .175 * k, 2.5, 64), s * dx, cz, off, m, 8, .012, .01)
        elif mood == 'alert': patch(h, outl(.150 * k, .195 * k, 2.2, 64), s * dx, cz + .01, off, m, 8, .012, .01); stroke(h, [(s * (dx + t * .15 * k), cz + (.300 - .035 * t) * k) for t in L(-1, 1, 12)], .022 * k, off, m)
        elif mood == 'joy': stroke(h, [(s * dx + .17 * k * t, cz - .06 * k + .15 * k * (1 - t * t)) for t in L(-1, 1, 24)], .040 * k, off, m)
        else: stroke(h, [(s * (dx + .12 * k), cz + .15 * k), (s * (dx - .10 * k), cz), (s * (dx + .12 * k), cz - .15 * k)], .038 * k, off, m)
    if not mouth: return
    z = cz - .29 * k
    if mood == 'calm': stroke(h, [(.075 * k * t, z + .028 * k * t * t) for t in L(-1, 1, 16)], .018 * k, off, m)
    elif mood == 'alert': patch(h, outl(.045 * k, .045 * k, 2, 40), 0, z, off, m, 6, .005, .01)
    elif mood == 'joy': patch(h, [(.13 * k * cos(t), (.03 if sin(t) > 0 else .10) * k * sin(t)) for t in L(0, 2 * pi, 64, endpoint=False)], 0, z + .03 * k, off, m, 8, .005, .01)
    else: stroke(h, [(.14 * k * t, z + .03 * k * sin(t * 9)) for t in L(-1, 1, 40)], .020 * k, off, m)
def mitt(p, s, m, cuff, up=0, out=.25):
    p = np.array(p, float); d = np.array([s * out, -.16, -1 if not up else 1.0]); d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0]); u /= np.linalg.norm(u); u = u if u[0] * s < 0 else -u
    def cap(a, b, r):
        a, b = np.array(a), np.array(b); tube([a + (b - a) * t for t in np.linspace(0, 1, 8)], r, m); ball(a, r, m); ball(b, r, m)
    pn(H(.150, .120, .150, 2.4, p + d * .08), m, 32); f = np.array([0, -1, 0])
    for k in (-1, 0, 1): a = p + d * .15 + u * k * .092; cap(a, a + d * (.105 if k else .125) + f * .045, .052)
    cap(p + d * .05 + u * .12 + f * .03, p + d * .15 + u * .205 + f * .07, .050); lathe(rnd_prof(.130, -.055, .055, .030), p - d * .085, d, cuff, 64)
def build(kind, mood):
    dark = mat('dark', '#0b1214', .05, 0, 1); gum = mat('gum', '#1d2526', .55); steel = mat('steel', '#c9d0d0', .22, 1); eye = mat('eye', '#000000', .4, emit=GLOW[mood], es=3.0); lamp = mat('lamp', '#fff3d8', .3, emit='#fff0cf', es=7)
    if kind == 'A':  # 额头探灯
        shell = mat('shell', '#f1eee2', .30, 0, .7, sss=.08); acc = mat('acc', '#2f9f8f', .34, 0, .5); cl = mat('cl', '#2f9f8f', .62)
        h = H(1.02, .88, .82, 2.75, (0, 0, 2.02)); b = H(.60, .50, .60, 2.35, (0, .03, .80)); pn(h, shell); pn(b, cl); hoop(b, .30, .41, .020, shell); hoop(b, -.40, -.375, .004, gum)
        lathe(rnd_prof(.30, -.10, .16, .05), (0, .02, 1.28), (0, 0, 1), gum); ol = outl(.77, .47, 3.0); patch(h, ol, 0, -.10, .012, dark, 26, .03); tube([h.at(x, z - .10, .004) for x, z in ol], .030, shell, True); f = H(h.a, h.b, h.c, h.p, h.l); f.off = .04; eyes(h, mood, -.05, .33, eye, 1.08, off=.047)
        strap(h, .085, .026, acc, .95, 2.75); n = h.nrm(0, .60); q = h.at(0, .60, .015); lathe(rnd_prof(.235, -.05, .15, .045), q, n, acc); lathe(rnd_prof(.19, .10, .185, .03), q, n, steel); lathe([(0, .215), (.05, .213), (.10, .205), (.145, .190), (.16, .175)][::-1], q, n, lamp)
        for s in (-1, 1): lathe(rnd_prof(.25, -.10, .10, .05), (s * 1.00, .02, 1.98), (s, 0, 0), acc); lathe(rnd_prof(.15, .06, .135, .03), (s * 1.00, .02, 1.98), (s, 0, 0), shell); pn(H(.21, .29, .13, 2.4, (s * .25, -.04, .12)), gum, 32)
        up = mood in ('joy', 'panic'); mitt((-.90, -.10, 1.22 if up else .78), -1, shell, acc, up); mitt((.90, -.10, .78 if mood != 'alert' else 1.18), 1, shell, acc, mood == 'alert')
        stroke(b, [(-.26, .10), (-.12, .10), (-.06, .22), (.03, -.04), (.09, .10), (.26, .10)], .020, .010, eye)
    elif kind == 'B':  # 头就是一盏无影灯，单眼
        shell = mat('shell', '#ee6a45', .30, 0, .7); cream = mat('cream', '#f1eee2', .32, 0, .6); d = np.array([0, -1, .06]); d /= np.linalg.norm(d); c = np.array([0, 0, 2.05]); lathe(rnd_prof(.98, -.36, .34, .20), c, d, shell); lathe(rnd_prof(.60, -.62, -.30, .16), c, d, cream); lathe([(.99, .02), (1.025, .05), (1.035, .10), (1.025, .15), (.99, .18)], c, d, cream)
        lathe([(.92, .30), (.90, .36), (.62, .375), (.60, .35)], c, d, cream); k = H(.64, .30, .64, 2, c + d * .22); pn(k, dark, 60); u = np.array([1, 0, 0]); w = np.cross(u, d) * -1
        for i in range(10): t = 2 * pi * (i + .5) / 10; lathe([(0, .055), (.045, .05), (.075, .03), (.082, 0)][::-1], c + d * .365 + (u * cos(t) + w * sin(t)) * .765, d, lamp, 40)
        o = .012; T = np.linspace(0, 2 * pi, 96, endpoint=False)
        if mood == 'joy': stroke(k, [(.32 * t, -.10 + .27 * (1 - t * t)) for t in np.linspace(-1, 1, 30)], .066, o, eye)
        else:
            R, lid = {'calm': (.335, .27), 'alert': (.37, .37), 'panic': (.25, .25)}[mood]; patch(k, [(R * cos(t), min(R * sin(t), lid - .10 * (R * cos(t)) ** 2)) for t in T], 0, -.02, o, eye, 10, .02, .01)
            q = {'calm': .135, 'alert': .15, 'panic': .07}[mood]; patch(k, outl(q, q, 2, 48), 0, -.03, o + .022, dark, 6, .012, .01); patch(k, outl(.042, .042, 2, 32), -.075 * q / .135, .035, o + .042, eye, 5, .004, .01)
        b = H(.56, .48, .56, 2.6, (0, .05, .72)); pn(b, shell); hoop(b, -.07, .09, .020, cream); lathe(rnd_prof(.13, -.22, .22, .04), (0, .08, 1.20), (0, 0, 1), gum); pn(H(.36, .36, .24, 2, (0, .04, .18)), gum, 40)
        for s in (-1, 1): mitt((s * .86, -.10, .80 if not (mood == 'joy') else 1.15), s, cream, shell, mood == 'joy'); lathe(rnd_prof(.13, -.05, .08, .03), (s * .55, .05, .86), (s, 0, 0), cream, 48)
    else:  # 头顶急救警灯，一体蛋形
        cream = mat('cream', '#ef6b3a', .30, 0, .7); shell = mat('shell', '#f3f0e6', .30, 0, .7, sss=.08); h = H(.98, .86, 1.12, 2.45, (0, 0, 1.42)); pn(h, shell, 90); ol = outl(.70, .45, 2.8); patch(h, outl(.80, .55, 2.8), 0, .20, .010, cream, 24, .015); patch(h, ol, 0, .20, .030, dark, 24, .03); eyes(h, mood, .25, .30, eye, 1.02, off=.064)
        hoop(h, -1.118, -.34, .012, cream); hoop(h, -.335, -.315, .003, gum); hoop(h, -.20, -.155, .010, cream); lathe(rnd_prof(.36, -.06, .07, .035), (0, .02, 2.53), (0, 0, 1), gum); dome = mat('dome', GLOW[mood], .12, 0, .8, emit=GLOW[mood], es=1.6); lathe([(.31, .05), (.312, .20)] + [(.31 * cos(t), .20 + .27 * sin(t)) for t in np.linspace(.05, pi / 2, 16)], (0, .02, 2.53), (0, 0, 1), dome); lathe([(.30, .11), (.312, .125), (.30, .14)], (0, .02, 2.53), (0, 0, 1), gum)
        for s in (-1, 1): up = mood in ('joy', 'panic') or (mood == 'alert' and s > 0); mitt((s * 1.17, -.12, 1.62 if up else 1.02), s, shell, cream, up, .35); pn(H(.25, .33, .15, 2.4, (s * .34, -.06, .15)), gum, 32); lathe(rnd_prof(.17, -.12, .12, .04), (s * .34, 0, .34), (0, 0, 1), gum, 48)
def claw(p, s, up, m, cuff, gum, sh):  # 两瓣圆头夹子，软管手臂
    p = np.array(p, float); d = np.array([s * .22, -.22, 1.0 if up else -1]); d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0]); u /= np.linalg.norm(u); a = np.array(sh, float); c1 = a + np.array([s * .22, 0, 0]); c2 = p - d * .26
    tube([a * (1 - t) ** 3 + 3 * c1 * t * (1 - t) ** 2 + 3 * c2 * t * t * (1 - t) + p * t ** 3 for t in np.linspace(0, 1, 28)], .058, gum); lathe(rnd_prof(.128, -.075, .075, .045), p, d, cuff, 64); lathe(rnd_prof(.075, .06, .125, .02), p, d, gum, 48)
    for k in (-1, 1):
        q = [p + d * (.115 + .27 * t) + u * k * (.030 + .125 * sin(pi * (.06 + .80 * t))) for t in np.linspace(0, 1, 20)]; tube(q, .052, m, taper=list(np.linspace(1.05, .92, 20))); ball(q[0], .054, m); ball(q[-1], .048, m)
def wheel(z, R, w, tyre, hub, cap):
    pr = [(R * .56, -w / 2)] + [(R * .56 + R * .44 * (1 - abs(cos(t)) ** 3.2) ** (1 / 3.2), -w / 2 * cos(t)) for t in np.linspace(.02, pi - .02, 28)] + [(R * .56, w / 2)]; lathe(pr, (0, 0, z), (1, 0, 0), tyre, 128)
    for x in (-w * .22, 0, w * .22): lathe([(R * 1.004, x - .012), (R * 1.012, x - .006), (R * 1.012, x + .006), (R * 1.004, x + .012)], (0, 0, z), (1, 0, 0), cap, 128)
    for s in (-1, 1): lathe(rnd_prof(R * .60, w * .30, w * .47, .03), (0, 0, z), (s, 0, 0), hub, 80); lathe(rnd_prof(R * .24, w * .45, w * .56, .02), (0, 0, z), (s, 0, 0), cap, 48)
def turn():
    if AZ == -20: return
    from mathutils import Matrix
    bpy.context.view_layer.update(); R = Matrix.Translation((0, 0, 1.25)) @ Matrix.Rotation(math.radians(-68), 4, 'X') @ Matrix.Translation((0, 0, -1.1)) if AZ == 999 else Matrix.Rotation(math.radians(-AZ), 4, 'Z')
    for o in C.objects: o.matrix_world = R @ o.matrix_world
ZB = 1.215  # 身体中心高，底边离地约一成
def casters(gum, tyre, hub):  # 四个小轮，收在身体底下
    pn(H(.47, .42, .085, 2.8, (0, 0, .175)), gum, 40)
    for x in (-.31, .31):
        for y in (-.27, .27): lathe(rnd_prof(.105, -.055, .055, .035), (x, y, .105), (1, 0, 0), tyre, 48); lathe(rnd_prof(.050, -.062, .062, .012), (x, y, .105), (1, 0, 0), hub, 32)
def buildD(mood):
    dark = mat('dark', '#0b1214', .05, 0, 1); gum = mat('gum', '#263231', .5); tyre = mat('tyre', '#1b2322', .62); eye = mat('eye', '#000000', .4, emit=GLOW[mood], es=3.0); shell = mat('shell', '#f1eee2', .30, 0, .7, sss=.08); acc = mat('acc', '#2f9f8f', .36, 0, .5)
    h = H(.98, .86, 1.10, 2.45, (0, 0, ZB)); pn(h, shell, 90); patch(h, outl(.80, .55, 2.8), 0, .20, .010, acc, 24, .015); patch(h, outl(.70, .45, 2.8), 0, .20, .030, dark, 24, .03); eyes(h, mood, .25, .30, eye, 1.02, off=.064)
    hoop(h, -1.098, -.40, .012, acc); hoop(h, -.395, -.378, .003, gum)
    stroke(h, [(x, -.63 + z) for x, z in [(-.30, 0), (-.13, 0), (-.06, .12), (.035, -.14), (.10, 0), (.30, 0)]], .021, .010, eye)
    casters(gum, tyre, acc)
    for s in (-1, 1):
        up = mood in ('joy', 'panic') or (mood == 'alert' and s > 0); lathe(rnd_prof(.20, -.06, .075, .045), (s * .955, 0, ZB - .16), (s, 0, 0), acc); claw((s * 1.30, -.14, ZB + .24 if up else ZB - .54), s, up, shell, acc, gum, (s * .98, 0, ZB - .16))
    lathe(rnd_prof(.24, -.05, .05, .03), (0, .84, ZB + .18), (0, 1, .02), acc); lathe(rnd_prof(.15, .02, .07, .02), (0, .84, ZB + .18), (0, 1, .02), gum)

def stage():
    fl = mat('floor', '#17211f', .75); L = 14; n = 40; pr = [(-9, 0), (3, 0)] + [(3 + 2.5 * sin(t), 2.5 - 2.5 * cos(t)) for t in np.linspace(0, pi / 2, n)] + [(5.5, 14)]; v = [(x, y, z) for x in (-L, L) for y, z in pr]; k = len(pr); obj('floor', v, [(i, k + i, k + i + 1, i + 1) for i in range(k - 1)], fl)
    def area(p, t, size, e, col): l = bpy.data.lights.new('a', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = e; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o)
    area((-3.4, -4.6, 5.4), (0, 0, 1.5), 2.6, 420, '#fff4e4'); area((3.8, -3.6, 2.6), (0, 0, 1.4), 3.2, 90, '#cfe9ea'); C.objects[-1].visible_glossy = False; area((3.4, 3.2, 3.8), (0, 0, 1.7), 1.6, 330, '#8fe4ea'); area((-3.6, 3.0, 3.0), (0, 0, 1.6), 1.4, 260, '#bfe9e4'); area((0, .2, 7.5), (0, 0, 0), 2.2, 260, '#eef8f6')
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#2a3a38'); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    c = bpy.data.cameras.new('c'); c.lens = 85; o = bpy.data.objects.new('c', c); a = math.radians(-20 if AZ == -20 else 0); D, z, tz = ((8.4, 1.75, 1.42) if CLOSE else (9.4, 1.65, 1.10)) if KIND == 'D' else (8.4, 2.25, 1.93) if CLOSE else (10.8, 1.95, 1.42); o.location = (D * sin(a), -D * cos(a), z); o.rotation_euler = (Vector((0, 0, tz)) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o); S.camera = o
r = S.render; r.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; r.resolution_x, r.resolution_y = RX, RY; r.image_settings.file_format = 'PNG'
pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'METAL'; pf.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pf.devices]; S.cycles.device = 'GPU'
try: S.view_settings.view_transform = 'Khronos PBR Neutral'
except Exception: S.view_settings.view_transform = 'Standard'
for md in MOODS:
    for o in list(C.objects): bpy.data.objects.remove(o, do_unlink=True)
    (buildD(md) if KIND == 'D' else build(KIND, md)); turn(); stage(); r.filepath = f'{OUT}/{KIND}_{md}{"_c" if CLOSE else ""}{"" if AZ == -20 else "_%d" % AZ}.png'; bpy.ops.render.render(write_still=True); print('DONE', r.filepath)
