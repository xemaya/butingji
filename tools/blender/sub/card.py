"""选关大图里的深潜器：Blender -b --factory-startup -P tools/blender/sub/card.py -- [输出.webp] [采样数] [缩放] [转角] [机位压低]
布景、灯光和压缩都在 card_stage.py，那是从发动机那边原样复制来的，两张图才是一套；要改布景两边一起改"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from hull import *
from card_stage import stage, shoot
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; out = a[0] if a and a[0] != '-' else os.path.join(ROOT, 'assets/cards/sub.webp'); spp = int(a[1]) if len(a) > 1 else 256; sc_ = float(a[2]) if len(a) > 2 else 1.; turn = float(a[3]) if len(a) > 3 else .80
bpy.ops.wm.read_factory_settings(use_empty=True); build(); sc = bpy.context.scene
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'

# ---------- 材质：颜色、粗糙度、金属度和游戏里 js/sub/boat.js 的 MT 一致，磨损改用程序纹理 ----------
rgb = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255))
MT = dict(ti=(0x8f918d, .36, 1, .10), frame=(0x868b8a, .30, 1, .08), cut=(0xd2d6d4, .20, 1, .04), liner=(0xc4cfc4, .42, 0, .06), steel=(0x9ba1a3, .28, 1, .08), bright=(0xd9dddd, .12, 1, .03), bolt=(0x8b8d8a, .30, 1, .06), dark=(0x2a3033, .45, .7, .1), black=(0x0e1012, .42, .1, .05), cast=(0x5d7377, .5, .25, .1), enamel=(0x8fa39c, .32, 0, .08), copper=(0xc8683a, .24, 1, .08), brass=(0xc99a45, .24, 1, .08), red=(0xb51f12, .28, 0, .1), orange=(0xe0620f, .30, 0, .1), yellow=(0xf2ad10, .28, 0, .1), rubber=(0x0c0d0e, .6, 0, .02), ceramic=(0xe9e3d3, .18, 0, .02), air=(0x3f87a8, .28, 0, .06), sea=(0x167a6c, .30, 0, .08), cell=(0x20262b, .4, 0, .05), canister=(0xb9bfae, .3, 0, .05), foam=(0xd8bf8a, .8, 0, .16), inner=(0x1c2426, .7, 0, .1), cutedge=(0xf0d9a0, .5, 0, .05), grate=(0x6e7678, .36, 1, .1), iron=(0x4a3a30, .7, .5, .15), zinc=(0xb8c0c4, .5, 1, .1), seat=(0x1b2a33, .6, 0, .05), spool=(0xc7cccd, .14, 1, .03), cablr=(0xa81c12, .5, 0, .03), cablo=(0xd9600f, .5, 0, .03), white=(0xdfe3dd, .32, 0, .05), rock=(0x3a332c, .9, 0, .1), glassd=(0x0a1820, .05, .4, 0))
GL = dict(lampw=(0xffe2b0, 26), lampr=(0xff2008, 3), lampf=(0xdff2ff, 14), lamps=(0xff3010, 2), leda=(0xffa020, 5), ledg=(0x30ff80, 4), scr0=(0x2fd0c0, 2.2), scr1=(0xffb030, 2.0), scr2=(0x58a8ff, 2.2), strobe=(0xffffff, 1))
def mat(n):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF'); L = t.links.new
    if n in GL: b.inputs['Base Color'].default_value = (.02, .02, .02, 1); b.inputs['Emission Color'].default_value = (*rgb(GL[n][0]), 1); b.inputs['Emission Strength'].default_value = GL[n][1]; return m
    h, ro, me, v = MT[n]; c = rgb(h); g = t.nodes.new('ShaderNodeNewGeometry'); a_, d_ = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeTexNoise'); a_.inputs['Scale'].default_value = 1.6; a_.inputs['Detail'].default_value = 9; d_.inputs['Scale'].default_value = 26; d_.inputs['Detail'].default_value = 5
    for q in (a_, d_): L(g.outputs['Position'], q.inputs['Vector'])
    r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = max(.05, ro - v); r.inputs[4].default_value = ro + v * 1.6; L(a_.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Roughness'])
    x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*c, 1); x.inputs[7].default_value = (*(k * .55 for k in c), 1); y = t.nodes.new('ShaderNodeMapRange'); y.inputs[1].default_value = .48; y.inputs[2].default_value = .78; L(a_.outputs[0], y.inputs[0]); L(y.outputs[0], x.inputs[0]); L(x.outputs[2], b.inputs['Base Color']); b.inputs['Metallic'].default_value = me
    if v: u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .5 if n == 'foam' else .10; u.inputs['Distance'].default_value = .01; L(d_.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
    if n in ('yellow', 'orange', 'red', 'sea', 'air', 'enamel', 'white'): b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .12
    return m
MAT = {}
def org(n): d = NODES[n]; o = np.array(d['pos']); return o + org(d['parent']) if d['parent'] else o
def add(name, pc, at=(0, 0, 0)):
    m = bpy.data.meshes.new(name); m.from_pydata(pc.v, [], pc.f); ms = sorted(set(pc.mat)); [m.materials.append(MAT.setdefault(q, None) or MAT.update({q: mat(q)}) or MAT[q]) for q in ms]; m.polygons.foreach_set('material_index', [ms.index(q) for q in pc.mat]); m.polygons.foreach_set('use_smooth', [True] * len(pc.f)); m.update(); m.set_sharp_from_angle(angle=math.radians(38)); o = bpy.data.objects.new(name, m); o.location = tuple(at); sc.collection.objects.link(o); return o
for i, (k, pc) in enumerate(STAT): add(f's{i}', pc)
for n, d in NODES.items():
    if d['group'] != 'leaf': add(n, d['piece'], org(n))
# 滑橇斜撑的上端：正面看不到，斜着看是悬空的，大图里补上横梁
for x in (-3.6, -1.65, .6, 1.8): add('bar', join(sweep([(x, -2.60, -.82), (x, -2.60, .74)], .055, 16, 'ti'), *[ring(.05, .085, .07, 24, .01, 'steel').at(x, -2.60, z) for z in (-.86, .70)]))
# 舱里亮着自己的灯，暖一点，和外面的冷光分开
for k, q in LAMPS: l = bpy.data.lights.new('lamp', 'POINT'); l.energy = 20 if k < 4 else 26; l.color = (1, .84, .62); l.shadow_soft_size = .1; o = bpy.data.objects.new('lamp', l); o.location = (q[0], q[1] - .12, q[2] + .08); sc.collection.objects.link(o)
A = np.concatenate([np.array(pc.v) for _, pc in STAT]); lo, hi = A.min(0), A.max(0); print('## 包围盒', lo.round(2), hi.round(2)); keep = float(a[4]) if len(a) > 4 else .76
stage((lo[0] * keep * .93, lo[1], -1.6), (hi[0] * keep * 1.22, hi[1], .8), turn=turn, drop=0.); shoot(out, spp, sc_)
