"""程序材质。每个材质都落在 (底色, 金属度, 粗糙度, 法线) 四个口上，渲染时接 Principled，烘焙时改接 Emission。"""
import bpy
from lib import *
ALL = {}

class B:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.tc = s.n('ShaderNodeTexCoord'); s.P = s.tc.outputs['Object']; s.geo = s.n('ShaderNodeNewGeometry'); uv = s.n('ShaderNodeUVMap'); uv.uv_map = 'src'; s.UV = uv.outputs[0]
    def n(s, k, **o):
        x = s.t.nodes.new(k)
        for a, b in o.items(): setattr(x, a, b)
        return x
    def put(s, sock, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)) and len(sock.default_value) == 4: sock.default_value = (*v[:3], 1)
        else: sock.default_value = v
    def f(s, op, a, b=None, c=None, clamp=False):
        x = s.n('ShaderNodeMath', operation=op, use_clamp=clamp); s.put(x.inputs[0], a); s.put(x.inputs[1], b); s.put(x.inputs[2], c); return x.outputs[0]
    def add(s, a, b): return s.f('ADD', a, b)
    def mul(s, a, b): return s.f('MULTIPLY', a, b)
    def sat(s, a): return s.f('ADD', a, 0., clamp=True)
    def st(s, x, a, b, lo=0., hi=1.):
        q = s.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.put(q.inputs[0], x)
        for i, v in enumerate((a, b, lo, hi)): s.put(q.inputs[i + 1], v)
        return q.outputs[0]
    def vscale(s, v, k, rot=(0, 0, 0)):
        q = s.n('ShaderNodeMapping'); s.put(q.inputs[0], v); q.inputs[2].default_value = rot; q.inputs[3].default_value = k if isinstance(k, (tuple, list)) else (k, k, k); return q.outputs[0]
    def noise(s, v, sc=5., det=5., ro=.55, dist=0., dim='3D'):
        q = s.n('ShaderNodeTexNoise', noise_dimensions=dim)
        if dim == '1D': s.put(q.inputs['W'], v)
        else: s.put(q.inputs['Vector'], v)
        s.put(q.inputs['Scale'], sc); s.put(q.inputs['Detail'], det); s.put(q.inputs['Roughness'], ro); s.put(q.inputs['Distortion'], dist); return q.outputs[0]
    def voro(s, v, sc, feat='F1'): q = s.n('ShaderNodeTexVoronoi', feature=feat); s.put(q.inputs['Vector'], v); s.put(q.inputs['Scale'], sc); return q.outputs['Distance']
    def mix(s, k, a, b, mode='MIX'): q = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode); s.put(q.inputs[0], k); s.put(q.inputs[6], a); s.put(q.inputs[7], b); return q.outputs[2]
    def lerp(s, k, a, b): q = s.n('ShaderNodeMix', data_type='FLOAT'); s.put(q.inputs[0], k); s.put(q.inputs[2], a); s.put(q.inputs[3], b); return q.outputs[0]
    def xyz(s, v): q = s.n('ShaderNodeSeparateXYZ'); s.put(q.inputs[0], v); return q.outputs
    def vec(s, x, y, z): q = s.n('ShaderNodeCombineXYZ'); s.put(q.inputs[0], x); s.put(q.inputs[1], y); s.put(q.inputs[2], z); return q.outputs[0]
    def ao(s, d, inside=False, smp=8): q = s.n('ShaderNodeAmbientOcclusion', samples=smp, inside=inside, only_local=inside); s.put(q.inputs['Distance'], d); return q.outputs['AO']
    def ramp(s, x, stops):
        q = s.n('ShaderNodeValToRGB'); s.put(q.inputs[0], x); e = q.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for a, (p, c) in zip(e, stops): a.position = p; a.color = (*c, 1)
        return q.outputs[0]
    def scratch(s, v, sc=7., k=.62):
        o = None
        for i, r in enumerate(((.3, .2, .5), (1.1, 2.0, -.7), (2.2, .7, 1.9))):
            q = s.st(s.noise(s.vscale(v, (sc * .35, sc * 14, sc * 14), r), 1., 2., .5), k, k + .06); o = q if o is None else s.f('MAXIMUM', o, q)
        return s.mul(o, s.st(s.noise(v, 2.3, 2.), .42, .62))
    def done(s, col, metal, rough, h=None, bs=.3, bd=.004, h2=None, b2=.3, d2=.004, name=None):
        nr = None
        for hh, st, di in ((h, bs, bd), (h2, b2, d2)):
            if hh is None: continue
            b = s.n('ShaderNodeBump'); b.inputs['Strength'].default_value = st; b.inputs['Distance'].default_value = di; s.put(b.inputs['Height'], hh); s.put(b.inputs['Normal'], nr); nr = b.outputs[0]
        p = s.n('ShaderNodeBsdfPrincipled'); s.put(p.inputs['Base Color'], col); s.put(p.inputs['Metallic'], metal); s.put(p.inputs['Roughness'], rough); s.put(p.inputs['Normal'], nr); o = s.n('ShaderNodeOutputMaterial'); s.t.links.new(p.outputs[0], o.inputs[0])
        # 烘焙用：底色、(AO, 粗糙, 金属)
        c = s.n('ShaderNodeEmission', name='EC'); s.put(c.inputs[0], col); ao = s.ao(AOD.get(s.m.name, .55), smp=24); q = s.n('ShaderNodeCombineColor'); s.put(q.inputs[0], s.f('POWER', ao, 1.15)); s.put(q.inputs[1], rough); s.put(q.inputs[2], metal); e = s.n('ShaderNodeEmission', name='EO'); s.t.links.new(q.outputs[0], e.inputs[0]); p.name = 'BSDF'; o.name = 'OUT'; ALL[s.m.name] = s.m; return s.m
