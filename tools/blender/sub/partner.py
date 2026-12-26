# 老周的头像：五十来岁，灰短发，胡茬，藏蓝连体服，额头上勒着头灯。造型和灯光跟小机器人（../mate/bot.py）、小野（../v8/partner.py）是一家的
# Blender -b -P partner.py -- 输出目录 表情,表情 边长 采样    表情：calm 平常  alert 提醒  panic 喊  joy 笑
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

def stubble():  # 胡茬：肤色里掺灰点子，越靠边越淡
    m = mat('stub', '#8b7f78', .62); t = m.node_tree; n, l = t.nodes, t.links; b = n['Principled BSDF']; no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 58; no.inputs['Detail'].default_value = 1.5; r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .40; r.color_ramp.elements[1].position = .62
    r.color_ramp.elements[0].color = hexc('#cb966f'); r.color_ramp.elements[1].color = hexc('#94857a'); c = n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'], no.inputs['Vector']); l.new(no.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color']); return m
def face(h, mood):
    ink = mat('ink', '#1a1210', .12, 0, 1); lite = mat('lite', '#ffffff', .3, emit='#ffffff', es=1.2); brow = mat('brow', '#8d8f8c', .55, 0, .1); red = mat('red', '#7e1d19', .5); tongue = mat('tongue', '#d9685a', .4); teeth = mat('teeth', '#fbf3e4', .25, 0, .4); line = mat('line', '#b9794f', .6); L = np.linspace; o = .010; dx, cz = .300, .020
    st = stubble(); T = L(0, 2 * pi, 120, endpoint=False)
    # 胡茬盖住腮帮和下巴，嘴上一道
    top = lambda x: -.255 - .085 * math.exp(-((abs(x) - .34) / .16) ** 2) + .10 * max(0, abs(x) - .40) / .26; X = L(-.66, .66, 80)
    bot = lambda x: -.80 + .47 * abs(x / .66) ** 2.8; q = [(x, top(x)) for x in X] + [(x, bot(x)) for x in X[::-1][1:-1]]; patch(h, [(x, z + .50) for x, z in q][::-1], 0, cz - .50, .003, st, 16, .002, .03)
    if mood == 'joy':
        for s in (-1, 1): stroke(h, [(s * dx + .130 * t, cz - .040 + .115 * (1 - t * t)) for t in L(-1, 1, 28)], .036, o, ink)
    else:
        k = 1.22 if mood == 'panic' else 1.08 if mood == 'alert' else .98; sq = .86 if mood == 'calm' else 1
        for s in (-1, 1):
            patch(h, outl(.108 * k, .150 * k * sq, 2.4, 72), s * dx, cz, o, ink, 10, .018, .02); patch(h, outl(.038, .043, 2, 32), s * dx - .036, cz + .062 * k * sq, o + .020, lite, 5, .004, .01); patch(h, outl(.018, .020, 2, 24), s * dx + .038, cz - .062 * k * sq, o + .018, lite, 4, .003, .01)
    # 眼角的皱纹、眼袋
    for s in (-1, 1):
        for a, b in ((.030, .075), (-.045, -.055)): stroke(h, [(s * (dx + .175 + .085 * t), cz + a + (b - a) * t) for t in L(0, 1, 8)], .009, .002, line)
        if mood != 'joy': stroke(h, [(s * dx + .105 * t, cz - .205 - .030 * (1 - t * t)) for t in L(-1, 1, 16)], .010, .002, line)
    for s in (-1, 1):
        if mood == 'panic': P = [(s * (dx + .010 + .160 * t), cz + .245 + .078 * t - .015 * t * t) for t in L(-1, 1, 16)]
        elif mood == 'alert': P = [(s * (dx + .155 * t), cz + .275 + .012 * t - .045 * t * t) for t in L(-1, 1, 16)]
        elif mood == 'joy': P = [(s * (dx + .155 * t), cz + .245 - .045 * t * t) for t in L(-1, 1, 16)]
        else: P = [(s * (dx + .155 * t), cz + .205 - .012 * t - .034 * t * t) for t in L(-1, 1, 16)]
        stroke(h, P, .042, .012, brow)
    n = h.at(0, cz - .150, .035); pn(H(.098, .085, .080, 2.1, n), bpy.data.materials['skin'], 30)
    z = cz - .40
    if mood == 'calm': stroke(h, [(.150 * t, z + .022 * t * t + .012 * t) for t in L(-1, 1, 24)], .021, o + .004, ink)
    else:
        if mood == 'panic': W, U, D, zz = .190, .080, .155, z - .005
        elif mood == 'alert': W, U, D, zz = .120, .045, .075, z - .010
        else: W, U, D, zz = .225, .028, .150, z + .045
        sp = lambda v, q: np.sign(v) * abs(v) ** q; ol = [(W * sp(cos(t), .85), (U if sin(t) > 0 else D) * sp(sin(t), .85)) for t in T]; patch(h, ol, 0, zz, .010, red, 12, .004, .02)
        if mood != 'alert': patch(h, [(W * .62 * cos(t), .058 * sin(t)) for t in T], 0, zz - D + .062, .016, tongue, 8, .008, .02)
        up = U - .012; lo = -.018 if mood == 'alert' else -.046; patch(h, [(x * .86, max(lo, min(up, zv))) for x, zv in ol], 0, zz, .015, teeth, 8, .004, .02)
    if mood == 'panic':  # 汗
        sw = mat('sw', '#9fe0ee', .08, 0, 1); q = h.at(.60, .26, .02); pn(H(.040, .026, .058, 2, q), sw, 20); ball(q + np.array([0, 0, .055]), .020, sw)

