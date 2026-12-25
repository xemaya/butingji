"""标杆图和选关大图共用的 Cycles 材质：颜色、粗糙度、金属度和游戏里 js/sub/boat.js 的 MT 一致，磨损、掉漆、水渍、字都带上。
用法：from look import *，再 objects() 把整条船放进场景。card.py 和 bench.py 都是例子"""
from hull import *
from mathutils import Matrix, Vector
rgb = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255))
# 颜色、粗糙度、金属度、类别：m 拉丝金属 p 漆面 c 铸件（刷漆，粗面） r 橡胶塑料 f 浮力块 l 内壁 g 玻璃 i 锈铁
MT = dict(ti=(0x72777a, .34, 1, 'm'), frame=(0x858d8e, .25, 1, 'm'), cut=(0xd2d6d4, .17, 1, 'm'), liner=(0xc4cfc4, .44, 0, 'l'), steel=(0x9ba1a3, .28, 1, 'm'), bright=(0xd9dddd, .12, 1, 'm'), bolt=(0x9a9c98, .30, 1, 'm'), dark=(0x2a3033, .42, 0, 'c'), black=(0x0e1012, .42, 0, 'r'), cast=(0x5d7377, .44, 0, 'c'), enamel=(0x8fa39c, .32, 0, 'p'), copper=(0xc8683a, .24, 1, 'm'), brass=(0xc99a45, .24, 1, 'm'), red=(0xb51f12, .28, 0, 'p'), orange=(0xe0620f, .30, 0, 'p'), yellow=(0xf2ad10, .30, 0, 'p'), rubber=(0x0c0d0e, .6, 0, 'r'), ceramic=(0xe9e3d3, .18, 0, 'r'), air=(0x3f87a8, .28, 0, 'p'), sea=(0x167a6c, .30, 0, 'p'), cell=(0x20262b, .4, 0, 'r'), canister=(0xb9bfae, .3, 0, 'p'), foam=(0xd9c598, .72, 0, 'f'), inner=(0x1c2426, .7, 0, 'r'), cutedge=(0xf0d9a0, .6, 0, 'r'), grate=(0x6e7678, .36, 1, 'g5'), iron=(0x4a3a30, .72, 0, 'i'), zinc=(0x9aa2a4, .58, 1, 'z'), seat=(0x1b2a33, .6, 0, 'r'), spool=(0xc7cccd, .14, 1, 'm'), cablr=(0xa81c12, .5, 0, 'r'), cablo=(0xd9600f, .5, 0, 'r'), white=(0xdfe3dd, .32, 0, 'p'), rock=(0x3a332c, .9, 0, 'r'), glassd=(0x0a1820, .05, .4, 'r'))
GL = dict(lampw=(0xffe2b0, 26), lampr=(0xff2008, .4), lampf=(0xdff2ff, 14), lamps=(0xff3010, 2), leda=(0xffa020, 5), ledg=(0x30ff80, 4), scr0=(0x2fd0c0, 2.2), scr1=(0xffb030, 2.0), scr2=(0x58a8ff, 2.2), strobe=(0xffffff, 1))
AC = {}; WEAR = float(os.environ.get('SUB_WEAR', 0))  # 磨损加重多少：大图里船小，用 1
class N_:  # 少写几个字的节点工具
    def __init__(s, t): s.t = t
    def n(s, kind, ins=None, **kw):
        q = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(q, k, v)
        for k, v in (ins or {}).items(): s.set(q.inputs[k], v)
        return q
    def set(s, i, v):
        if hasattr(v, 'links') or hasattr(v, 'is_output'): s.t.links.new(v, i)
        else: i.default_value = v
    def ma(s, op, a, b=0., c=0., clamp=False): q = s.n('Math', operation=op, use_clamp=clamp); s.set(q.inputs[0], a); s.set(q.inputs[1], b); s.set(q.inputs[2], c); return q.outputs[0]
    def rng(s, v, a, b, c=0., d=1.): q = s.n('MapRange', interpolation_type='SMOOTHSTEP'); [s.set(q.inputs[i], x) for i, x in enumerate((v, a, b, c, d))]; return q.outputs[0]
    def mix(s, f, a, b): q = s.n('Mix', data_type='RGBA'); s.set(q.inputs[0], f); s.set(q.inputs[6], a if hasattr(a, 'links') else (*a, 1)); s.set(q.inputs[7], b if hasattr(b, 'links') else (*b, 1)); return q.outputs[2]
    def noise(s, v, scale, det=5, rough=.55, dist=0.): return s.n('TexNoise', {'Vector': v, 'Scale': scale, 'Detail': det, 'Roughness': rough, 'Distortion': dist}).outputs[0]
    def sc(s, v, *k): return s.n('Mapping', {'Vector': v, 'Scale': k}).outputs[0]
