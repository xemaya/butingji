"""标杆图和看造型用的 Cycles 材质：颜色、粗糙度、金属度和游戏里 js/rocket/model.js 的 MT 一致。用法：from rlook import *，再 objects() 把整台机器放进场景"""
from bay import *
from mathutils import Matrix, Vector
rgb = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255))
# 颜色、粗糙度、金属度、类别：m 拉丝金属 w 焊缝 e 烧过的金属 p 漆 c 铸件 r 橡胶 t 管束外壁 i 内壁 n 冷却液 b 隔热毯 s 箭壳内壁 x 剖面 h 箭壳外皮 k 箱内壁 f 泡沫
MT = dict(steel=(0x9ba1a3, .30, 1, 'm'), bright=(0xd4d8d8, .16, 1, 'm'), band=(0x8f918f, .30, 1, 'm'), bolt=(0x8c8e8a, .32, 1, 'm'), copper=(0x8c5540, .25, 1, 'm'), brass=(0xc99a45, .26, 1, 'm'), cham=(0xb9a878, .22, 1, 'm'), alu=(0xb4bab8, .36, 1, 'm'), cold=(0xa9b4b8, .28, 1, 'm'), blade=(0xc3c7c6, .22, 1, 'm'), strut=(0x87959a, .38, .8, 'm'), cutw=(0xc8c0b6, .28, 1, 'm'), weld=(0x9a948a, .34, 1, 'w'), exh=(0x8a7f78, .32, 1, 'e'), patch=(0x8d959a, .34, 1, 'm'), baffle=(0x93a4aa, .36, .9, 'm'),
  dome=(0xcfd2c6, .34, 0, 'p'), green=(0x2f6a58, .34, 0, 'p'), red=(0xc02414, .30, 0, 'r'), orange=(0xe0620f, .32, 0, 'p'), blue=(0x3f87a8, .30, 0, 'p'), boxp=(0x76898e, .42, 0, 'p'), rib=(0x7f9296, .42, .3, 'p'), str=(0x6f8287, .44, .3, 'p'), cast=(0x5b6a6e, .46, .1, 'c'), dark=(0x23292c, .42, .2, 'c'),
  black=(0x101214, .46, 0, 'r'), rubber=(0x0c0d0e, .6, 0, 'r'), dial=(0xe9e4d2, .3, 0, 'r'), felt=(0xb9b5a6, .9, 0, 'r'), cabk=(0x15181a, .45, 0, 'r'), cabo=(0xc4581a, .45, 0, 'r'), cabw=(0xb7b9b0, .45, 0, 'r'), cabr=(0x9a1f14, .45, 0, 'r'), cabb=(0x2c5f7a, .45, 0, 'r'), tapeb=(0xb9bdbd, .30, .9, 'r'), lag=(0xc2c8c9, .26, .9, 'b'),
  tube=(0xa8b2ba, .34, 1, 't'), tubein=(0x8b8a8c, .46, .8, 'i'), chan=(0x0b2f46, .2, 0, 'n'), blanket=(0xc4ab78, .28, .85, 'b'), skin=(0x6d8288, .48, .15, 's'), cutf=(0xf2a20a, .55, 0, 'x'), hullo=(0xdcdfd9, .36, 0, 'h'), hullb=(0x5e9fbc, .36, 0, 'h'), hullk=(0x2c3234, .40, 0, 'h'), tanko=(0xb6bebb, .34, .9, 'm'), tanki=(0x7d949c, .40, .8, 'k'), foam=(0xc79a52, .85, 0, 'f'))
