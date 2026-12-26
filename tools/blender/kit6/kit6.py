# 新六件工具的效果图。工作端朝 -x，手柄朝 +x 或 -z，y 负方向朝镜头。和小机器人一套：米白外壳、墨绿、黑，一条青色灯
import bpy, math, numpy as np
from mathutils import Vector, Matrix
from math import pi, sin, cos, radians as rad
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection
I4 = Matrix.Identity(4); CUR = [None, I4]
T = lambda x, y=0, z=0: Matrix.Translation((x, y, z)); R = lambda a, ax='Y': Matrix.Rotation(rad(a), 4, ax)
def hexc(h): v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v] + [1]
def mat(name, col, rough=.35, metal=0, coat=0, emit=None, es=0, trans=0, sss=0, ior=1.45, bump=0, bs=60):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; b = p.inputs
    b['Base Color'].default_value = hexc(col); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal; b['Coat Weight'].default_value = coat; b['Coat Roughness'].default_value = .06; b['Transmission Weight'].default_value = trans; b['Subsurface Weight'].default_value = sss; b['Subsurface Scale'].default_value = .05; b['IOR'].default_value = ior
    if emit: b['Emission Color'].default_value = hexc(emit); b['Emission Strength'].default_value = es
    if bump: n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bs; n.inputs['Detail'].default_value = 6; q = nt.nodes.new('ShaderNodeBump'); q.inputs['Strength'].default_value = bump; q.inputs['Distance'].default_value = .03; nt.links.new(n.outputs[0], q.inputs['Height']); nt.links.new(q.outputs[0], b['Normal'])
    return m
SH = mat('shell', '#f1eee2', .30, 0, .7, sss=.06); AC = mat('acc', '#2f9f8f', .34, 0, .5); GU = mat('gum', '#202a29', .55); GU2 = mat('gum2', '#141b1a', .7); ST = mat('steel', '#cdd3d3', .20, 1); GM = mat('gun', '#7a868d', .27, 1); DK = mat('dark', '#0b1214', .08, 0, 1); BK = mat('black', '#050807', .8)
CU = mat('copper', '#d98a5a', .24, 1); CE = mat('ceramic', '#e9e4da', .5); LED = mat('led', '#000000', .4, emit='#74e4f2', es=5); GL = mat('glass', '#ffffff', .02, 0, 0, trans=1, ior=1.18); OIL = mat('oil', '#e89a1c', .05, trans=.35, ior=1.3, emit='#e07c08', es=.55); LN = mat('ln2', '#7fd4ff', .08, trans=.6, ior=1.2, emit='#58bfff', es=.35)
FR = mat('frost', '#eaf7fb', .55, sss=.2, bump=.28, bs=34); TI = mat('ti', '#8b7fb0', .22, 1); TI2 = mat('ti2', '#c79a5e', .22, 1); AL = mat('alu', '#aeb8bb', .28, 1); PR = mat('print', '#2b3a38', .5); ARC = mat('arc', '#000000', .4, emit='#8fd0ff', es=26); ARC2 = mat('arc2', '#000000', .4, emit='#ffffff', es=60); XR = mat('xr', '#000000', .4, emit='#58d9ee', es=1.7); XD = mat('xd', '#000000', .4, emit='#1c7f92', es=.8); XB = mat('xb', '#000000', .4, emit='#e9fdff', es=4.5); HOTR = mat('hot', '#000000', .4, emit='#ff7a3a', es=3)
def soft(name, col, es, k, pw):  # 中间亮、边上化开的光晕和冷雾
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; N.clear(); L = nt.links; o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = hexc(col); e.inputs[1].default_value = es; t = N.new('ShaderNodeBsdfTransparent'); x = N.new('ShaderNodeMixShader'); g = N.new('ShaderNodeLayerWeight'); g.inputs[0].default_value = .5; a = N.new('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[0].default_value = 1; p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = pw; q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = k
    L.new(g.outputs['Facing'], a.inputs[1]); L.new(a.outputs[0], p.inputs[0]); L.new(p.outputs[0], q.inputs[0]); L.new(q.outputs[0], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(e.outputs[0], x.inputs[2]); L.new(x.outputs[0], o.inputs[0]); return m
HALO = soft('halo', '#4a9cff', 1.0, .30, 6); HALO2 = soft('halo2', '#9fd0ff', 2.0, .50, 3.6); FOG = soft('fog', '#cfeef8', .8, .42, 2.4); FX = [1]; POSE = dict(claw=0, pump=0, oil=None, heat=0)
FLM = soft('flm', '#ff5a08', 1.25, .92, 1.1); FLM2 = soft('flm2', '#ffc050', 1.5, .95, .9); HALOH = soft('haloh', '#ff7a2a', .9, .30, 6)
SEG, TAG = [1], ['']; q_ = lambda n, lo=8: n if SEG[0] == 1 else max(lo, int(n * SEG[0]))
def tag(k=''): TAG[0] = k  # 从这里往后的零件归哪一部分，js/gear.js 按这个名字单独动
def obj(v, f, m, smooth=True, M=I4):
    me = bpy.data.meshes.new('o'); me.from_pydata([tuple(map(float, p)) for p in v], [], f); me.update(); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new('o', me); C.objects.link(o); o.matrix_world = CUR[1] @ M; o.parent = CUR[0]; o['tag'] = TAG[0]; return o
def rings(L, m, M=I4, cap=(1, 1), smooth=True):  # 一圈一圈的点连成面，两头收口
    n = len(L[0]); v = [p for r in L for p in r]; f = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(L) - 1) for i in range(n)]
    for e, k in ((0, 0), (1, len(L) - 1)):
        if cap[e]: c = np.mean(np.array(L[k]), 0); v.append(c); q = len(v) - 1; f += [(q, k * n + (i + 1) % n, k * n + i) if not e else (q, k * n + i, k * n + (i + 1) % n) for i in range(n)]
    o = obj(v, [t[::-1] for t in f], m, smooth, M); return o