def mat(n):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF'); w = N_(t); I = b.inputs
    if n in GL: I['Base Color'].default_value = (.02, .02, .02, 1); I['Emission Color'].default_value = (*rgb(GL[n][0]), 1); I['Emission Strength'].default_value = GL[n][1]; return m
    h, ro, me, k = MT[n]; c = rgb(h); P = w.n('NewGeometry').outputs['Position']; dim = lambda q: tuple(x * q for x in c)
    big = w.noise(P, 1.5, 8, .6); mid = w.noise(P, 9, 6, .6, .3); fine = w.noise(P, 60, 4, .6)
    ea = w.n('AmbientOcclusion', {'Distance': .028}, inside=True, samples=6).outputs['AO']; ca = w.n('AmbientOcclusion', {'Distance': .07}, samples=6).outputs['AO']; edge = w.ma('SUBTRACT', 1., ea); cav = w.ma('SUBTRACT', 1., ca)
    streak = w.rng(w.noise(w.sc(P, 7, .55, 7), 1.4, 6, .62), .47, .66); dirt = w.ma('MULTIPLY', w.rng(big, .40, .62), .80); grime = w.ma('ADD', w.ma('MULTIPLY', w.rng(cav, .18, .75), .8), w.ma('MULTIPLY', dirt, streak), clamp=True)
    bump = lambda hgt, st, d=.004: w.n('Bump', {'Height': hgt, 'Strength': st, 'Distance': d}).outputs[0]
    col = w.mix(w.rng(big, .3, .7), c, dim(.80)); R = w.ma('ADD', ro, w.ma('MULTIPLY', w.ma('SUBTRACT', big, .5), .22)); M = me; nrm = None
    if k == 'm' or k == 'g5':  # 金属：高光顺着纹路拉长，纹路本身几乎看不见
        T = w.n('Attribute', attribute_name='grain').outputs['Vector']; I['Anisotropic'].default_value = .62; w.set(I['Tangent'], T); g = w.n('Attribute', attribute_name='across').outputs['Fac']
        ln = w.n('TexNoise', {'W': w.ma('MULTIPLY', g, 260.), 'Detail': 3.}, noise_dimensions='1D').outputs[0]; R = w.ma('ADD', R, w.ma('MULTIPLY', w.ma('SUBTRACT', ln, .5), .10)); sm = w.rng(w.noise(w.sc(P, 3, 3, 3), 1., 4), .55, .70); R = w.ma('ADD', R, w.ma('MULTIPLY', sm, .10)); col = w.mix(w.ma('MULTIPLY', grime, .75), col, tuple(q * z for q, z in zip(c, (.24, .20, .16)))); col = w.mix(w.ma('MULTIPLY', w.rng(edge, .20, .60), .35), col, tuple(min(1, q * 1.5) for q in c)); R = w.ma('ADD', R, w.ma('MULTIPLY', grime, .30), clamp=True); nrm = bump(ln, .05, .001)
    elif k in 'pcl':  # 漆：边角露底漆和铁，往下拖锈水
        chip = w.ma('ADD', w.ma('MULTIPLY', edge, 1.15), w.ma('ADD', w.ma('MULTIPLY', w.ma('SUBTRACT', mid, .5), 1.0), w.ma('MULTIPLY', w.ma('SUBTRACT', big, .5), .55))); lim = dict(p=.36, c=.38, l=.62)[k] - .10 * WEAR; prim = w.rng(chip, lim, lim + .03); bare = w.rng(chip, lim + .07, lim + .10)
        if k == 'p': sp = w.noise(P, 3.1, 9, .70, .2); prim = w.ma('MAXIMUM', prim, w.rng(sp, .612 - .035 * WEAR, .620 - .035 * WEAR)); bare = w.ma('MAXIMUM', bare, w.rng(sp, .640 - .035 * WEAR, .648 - .035 * WEAR))
        scr = w.rng(w.noise(w.sc(P, 1.2, 40, 6), 1.3, 2), .735, .75)
        fade = w.mix(w.rng(big, .35, .75), c, tuple(q * .86 + .035 for q in c)); col = w.mix(w.ma('MULTIPLY', grime, .72 + .2 * WEAR, clamp=True), fade, tuple(q * z for q, z in zip(c, (.30, .25, .19)))); rust = w.ma('MULTIPLY', w.rng(w.noise(w.sc(P, 16, .9, 16), 1., 4), .60, .74), w.rng(cav, .10, .45)); col = w.mix(w.ma('MULTIPLY', rust, .55), col, (.16, .055, .018)); col = w.mix(w.ma('MULTIPLY', scr, .35), col, tuple(min(1, q * 1.3 + .08) for q in c)); col = w.mix(prim, col, (.20, .21, .20) if k != 'p' else (.36, .33, .27)); col = w.mix(bare, col, (.33, .32, .30)); M = w.ma('MULTIPLY', bare, .9); R = w.ma('ADD', w.ma('ADD', R, w.ma('MULTIPLY', grime, .25)), w.ma('MULTIPLY', prim, .12), clamp=True); hg = w.ma('SUBTRACT', w.ma('MULTIPLY', w.noise(P, 150 if k == 'p' else 70, 3), .5 if k == 'p' else 1.4), prim); nrm = bump(hg, .10 if k == 'p' else .22, .004)
        if k == 'p': I['Coat Weight'].default_value = .20; I['Coat Roughness'].default_value = .10
    elif k == 'f':  # 浮力块：灌注成型，表面细密，沾了水渍
        por = w.n('TexVoronoi', {'Vector': P, 'Scale': 46.}).outputs[0]; col = w.mix(w.ma('MULTIPLY', w.rng(big, .35, .72), .5), c, tuple(q * z for q, z in zip(c, (.70, .66, .58)))); col = w.mix(w.ma('MULTIPLY', w.ma('ADD', w.ma('MULTIPLY', streak, .55), w.rng(cav, .10, .8), clamp=True), .75), col, tuple(q * z for q, z in zip(c, (.27, .24, .19)))); col = w.mix(w.ma('MULTIPLY', w.rng(edge, .16, .5), .5), col, tuple(min(1, q * 1.25 + .04) for q in c)); nrm = bump(w.ma('ADD', w.ma('MULTIPLY', fine, .8), w.ma('MULTIPLY', w.rng(por, .0, .16), .6)), .30, .004)
    elif k == 'i': col = w.mix(w.rng(mid, .35, .65), (.030, .022, .018), (.17, .065, .022)); col = w.mix(w.ma('MULTIPLY', w.rng(edge, .2, .5), .5), col, (.22, .19, .17)); nrm = bump(w.ma('ADD', mid, w.ma('MULTIPLY', fine, .5)), .45, .010)
    elif k == 'z': col = w.mix(w.rng(mid, .40, .62), c, (.20, .21, .20)); R = w.ma('ADD', .42, w.ma('MULTIPLY', mid, .4)); nrm = bump(w.ma('ADD', mid, w.ma('MULTIPLY', fine, .4)), .35, .012)
    else: col = w.mix(w.ma('MULTIPLY', grime, .55), c, tuple(q * .45 for q in c)); nrm = bump(fine, .10, .002)
    if k == 'g5':  # 花纹格栅：游戏里是贴图挖孔，这里也一样
        fx = lambda ax: w.ma('ABSOLUTE', w.ma('SUBTRACT', w.ma('FRACT', w.ma('MULTIPLY', w.n('SeparateXYZ', {'Vector': P}).outputs[ax], 15.)), .5)); hole = w.rng(w.ma('MAXIMUM', fx(0), fx(2)), .30, .24); col = w.mix(hole, col, (.004, .005, .006)); M = w.ma('SUBTRACT', 1., hole)
    w.set(I['Base Color'], col); w.set(I['Roughness'], R); w.set(I['Metallic'], M)
    if nrm is not None: w.set(I['Normal'], nrm)
    return m
