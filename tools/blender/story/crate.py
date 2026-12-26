# 寄给急诊室的那只箱子：四张来电配图。crate 箱子  label 师傅的字  open 打开是工具箱  chart 箱底的海图
# 贴图先用 paper.js 画。Blender -b -P crate.py -- 贴图目录 输出目录 名字,名字 宽 高 采样
import bpy, sys, math, random, numpy as np
from mathutils import Vector, Matrix
from math import pi, sin, cos
arg = sys.argv[sys.argv.index('--') + 1:]; TEX, OUT, NAMES, W, H, SPP = arg[0], arg[1], arg[2].split(','), int(arg[3]), int(arg[4]), int(arg[5])
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection; R = random.Random(5)
def hexc(h): v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v] + [1]
def mat(name, col, rough=.5, metal=0, coat=0, bump=0, scale=8, var=0, emit=None, es=0, stretch=(1, 1, 1), img=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; N = T.nodes; b = N['Principled BSDF']; I = b.inputs; I['Base Color'].default_value = hexc(col); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Coat Weight'].default_value = coat
    if emit: I['Emission Color'].default_value = hexc(emit); I['Emission Strength'].default_value = es
    if img: t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); T.links.new(t.outputs[0], I['Base Color']); return m
    if var or bump:
        c = N.new('ShaderNodeTexCoord'); p = N.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = stretch; n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 9; T.links.new(c.outputs['Object'], p.inputs[0]); T.links.new(p.outputs[0], n.inputs['Vector'])
        if var: r = N.new('ShaderNodeValToRGB'); a = np.array(hexc(col)[:3]); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .70; r.color_ramp.elements[0].color = [*(a * (1 - var)), 1]; r.color_ramp.elements[1].color = [*np.minimum(1, a * (1 + var)), 1]; T.links.new(n.outputs[0], r.inputs[0]); T.links.new(r.outputs[0], I['Base Color'])
        if bump: u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; T.links.new(n.outputs[0], u.inputs['Height']); T.links.new(u.outputs[0], I['Normal'])
    return m
def put(o, loc=(0, 0, 0), rot=(0, 0, 0), par=None): o.location = loc; o.rotation_euler = rot; o.parent = par; return o
def box(sx, sy, sz, m, loc=(0, 0, 0), rot=(0, 0, 0), bev=.012, par=None):
    v = [(x * sx / 2, y * sy / 2, z * sz / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]; f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; me = bpy.data.meshes.new('b'); me.from_pydata(v, [], f); me.materials.append(m); o = bpy.data.objects.new('b', me); C.objects.link(o)
    if bev: w = o.modifiers.new('v', 'BEVEL'); w.width = bev; w.segments = 3
    me.polygons.foreach_set('use_smooth', [True] * 6); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); return put(o, loc, rot, par)
def tube(P, r, m, cyc=False, par=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; c.use_fill_caps = True; s = c.splines.new('POLY'); s.points.add(len(P) - 1)
    for i, p in enumerate(P): s.points[i].co = (*map(float, p), 1)
    s.use_cyclic_u = cyc; s.use_smooth = True; c.materials.append(m); o = bpy.data.objects.new('t', c); C.objects.link(o); o.parent = par; return o
def cylr(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), n=40, bev=.008, par=None):
    v = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z) for z in (-h / 2, h / 2) for i in range(n)]; f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; me = bpy.data.meshes.new('c'); me.from_pydata(v, [], f); me.materials.append(m); me.polygons.foreach_set('use_smooth', [True] * len(f)); o = bpy.data.objects.new('c', me); C.objects.link(o); w = o.modifiers.new('v', 'BEVEL'); w.width = bev; w.segments = 3; w.limit_method = 'ANGLE'; o.modifiers.new('n', 'WEIGHTED_NORMAL'); return put(o, loc, rot, par)