GL = dict(lampw=(0xffe2b0, 30), leda=(0xffa020, 6), ledg=(0x30ff80, 5))
class Nd:  # 少写几个字的节点工具
    def __init__(s, t): s.t = t
    def n(s, kind, ins=None, **kw):
        q = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(q, k, v)
        for k, v in (ins or {}).items(): s.set(q.inputs[k], v)
        return q
    def set(s, i, v):
        if hasattr(v, 'is_output'): s.t.links.new(v, i)
        else: i.default_value = (*v, 1) if i.type == 'RGBA' and len(v) == 3 else v
    def ma(s, op, a, b=0., c=0., clamp=False): q = s.n('Math', operation=op, use_clamp=clamp); s.set(q.inputs[0], a); s.set(q.inputs[1], b); s.set(q.inputs[2], c); return q.outputs[0]
    def mul(s, *a):
        r = a[0]
        for b in a[1:]: r = s.ma('MULTIPLY', r, b)
        return r
    def rng(s, v, a, b, c=0., d=1.): q = s.n('MapRange', interpolation_type='SMOOTHSTEP'); [s.set(q.inputs[i], x) for i, x in enumerate((v, a, b, c, d))]; return q.outputs[0]
    def mix(s, f, a, b): q = s.n('Mix', data_type='RGBA'); s.set(q.inputs[0], f); s.set(q.inputs[6], a if hasattr(a, 'is_output') else (*a, 1)); s.set(q.inputs[7], b if hasattr(b, 'is_output') else (*b, 1)); return q.outputs[2]
    def noise(s, v, scale, det=5, rough=.55, dist=0.): return s.n('TexNoise', {'Vector': v, 'Scale': scale, 'Detail': det, 'Roughness': rough, 'Distortion': dist}).outputs[0]
    def sc(s, v, *k): return s.n('Mapping', {'Vector': v, 'Scale': k}).outputs[0]
    def tri(s, v, p): return s.ma('ABSOLUTE', s.ma('SUBTRACT', s.ma('FRACT', s.ma('ADD', s.ma('DIVIDE', v, p), .5)), .5))  # 离最近的整数倍多远，单位是周期
    def vsc(s, col, k): return s.n('VectorMath', {0: col, 'Scale': k}, operation='SCALE').outputs[0]
STATE = dict(T=(.45, .80, .70), hot=1., ice=(.62, .2, .95))  # 标杆里三段壁的温度和三个阀的冰，和对比用的游戏局面一致
def heat(w, x):  # 三段壁温沿 x 的过渡，和 model.js 里一样
    T = STATE['T']; a = w.rng(x, .45, 1.30); b = w.rng(x, 1.55, 2.15); t = w.ma('ADD', T[0], w.mul(a, T[1] - T[0])); return w.ma('ADD', t, w.mul(b, T[2] - T[1]))
def glow(w, tw):
    q = [w.mix(w.rng(tw, *r), (0, 0, 0), c) for r, c in (((.34, .66), (.52, .018, .002)), ((.60, .92), (1.25, .42, .015)), ((.88, 1.12), (1.3, .95, .11)))]; o = q[0]
    for e in q[1:]: o = w.n('VectorMath', {0: o, 1: e}, operation='ADD').outputs[0]
    return o