AOD = {}

def metal(name, a, b=None, rough=.35, rv=.14, bump='cast', bs=.25, wear=0, wc=(.72, .71, .69), wr=.24, dirt=.5, dc=(.030, .022, .014), dd=.07, tarn=0, tc=(.2, .12, .05), scr=.5, oil=.35, metal=1., sc=1., extra=None):
    """通用金属。wear 磨亮的棱，dirt 缝里的油泥，tarn 氧化斑，oil 油膜"""
    s = B(name); P = s.P; n1 = s.noise(P, 2.6 * sc, 6., .6); n2 = s.noise(P, 17. * sc, 5., .6); n3 = s.noise(P, 90. * sc, 3., .6); col = s.mix(s.st(n1, .35, .68), a, b or tuple(x * .72 for x in a)); r = s.add(rough, s.mul(s.f('SUBTRACT', n1, .5), rv * 2)); r = s.add(r, s.mul(s.f('SUBTRACT', n2, .5), rv)); m = metal
    if tarn: t = s.mul(s.st(s.add(s.mul(n1, .6), s.mul(n2, .4)), .46, .66), tarn); col = s.mix(t, col, tc); r = s.add(r, s.mul(t, .16))
    if extra: col, r, m = extra(s, col, r, m, n1, n2)
    if bump == 'cast': h, hs, hd = s.add(s.mul(n3, .6), s.mul(s.noise(P, 42. * sc, 4., .7), .8)), bs, .006
    elif bump == 'turn':
        x = s.xyz(P); rr = s.f('SQRT', s.add(s.mul(x[0], x[0]), s.mul(x[1], x[1]))); q = s.add(rr, s.mul(x[2], 1.37)); h, hs, hd = s.add(s.noise(q, 150., 2., .8, dim='1D'), s.mul(s.noise(q, 34., 2., dim='1D'), .5)), bs, .003; r = s.add(r, s.mul(s.f('SUBTRACT', s.noise(q, 60., 2., dim='1D'), .5), .16))
    elif bump == 'grind': h, hs, hd = s.noise(s.vscale(P, (6, 190, 60), (0, 0, .5)), 1., 3., .6), bs, .002
    elif bump == 'hone': u = s.xyz(s.UV); h = s.add(s.noise(s.add(u[0], s.mul(u[1], .6)), 210., 1., dim='1D'), s.noise(s.f('SUBTRACT', u[0], s.mul(u[1], .6)), 210., 1., dim='1D')); hs, hd = bs, .002
    elif bump == 'peen': h, hs, hd = s.voro(P, 46.), bs, .004
    elif bump == 'weave': u = s.xyz(s.UV); F = 190.; p, q = s.mul(s.add(u[0], u[1]), F), s.mul(s.f('SUBTRACT', u[0], u[1]), F); w = s.mul(s.f('SINE', p), s.f('SINE', q)); h, hs, hd = s.f('ABSOLUTE', w), bs, .008; col = s.mix(s.st(s.f('ABSOLUTE', w), .5, .0), col, tuple(x * .12 for x in a))
    else: h, hs, hd = n3, bs * .4, .003
    if scr: k = s.mul(s.scratch(P), scr); col = s.mix(s.mul(k, .5), col, wc); r = s.add(r, s.mul(k, .1)); h = s.f('SUBTRACT', h, s.mul(k, .5))
    if wear: e = s.f('SUBTRACT', 1., s.ao(.022, True)); w = s.mul(s.st(s.add(e, s.mul(s.f('SUBTRACT', n2, .5), .55)), .30, .52), wear); col = s.mix(w, col, wc); r = s.lerp(w, r, wr); m = s.lerp(w, m, 1.) if m != 1. else 1.
    if dirt: c = s.f('SUBTRACT', 1., s.ao(dd)); d = s.mul(s.st(s.add(c, s.mul(s.f('SUBTRACT', n2, .5), .5)), .32, .80), dirt); col = s.mix(d, col, dc); r = s.lerp(s.mul(d, .7), r, .62); m = s.f('SUBTRACT', m, s.mul(d, .75), clamp=True)
    if oil: q = s.noise(s.vscale(P, (5.5, 1.1, 3.2)), 1., 4., .55, .6); o = s.mul(s.st(q, .54, .70), oil); col = s.mix(o, col, s.mix(.75, col, (.05, .032, .014))); r = s.lerp(o, r, .15)
    return s.done(col, m, s.f('MAXIMUM', s.f('MINIMUM', r, .95), .08), h, hs, hd)