def sheet(w, h, m, f, nx=80, ny=56):  # 一张纸：f(u, v) 给高低
    v = [((u / nx - .5) * w, (t / ny - .5) * h, f(u / nx, t / ny)) for t in range(ny + 1) for u in range(nx + 1)]; q = [(t * (nx + 1) + u, t * (nx + 1) + u + 1, (t + 1) * (nx + 1) + u + 1, (t + 1) * (nx + 1) + u) for t in range(ny) for u in range(nx)]; me = bpy.data.meshes.new('s'); me.from_pydata(v, [], q); me.materials.append(m); uv = me.uv_layers.new(); [setattr(uv.data[l], 'uv', ((me.loops[l].vertex_index % (nx + 1)) / nx, (me.loops[l].vertex_index // (nx + 1)) / ny)) for l in range(len(me.loops))]; me.polygons.foreach_set('use_smooth', [True] * len(q)); o = bpy.data.objects.new('s', me); C.objects.link(o); return o
def empty(loc=(0, 0, 0), rot=(0, 0, 0)): o = bpy.data.objects.new('e', None); C.objects.link(o); return put(o, loc, rot)

def cabin():
    skin = mat('skin', '#5f6d5a', .55, .1, 0, .10, 14, .10); rib = mat('rib', '#7f8d6c', .45, .2, 0, .06, 20, .12); floor = mat('floor', '#3c423f', .5, .6, 0, .12, 22, .22); dark = mat('dark', '#20262a', .6); sky = mat('sky', '#9fc4cf', .5, emit='#a9d3e0', es=5.5)
    box(9, 7, .1, floor, (0, 0, -.05), bev=0)
    for i in range(-14, 15): box(.035, 7, .018, floor, (i * .3, 0, .009), bev=.006)
    n = 40; Rr = 2.7; v, f = [], []
    for i in range(n + 1): a = -.35 + 2.15 * i / n; v += [(-5, Rr * cos(a) * 1.0 + .2, 1.0 + Rr * sin(a)), (5, Rr * cos(a) * 1.0 + .2, 1.0 + Rr * sin(a))]
    for i in range(n): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    me = bpy.data.meshes.new('f'); me.from_pydata(v, [], f); me.materials.append(skin); me.polygons.foreach_set('use_smooth', [True] * n); C.objects.link(bpy.data.objects.new('f', me))
    for x in (-3.2, -1.75, -.3, 1.15, 2.6): tube([(x, .2 + (Rr - .06) * cos(a), 1.0 + (Rr - .06) * sin(a)) for a in np.linspace(-.35, 1.8, 40)], .075, rib)
    for z in (.62, 2.05): tube([(-5, .2 + math.sqrt(max(.1, (Rr - .07) ** 2 - (z - 1) ** 2)), z), (5, .2 + math.sqrt(max(.1, (Rr - .07) ** 2 - (z - 1) ** 2)), z)], .045, rib)
    for x in (-2.48, -1.02, .43, 1.88): cylr(.36, .10, rib, (x, 2.80, 1.36), (pi / 2, 0, 0)); cylr(.285, .12, sky, (x, 2.775, 1.36), (pi / 2, 0, 0));
def crate(open_=False):
    wood = mat('wood', '#a9753f', .62, 0, 0, .35, 5, .34, stretch=(1, 9, 9)); wood2 = mat('wood2', '#8d5f32', .66, 0, 0, .35, 5, .34, stretch=(9, 9, 1)); steel = mat('steel', '#7d8788', .36, 1, 0, .05, 30, .2); web = mat('web', '#c2612c', .8, 0, 0, .25, 60, .12); W0, D0, H0 = 1.70, 1.05, .98; e = empty()
    for s in (-1, 1):
        for i in range(4): z = H0 * (i + .5) / 4; box(W0, .05, H0 / 4 - .014, wood, (0, s * D0 / 2, z), (0, 0, 0), .010, e); b = box(D0 - .06, .05, H0 / 4 - .014, wood, (s * W0 / 2, 0, z), (0, 0, pi / 2), .010, e)
        for x in (-W0 / 2 + .09, W0 / 2 - .09): box(.16, .045, H0 + .01, wood2, (x, s * (D0 / 2 + .045), H0 / 2), (0, 0, 0), .010, e)
        for x in (-W0 / 2 + .09, W0 / 2 - .09):
            for z in (.12, H0 - .12): cylr(.020, .02, steel, (x + .035, s * (D0 / 2 + .072), z), (pi / 2, 0, 0), 16, .004, e); cylr(.020, .02, steel, (x - .035, s * (D0 / 2 + .072), z), (pi / 2, 0, 0), 16, .004, e)
    box(W0, D0, .04, wood, (0, 0, .03), par=e)
    if not open_:
        for i in range(5): box(W0 + .06, (D0 + .10) / 5 - .012, .045, wood, (0, -D0 / 2 - .05 + (D0 + .10) * (i + .5) / 5, H0 + .02), (0, 0, 0), .010, e)
        for x in (-.52, .52): # 绑带：绕一圈，前面一个扣
            box(.085, D0 + .23, .010, web, (x, 0, H0 + .050), bev=.004, par=e); box(.085, .010, H0 + .04, web, (x, -D0 / 2 - .115, H0 / 2 + .03), bev=.004, par=e); box(.15, .05, .11, steel, (x, -D0 / 2 - .125, .20), bev=.012, par=e)
    lab = sheet(.80, .50, mat('lab', '#ffffff', .75, img=TEX + '/label.png'), lambda u, v: .004 * sin(u * 9) * (1 - v) + .012 * max(0, u - .93) * 10 * max(0, v - .85) * 7, 40, 26); put(lab, (0, -D0 / 2 - .032, .52), (pi / 2, 0, -.0), e); lab.rotation_euler = (pi / 2, -.03, 0)
    if open_:
        straw = mat('straw', '#d9b25e', .7, var=.2, scale=3); straw2 = mat('straw2', '#b98d3e', .7)
        for i in range(620):
            x, y = R.uniform(-.80, .80), R.uniform(-.48, .48); a = R.uniform(0, 2 * pi); l = R.uniform(.12, .34); z = .42 + R.uniform(-.05, .09) + .22 * (max(abs(x) / .8, abs(y) / .48) ** 4); k = R.uniform(-.12, .12); tube([(np.clip(x + cos(a) * l * t - sin(a) * k * t * (1 - t) * 3, -.81, .81), np.clip(y + sin(a) * l * t + cos(a) * k * t * (1 - t) * 3, -.49, .49), z + .10 * sin(pi * t) * R.uniform(.2, 1)) for t in np.linspace(0, 1, 7)], .0055, straw if i % 3 else straw2, par=e)
        lid = empty((0, D0 / 2 + .16, 0), (-.22, 0, 0));
        for i in range(5): box(W0 + .06, .045, .215, wood, (0, 0, .11 + i * .225), (0, 0, 0), .010, lid)
    return e
def wrench(l, w, m, loc, rot, par=None): # 开口扳手
    e = empty(loc, rot); e.parent = par; box(l, w * .55, w * .30, m, (0, 0, 0), bev=w * .10, par=e)
    for s in (-1, 1):
        n = 26; a0 = .62; P = [(w * 1.05 * cos(a), w * 1.05 * sin(a)) for a in np.linspace(a0, 2 * pi - a0, n)] + [(w * .10, -w * .50), (w * .10, w * .50)]; h = w * .42; v = [(x, y, z) for z in (-h / 2, h / 2) for x, y in P]; k = len(P); f = [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]; me = bpy.data.meshes.new('w'); me.from_pydata(v, [], f); me.materials.append(m); o = bpy.data.objects.new('w', me); C.objects.link(o); q = o.modifiers.new('v', 'BEVEL'); q.width = w * .07; q.segments = 2; put(o, (s * (l / 2 + w * .55), 0, 0), (0, 0, (0 if s > 0 else pi) + .26), e)
    return e
def toolbox(par, lidA=-1.85):
    red = mat('red', '#a8281c', .38, 0, .35, .06, 26, .20); worn = mat('worn', '#8f9797', .34, 1, 0, .06, 40, .2); black = mat('black', '#15191a', .5); brass = mat('brass', '#c89a45', .3, 1); dark = mat('in', '#3a1512', .7); chrome = mat('chrome', '#cfd6d6', .20, 1, 0, .03, 30, .12); e = empty((0, -.05, .60), (0, 0, .05)); e.parent = par; w, d, h = 1.16, .52, .30
    for s in (-1, 1): box(w, .025, h, red, (0, s * d / 2, h / 2), bev=.010, par=e); box(.025, d, h, red, (s * w / 2, 0, h / 2), bev=.010, par=e)
    box(w, d, .02, dark, (0, 0, .02), par=e); box(w - .05, d - .05, .015, dark, (0, 0, h * .52), par=e)
    for s in (-1, 1):
        for y in (-1, 1): box(.07, .07, h + .02, worn, (s * (w / 2 - .018), y * (d / 2 - .018), h / 2), bev=.012, par=e)
    lid = empty((0, d / 2, h), (lidA, 0, 0)); lid.parent = e; box(w + .02, d + .02, .03, red, (0, -d / 2, .015), bev=.012, par=lid); tube([(-.24, -d / 2, .045), (-.22, -d / 2, .12), (-.12, -d / 2, .145), (.12, -d / 2, .145), (.22, -d / 2, .12), (.24, -d / 2, .045)], .022, black, par=lid)
    for x in (-.36, .36): box(.09, .03, .11, brass, (x, -d / 2 - .02, h - .05), bev=.010, par=e)
    z = h * .60; wrench(.44, .058, chrome, (-.22, .02, z + .02), (0, 0, .10), e); wrench(.36, .048, chrome, (-.20, -.13, z + .02), (0, 0, -.06), e); wrench(.30, .042, chrome, (-.26, .15, z + .02), (0, 0, .02), e)
    g = mat('grip', '#1f6f73', .42, 0, .4);
    for i, y in enumerate((-.15, -.05, .06)): cylr(.034, .20, g if i % 2 else mat('g%d' % i, '#d8b23c', .42, 0, .4), (.20, y, z + .04), (0, pi / 2, 0), 24, .012, e); cylr(.011, .26, chrome, (.42, y, z + .04), (0, pi / 2, 0), 14, .003, e)
    cylr(.055, .30, mat('hs', '#a06a38', .55, bump=.2, var=.25, scale=6), (.34, .17, z + .05), (0, pi / 2, .0), 24, .012, e); return e
def lamp(p, t, size, e, col): l = bpy.data.lights.new('a', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = e; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o)
def cam(p, t, lens, roll=0, f=None): c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); o.location = p; q = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y'); o.rotation_euler = (q.to_matrix() @ Matrix.Rotation(roll, 3, 'Z')).to_euler(); C.objects.link(o); S.camera = o; c.dof.use_dof = True; c.dof.focus_distance = (Vector(t) - Vector(p)).length; c.dof.aperture_fstop = f or 4

def scene(n):
    for o in list(C.objects): bpy.data.objects.remove(o, do_unlink=True)
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#26343a'); w.node_tree.nodes['Background'].inputs[1].default_value = .45
    if n == 'crate': cabin(); crate().rotation_euler = (0, 0, -.38); lamp((-2.2, -2.6, 3.0), (0, 0, .4), 1.0, 210, '#ffd7a0'); lamp((2.6, 1.6, 2.6), (0, 0, .5), 1.2, 130, '#8fd0e8'); lamp((.6, -3.6, 1.2), (0, 0, .5), 1.6, 40, '#ffe9cf'); cam((.35, -4.1, 1.65), (.05, 0, .72), 48, .015, 5)
    if n == 'label': cabin(); crate().rotation_euler = (0, 0, -.10); lamp((-1.7, -1.9, 1.7), (0, -.5, .5), .5, 62, '#ffd7a0'); lamp((2.2, -1.6, 1.4), (0, -.5, .5), 1.2, 26, '#9fd6ea'); cam((-.22, -2.05, .78), (-.02, -.5, .53), 62, -.03, 4)
    if n == 'open': cabin(); e = crate(True); e.rotation_euler = (0, 0, -.16); t = toolbox(e, -1.85); lamp((-1.6, -1.6, 2.9), (0, 0, .5), .8, 150, '#ffdcae'); lamp((2.4, .9, 2.4), (0, 0, .6), 1.2, 95, '#8fd0e8'); cam((-.12, -2.35, 2.42), (0, .06, .80), 46, .02, 6)
    if n == 'chart':
        cabin(); e = crate(True); p = mat('map', '#ffffff', .8, img=TEX + '/chart.png'); fold = lambda u, v: .030 * (abs(((u * 4) % 2) - 1)) + .022 * (abs(((v * 2) % 2) - 1)) + .10 * max(0, u - .86) ** 1.2 * 4 + .07 * max(0, .10 - v) * 6
        s = sheet(1.32, .905, p, fold, 120, 80); put(s, (-.02, -.12, .865), (.10, .02, .05)); m = mat('ch', '#cfd6d6', .2, 1, 0, .03, 30, .12); wrench(.40, .055, m, (-.50, .22, .975), (.06, 0, .9)); lamp((-1.3, -1.3, 2.5), (0, 0, .8), .6, 88, '#ffdcae'); lamp((2.0, .8, 2.2), (0, 0, .8), 1.2, 52, '#8fd0e8'); cam((.06, -1.45, 2.30), (.04, -.10, .88), 48, -.04, 6)
r = S.render; r.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; r.resolution_x, r.resolution_y = W, H; r.image_settings.file_format = 'WEBP'; r.image_settings.quality = 78; r.image_settings.color_mode = 'RGB'
pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'METAL'; pf.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pf.devices]; S.cycles.device = 'GPU'; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .35
for n in NAMES: scene(n); r.filepath = f'{OUT}/{n}.webp'; bpy.ops.render.render(write_still=True); print('DONE', n)