def build(mood):
    skin = mat('skin', '#e6a87c', .48, 0, .10, sss=.10); hair = mat('hair', '#858a88', .78); hn = hair.node_tree; ht = hn.nodes.new('ShaderNodeTexNoise'); ht.inputs['Scale'].default_value = 42; hb = hn.nodes.new('ShaderNodeBump'); hb.inputs['Strength'].default_value = .55; hb.inputs['Distance'].default_value = .05; hn.links.new(ht.outputs['Fac'], hb.inputs['Height']); hn.links.new(hb.outputs['Normal'], hn.nodes['Principled BSDF'].inputs['Normal']); navy = mat('navy', '#22395c', .66); cream = mat('cream', '#f1eee2', .30, 0, .7); teal = mat('teal', '#1f6f73', .34, 0, .5); gum = mat('gum', '#1b2322', .55); org = mat('org', '#e2582c', .5); steel = mat('steel', '#c9d0d0', .22, 1); bulb = mat('bulb', '#fff3cf', .2, 0, 1, emit='#fff0c4', es=2.6)
    f = H(.86, .84, .96, 2.35, (0, -.02, 0)); pn(f, skin, 80)
    # 灰短发：比头大一圈，从前面挖出脸，鬓角留到耳朵前
    h2 = H(.905, .90, 1.005, 2.35, (0, .015, .010)); a = pn(h2, hair, 80); ol = [(x, z) for x, z in ((.80 * np.sign(cos(t)) * abs(cos(t)) ** .62, (.60 if sin(t) > 0 else 1.5) * np.sign(sin(t)) * abs(sin(t)) ** .62 - .02) for t in np.linspace(0, 2 * pi, 160, endpoint=False))]
    cut = prism(ol, -3, -.05, hair); w = a.modifiers.new('b', 'BOOLEAN'); w.object = cut; w.operation = 'DIFFERENCE'; w.solver = 'EXACT'; a = join(a); cut2 = prism([(-2, -2), (2, -2), (2, -.38), (-2, -.38)], -3, 3, hair); w = a.modifiers.new('b', 'BOOLEAN'); w.object = cut2; w.operation = 'DIFFERENCE'; w.solver = 'EXACT'; a = join(a); a.data.polygons.foreach_set('use_smooth', [True] * len(a.data.polygons))
    for q in (cut, cut2): bpy.data.objects.remove(q, do_unlink=True)
    w = a.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = False
    for s in (-1, 1): pn(H(.105, .085, .165, 2.2, (s * .905, -.02, -.10)), skin, 30); pn(H(.050, .040, .090, 2, (s * .955, -.085, -.095)), mat('ear', '#c98660', .6), 20)  # 耳朵
    face(f, mood)
    # 头灯：一圈橡皮带勒在额头上，灯头朝前略抬
    shell_cap(H(.905, .90, 1.005, 2.35, (0, 0, .010)), .012, pi * .98, .50, .68, gum, nx=160, nz=8, thick=.040); shell_cap(H(.905, .90, 1.005, 2.35, (0, 0, .010)), .030, pi * .98, .575, .605, org, nx=160, nz=4, thick=.036)
    p, d = np.array((0, -.86, .60)), (0, -1, .22); lathe(rnd_prof(.255, -.10, .13, .05), p, d, teal); lathe(rnd_prof(.225, .10, .185, .025), p, d, cream); lathe(rnd_prof(.170, .15, .200, .02), p, d, bulb)
    # 连体服：立领敞着，领口露出里面的灰汗衫，一道拉链
    pn(H(1.12, .70, .56, 2.6, (0, .14, -1.50)), navy, 50); lathe(rnd_prof(.52, -.25, .10, .05), (0, .06, -1.02), (0, 0, 1), skin); lathe(rnd_prof(.60, -.20, .02, .06), (0, .06, -1.02), (0, -.06, 1), mat('vest', '#b9bdb8', .7)); c = lathe([(.60, -.16), (.68, -.10), (.70, .08), (.66, .12), (.62, .08), (.60, -.10)], (0, .06, -1.05), (0, -.10, 1), navy)
    tube([(0, -.60 - .02 * i, -1.20 - .06 * i) for i in range(8)], .018, steel)