def sect(x, cy, cz, ry, rz, p, n=72): return [(x, cy + ry * np.sign(cos(t)) * abs(cos(t)) ** (2 / p), cz + rz * np.sign(sin(t)) * abs(sin(t)) ** (2 / p)) for t in np.linspace(0, 2 * pi, q_(n, 16), endpoint=False)]
def pill(x0, x1, ry, rz, m, p=2.6, r=.07, M=I4, k=None, r1=None, n=72):  # 圆角的方圆柱，沿 x。k(t) 是中间的粗细
    st = 22 if k or SEG[0] == 1 else 2; st = st if SEG[0] == 1 or st == 2 else 7; k = k or (lambda t: 1); r1 = r if r1 is None else r1; L = []; A = np.linspace(0, pi / 2, q_(9, 2 if r < .03 else 4))
    for a in A: L.append(sect(x0 + r - r * cos(a), 0, 0, ry * k(0) - r + r * sin(a), rz * k(0) - r + r * sin(a), p, n))
    for t in np.linspace(0, 1, st)[1:-1]: L.append(sect(x0 + r + (x1 - r1 - x0 - r) * t, 0, 0, ry * k(t), rz * k(t), p, n))
    for a in A[::-1]: L.append(sect(x1 - r1 + r1 * cos(a), 0, 0, ry * k(1) - r1 + r1 * sin(a), rz * k(1) - r1 + r1 * sin(a), p, n))
    return rings(L, m, M)
def lathe(pr, m, M=I4, n=80, cap=(0, 0)): n = n if n <= 6 else q_(n, 12); return rings([[(z, r * cos(2 * pi * i / n), r * sin(2 * pi * i / n)) for i in range(n)] for r, z in pr], m, M, cap)  # 母线 (半径, x)
def cyl(x0, x1, R0, m, r=.02, M=I4, n=80): return pill(x0, x1, R0, R0, m, 2, r, M, n=n)
def tor(R0, r, m, M=I4, n=120, k=20): n, k = q_(n, 24), q_(k, 7); return rings([[(r * sin(a), (R0 + r * cos(a)) * cos(2 * pi * i / n), (R0 + r * cos(a)) * sin(2 * pi * i / n)) for i in range(n)] for a in np.linspace(0, 2 * pi, k)], m, M, (0, 0))  # 圆环，轴沿 x
def tube(P, r, m, M=I4, taper=None, n=20):
    n = q_(n, 8); P = np.array(P, float); P = P if SEG[0] == 1 else P[np.unique(np.linspace(0, len(P) - 1, max(7, int(len(P) * SEG[0]))).round().astype(int))]; L = []; up = np.array([0, 1., 0])
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, up); u = u / np.linalg.norm(u) if np.linalg.norm(u) > .05 else np.array([1., 0, 0]); w = np.cross(u, d); q = r * (taper(i / (len(P) - 1)) if taper else 1); L.append([p + (u * cos(a) + w * sin(a)) * q for a in np.linspace(0, 2 * pi, n, endpoint=False)])
    return rings(L, m, M)
