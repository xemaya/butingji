# 小野的头像：赛车头盔，面罩掀着。造型和灯光跟小机器人（../mate/bot.py）是一家的：圆润、亮面漆、大眼睛
# Blender -b -P partner.py -- 输出目录 表情,表情 边长 采样    表情：calm 平常  shout 喊  joy 笑
import bpy, sys, math, numpy as np
from mathutils import Vector
from math import pi, sin, cos
arg = sys.argv[sys.argv.index('--') + 1:]; OUT, MOODS, PX, SPP = arg[0], arg[1].split(','), int(arg[2]), int(arg[3])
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

def face(h, mood):
    ink = mat('ink', '#1a1210', .12, 0, 1); lite = mat('lite', '#ffffff', .3, emit='#ffffff', es=1.2); hair = mat('hair', '#2a1a14', .45, 0, .3); red = mat('red', '#8e1f1a', .5); tongue = mat('tongue', '#e8705f', .4); teeth = mat('teeth', '#fffaf0', .25, 0, .4); cheek = mat('cheek', '#f08a66', .6); L = np.linspace; o = .010; dx, cz = .290, .045
    for s in (-1, 1): patch(h, outl(.105, .062, 2, 48), s * .47, cz - .235, .002, cheek, 8, .004, .02)
    if mood == 'joy':
        for s in (-1, 1): stroke(h, [(s * dx + .150 * t, cz - .045 + .135 * (1 - t * t)) for t in L(-1, 1, 28)], .040, o, ink)
    else:
        k = 1.24 if mood == 'shout' else 1.14
        for s in (-1, 1):
            patch(h, outl(.112 * k, .165 * k, 2.4, 72), s * dx, cz, o, ink, 10, .018, .02); patch(h, outl(.040, .046, 2, 32), s * dx - .038, cz + .070 * k, o + .020, lite, 5, .004, .01); patch(h, outl(.019, .021, 2, 24), s * dx + .040, cz - .072 * k, o + .018, lite, 4, .003, .01)
    # 眉毛：平常一边挑起来，喊的时候往中间压
    for s in (-1, 1):
        if mood == 'shout': P = [(s * (dx + .005 + .155 * t), cz + .262 + .066 * t - .015 * t * t) for t in L(-1, 1, 16)]
        elif mood == 'joy': P = [(s * (dx + .15 * t), cz + .27 - .035 * t * t) for t in L(-1, 1, 16)]
        else: P = [(s * (dx + .15 * t), cz + (.285 if s > 0 else .255) + (.030 if s > 0 else -.012) * t - .040 * t * t) for t in L(-1, 1, 16)]
        stroke(h, P, .031, .010, hair)
    n = h.at(0, cz - .135, .0); pn(H(.050, .040, .040, 2, n), bpy.data.materials['skin'], 24)
    z = cz - .33
    if mood == 'calm': stroke(h, [(.020 + .135 * t, z + .030 * t * t + .030 * t) for t in L(-1, 1, 24)], .021, o, ink)
    else:
        if mood == 'shout': W, U, D, zz = .185, .085, .165, z - .005
        else: W, U, D, zz = .215, .030, .155, z + .040
        T = L(0, 2 * pi, 96, endpoint=False); sp = lambda v, q: np.sign(v) * abs(v) ** q; ol = [(W * sp(cos(t), .85), (U if sin(t) > 0 else D) * sp(sin(t), .85)) for t in T]; patch(h, ol, 0, zz, .006, red, 12, .004, .02)
        patch(h, [(W * .62 * cos(t), .062 * sin(t)) for t in T], 0, zz - D + .066, .012, tongue, 8, .008, .02); up = U - .012; patch(h, [(x * .86, max(-.050, min(up, zv))) for x, zv in ol], 0, zz + .004 if mood == 'shout' else zz - .004, .011, teeth, 8, .004, .02)
    # 头盔底下露出来的刘海：几绺宽的，往一边扫
    for x0, w, l, b in ((.40, .13, .16, .10), (.20, .17, .20, .10), (-.05, .19, .235, .12), (-.30, .19, .22, .13), (-.52, .15, .18, .10)):
        n = 26; T = L(0, 1, n); mid = [(x0 - b * t ** 1.5 * 1.3, .58 - l * t) for t in T]; wd = [w * .5 * (1 - t ** 2.4) + .004 for t in T]; ol = [(x + k, z) for (x, z), k in zip(mid, wd)] + [(x - k, z) for (x, z), k in zip(mid[::-1], wd[::-1])]
        cx, cz2 = sum(a for a, _ in ol) / len(ol), sum(c for _, c in ol) / len(ol); patch(h, [(a - cx, c - cz2) for a, c in ol], cx, cz2, .012, hair, 8, .030, .03)