def paint(name, a, b, rough=.36, chip=.6, prim=(.22, .25, .05), under=(.52, .52, .50), bump='cast', bs=.18, dirt=.6, dc=(.022, .018, .012), wrinkle=False, oil=.4, dd=.09, sc=1.):
    """漆面：磕掉的地方先露底漆，再露金属"""
    s = B(name); P = s.P; n1 = s.noise(P, 2.2 * sc, 6., .6); n2 = s.noise(P, 15. * sc, 6., .65); n3 = s.noise(P, 70., 3.); e = s.f('SUBTRACT', 1., s.ao(.035, True)); k = s.add(e, s.mul(s.f('SUBTRACT', n2, .5), .9)); k = s.add(k, s.mul(s.f('SUBTRACT', n1, .5), .4))
    c1 = s.mul(s.st(k, .44, .50), chip); c0 = s.mul(s.st(k, .38, .42), chip); col = s.mix(s.st(n1, .35, .7), a, b); r = s.add(rough, s.mul(s.f('SUBTRACT', n1, .5), .3)); r = s.add(r, s.mul(s.f('SUBTRACT', n2, .5), .16)); col = s.mix(c0, col, prim); r = s.lerp(c0, r, .6); col = s.mix(c1, col, under); r = s.lerp(c1, r, .36); m = c1
    c = s.f('SUBTRACT', 1., s.ao(dd)); d = s.mul(s.st(s.add(c, s.mul(s.f('SUBTRACT', n2, .5), .5)), .30, .78), dirt); col = s.mix(d, col, dc); r = s.lerp(d, r, .62); m = s.f('SUBTRACT', m, d, clamp=True)
    q = s.noise(s.vscale(P, (6., 1.0, 3.)), 1., 4., .55, .5); o = s.mul(s.st(q, .55, .68), oil); col = s.mix(s.mul(o, .7), col, (.018, .012, .006)); r = s.lerp(o, r, .13)
    h = s.add(s.voro(s.vscale(P, 1., (0, 0, 0)), 75., 'SMOOTH_F1'), s.mul(s.noise(P, 48., 4., .6, 1.5), 1.2)) if wrinkle else s.mul(n3, .6); return s.done(col, m, s.f('MAXIMUM', s.f('MINIMUM', r, .95), .08), h, bs, .008 if wrinkle else .003, s.f('SUBTRACT', 1., c0), .35, .004)