def bez(a, b, c, d, n=30): a, b, c, d = map(lambda q: np.array(q, float), (a, b, c, d)); return [a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3 for t in np.linspace(0, 1, n)]
def ball(p, r, m, sq=1): return rings([[(p[0] + r * cos(a), p[1] + r * sin(a) * cos(b), p[2] + r * sin(a) * sin(b)) for b in np.linspace(0, 2 * pi, 40, endpoint=False)] for a in np.linspace(.02, pi - .02, 24)], m)
def plate(ol, y, h, m, M=I4, bev=.012):  # xz 平面上的外形，往镜头方向拉出 h
    ol = np.array(ol, float); c = ol.mean(0); g = lambda s, yy: [(x, yy, z) for x, z in c + (ol - c) * s]; w = 1 - bev / np.abs(ol - c).max(); return rings([g(1, y), g(1, y - h + bev), g(w, y - h)], m, M, (1, 1), False)
def screw(x, y, z, r=.040, M=I4):
    Q = M @ T(x, y, z) @ R(-90, 'Z'); lathe([(0, .016), (r * .8, .016), (r, .006), (r, -.03)], GM, Q, 32); lathe([(0, .0165), (r * .45, .0165)], BK, Q, 6)
def led(x0, x1, y, z, M=I4, w=.022): pill(x0 - .022, x1 + .022, .02, w + .020, DK, 4, .018, M @ T(0, y + .006, z)); pill(x0, x1, .018, w, LED, 4, .014, M @ T(0, y - .006, z))
def seam(x, ry, rz, p=2.6, M=I4, w=.007): pill(x - w, x + w, ry + .003, rz + .003, GU2, p, .006, M)  # 分模线
def grip(M, L=1.0, foot=None):  # 全套共用的手柄，沿 +x 往下长：黑胶前脸、米白后背、绿环
    pill(-.12, L, .165, .225, SH, 2.5, .09, M); pill(.02, L - .06, .178, .165, GU, 2.6, .08, M @ T(0, 0, .085))
    for i in range(6): pill(.12 + i * .115, .185 + i * .115, .187, .150, GU2, 2.6, .028, M @ T(0, 0, .098))
    pill(L - .04, L + .07, .195, .255, AC, 2.6, .045, M); pill(L + .05, L + .13, .175, .235, GU, 2.6, .035, M)
def trigger(M): pill(0, .30, .075, .075, AC, 2.4, .05, M)
# ============ 六件 ============
def wrench():  # 冲击扳手
    H = lambda t: .118 / cos((t % (pi / 3)) - pi / 6); n = 96; A = [2 * pi * i / n for i in range(n)]; c = lambda x, r: [(x, r * cos(a), r * sin(a)) for a in A]; h = lambda x, k=1: [(x, k * H(a) * cos(a), k * H(a) * sin(a)) for a in A]
    tag('s'); rings([c(-1.02, .20), c(-1.05, .235), c(-1.42, .235), c(-1.50, .222), c(-1.525, .195), h(-1.525, 1.06), h(-1.50), h(-1.20)], ST, cap=(1, 0)); rings([h(-1.24, 1.02), h(-1.245, .98)], BK); tor(.238, .012, AC, T(-1.12)); tag()
    lathe([(.13, -1.06), (.13, -.98), (.19, -.96), (.235, -.90), (.25, -.86), (.27, -.85), (.27, -.80), (.30, -.79), (.372, -.66), (.385, -.62), (.385, -.36), (.36, -.33), (.36, -.28)], AL)
    for i in range(10): pill(-.60, -.40, .034, .016, GU2, 3, .012, R(i * 36 + 18, 'X') @ T(0, 0, .380) @ R(90, 'X') @ R(90, 'X'))
    tor(.270, .024, DK, T(-.825)); tor(.279, .017, LED, T(-.832)); tor(.386, .014, AC, T(-.655)); tor(.386, .014, GU2, T(-.375))
    pill(-.28, .74, .375, .405, SH, 2.7, .08, k=lambda t: 1 + .03 * sin(pi * t)); seam(.50, .381, .411, 2.7); seam(-.20, .378, .408, 2.7); pill(-.32, .80, .345, .375, GU2, 2.7, .05); pill(.78, 1.03, .37, .40, AC, 2.7, .11, r1=.13)
    for i in range(4): pill(.83, .99, .05, .018, BK, 3, .012, T(0, -.345, -.13 + i * .085))
    led(-.10, .40, -.386, .12); screw(-.10, -.365, -.22, .032); screw(.40, -.365, -.22, .032); screw(.62, -.365, -.22, .032); pill(-.10, .40, .02, .070, GU, 3, .015, T(0, -.377, -.03)); [pill(-.05 + i * .085, -.01 + i * .085, .02, .045, AL, 3, .012, T(0, -.388, -.03)) for i in range(5)]
    G = T(.22, 0, -.34) @ R(80); grip(G, .92); trigger(T(-.03, 0, -.50) @ R(84)); pill(-.32, .46, .285, .150, SH, 3.4, .07, T(.30, 0, -1.50) @ R(-6)); pill(-.33, .47, .292, .05, AC, 3.4, .03, T(.29, 0, -1.60) @ R(-6))