def build(mood):
    paint = mat('paint', '#e2582c', .28, 0, .8); cream = mat('cream', '#f1eee2', .30, 0, .7); teal = mat('teal', '#1f6f73', .34, 0, .5); gum = mat('gum', '#1b2322', .55); skin = mat('skin', '#ffcaa3', .46, 0, .12, sss=.10); lens = mat('lens', '#123440', .06, 0, 1); steel = mat('steel', '#c9d0d0', .22, 1); suit = mat('suit', '#1f6f73', .62)
    h = H(1.0, 1.06, 1.0, 2.16, (0, 0, 0)); ol = [(x * (1 + .10 * z), z - .10) for x, z in outl(.745, .600, 2.7, 160)]
    # 头盔：挖出脸的口子，里面一层黑衬
    out = pn(h, paint, 90); cut = prism(ol, -3, -.25, gum); w = out.modifiers.new('b', 'BOOLEAN'); w.object = cut; w.operation = 'DIFFERENCE'; w.solver = 'EXACT'; out = join(out); out.data.polygons.foreach_set('use_smooth', [True] * len(out.data.polygons)); inn = H(.955, 1.0, .95, 2.16, (0, 0, 0)); a = pn(inn, gum, 70); w = a.modifiers.new('b', 'BOOLEAN'); w.object = cut; w.operation = 'DIFFERENCE'; w.solver = 'EXACT'; a = join(a); bpy.data.objects.remove(cut, do_unlink=True)
    for q in (out, a):
        w = q.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = False
    tube([h.at(x, z, -.006) for x, z in ol], .044, gum, True)  # 口子边上的胶条
    # 一道米白的宽条从额头翻到后脑，两边细青线；下巴两个进气孔
    def band(w0, w1, off, m):
        v, f = [], []; n = 120
        for i in range(n + 1):
            t = .62 + 2.35 * i / n
            for j in range(9): x = w0 + (w1 - w0) * j / 8; s = ((1 - abs(x / h.a) ** h.p) / (abs(cos(t) / h.b) ** h.p + abs(sin(t) / h.c) ** h.p)) ** (1 / h.p) + off * (1 - abs(j / 4 - 1) ** 6) - .003; v.append(h.l + np.array([x, -s * cos(t), s * sin(t)]))
        for i in range(n): f += [(i * 9 + j, i * 9 + j + 1, i * 9 + j + 10, i * 9 + j + 9) for j in range(8)]
        return obj('band', v, f, m)
    band(-.215, .215, .012, cream); band(-.290, -.245, .012, teal); band(.245, .290, .012, teal)
    for s in (-1, 1): patch(h, outl(.115, .030, 2.4, 48), s * .20, -.800, .004, gum, 6, .002, .02)
    # 掀起来的面罩：贴着额头上方的一片深色弧面，两边各一个转轴
    shell_cap(h, .018, 1.40, .63, .96, lens, thick=.030); shell_cap(h, .016, 1.42, .600, .642, gum, nz=6, thick=.040); shell_cap(h, .016, 1.42, .945, .975, cream, nz=6, thick=.036)
    for s in (-1, 1): lathe(rnd_prof(.205, -.10, .085, .045), (s * .975, -.02, .20), (s, 0, 0), teal); lathe(rnd_prof(.095, .05, .115, .025), (s * .975, -.02, .20), (s, 0, 0), cream)
    f = H(.80, .80, .84, 2.25, (0, -.115, -.10)); pn(f, skin, 70); face(f, mood)
    # 领口：连体服的立领
    pn(H(.98, .66, .46, 2.6, (0, .16, -1.40)), suit, 50); lathe(rnd_prof(.56, -.12, .16, .07), (0, .06, -1.02), (0, -.05, 1), suit); lathe(rnd_prof(.585, .02, .075, .025), (0, .06, -1.02), (0, -.05, 1), cream)

def stage():
    def area(p, t, size, e, col, gl=True): l = bpy.data.lights.new('a', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = e; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); o.visible_glossy = gl; C.objects.link(o)
    area((-3.2, -4.6, 3.6), (0, 0, 0), 2.4, 400, '#fff4e4'); area((3.4, -4.4, .2), (0, 0, -.1), 3.4, 235, '#ffeede', False); area((0, -2.6, 5.2), (0, 0, .7), 2.2, 120, '#e8f6ff'); area((3.2, 3.0, 2.4), (0, 0, .2), 1.6, 330, '#8fe4ea'); area((-3.4, 2.8, 1.8), (0, 0, .1), 1.4, 260, '#ffd7b0')
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#3a4644'); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    c = bpy.data.cameras.new('c'); c.lens = 85; o = bpy.data.objects.new('c', c); a = math.radians(-14); D = 5.95; o.location = (D * sin(a), -D * cos(a), 1.05); o.rotation_euler = (Vector((0, 0, -.065)) - o.location).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o); S.camera = o
r = S.render; r.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; r.resolution_x = r.resolution_y = PX; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'METAL'; pf.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pf.devices]; S.cycles.device = 'GPU'
try: S.view_settings.view_transform = 'Khronos PBR Neutral'
except Exception: S.view_settings.view_transform = 'Standard'
for md in MOODS:
    for o in list(C.objects): bpy.data.objects.remove(o, do_unlink=True)
    build(md); stage(); r.filepath = f'{OUT}/ye-{md}.png'; bpy.ops.render.render(write_still=True); print('DONE', r.filepath)