def mat(n):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF'); w = Nd(t); I = b.inputs
    if n in GL: I['Base Color'].default_value = (.02, .02, .02, 1); I['Emission Color'].default_value = (*rgb(GL[n][0]), 1); I['Emission Strength'].default_value = GL[n][1]; return m
    h, ro, me, k = MT[n]; c = rgb(h); P = w.n('NewGeometry').outputs['Position']; X = w.n('SeparateXYZ', {'Vector': P}); x, y, z = X.outputs; dim = lambda q: tuple(v * q for v in c)
    an = w.ma('ARCTAN2', y, z); ab = w.ma('ARCTAN2', y, w.mul(z, -1.)); big = w.noise(P, 1.5, 8, .6); mid = w.noise(P, 9, 6, .6, .3); fine = w.noise(P, 60, 4, .6)
    ea = w.n('AmbientOcclusion', {'Distance': .020}, inside=True, samples=6).outputs['AO']; ca = w.n('AmbientOcclusion', {'Distance': .06}, samples=6).outputs['AO']; edge = w.ma('SUBTRACT', 1., ea); cav = w.ma('SUBTRACT', 1., ca); grime = w.ma('ADD', w.mul(w.rng(cav, .2, .8), .8), w.mul(w.rng(big, .45, .68), .35), clamp=True)
    bump = lambda hgt, st, d=.004: w.n('Bump', {'Height': hgt, 'Strength': st, 'Distance': d}).outputs[0]; col = w.mix(w.rng(big, .3, .7), c, dim(.82)); R = w.ma('ADD', ro, w.mul(w.ma('SUBTRACT', big, .5), .20)); M = me; nrm = None; em = None
    if k in 'mwe':
        T = w.n('Attribute', attribute_name='grain').outputs['Vector']; I['Anisotropic'].default_value = .55; w.set(I['Tangent'], T); g = w.n('Attribute', attribute_name='across').outputs['Fac']; ln = w.n('TexNoise', {'W': w.mul(g, 260.), 'Detail': 3.}, noise_dimensions='1D').outputs[0]
        R = w.ma('ADD', R, w.mul(w.ma('SUBTRACT', ln, .5), .10)); sm = w.rng(w.noise(P, 3., 4), .55, .72); R = w.ma('ADD', R, w.mul(sm, .10)); col = w.mix(w.mul(grime, .70), col, tuple(q * v for q, v in zip(c, (.26, .21, .17)))); col = w.mix(w.mul(w.rng(edge, .2, .6), .35), col, tuple(min(1, q * 1.4) for q in c)); nrm = bump(ln, .05, .001)
        if k == 'w': lon = w.n('Attribute', attribute_name='along').outputs['Fac']; s_ = w.ma('ABSOLUTE', w.ma('SINE', w.mul(lon, 420.))); nrm = bump(s_, .5, .004); col = w.mix(w.rng(big, .35, .65), (.42, .30, .20), (.30, .30, .42))
        if k == 'e': hz = w.noise(P, 4., 4); col = w.mix(w.rng(hz, .36, .50), (.46, .30, .14), (.26, .18, .36)); col = w.mix(w.rng(hz, .52, .64), col, (.18, .24, .36)); col = w.mix(w.mul(grime, .6), col, (.05, .04, .035))
    elif k in 'pcs':
        chip = w.ma('ADD', w.mul(edge, 1.1), w.ma('ADD', w.ma('SUBTRACT', mid, .5), w.mul(w.ma('SUBTRACT', big, .5), .55))); lim = dict(p=.42, c=.42, s=.70)[k]; prim = w.rng(chip, lim, lim + .03); bare = w.rng(chip, lim + .07, lim + .10); hg = w.ma('SUBTRACT', w.mul(w.noise(P, 150 if k != 'c' else 70, 3), .5 if k != 'c' else 1.4), prim)
        col = w.mix(w.mul(grime, .72), col, tuple(q * v for q, v in zip(c, (.32, .27, .22)))); col = w.mix(prim, col, (.28, .26, .17)); col = w.mix(bare, col, (.36, .36, .34)); M = w.ma('MAXIMUM', me, w.mul(bare, .9)); R = w.ma('ADD', R, w.mul(grime, .22), clamp=True)
        if k == 's':  # 一块块蒙皮：搭接缝、环框和长桁下面两排铆钉
            px = w.mul(w.tri(x, .62), .62); arc = w.mul(ab, RI); ps = w.mul(w.tri(arc, 12 * D2R * RI), 12 * D2R * RI); rx = lambda d, o, s_: w.ma('SQRT', w.ma('ADD', w.ma('POWER', w.ma('SUBTRACT', d, o), 2.), w.ma('POWER', w.mul(w.tri(s_, .052), .052), 2.))); rv = w.ma('MINIMUM', rx(px, .070, arc), rx(ps, .075, x)); seam = w.rng(w.mul(w.tri(w.ma('ADD', arc, .16), 36 * D2R * RI), 36 * D2R * RI), .003, .006, 1., 0.); dome_ = w.rng(rv, .003, .010, 1., 0.); hg = w.ma('ADD', w.ma('SUBTRACT', w.mul(dome_, 1.4), seam), w.mul(hg, .15)); col = w.mix(w.mul(w.rng(rv, .009, .017, 1., 0.), .5), col, dim(.35)); col = w.mix(seam, col, dim(.2)); nrm = bump(hg, .8, .005); run_ = w.rng(w.noise(w.sc(P, 9, .7, 9), 1., 5), .52, .70); col = w.mix(w.mul(run_, .5), col, dim(.42))
        else: nrm = bump(hg, .10 if k == 'p' else .25, .004)
    elif k in 'ti':  # 管束：一根根管子的圆背，管子之间积灰发暗，烧红时管背亮、管缝暗
        cnt = w.ma('ADD', 160., w.mul(w.ma('GREATER_THAN', x, RINGX), 160.)); f = w.ma('SUBTRACT', w.mul(w.ma('FRACT', w.mul(an, w.ma('DIVIDE', cnt, TAU))), 2.), 1.); hp = w.ma('SQRT', w.ma('MAXIMUM', .0, w.ma('SUBTRACT', 1., w.mul(f, f)))); gap = w.rng(hp, .10, .55)
        nrm = bump(hp, 1., .011 if k == 't' else .007); tw = w.ma('ADD', heat(w, x), w.mul(w.ma('SUBTRACT', w.noise(P, 5., 3), .5), .10)); tint = w.mix(w.rng(w.noise(w.sc(P, 2.5, 1, 1), 2.2, 5), .38, .62), c, (.40, .27, .16)); tint = w.mix(w.rng(w.noise(w.sc(P, 3, 1, 1), 3.1, 4), .56, .70), tint, (.22, .22, .36)); col = w.mix(gap, tuple(q * .12 for q in c), tint if k == 't' else w.mix(big, (.20, .13, .09), (.05, .04, .04)))
        col = w.mix(w.rng(tw, .30, .75), col, w.vsc(col, .22)); em = w.vsc(glow(w, tw), w.ma('ADD', .16, w.mul(gap, .84))); R = w.ma('ADD', ro, w.mul(w.ma('SUBTRACT', mid, .5), .3))
    elif k == 'n': em = w.vsc(w.mix(w.rng(heat(w, x), .4, 1.), (.02, .30, .55), (.9, .18, .03)), .9); col = c
    elif k == 'b':  # 隔热毯：起皱的箔面
        cr = w.n('TexVoronoi', {'Vector': w.n('VectorMath', {0: P, 1: w.vsc(w.n('TexNoise', {'Vector': P, 'Scale': 7.}).outputs[1], .12)}, operation='ADD').outputs[0], 'Scale': 26.}, feature='DISTANCE_TO_EDGE').outputs[0]; nrm = bump(w.ma('ADD', cr, w.mul(fine, .25)), .34, .012); col = w.mix(w.mul(w.rng(big, .35, .68), .55), c, tuple(q * v for q, v in zip(c, (.55, .42, .32)))); col = w.mix(w.mul(w.rng(cav, .2, .9), .75), col, tuple(q * .30 for q in c))
    elif k == 'x': d = w.ma('ABSOLUTE', w.ma('SUBTRACT', w.ma('FRACT', w.mul(w.ma('SUBTRACT', w.ma('ADD', x, y), z), 9.)), .5)); ha = w.rng(d, .30, .42); col = w.mix(w.mul(ha, .80), c, (.03, .025, .015)); em = w.vsc(col, .22)
    elif k == 'h':
        px = w.mul(w.tri(x, 1.7), 1.7); pa = w.mul(w.tri(an, TAU / 8), TAU / 8 * HR); sm = w.rng(w.ma('MINIMUM', px, pa), .004, .009, 1., 0.); st = w.rng(w.noise(w.sc(P, .25, 5, 5), 1.6, 6), .50, .72); soot = w.rng(x, -1.5, 3.2); col = w.mix(w.mul(st, .45), col, tuple(q * v for q, v in zip(c, (.52, .47, .40)))); col = w.mix(w.mul(soot, w.rng(big, .3, .7), .7), col, (.10, .085, .07)); col = w.mix(sm, col, dim(.25)); nrm = bump(w.ma('SUBTRACT', 1., sm), .5, .006); I['Coat Weight'].default_value = .15
    elif k == 'k':  # 箱内壁：铣出来的方格筋
        gx = w.mul(w.tri(x, .175), .175); ga = w.mul(w.tri(w.mul(ab, TI), .175), .175); g_ = w.rng(w.ma('MINIMUM', gx, ga), .008, .016, 1., 0.); nrm = bump(g_, .9, .018); col = w.mix(g_, dim(.72), c)
    elif k == 'f': nrm = bump(w.ma('ADD', mid, w.mul(fine, .6)), .5, .012); col = w.mix(w.rng(mid, .3, .7), dim(.75), c)
    else: col = w.mix(w.mul(grime, .5), c, tuple(q * .45 for q in c)); nrm = bump(fine, .10, .002)
    ic = STATE['ice']  # 冷的那几处结霜
    if n in ('steel', 'cold', 'alu', 'copper', 'bright', 'lag', 'red', 'skin', 'rib', 'str', 'bolt', 'dark', 'cast', 'green') and max(ic) > 0:
        co = None
        for i, (vx, vy, vz) in enumerate(L['valves']): d = w.n('VectorMath', {0: P, 1: (vx, vy, .0)}, operation='DISTANCE').outputs['Value']; e = w.mul(ic[i] * 1.25, w.ma('EXPONENT', w.mul(w.mul(d, d), -2.4 if n in ('skin', 'rib', 'str') else -4.2))); co = e if co is None else w.ma('MAXIMUM', co, e)
        fr = w.rng(w.ma('ADD', co, w.mul(w.ma('SUBTRACT', w.ma('ADD', w.mul(mid, .5), w.mul(fine, .5)), .5), .9)), .34, .56); col = w.mix(fr, col, (.70, .80, .86)); R = w.ma('ADD', w.mul(R, w.ma('SUBTRACT', 1., fr)), w.mul(fr, .75)); M = w.mul(w.ma('ADD', M, 0.), w.ma('SUBTRACT', 1., fr))
    w.set(I['Base Color'], col); w.set(I['Roughness'], R); w.set(I['Metallic'], M)
    if nrm is not None: w.set(I['Normal'], nrm)
    if em is not None: w.set(I['Emission Color'], em); I['Emission Strength'].default_value = 1. if k == 'x' else 1.35 * STATE['hot'] if k in 'ti' else 1.
    return m
