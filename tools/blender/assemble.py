"""按曲轴转角把零件摆好（和 js/engine.js 的 pose() 同一套运动学），用来渲染静帧。"""
from scene import *
from core import RC, KN, ROD, rs, rp, rr, ro, th
from collections import Counter
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
def poses(a, op=0, go=0):
    f = pi / 2 - a; px, py = cos(f) * RC, sin(f) * RC; L0 = ROD + KN; d0 = py + sqrt(L0 * L0 - px * px); rho = atan2(d0 - py, -px) - pi / 2; W = {}; cyl = [RZ(th(k) - pi / 2) for k in range(9)]; W['crank'] = W['mark'] = [RZ(-a)]; W['hub'] = [T(px, py, 0) @ RZ(rho)]; W['rod'] = []
    fire = lambda k: (tau if k % 2 else 0) + k * tau / 9
    for n in ('plug0', 'plug1', 'plug2'): W[n] = [c @ T(0, 3.5, .49) for c in cyl]
    W['nut'] = [c @ T(.72, 2.05, .5) for c in cyl]; W['cyl'] = W['wire'] = W['sector'] = W['frame'] = cyl; W['spring0'] = W['spring1'] = cyl; W['piston'] = []; W['rock0'], W['rock1'], W['push0'], W['push1'] = [], [], [], []
    for k in range(9):
        t = th(k); ux, uy = cos(t), sin(t); kx, ky = px + KN * cos(t + rho), py + KN * sin(t + rho); s = kx * ux + ky * uy; q = -kx * uy + ky * ux; d = s + sqrt(ROD * ROD - q * q); r = T(kx, ky, 0) @ RZ(atan2(uy * d - ky, ux * d - kx) - pi / 2)
        if k: W['rod'].append(r)
        else: W['mrod'] = [r]
        W['piston'].append(cyl[k] @ T(0, d, 0)); ph = ((a - fire(k)) / tau) % 2; lf = [sin((ph - .5) * tau) if .5 < ph < 1 else 0, sin((ph - 1) * tau) if 1 < ph < 1.5 else 0]
        for i in (0, 1): x = 1 if i else -1; W[f'rock{i}'].append(cyl[k] @ T(x * .3, 3.9, .6) @ RZ(x * lf[i] * .34)); W[f'push{i}'].append(cyl[k] @ T(0, 2.82 + lf[i] * .058, 0))
    wc = a * rs / (rs + rr); z, x = sm(0, .45, go), sm(.4, 1, go); G = T(x * 3.5, -x * 1.1, .3 + z * 1.5 + x * .4) @ RY(-x * .6); p0 = [i * tau / 3 + pi - tau / 16 * (.5 - 17 * (i / 3)) for i in range(3)]
    W['sun'] = [G @ RZ(-a)]; W['carrier'] = [G @ RZ(-wc)]; W['planet'] = [G @ RZ(-wc) @ T(cos(i * tau / 3) * ro, sin(i * tau / 3) * ro, 0) @ RZ(p0[i] + wc * rr / rp) for i in range(3)]; W['ring'] = W['tdc'] = W['cap'] = [G]
    D = T(-1.45, 0, .62) @ RY(-op * 2.25); W['door'] = W['knob'] = [D]; W['bolt6'] = [] if op else [T(cos(b) * 1.29, sin(b) * 1.29, .69) @ RZ(b) for i in range(6) for b in [pi / 2 - i * tau / 6 + tau / 12]]; W['fixed'] = [T()]; W['prop'] = [T(0, 0, -3.6) @ RZ(-a)]; return W
def place(sc, R, M, a=1., op=0, go=0, skip=()):
    c = bpy.data.collections.new('engine'); sc.collection.children.link(c); W = poses(a, op, go); C = Counter()
    for p in R.parts:
        if p['node'] in skip or p['node'] not in W: continue
        me = to_mesh(p['node'], p['geo'], M[p['mat']]); C[p['node']] += sum(len(f.vertices) - 2 for f in me.polygons) * len(p['tfs'])
        for w in W[p['node']]:
            for m in p['tfs']: ob(p['node'], me, c, w @ m)
    return C
