"""标杆图：Blender -b --factory-startup -P tools/blender/sub/bench.py -- all|cell [输出.png] [采样数] [缩放]
机位是从游戏里导出来的（1360×800 的全船和泵舱近景），水、玻璃、灯都按实物来算。实时画面照着这两张改，图不进仓库"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from look import *
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; which = a[0] if a else 'all'; out = os.path.abspath(a[1] if len(a) > 1 else f'bench_{which}.png'); spp = int(a[2]) if len(a) > 2 else 384; k_ = float(a[3]) if len(a) > 3 else 1.
bpy.ops.wm.read_factory_settings(use_empty=True); build(); sc = gpu(); objects()
LV = [.45, .45, .45, .45, .20] if which == 'all' else [.45, .45, .45, .50, .20]
def light(kind, pos, power, size, col=(1, 1, 1), to=None, spot=None):
    d = bpy.data.lights.new('l', kind); d.energy = power; d.color = col
    if kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    if spot: d.spot_size, d.spot_blend = spot
    o = bpy.data.objects.new('l', d); o.location = pos; sc.collection.objects.link(o)
    if to is not None: o.rotation_euler = (Vector(to) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    return o
WARM, COOL = (1, .80, .56), (.42, .80, .92)
for k, p in LAMPS: light('POINT', (p[0], p[1] - .12, p[2] + .05), 84 if k < 4 else 74, .06, WARM)
for k in range(5): c = C[k]; o = light('AREA', (c['c'][0], c['c'][1] + .9, 1.8), 34 if k < 4 else 52, 1.4, WARM, (*c['c'], -.4)); o.visible_glossy = o.visible_transmission = False
for p, e, s, t, q in (((-3, 8, 5), 1250, 5, (-.5, 0, 0), COOL), ((9, 2.5, 4), 420, 3, (3, 0, 0), COOL), ((-9, 3, -2), 420, 4, (-3, 0, 0), COOL), ((0, -8, 5), 130, 6, (0, 0, 0), COOL), ((-6, 5, 9), 420, 4, (-1, 0, 0), (.86, .94, 1))): o = light('AREA', p, e, s, q, t); o.visible_glossy = p[2] != 9
for f in FLOODS: light('SPOT', [q + d * .06 for q, d in zip(f['p'], f['d'])], 5200 * (f['r'] / .15) ** 2, .05, (.80, .95, 1), [q + d for q, d in zip(f['p'], f['d'])], (.62, .5))
# ---------- 水和玻璃 ----------
def glass(name, ior, tint, dens=0, scat=0, rough=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); w = N_(t); o = w.n('OutputMaterial'); lp = w.n('LightPath'); g = w.n('BsdfGlass', {'IOR': ior, 'Roughness': rough}); tr = w.n('BsdfTransparent', {'Color': (*tint, 1)}); mx = w.n('MixShader'); w.set(mx.inputs[0], w.ma('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray'])); t.links.new(g.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
    if dens: ab = w.n('VolumeAbsorption', {'Color': (.16, .80, .82, 1), 'Density': dens}); P = w.n('NewGeometry').outputs['Position']; sn = w.rng(w.noise(P, 2.2, 5, .6, .6), .35, .70, scat * .35, scat * 1.7); s2 = w.n('VolumeScatter', {'Color': (.30, .86, .84, 1), 'Density': sn, 'Anisotropy': .55}); ad = w.n('AddShader'); t.links.new(ab.outputs[0], ad.inputs[0]); t.links.new(s2.outputs[0], ad.inputs[1]); t.links.new(ad.outputs[0], o.inputs['Volume'])
    return m
wm = glass('water', 1.333, (.45, .92, .90), .85, .22); gm = glass('acrylic', 1.49, (.96, .99, .985)); random.seed(3)
for k, c in enumerate(C):
    ri = c['ri'] - .004; cx, cy = c['c']; sy = cy - c['ri'] + 2 * c['ri'] * LV[k]; zg = .470; n = 90; W_ = [(random.uniform(0, TAU), random.uniform(3, 17), random.uniform(0, TAU)) for _ in range(9)]; V = []; F = []
    hgt = lambda x, z: sum(math.sin((x * math.cos(d) + z * math.sin(d)) * q + p) * .013 / (q ** .8) for d, q, p in W_)
    for i in range(n + 1):
        for j in range(n + 1): x = -ri + 2 * ri * i / n; z = -ri + (zg + ri) * j / n; V.append((x, hgt(x, z) + sy - cy, z))
    for i in range(n + 1):
        for j in range(n + 1): x, _, z = V[i * (n + 1) + j]; V.append((x, -ri - .1, z))
    q = (n + 1) ** 2; ix = lambda i, j, o=0: o + i * (n + 1) + j; F += [(ix(i, j), ix(i, j + 1), ix(i + 1, j + 1), ix(i + 1, j)) for i in range(n) for j in range(n)] + [(ix(i, j, q), ix(i + 1, j, q), ix(i + 1, j + 1, q), ix(i, j + 1, q)) for i in range(n) for j in range(n)]
    for i in range(n): F += [(ix(i, 0), ix(i + 1, 0), ix(i + 1, 0, q), ix(i, 0, q)), (ix(i + 1, n), ix(i, n), ix(i, n, q), ix(i + 1, n, q)), (ix(0, i + 1), ix(0, i), ix(0, i, q), ix(0, i + 1, q)), (ix(n, i), ix(n, i + 1), ix(n, i + 1, q), ix(n, i, q))]
    me = bpy.data.meshes.new('w'); me.from_pydata(V, [], F); wo = bpy.data.objects.new('w', me); sc.collection.objects.link(wo); bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=ri); sp = bpy.context.object; md = wo.modifiers.new('b', 'BOOLEAN'); md.operation = 'INTERSECT'; md.object = sp; md.solver = 'EXACT'; bpy.context.view_layer.update(); e = wo.evaluated_get(bpy.context.evaluated_depsgraph_get()); m2 = bpy.data.meshes.new_from_object(e); wo.modifiers.clear(); wo.data = m2; bpy.data.objects.remove(sp); wo.data.materials.clear(); wo.data.materials.append(wm); m2.polygons.foreach_set('use_smooth', [True] * len(m2.polygons)); m2.set_sharp_from_angle(angle=.5); wo.location = (cx, cy, 0)
    R = math.sqrt(c['ri'] ** 2 - .485 ** 2); o = add('g', lathe([(0, .474), (R - .012, .474), (R, .486), (R, .514), (R - .030, .530), (0, .530)], 128, 'glassd'), (cx, cy, 0)); o.data.materials[0] = gm
# ---------- 海 ----------
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; q = N_(t); bg = t.nodes['Background']; el = q.n('SeparateXYZ', {'Vector': q.n('TexCoord').outputs['Generated']}).outputs[1]; dr = q.n('TexCoord').outputs['Generated']; blob = lambda d, a, b: q.rng(q.n('VectorMath', {0: dr, 1: Vector(d).normalized()}, operation='DOT_PRODUCT').outputs['Value'], a, b); sky = q.mix(q.rng(el, -.5, .6), (.002, .008, .012), (.016, .060, .078)); sky = q.mix(blob((-.50, .62, .60), .86, .995), sky, (.42, .62, .70)); sky = q.mix(q.ma('MULTIPLY', blob((.75, .25, .62), .93, .998), .7), sky, (.22, .36, .42)); q.set(bg.inputs[0], sky); bg.inputs[1].default_value = 2.2
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -9)); pl = bpy.context.object; me = bpy.data.materials.new('rock'); me.use_nodes = True; q = N_(me.node_tree); b = me.node_tree.nodes['Principled BSDF']; P = q.n('NewGeometry').outputs['Position']; hn = q.ma('ADD', q.noise(P, .5, 9, .62, .5), q.ma('MULTIPLY', q.n('TexVoronoi', {'Vector': P, 'Scale': .55}, feature='DISTANCE_TO_EDGE').outputs[0], .5)); q.set(b.inputs['Base Color'], q.mix(hn, (.008, .010, .010), (.040, .040, .036))); b.inputs['Roughness'].default_value = .9; q.set(b.inputs['Normal'], q.n('Bump', {'Height': hn, 'Strength': 1., 'Distance': 1.2}).outputs[0]); pl.data.materials.append(me)
bpy.ops.mesh.primitive_cube_add(size=1, location=(3, 0, -4.2)); hz = bpy.context.object; hz.scale = (44, 26, 7.6); me = bpy.data.materials.new('haze'); me.use_nodes = True; t = me.node_tree; t.nodes.clear(); q = N_(t); v = q.n('VolumeScatter', {'Color': (.55, .85, .92, 1), 'Density': .011, 'Anisotropy': .35}); t.links.new(v.outputs[0], q.n('OutputMaterial').inputs['Volume']); hz.data.materials.append(me)
bpy.ops.mesh.primitive_cube_add(size=1, location=(8.9, 0, .8)); h2 = bpy.context.object; h2.scale = (8.2, 14, 2.4); me = me.copy(); q = N_(me.node_tree); v = next(n for n in me.node_tree.nodes if n.type == 'VOLUME_SCATTER'); x = q.n('SeparateXYZ', {'Vector': q.n('NewGeometry').outputs['Position']}).outputs[0]; q.set(v.inputs['Density'], q.rng(x, 4.7, 7.4, 0., .034)); h2.data.materials.append(me)  # 往船头外渐渐变浓，看不出边
# ---------- 机位：从游戏里导出的矩阵 ----------
CAM = dict(all=((.75359, 1.11374, 12.77178), (-.0397919, .0249568, .00099418, .9988958)), cell=((-.3, -.958933, 5.68667), (-.0351841, 0, 0, .9993808)))
p, qv = CAM[which]; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = p; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (qv[3], *qv[:3]); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(36); c.shift_y = -.0275; sc.camera = o; r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = 2040, 1200, int(100 * k_)
cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.max_bounces = 14; cy.transmission_bounces = 12; cy.transparent_max_bounces = 16; cy.volume_bounces = 1; cy.glossy_bounces = 4; cy.sample_clamp_indirect = 5; cy.caustics_refractive = False; cy.caustics_reflective = False; v = sc.view_settings; v.view_transform = 'AgX'; v.look = 'AgX - Punchy'; v.exposure = .42; r.image_settings.file_format = 'PNG'; r.filepath = out
import time; t0 = time.time(); bpy.ops.render.render(write_still=True); print('## 标杆', which, round(time.time() - t0, 1), '秒', out)