def exhaust(name, port, reach, axis=None):
    """烧过的排气管：离排气口越近颜色越深，走一遍回火色"""
    def ex(s, col, r, m, n1, n2):
        v = s.n('ShaderNodeVectorMath', operation='DISTANCE'); s.put(v.inputs[0], s.P); v.inputs[1].default_value = port; d = s.f('DIVIDE', v.outputs['Value'], reach); d = s.add(d, s.mul(s.f('SUBTRACT', n1, .5), .45)); d = s.add(d, s.mul(s.f('SUBTRACT', n2, .5), .12)); c = s.ramp(s.sat(d), [(0., (.20, .19, .185)), (.16, (.155, .19, .24)), (.30, (.085, .13, .27)), (.42, (.16, .085, .20)), (.55, (.33, .14, .07)), (.70, (.46, .28, .10)), (.86, (.42, .34, .25)), (1., (.36, .33, .30))]); return s.mix(.9, col, c), s.add(r, s.mul(s.st(d, .35, .0), .22)), m
    return metal(name, (.40, .37, .34), rough=.33, rv=.16, bump='cast', bs=.16, wear=.25, dirt=.6, dc=(.05, .028, .016), extra=ex, scr=.35, oil=.1)

def build():
    M = {}
    def soot(s, col, r, m, n1, n2):  # 缸头：越靠近排气口越黑
        v = s.n('ShaderNodeVectorMath', operation='DISTANCE'); s.put(v.inputs[0], s.P); v.inputs[1].default_value = (-.34, 3.5, -.5); k = s.mul(s.st(s.add(v.outputs['Value'], s.mul(s.f('SUBTRACT', n1, .5), .7)), .95, .25), .75); return s.mix(k, col, (.035, .028, .022)), s.add(r, s.mul(k, .18)), s.f('SUBTRACT', m, s.mul(k, .5))
    M['cast'] = metal('cast', (.55, .55, .53), (.40, .40, .38), .50, .14, 'cast', .55, wear=.55, wc=(.74, .74, .72), wr=.30, dirt=.75, dc=(.045, .034, .022), extra=soot, oil=.45, metal=.95)
    M['castc'] = metal('castc', (.60, .61, .60), (.47, .48, .47), .40, .14, 'cast', .30, wear=.5, wc=(.78, .78, .76), wr=.22, dirt=.7, oil=.5, metal=1.)
    def heatb(s, col, r, m, n1, n2): y = s.xyz(s.P)[1]; k = s.st(s.add(y, s.mul(s.f('SUBTRACT', n1, .5), .5)), 2.5, 3.3); return s.mix(k, col, (.13, .085, .055)), r, m
    M['barrel'] = metal('barrel', (.120, .126, .138), (.085, .09, .10), .40, .16, 'turn', .10, wear=.65, wc=(.46, .46, .46), wr=.28, dirt=.55, dc=(.040, .028, .018), extra=heatb, scr=.2, oil=.45, dd=.04)
    M['steel'] = metal('steel', (.60, .60, .59), (.50, .50, .50), .26, .12, 'turn', .22, wear=.35, wr=.14, dirt=.55, oil=.5)
    M['ground'] = metal('ground', (.62, .62, .61), (.54, .54, .54), .20, .10, 'grind', .16, wear=.4, wr=.12, dirt=.5, oil=.55)
    M['forge'] = metal('forge', (.50, .50, .50), (.40, .40, .41), .32, .12, 'peen', .16, wear=.6, wc=(.70, .70, .69), wr=.16, dirt=.55, oil=.6)
    M['cad'] = metal('cad', (.58, .54, .44), (.44, .40, .31), .34, .14, 'grind', .10, wear=.6, dirt=.7, oil=.35, sc=2.)
    M['blk'] = metal('blk', (.040, .042, .046), (.028, .029, .032), .36, .12, 'grind', .08, wear=.75, wc=(.42, .42, .42), wr=.26, dirt=.4, oil=.4, sc=1.6)
    M['brass'] = metal('brass', (.74, .50, .19), (.60, .38, .13), .28, .14, 'grind', .10, wear=.55, wc=(.88, .66, .30), wr=.16, dirt=.65, dc=(.05, .03, .012), tarn=.55, tc=(.27, .15, .05), oil=.35)
    M['copper'] = metal('copper', (.78, .36, .20), (.58, .24, .12), .27, .14, 'smooth', .12, wear=.35, wc=(.92, .52, .34), wr=.15, dirt=.55, tarn=.65, tc=(.19, .075, .035), oil=.3)
    M['alu'] = metal('alu', (.68, .68, .66), (.58, .58, .56), .27, .10, 'turn', .25, wear=.35, dirt=.6, oil=.6)
    M['liner'] = metal('liner', (.52, .53, .54), (.42, .43, .44), .20, .08, 'hone', .22, dirt=0, oil=.5, scr=.3)
    M['braid'] = metal('braid', (.62, .47, .30), (.45, .33, .20), .38, .10, 'weave', .7, dirt=.7, dd=.05, oil=.2, scr=0)
    M['cloth'] = metal('cloth', (.42, .030, .018), (.27, .018, .012), .42, .12, 'weave', .55, dirt=.7, dd=.05, oil=.25, scr=0, metal=0.)
    M['rubber'] = metal('rubber', (.018, .018, .019), (.030, .028, .026), .62, .12, 'cast', .15, dirt=.3, oil=.3, scr=.2, wc=(.05, .05, .05), metal=0.)
    M['ceramic'] = metal('ceramic', (.80, .76, .68), (.74, .69, .60), .14, .06, 'smooth', .05, dirt=.5, dc=(.12, .08, .05), scr=0, oil=0, metal=0.)
    M['enamel'] = paint('enamel', (.070, .112, .112), (.052, .086, .088), .30, .85)
    M['wrinkle'] = paint('wrinkle', (.014, .015, .016), (.020, .021, .022), .46, .7, prim=(.06, .06, .06), bs=.55, wrinkle=True, oil=.3)
    M['zinc'] = paint('zinc', (.150, .185, .030), (.115, .140, .026), .50, .75, prim=(.36, .37, .33), under=(.55, .55, .53), oil=.25, dirt=.7)
    M['redp'] = paint('redp', (.40, .022, .014), (.30, .016, .012), .28, .6, prim=(.18, .16, .14), oil=.2)
    M['mint'] = paint('mint', (.22, .42, .39), (.17, .35, .33), .26, .55, prim=(.5, .5, .46), oil=.2)
    M['satin'] = metal('satin', (.60, .605, .61), (.50, .505, .515), .27, .13, 'grind', .13, wear=.7, wc=(.80, .80, .79), wr=.12, dirt=.6, dc=(.028, .022, .015), dd=.05, oil=.35, scr=.75, sc=1.6)
    M['green'] = paint('green', (.022, .150, .118), (.016, .120, .096), .25, .62, prim=(.40, .42, .38), under=(.62, .62, .60), oil=.2, dirt=.55, sc=1.4)
    M['chrome'] = metal('chrome', (.72, .73, .74), (.64, .65, .66), .17, .10, 'smooth', .05, wear=.3, wc=(.80, .80, .80), wr=.12, dirt=.75, dc=(.03, .024, .016), oil=.4, scr=.6, sc=1.5)
    M['enamelw'] = paint('enamelw', (.72, .68, .56), (.62, .57, .45), .32, .5, prim=(.3, .28, .22), oil=.25, dirt=.6)
    M['exhp'] = exhaust('exhp', (-.3, 3.45, -.45), 1.35)
    M['exhc'] = exhaust('exhc', (-.2, 3.15, -1.42), 1.25)
    # 热割枪的割嘴：烧过的紫铜，越靠近火口越黑，往后走一遍回火色
    def burn(s, col, r, m, n1, n2):
        v = s.n('ShaderNodeVectorMath', operation='DISTANCE'); s.put(v.inputs[0], s.P); v.inputs[1].default_value = (.034, .104, .050); d = s.f('DIVIDE', v.outputs['Value'], .30); d = s.add(d, s.mul(s.f('SUBTRACT', n1, .5), .35)); c = s.ramp(s.sat(d), [(0., (.050, .042, .040)), (.14, (.10, .085, .085)), (.30, (.10, .13, .30)), (.44, (.24, .10, .26)), (.60, (.52, .20, .09)), (.82, (.74, .36, .18)), (1., (.78, .36, .20))]); return s.mix(.92, col, c), s.add(r, s.mul(s.st(d, .35, .0), .28)), m
    M['burnt'] = metal('burnt', (.78, .36, .20), (.58, .24, .12), .28, .14, 'smooth', .12, wear=.3, wc=(.92, .52, .34), wr=.15, dirt=.45, extra=burn, oil=.1)
    # 冷风枪的霜：离喇叭口越近越厚，边上碎成一片片
    def frosty(name, a, b, k0, k1, **o):
        def ex(s, col, r, m, n1, n2):
            x = s.xyz(s.P)[0]; g = s.voro(s.P, 26.); f = s.noise(s.P, 9., 6., .7, .8); k = s.st(x, k1, k0); k = s.add(k, s.mul(s.f('SUBTRACT', f, .5), 1.45)); k = s.add(k, s.mul(s.f('SUBTRACT', .35, g), .35)); k = s.st(k, .42, .62); w = s.mix(s.st(f, .38, .66), (.78, .91, .97), (.42, .67, .80)); w = s.mix(s.mul(s.st(n2, .52, .66), .6), w, (.26, .47, .60)); return s.mix(s.mul(k, .94), col, w), s.lerp(k, r, s.add(.52, s.mul(s.f('SUBTRACT', n2, .5), .3))), s.f('SUBTRACT', m, s.mul(k, .92), clamp=True)
        return metal(name, a, b, .27, .13, 'cast', extra=ex, **o)
    M['ice'] = frosty('ice', (.60, .605, .61), (.50, .505, .515), .40, 1.42, bs=.60, wear=.30, wc=(.80, .80, .79), wr=.12, dirt=.25, dc=(.10, .13, .15), dd=.05, oil=0, scr=.3, sc=1.6)
    M['icebody'] = frosty('icebody', (.60, .605, .61), (.50, .505, .515), .84, 1.62, bs=.45, wear=.6, wc=(.80, .80, .79), wr=.12, dirt=.5, dc=(.040, .040, .040), dd=.05, oil=.2, scr=.6, sc=1.6)
    M['snow'] = paint('snow', (.88, .92, .94), (.78, .85, .89), .34, .30, prim=(.5, .55, .56), oil=0, dirt=.25)
    s = B('wood'); g = s.noise(s.vscale(s.P, (1.6, 22., 22.)), 1., 5., .65, .8); f = s.noise(s.vscale(s.P, (5., 130., 130.)), 1., 2.); n1 = s.noise(s.P, 4., 4.); c = s.ramp(g, [(.28, (.085, .030, .010)), (.5, (.23, .092, .030)), (.72, (.37, .175, .062))]); c = s.mix(s.st(f, .58, .68, 0, .6), c, (.05, .018, .006)); c = s.mix(s.st(n1, .5, .72, 0, .55), c, (.05, .022, .010)); M['wood'] = s.done(c, 0., s.add(.30, s.mul(s.f('SUBTRACT', n1, .5), .4)), s.add(g, s.mul(f, .5)), .15, .004)
    s = B('mark'); n = s.noise(s.P, 30., 4.); M['mark'] = s.done(s.mix(s.st(n, .55, .75), (.85, .48, .02), (.45, .24, .02)), 0., .4)
    s = B('ink'); n = s.noise(s.P, 60., 3.); M['ink'] = s.done(s.mix(s.st(n, .5, .75), (.34, .020, .014), (.16, .05, .04)), 0., .42)
    return M