MAT = {}
def org(n): d = NODES[n]; o = np.array(d['pos']); return o + org(d['parent']) if d['parent'] else o
def add(name, pc, at=(0, 0, 0), ov=None):
    sc = bpy.context.scene; m = bpy.data.meshes.new(name); m.from_pydata(pc.v, [], pc.f); ms = sorted(set(pc.mat))
    for q in ms:
        if q not in MAT: MAT[q] = mat(q)
        m.materials.append(ov or MAT[q])
    m.polygons.foreach_set('material_index', [ms.index(q) for q in pc.mat]); m.polygons.foreach_set('use_smooth', [True] * len(pc.f)); m.update(); m.set_sharp_from_angle(angle=math.radians(38))
    FL = np.array([len(f) for f in pc.f]); FS = np.concatenate([[0], np.cumsum(FL)[:-1]]); FI = np.concatenate([np.array(f) for f in pc.f]); UV = np.concatenate([np.array(u, float) for u in pc.uv]); rd = np.array([i in pc.rad for i in pc.isl]); T = grain(np.array(pc.v, float), FS, FL, FI, UV, rd); ac = np.where(np.repeat(rd, FL), np.hypot(UV[:, 0], UV[:, 1]), UV[:, 1])
    a = m.attributes.new('grain', 'FLOAT_VECTOR', 'CORNER'); a.data.foreach_set('vector', T.astype(np.float32).ravel()); a = m.attributes.new('across', 'FLOAT', 'CORNER'); a.data.foreach_set('value', ac.astype(np.float32)); o = bpy.data.objects.new(name, m); o.location = tuple(at); sc.collection.objects.link(o); return o
