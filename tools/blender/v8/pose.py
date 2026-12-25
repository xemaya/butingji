"""每个零件在哪：和 js/v8/body.js 里摆放的办法一样。ang 是曲轴转角，op 是缸盖掀开几成"""
from common import *
def qz(d, a=(0, 0, 1)): return Vector(a).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()
def loopP(C, n):
    """皮带、链条绕几个轮子走一圈的点 (z, y)"""
    P = hull([(z + cos(q) * r, y + sin(q) * r) for z, y, r in C for q in np.linspace(0, tau, 180, endpoint=False)]); P = np.array(P + P[:1]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); return np.stack([np.interp(np.linspace(0, L[-1], n, endpoint=False), L, P[:, k]) for k in (0, 1)], 1), L[-1]
CN = BK(0, 0, 2.18); CF = BK(1, 0, 2.18); CHAIN = [(CN[2], CN[1], .2165), (CF[2], CF[1], .2165), (0, 0, .1082)]; bx, by, bz = Y['belt']; BELT = [(0, 0, Y['damperR'] - .010), (-.30, 1.16, .262), (bz, by, .152), (-.95, .62, .160)]
def belt(P):
    p, L = loopP(BELT, 200); w = .098; c = np.concatenate([p, p[:1]]); d = np.roll(p, -1, 0) - np.roll(p, 1, 0); d /= np.linalg.norm(d, axis=1)[:, None]; n = np.stack([d[:, 1], -d[:, 0]], 1); sec = [(-w / 2, 0), (-w / 2, .030), (w / 2, .030), (w / 2, 0)] + [(w / 2 - w * (i + .5) / 10, -.012 * (i % 2)) for i in range(10)]
    P('belt', 'belt', orient(grid([[(-2.62 + a, y + ny * b, z + nz * b) for a, b in sec] for (z, y), (nz, ny) in zip(p, n)], wu=True, wv=True)), d=1.)
def chain(ang=0):
    n = 2 * round(loopP(CHAIN, 10)[1] / (2 * .085)); p, L = loopP(CHAIN, n); o = []
    for i in range(0, n, 2): a, b = p[i], p[(i + 1) % n]; o.append(T(-2.36, a[1], a[0]) @ Matrix(((0, 0, 1, 0), ((b - a)[1] / np.linalg.norm(b - a), (b - a)[0] / np.linalg.norm(b - a), 0, 0), ((b - a)[0] / np.linalg.norm(b - a), -(b - a)[1] / np.linalg.norm(b - a), 0, 0), (0, 0, 0, 1))))
    return o
def rig(ang=.6, op=0., pull=()):
    N = {k: [Matrix.Identity(4)] for k in ('block', 'car', 'fin', 'exh', 'belt')}; HD0 = NB @ HN @ RX(-op * 1.22); N['head'] = [HD0, FB @ HN]; N['headv'] = [HD0]; N['crank'] = [RX(ang)]; N['piston'], N['rod'] = [], []
    for k in range(8):
        b = k > 3; i = k % 4; d = ang + radians(Y['throw'][i]) - (-LN if b else LN); c, z = CR * cos(d), CR * sin(d); t = c + sqrt(RL * RL - z * z); B0 = RX(-LN if b else LN); x = (FAR if b else NEAR)[i]; N['rod'].append(B0 @ T(x, c, z) @ RX(atan2(-z, t - c)))
        if not b: N['piston'].append(B0 @ T(x, t, 0))
    N['damper'] = [T(*Y['damper'])]; N['pump'] = [T(-2.62, 1.16, -.30) @ RX(.4)]; N['alt'] = [T(-2.62, .62, -.95)]; N['spr'] = [T(-2.36, CN[1], CN[2]) @ RX(ang / 2), T(-2.36, CF[1], CF[2]) @ RX(ang / 2)]; N['tpul'] = [T(bx - .03, by, bz)]
    d = Vector((-.35, .35, .87)).normalized(); N['clamp'] = [T(*(Vector(c) + d * .15)) @ qz(d) for c in Y['clamp']]; N['tens'] = [T(bx - .12, by, bz) @ qz((-1, 0, 0))]; N['flange'] = [T(*BK(0, x, 2.02, .55)) @ qz((-.2, .1, 1)) for x in Y['header']]
    N['cap'] = [T(Y['cap'][0], Y['cap'][1] - .03, Y['cap'][2])]; N['filler'] = [T(*Y['oil'])]; N['chainc'] = [T(*Y['chain'])]; N['spring'] = [T(*Y['spring'])]; N['lever'] = [T(Y['lever'][0], Y['lever'][1] + .24, Y['lever'][2])]; N['link'] = chain(ang)
    L = []
    for k in range(8):
        b = k > 3; x = (FAR if b else NEAR)[k % 4]
        if b: L.append(T(*BK(1, x, *Y['lead'])) @ qz(BK(1, 0, .25, -1), (0, 1, 0)))
        else: q = T(*BK(0, x, *Y['coil'])) @ qz(BK(0, 0, 1, 0), (0, 1, 0)); L.append(HD0 @ (NB @ HN).inverted() @ q)
    N['lead'] = L; N['nut'] = [HD0 @ T(x, CV + .02 - DK + (.4 if op else 0), HF) @ RX(-pi / 2) for x in Y['nut']]
    N['shard'] = [T(*BK(0, NEAR[j] + (.20 if i else -.20), DK - .035, 0 if i else .10)) @ qz(BK(0, .85 if i else -.85, .35, .39), (0, 1, 0)) for i, j in enumerate(Y['shard'])] if op else []; return N