MAT = {}
def org(n): d = NODES[n]; o = np.array(d['pos']); return o + org(d['parent']) if d['parent'] else o
def add(name, pc, at=(0, 0, 0), ov=None):
    sc = bpy.context.scene; m = bpy.data.meshes.new(name); m.from_pydata(pc.v, [], pc.f); ms = sorted(set(pc.mat))
    for q in ms:
        if q not in MAT: MAT[q] = mat(q)
        m.materials.append(ov or MAT[q])
    m.polygons.foreach_set('material_index', [ms.index(q) for q in pc.mat]); m.polygons.foreach_set('use_smooth', [True] * len(pc.f)); m.update(); m.set_sharp_from_angle(angle=math.radians(38))
    FL = np.array([len(f) for f in pc.f]); FS = np.concatenate([[0], np.cumsum(FL)[:-1]]); FI = np.concatenate([np.array(f) for f in pc.f]); UV = np.concatenate([np.array(u, float) for u in pc.uv]); rd = np.array([i in pc.rad for i in pc.isl]); T = grain(np.array(pc.v, float), FS, FL, FI, UV, rd); rr = np.repeat(rd, FL); ac = np.where(rr, np.hypot(UV[:, 0], UV[:, 1]), UV[:, 1])
    a = m.attributes.new('grain', 'FLOAT_VECTOR', 'CORNER'); a.data.foreach_set('vector', T.astype(np.float32).ravel())
    for k, v in (('across', ac), ('along', UV[:, 0])): a = m.attributes.new(k, 'FLOAT', 'CORNER'); a.data.foreach_set('value', v.astype(np.float32))
    o = bpy.data.objects.new(name, m); o.location = tuple(at); sc.collection.objects.link(o); return o