# ---------- 字：和游戏里同一批贴画，做成薄薄一层实体，边缘磨花 ----------
def ink(c, wear=.62, emit=0):
    m = bpy.data.materials.new('ink'); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF'); w = N_(t); P = w.n('NewGeometry').outputs['Position']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .45; w.set(b.inputs['Alpha'], w.rng(w.ma('ADD', w.noise(P, 13, 7, .68), w.ma('MULTIPLY', w.noise(P, 90, 2), .12)), wear + .05, wear + .03)); return m
def text(s, x, y, z, w, h, m, font, k=.72):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.font = font; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.size = 1; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); d = o.dimensions; q = min(w / max(d.x, 1e-6), h * k / max(d.y, 1e-6)); bb = [Vector(v) for v in o.bound_box]; mx, my = (bb[0].x + bb[6].x) / 2, (bb[0].y + bb[6].y) / 2; o.scale = (q, q, q); o.location = (x - mx * q, y - my * q, z); o.data.materials.append(m); o.visible_shadow = False; return o
def quad(x, y, z, w, h, m): me = bpy.data.meshes.new('q'); me.from_pydata([(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z)], [], [(0, 1, 2, 3)]); me.materials.append(m); o = bpy.data.objects.new('q', me); bpy.context.scene.collection.objects.link(o); o.visible_shadow = False; return o
def decals():
    font = next((bpy.data.fonts.load(f) for f in ('/System/Library/Fonts/STHeiti Medium.ttc', '/System/Library/Fonts/Hiragino Sans GB.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc') if os.path.exists(f)), None); dk, wt, yl, bk = ink((.010, .012, .012)), ink((.72, .75, .72), .70), ink((.62, .36, .02), .72), ink((.012, .014, .015), .75); fo = ink((.10, .075, .035), .56); wh = ink((.66, .63, .52), .8); rd = ink((.45, .02, .01), .8); gn = ink((.03, .22, .06), .8)
    for e in DECALS:
        x, y, z = e['p']; z += .003
        if e['t'] == 'dial':
            r = e['s']; me = add('dial', cyl(r, .001, 40, 0, 'white'), (x, y, z - .001)); me.data.materials[0] = wh; pt = Piece()
            for i in range(31): a = -3.93 + i / 30 * 4.71; l = .10 if i % 5 else .22; pt.add(box(r * l, r * (.018 if i % 5 else .04), .0006, 0).at(x=r * (.90 - l / 2)).at(rz=-a))
            pt.add(box(r * .78, r * .05, .0006, 0).at(x=r * .30).at(rz=.9)); o = add('ticks', pt, (x, y, z + .002)); o.data.materials[0] = bk
            for a0, a1, m in ((-.85, .35, rd), (1.1, 2.4, gn)): o = add('arc', lathe([(r * .75, 0), (r * .85, 0)], 24, 'red', a0, a1), (x, y, z + .001)); o.data.materials[0] = m
            text('MPa', x, y - r * .56, z + .001, r, r * .22, bk, font); continue
        w, h = e['s']; s = e['style']
        if s in ('plate', 'warn'): quad(x, y, z, w, h, bk if s == 'plate' else yl); text(e['text'], x, y, z + .0015, w * .88, h, wt if s == 'plate' else bk, font, .58)
        else: text(e['text'], x, y, z, w * .98, h, fo if s == 'foam' else dk, font, .80 if s != 'foam' else .60)
def objects(cover=True, skip=('leaf',)):
    for i, (k, pc) in enumerate(STAT): add(f's{i}', pc)
    for n, d in NODES.items():
        if d['group'] not in skip and (cover or d['group'] not in ('cover', 'disc')): add(n, d['piece'], org(n))
    decals()
def gpu():
    sc = bpy.context.scene; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; return sc