def stage():
    def area(p, t, size, e, col, gl=True): l = bpy.data.lights.new('a', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = e; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); o.visible_glossy = gl; C.objects.link(o)
    area((-3.2, -4.6, 3.6), (0, 0, 0), 2.4, 400, '#fff4e4'); area((3.4, -4.4, .2), (0, 0, -.1), 3.4, 235, '#ffeede', False); area((0, -2.6, 5.2), (0, 0, .7), 2.2, 120, '#e8f6ff'); area((3.2, 3.0, 2.4), (0, 0, .2), 1.6, 330, '#8fe4ea'); area((-3.4, 2.8, 1.8), (0, 0, .1), 1.4, 260, '#ffd7b0')
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#3a4644'); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    c = bpy.data.cameras.new('c'); c.lens = 85; o = bpy.data.objects.new('c', c); a = math.radians(-14); D = 5.95; o.location = (D * sin(a), -D * cos(a), 1.05); o.rotation_euler = (Vector((0, 0, -.065)) - o.location).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o); S.camera = o
r = S.render; r.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; r.resolution_x = r.resolution_y = PX; r.film_transparent = True; r.image_settings.file_format = 'WEBP'; r.image_settings.color_mode = 'RGBA'; r.image_settings.quality = 88
pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'METAL'; pf.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pf.devices]; S.cycles.device = 'GPU'
try: S.view_settings.view_transform = 'Khronos PBR Neutral'
except Exception: S.view_settings.view_transform = 'Standard'
for md in MOODS:
    for o in list(C.objects): bpy.data.objects.remove(o, do_unlink=True)
    build(md); stage(); r.filepath = f'{OUT}/zhou-{md}.webp'; bpy.ops.render.render(write_still=True); print('DONE', r.filepath)