def objects(skip=()):
    by = {}  # 同一种材质的合成一个物体，场景轻一些
    for i, (k, pc) in enumerate(STAT): by.setdefault(i % 24, []).append(pc)
    for i, ps in by.items(): add(f's{i}', join(*ps))
    for n, d in NODES.items():
        if n not in skip: add(n, d['piece'], org(n))
def gpu():
    sc = bpy.context.scene; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; return sc
def light(kind, pos, power, size, col=(1, 1, 1), to=None, hide=False):
    sc = bpy.context.scene; d = bpy.data.lights.new('l', kind); d.energy = power; d.color = col
    if kind == 'AREA': d.size = size
    elif kind == 'SUN': d.angle = size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new('l', d); o.location = pos; sc.collection.objects.link(o)
    if to is not None: o.rotation_euler = (Vector(to) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    if hide: o.visible_glossy = False
    return o
def camera(p, t=None, q=None, fov=36, shift=(0, 0), up=(0, 1, 0)):
    sc = bpy.context.scene; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = p; c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(fov); c.shift_x, c.shift_y = shift; c.clip_end = 400; sc.camera = o
    if q is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (q[3], *q[:3])
    else: z = (Vector(p) - Vector(t)).normalized(); x = Vector(up).cross(z).normalized(); o.rotation_euler = Matrix((x, z.cross(x), z)).transposed().to_euler()
    return o
WARM, COOL = (1, .82, .60), (.62, .82, 1.)
def stage():  # 舱灯、主光、轮廓光、地球的蓝光、火焰
    for p in LAMPS: light('POINT', tuple(np.array(p) * [1, .93, .93]), 34, .05, WARM)
    light('AREA', (-5, 7, 9), 1700, 4, (.93, .97, 1), (-.5, 0, 0)); light('AREA', (7, 4, -7), 700, 3, COOL, (1, 0, 0)); light('AREA', (4, -9, 2), 520, 7, (.30, .55, 1), (1, 0, 0))
    for y, e in ((5.5, 620), (-5.0, 260)): o = light('AREA', (-.5, y, 6.5), e, 1., (1, .97, .92) if y > 0 else (.62, .80, 1), (-.5, 0, 0)); o.data.shape = 'RECTANGLE'; o.data.size, o.data.size_y = 11, 1.1  # 上下两条长柔光箱，金属管上那条高光就是它
    light('AREA', (-.5, .5, 12), 620, 9, (1, .96, .9), (-.5, 0, 0), True)
    for x, e, r in ((.1, 46, .22), (.9, 46, .18), (1.45, 40, .12), (2.2, 80, .25), (3.1, 110, .35), (4.2, 150, .5)): o = light('POINT', (x, 0, 0), e, r, (1, .62, .30)); o.visible_camera = False