def claw():  # 伸缩抓钳
    lathe([(.0, .18), (.205, .18), (.215, .15), (.215, -.10), (.195, -.13), (.10, -.13)], GM); tor(.217, .020, AC, T(-.06)); lathe([(.162, -.05), (.162, -.40), (.150, -.42), (.05, -.42)], AL); tor(.164, .017, AC, T(-.375)); d = POSE['claw']; h = T(max(-.30, min(.31, d * .5))); tag('m'); lathe([(.124, -.08), (.124, -.74), (.112, -.76), (.03, -.76)], ST, h); tor(.126, .014, AC, h @ T(-.715)); tag('i'); lathe([(.088, -.40), (.088, -1.12)], ST, T(d)); tag('x'); [tube(bez((.10, .10 * q, .215), (-.30 + d * .4, .16 * q, .33 + max(d, 0) * .22), (-.75 + d * .7, .15 * q, .33 + max(d, 0) * .22), (-1.10 + d, .08 * q, .17)), .022, GU) for q in (-1, 1)]; CUR[1] = T(d); tag('i')
    pill(-1.34, -1.06, .185, .185, SH, 2.2, .08); lathe([(.187, -1.22), (.193, -1.21), (.193, -1.17), (.187, -1.16)], AC); lathe([(0, -1.345), (.10, -1.345), (.12, -1.32)], GU2)
    for a in (90, 210, 330):
        Q = T(-1.24) @ R(a, 'X') @ R(0); tag('f%d' % (a // 120))
        lathe([(0, -.085), (.075, -.085), (.085, -.07), (.085, .07), (.075, .085), (0, .085)], AC, Q @ T(0, 0, .19) @ R(90, 'Z'), 40)
        seg = lambda p, q, w0, w1, h0, h1, m, off=0: (lambda d, L: rings([[(x * L, y * (w0 + (w1 - w0) * x) * s, off + zz * (h0 + (h1 - h0) * x) * s) for y, zz in [(np.sign(cos(t)) * abs(cos(t)) ** .72, np.sign(sin(t)) * abs(sin(t)) ** .72) for t in np.linspace(0, 2 * pi, 40, endpoint=False)]] for x, s in [(-.12, .35), (-.10, .72), (-.05, .94), (0, 1)] + [(k, 1) for k in np.linspace(.1, .9, 9)] + [(1, 1), (1.05, .94), (1.09, .72), (1.11, .35)]], m, Q @ T(p[0], 0, p[1]) @ R(-math.degrees(math.atan2(d[1], d[0])))))(np.subtract(q, p), float(np.hypot(*np.subtract(q, p))))
        seg((-.02, .22), (-.33, .44), .078, .070, .070, .062, SH); seg((-.35, .44), (-.73, .13), .070, .040, .062, .034, SH); seg((-.40, .375), (-.735, .100), .054, .034, .034, .022, GU, 0); lathe([(0, -.078), (.055, -.078), (.062, -.066), (.062, .066), (.055, .078), (0, .078)], GM, Q @ T(-.345, 0, .445) @ R(90, 'Z'), 36)
    CUR[1] = I4; tag(); pill(.14, .80, .270, .285, SH, 2.6, .09); seam(.30, .270, .285); seam(.70, .270, .285); pill(.10, .86, .24, .255, GU2, 2.6, .05); pill(.84, .97, .285, .300, AC, 2.6, .045); led(.36, .64, -.279, .07); screw(.37, -.262, -.12, .028); screw(.63, -.262, -.12, .028)
    pill(.95, 1.80, .205, .225, GU, 2.5, .07, k=lambda t: 1 - .10 * sin(pi * t))
    for i in range(7): pill(1.03 + i * .095, 1.085 + i * .095, .207, .227, GU2, 2.5, .025)
    pill(1.76, 1.94, .235, .255, SH, 2.6, .06); pill(1.92, 1.99, .19, .21, AC, 2.6, .03); tube(bez((.42, 0, -.28), (.52, 0, -.50), (.80, 0, -.60), (1.10, 0, -.36)), .042, AC); ball((1.10, 0, -.36), .055, AC); lathe([(0, -.05), (.05, -.05), (.06, -.04), (.06, .04), (.05, .05), (0, .05)], GM, T(.43, 0, -.27) @ R(90, 'Z'), 30)
def torch():  # 焊割枪
    D = T(-1.44, 0, -.62) @ R(-52) @ Matrix.Scale(1.26, 4)  # 枪口的朝向：x 正方向往枪身
    if POSE['heat']:
        for q, k, m in ((.0, 1, FLM), (.0, .55, FLM2)): o = lathe([(.036 * (1 - t) ** .5 * (k > .9) + .118 * k * sin(pi * t ** .62) ** 1.15, .02 - .66 * k * t) for t in np.linspace(1, 0, 40)], m, D); o.visible_shadow = False
    else: lathe([(0, -.34), (.018, -.30), (.040, -.18), (.052, -.06), (.034, .02)], ARC, D)
    [setattr(ball(tuple(D @ Vector((-.10 - .15 * POSE['heat'], 0, 0))), k, m), 'visible_shadow', False) for k, m in (((.55, HALOH),) if POSE['heat'] else ((.50, HALO), (.17, HALO2))) if FX[0]]; POSE['heat'] or lathe([(0, -.24), (.012, -.2), (.024, -.10), (.026, 0)], ARC2, D); tag('n'); lathe([(.030, .0), (.050, -.012), (.060, .01), (.062, .10)], CU, D, cap=(0, 0)); lathe([(.072, .055), (.092, .05), (.100, .07), (.112, .13)], TI, D); lathe([(.112, .13), (.126, .21)], TI2, D); tag(); lathe([(.126, .21), (.150, .34), (.150, .40), (.10, .42)], AL, D); tor(.152, .016, CU, D @ T(.37))
    lathe([(.13, .40), (.165, .41), (.165, .60), (.13, .62)], GM, D);
    for i in range(5): lathe([(.10, .0), (.205 - .008 * i, .0), (.210 - .008 * i, .010), (.210 - .008 * i, .024), (.205 - .008 * i, .034), (.10, .034)], GM, D @ T(.66 + i * .062))
    p = D @ Vector((.62, 0, 0)); d = (D.to_3x3() @ Vector((1, 0, 0))).normalized(); e = np.array([-.20, 0, .235]); tube(bez(p, np.array(p) + np.array(d) * .55, e + np.array([-.35, 0, .05]), e), .138, GU)
    B = T(-.22, 0, .235) @ R(7); pill(0, .20, .185, .195, AC, 2.4, .05, B); pill(.18, .98, .235, .250, SH, 2.6, .09, B, k=lambda t: .90 + .10 * t); seam(.30, .220, .234, 2.6, B); seam(.88, .236, .251, 2.6, B); pill(.14, 1.04, .20, .215, GU2, 2.6, .05, B); led(.38, .80, -.236, .055, B); screw(.39, -.217, -.12, .028, B); screw(.79, -.225, -.12, .028, B)
    pill(1.02, 1.15, .245, .262, AC, 2.6, .045, B); pill(1.12, 1.92, .190, .205, GU, 2.5, .07, B, k=lambda t: 1 - .08 * sin(pi * t))
    for i in range(7): pill(1.20 + i * .09, 1.25 + i * .09, .194, .208, GU2, 2.5, .022, B)
    pill(1.88, 2.04, .215, .23, SH, 2.6, .055, B); pill(.28, .66, .09, .055, AC, 2.6, .045, B @ T(0, 0, .262) @ R(-4))
    q = B @ Vector((2.02, 0, 0)); tube(bez(q, (2.25, .02, -.02), (2.42, .10, -.40), (2.05, .20, -.86), 40), .070, GU); tube(bez(B @ Vector((2.02, 0, .10)), (2.36, .02, .06), (2.56, .16, -.40), (2.20, .28, -.90), 40), .036, AC)
def cryo():  # 液氮枪
    lathe([(.232, -1.335), (.250, -1.345), (.262, -1.335), (.262, -1.315), (.225, -1.235), (.165, -1.130), (.140, -1.04), (.140, -.92), (.10, -.90)], AL); lathe([(.232, -1.335), (.195, -1.24), (.115, -1.13), (.075, -1.09), (0, -1.085)], GM); lathe([(0, -1.10), (.060, -1.10)], LED); tor(.247, .020, FR, T(-1.328)); tor(.262, .013, FR, T(-1.295)); lathe([(.232, -1.262), (.240, -1.265), (.206, -1.200), (.198, -1.196)], AC); lathe([(.10, -.98), (.120, -.96), (.120, -.40)], AL)
    if FX[0]:
        for L, w, k in ((.62, .27, 1), (.40, .17, 1)): rings([[(-1.27 - L + L * cos(a), w * (1.12 - .32 * cos(a)) * sin(a) * cos(b), w * (1.12 - .32 * cos(a)) * sin(a) * sin(b) - .05 * (1 - cos(a))) for b in np.linspace(0, 2 * pi, 64, endpoint=False)] for a in np.linspace(pi - .02, .02, 60)], FOG).visible_shadow = False
    for i in range(7): lathe([(.10, 0), (.192, 0), (.202, .010), (.202, .024), (.192, .034), (.10, .034)], FR if i < 3 else AL, T(-.92 + i * .068))
    pill(-.42, .56, .255, .270, SH, 2.6, .09); seam(-.28, .255, .270); seam(.42, .255, .270); pill(-.46, .62, .225, .24, GU2, 2.6, .05); pill(.58, .74, .262, .278, AC, 2.6, .07); led(-.20, .34, -.266, .05); screw(-.19, -.248, -.13, .028); screw(.33, -.248, -.13, .028)
    K = T(.16, 0, .72) @ R(0); lathe([(.0, -.47), (.18, -.465), (.30, -.40), (.352, -.28), (.36, -.16), (.36, .16), (.352, .28), (.30, .40), (.18, .465), (0, .47)], GL, K); tag('l'); lathe([(0, -.42), (.17, -.415), (.27, -.36), (.315, -.26), (.322, -.15), (.322, .15), (.315, .26), (.27, .36), (.17, .415), (0, .42)], LN, K); tag()
    for x, w in ((-.335, .10), (.335, .10)): s = np.sign(x); lathe([(.31, x - s * .09), (.372, x - s * .075), (.372, x + s * .02), (.30, x + s * .105), (.17, x + s * .165), (0, x + s * .17)], SH, K)
    tor(.366, .022, AC, K @ T(-.245)); tor(.366, .022, AC, K @ T(.245)); pill(-.13, .13, .15, .10, GU, 2.6, .05, T(.16, 0, .31)); cyl(-.60, -.48, .07, ST, M=K); tube(bez((-.40, 0, .72), (-.62, 0, .72), (-.62, 0, .30), (-.44, 0, .16)), .035, CU)
    grip(T(.24, 0, -.22) @ R(80), 1.0); tag('t'); trigger(T(-.02, 0, -.36) @ R(84)); tag()
def xray():  # X 光探针
    O = lambda w, h, q=4.2, n=160: [(w * np.sign(cos(t)) * abs(cos(t)) ** (2 / q), h * np.sign(sin(t)) * abs(sin(t)) ** (2 / q)) for t in np.linspace(0, 2 * pi, n, endpoint=False)]; Q = T(-.62, 0, .18)
    fr = lambda pr, m: rings([[(x, y, z) for x, z in O(.78 + d, .62 + d)] for d, y in pr], m, Q, (0, 0))
    fr([(-.14, -.14), (-.11, -.165), (-.03, -.165), (.03, -.13), (.05, -.06), (.05, .07), (.02, .13), (-.05, .155), (-.14, .155)], SH); fr([(-.155, -.12), (-.150, -.172), (-.115, -.180), (-.095, -.166)], AC); fr([(.048, -.022), (.057, -.015), (.057, .015), (.048, .022)], GU2); rings([[(x, y, z) for x, z in O(.65, .49)] for y in (.05, .051)], DK, Q); tag('v')
    W = lambda ol, h, m, x=0, z=0, a=0: plate(ol, 0, .008, m, T(-.62 + x, -.024 - h, .18 + z) @ R(a), .002)
    def gear(n, r0, r1): return [(r * cos(t), r * sin(t)) for i in range(n) for r, t in ((r0, 2 * pi * (i - .30) / n), (r1, 2 * pi * (i - .16) / n), (r1, 2 * pi * (i + .16) / n), (r0, 2 * pi * (i + .30) / n))]
    circ = lambda r, n=64: [(r * cos(t), r * sin(t)) for t in np.linspace(0, 2 * pi, n, endpoint=False)]
    W(O(.63, .47), 0, mat('bg', '#000000', .4, emit='#06303a', es=1)); W(gear(18, .285, .345), .004, XD, -.17, .10); W(circ(.225), .012, XR, -.17, .10); W(circ(.155), .020, XD, -.17, .10); W(circ(.075), .028, XR, -.17, .10)
    W(gear(11, .165, .222), .004, XD, .255, -.215, 14); W(circ(.110), .012, XR, .255, -.215); W(circ(.045), .020, XD, .255, -.215); W([(-.028, -.36), (.028, -.36), (.028, .30), (-.028, .30)], .024, XR, .33, .16, 16)
    ck = [(-.29, .245), (-.235, .185), (-.25, .13), (-.19, .085), (-.205, .02), (-.15, -.045)]; w = .013; W([(x + w, z + w * .3) for x, z in ck] + [(x - w, z - w * .3) for x, z in ck[::-1]], .036, XB, 0, 0); [W([(x0, z0), (x0 + .10 * q, z0), (x0 + .10 * q, z0 + .012 * e), (x0 + .012 * q, z0 + .012 * e), (x0 + .012 * q, z0 + .10 * e), (x0, z0 + .10 * e)][::1 if q * e > 0 else -1], .004, XR) for x0, z0, q, e in ((-.55, -.39, 1, 1), (.55, -.39, -1, 1), (-.55, .39, 1, -1), (.55, .39, -1, -1))]; rings([[(x, y, z) for x, z in O(.64 * k, .48 * k)] for k, y in ((1, -.10), (.9, -.112), (.6, -.12), (.2, -.123))], GL, Q); tag()
    for x, z, a in ((-.845, 0, 180), (0, .685, 90), (0, -.685, -90)): N = T(-.62 + x, 0, .18 + z) @ R(-a); pill(-.06, .07, .12, .15, GU, 3, .04, N); pill(.05, .10, .08, .10, AC, 3, .02, N)
    B = T(-.62, 0, .18) @ R(36) @ T(.84); pill(-.06, .24, .185, .235, AC, 2.6, .06, B); pill(.21, .92, .215, .245, SH, 2.6, .09, B); seam(.34, .215, .245, 2.6, B); seam(.80, .215, .245, 2.6, B); pill(.17, .98, .185, .215, GU2, 2.6, .05, B); led(.42, .72, -.224, .05, B); screw(.42, -.204, -.11, .028, B); screw(.72, -.204, -.11, .028, B); pill(.96, 1.08, .225, .255, AC, 2.6, .045, B); pill(1.05, 1.76, .185, .205, GU, 2.5, .07, B, k=lambda t: 1 - .08 * sin(pi * t))
    for i in range(6): pill(1.13 + i * .092, 1.18 + i * .092, .190, .208, GU2, 2.5, .022, B)
    pill(1.72, 1.88, .21, .23, SH, 2.6, .055, B); pill(.45, .60, .06, .05, AC, 2.4, .04, B @ T(0, 0, .245))
def pump():  # 气压枪
    lathe([(.012, -1.72), (.026, -1.715), (.030, -1.68), (.036, -1.30), (.075, -1.22), (.085, -1.10), (.16, -1.02), (.16, -.96)], ST); lathe([(.10, -1.02), (.175, -1.01), (.185, -.99), (.185, -.92), (.10, -.91)], AC); lathe([(.0, -.97), (.20, -.96), (.30, -.90), (.355, -.80), (.365, -.70), (.365, -.62), (.0, -.62)], SH)
    lathe([(.325, -.66), (.325, .52)], GL, cap=(1, 1)); p = POSE['pump']; tag('l'); lathe([(0, -.625), (.292, -.62), (.300, -.60), (.300, -.045 + p), (0, -.04 + p)], POSE['oil'] or OIL); CUR[1] = T(p); tag('p');
    lathe([(0, -.04), (.27, -.04), (.302, -.02), (.302, .03), (.285, .045), (.285, .065), (.302, .08), (.302, .13), (.27, .15), (0, .15)], GU); lathe([(0, .14), (.14, .145), (.14, .19), (.055, .20), (.055, 1.62)], ST); CUR[1] = I4; tag()
    for i in range(9): lathe([(.3275, 0), (.3285, 0), (.3285, .010), (.3275, .010)], SH, T(-.52 + i * .115), 200) if 0 else None; x = -.50 + i * .115; plate([(x - .006, .0), (x + .006, .0), (x + .006, .10 if i % 2 else .16), (x - .006, .10 if i % 2 else .16)], -.318, .012, SH, I4, .002)
    pill(.46, .92, .372, .385, SH, 2.5, .08); pill(.90, 1.03, .345, .358, AC, 2.4, .05); tor(.366, .020, AC, T(-.615)); led(.57, .81, -.379, .12); screw(.58, -.360, -.12, .028); screw(.80, -.360, -.12, .028)
    for a in (55, 125, 235, 305): cyl(-.66, .50, .020, ST, .008, T(0, .352 * cos(rad(a)), .352 * sin(rad(a))), 20)
    CUR[1] = T(p); tag('p'); pill(1.56, 1.72, .12, .40, GU, 2.8, .06); pill(1.52, 1.60, .10, .12, AC, 2.4, .03);
    for s in (-1, 1): pill(1.545, 1.735, .13, .075, SH, 2.6, .05, T(0, 0, s * .40))
    CUR[1] = I4; tag(); grip(T(.70, 0, -.32) @ R(80), .86); trigger(T(.44, 0, -.46) @ R(84))
KINDS = [(wrench, '冲击扳手', '画圈', (.18, .50)), (claw, '机械抓钳', '拖', (-.02, 0)), (torch, '焊割枪', '沿线划', (-.26, .10)), (cryo, '液氮枪', '按住', (.28, .02)), (xray, 'X光探针', '滑着找', (.10, .20)), (pump, '气压枪', '拉是吸，推是打', (-.02, .32))]
def make(i, M):
    e = bpy.data.objects.new('g', None); C.objects.link(e); CUR[0], CUR[1] = None, I4; a = set(C.objects); KINDS[i][0](); dx, dz = KINDS[i][3]; bpy.context.view_layer.update(); N = M @ T(dx, 0, dz)
    for o in set(C.objects) - a: o.matrix_world = N @ o.matrix_world
def area(p, t, size, e, col, gloss=True):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = e; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o); o.visible_glossy = gloss; return o
def text(s, x, z, y, size, m, al='CENTER', font='/System/Library/Fonts/Hiragino Sans GB.ttc'):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.font = bpy.data.fonts.load(font, check_existing=True); c.size = size; c.align_x = al; c.materials.append(m); o = bpy.data.objects.new('t', c); o.location = (x, y, z); o.rotation_euler = (pi / 2, 0, 0); C.objects.link(o); return o
def setup(RX, RY, SPP, film=False):
    r = S.render; r.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; r.resolution_x, r.resolution_y = RX, RY; r.image_settings.file_format = 'PNG'; r.film_transparent = film; S.cycles.max_bounces = 10; S.cycles.transmission_bounces = 8; S.cycles.caustics_refractive = False; S.cycles.caustics_reflective = False
    pf = bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type = 'METAL'; pf.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pf.devices]; S.cycles.device = 'GPU'
    try: S.view_settings.view_transform = 'Khronos PBR Neutral'
    except Exception: S.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#2a3a38'); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    nt = w.node_tree; N = nt.nodes; L = nt.links; tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); mp = N.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; cr = N.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = 0; e[0].color = (.015, .03, .03, 1); e[1].position = 1; e[1].color = (.75, .82, .82, 1)
    for p, c in ((.44, (.03, .05, .05, 1)), (.52, (.10, .16, .16, 1)), (.60, (1.5, 1.6, 1.55, 1)), (.72, (1.3, 1.4, 1.4, 1)), (.78, (.16, .22, .22, 1))): q = e.new(p); q.color = c
    bg = N.new('ShaderNodeBackground'); bg.inputs[1].default_value = .85; mx = N.new('ShaderNodeMixShader'); lp = N.new('ShaderNodeLightPath'); L.new(tc.outputs['Generated'], sx.inputs[0]); L.new(sx.outputs[2], mp.inputs[0]); L.new(mp.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], bg.inputs[0]); L.new(lp.outputs['Is Glossy Ray'], mx.inputs[0]); L.new(N['Background'].outputs[0], mx.inputs[1]); L.new(bg.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['World Output'].inputs[0])
def cam(p, t, lens=85, ortho=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o); S.camera = o
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
def render(out): S.render.filepath = out; bpy.ops.render.render(write_still=True); print('DONE', out)
