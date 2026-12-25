# 外部：剖开的轻外壳、浮力块、龙骨、指挥塔、尾舵和主推、辅助推进器、机械臂、灯架、采样篮、滑橇、压载铁
from parts import *
H = 6; FLOODS = []
TOP = [(-5.62, .50), (-5.1, 1.42), (-4.4, 2.26), (-3.4, 2.74), (-1.65, 2.86), (0, 2.80), (1.0, 2.52), (1.9, 2.12), (2.7, 1.86), (3.15, 1.78)]
BOT = [(-5.62, -.50), (-5.1, -1.34), (-4.4, -2.14), (-3.4, -2.62), (-1.65, -2.74), (0, -2.68), (1.0, -2.46), (1.9, -2.10), (2.7, -1.86), (3.15, -1.78)]
DEP = [(-5.62, .46), (-5.1, .95), (-4.4, 1.35), (-3.4, 1.60), (-1.65, 1.68), (0, 1.68), (1.0, 1.72), (1.9, 1.76), (2.7, 1.78), (3.15, 1.74)]
def curve(T, n=6): return np.array(spline([(x, y, 0) for x, y in T], n))[:, :2]
def station(i, inset=0, zc=.20):  # 一圈截面：上沿 → 背面 → 下沿
    x = ST[i]; a, b, d = TP[i] - inset, BT[i] + inset, DP[i] - inset; m, h = (a + b) / 2, (a - b) / 2; out = [(x, a, zc)]
    for j in range(NS + 1): t = math.pi * j / NS; c, s = math.cos(t), math.sin(t); out.append((x, m + h * math.copysign(abs(c) ** .82, c), -d * abs(s) ** .82))
    return out + [(x, b, zc)]
_t, _b, _d = curve(TOP), curve(BOT), curve(DEP); ST = np.linspace(-5.62, 3.15, 61); TP = np.interp(ST, _t[:, 0], _t[:, 1]); BT = np.interp(ST, _b[:, 0], _b[:, 1]); DP = np.interp(ST, _d[:, 0], _d[:, 1]); NS = 28
def grid(rows, mat, rev=False):  # 若干条等长折线连成的面，UV 按弧长
    P = Piece(); m = len(rows[0]); R = np.array(rows); u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=2).max(1))]); w = np.concatenate([np.zeros((len(rows), 1)), np.cumsum(np.linalg.norm(np.diff(R, axis=1), axis=2), axis=1)], 1); w = w - w[:, -1:] / 2
    P.v = [tuple(p) for r in rows for p in r]
    for i in range(len(rows) - 1):
        for j in range(m - 1):
            q = [i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]; t = [(u[i], w[i, j]), (u[i + 1], w[i + 1, j]), (u[i + 1], w[i + 1, j + 1]), (u[i], w[i, j + 1])]
            if rev: q.reverse(); t.reverse()
            P.f.append(tuple(q)); P.uv.append([(float(a), float(b)) for a, b in t]); P.isl.append(0); P.mat.append(mat)
    return P
def shell_hull():
    n = len(ST); out = [station(i) for i in range(n)]; inn = [station(i, .075) for i in range(n)]; S(H, grid(out, 'yellow'), grid(inn, 'inner', True))
    for e in (0, -1):  # 上下两条剖切边
        a = [[np.array(o[e]) + [0, 0, 0], np.array(q[e])] for o, q in zip(out, inn)]; S(H, grid(a, 'cutedge', e == 0))
    for i, rv in ((0, False), (n - 1, True)): S(H, grid([[out[i][j], inn[i][j]] for j in range(len(out[i]))], 'cutedge', rv))
    # 外皮上的铆钉缝和加强带
    for i in (6, 14, 23, 32, 41, 50, 58):
        for j in range(1, len(out[0]) - 1):
            p = np.array(out[i][j]); q = np.array(out[i][j + 1]); nrm = np.cross(np.array(out[i + 1][j]) - p, q - p); nrm /= np.linalg.norm(nrm) + 1e-9
            if p[2] < -.9: continue
            for s in (0, .5): S(H, aim(rivet(.022), p + (q - p) * s, nrm))
        S(H, sweep([np.array(p) * [1, .985, .985] for p in inn[i][:]], .035, 8, 'dark', caps=False))  # 内侧肋
def foam():  # 浮力块：按轻外壳做实心，再把球、过道、主阀挖掉，切成砖
    n = len(ST); sec = [station(i, .115, .02) for i in range(2, n - 1)]; m = len(sec[0]); P = Piece([tuple(p) for r in sec for p in r])
    P.f = [(i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(len(sec) - 1) for j in range(m)] + [tuple(range(m)), tuple(reversed(range((len(sec) - 1) * m, len(sec) * m)))]; P.uv = [[(0, 0)] * len(q) for q in P.f]; P.isl = [0] * len(P.f); P.mat = ['foam'] * len(P.f)
    cut_ = [cyl(L['core']['r'] + .14, 4, 48, .001).at(*L['core']['c'], -1.4)]
    import lib; lib.LOD = max(LOD, .5); nb = sg(24, 14); SK, DX = (0, 0) if LOD >= 1 else (.037, .0013)  # 刀面错开一点、段数别太少，不然布尔运算会漏切
    for c in C: cut_.append(lathe([((c['r'] + .07) * math.sin(i / nb * math.pi), -(c['r'] + .07) * math.cos(i / nb * math.pi)) for i in range(nb + 1)], 64, 'foam', split=9).at(rz=SK).at(*c['c'], 0)); cut_.append(cyl(c['r'] + .068, 2, 64, .001).at(rz=SK).at(*c['c'], 0))
    for a, b, ty in L['links']: A, B = C[a]['c'], C[b]['c']; d = math.hypot(B[0] - A[0], B[1] - A[1]); cut_.append(aim(cyl(.56, d, 32, .001), (A[0], A[1], -.22), (B[0] - A[0], B[1] - A[1], 0)))
    for x, w in ((-4.55, .02), (-3.0, .02), (-1.65, .34), (-.3, .02), (1.02, .16), (2.1, .02)): cut_.append(box(w, 7, 5, 0).at(x + DX, 0, -.3))
    for y in (1.95, -1.95, .62, -.62): cut_.append(box(9.2, .018, 5, 0).at(-1.2, y, -.3)); cut_.append(box(9.2, .034, .034, 0).at(rx=math.pi / 4).at(-1.2, y, .021))
    for x in (-4.55, -3.0, -1.65 - .17, -1.65 + .17, -.3, 1.02 - .08, 1.02 + .08, 2.1): cut_.append(box(.034, 7, .034, 0).at(ry=math.pi / 4).at(x + DX, 0, .021))  # 砖缝的边倒一道角
    FIX[:] = fixings(); [cut_.append(cyl(.047, .09, 18, .001).at(x, y, -.045)) for x, y in FIX]  # 沉头孔
    def chips(q):  # 切剩的碎渣不要
        par = list(range(len(q.v)))
        def find(i):
            while par[i] != i: par[i] = par[par[i]]; i = par[i]
            return i
        for f in q.f:
            for j in f[1:]: par[find(j)] = find(f[0])
        a = np.array(q.v); r = np.array([find(i) for i in range(len(q.v))]); return {k for k in set(r.tolist()) if np.ptp(a[r == k], axis=0)[:2].max() < .5}, r
    # 切完只留前面一层：再往里的面埋在球和外壳中间，从哪个角度都看不见
    q = cut(P, cut_, 'foam'); lib.LOD = LOD; a = np.array(q.v); b_ = np.array(P.v); assert len(q.f) > 3000 and (a.min(0) > b_.min(0) - .01).all() and (a.max(0) < b_.max(0) + .01).all(), '浮力块没有切干净'; bad, root = chips(q); keep = [i for i, f in enumerate(q.f) if a[list(f), 2].max() > -.42 and root[f[0]] not in bad];   q.f = [q.f[i] for i in keep]; q.uv = [q.uv[i] for i in keep]; u_ = {v: j for j, v in enumerate(sorted({q.isl[i] for i in keep}))}; q.isl = [u_[q.isl[i]] for i in keep]; q.mat = ['foam'] * len(keep); S(H, q)
    for i, (x, y) in enumerate(FIX): S(H, join(cyl(.044, .010, 16, .002, 'steel').at(z=-.045), bolt(.021, .020, washer=False).at(rz=i * 1.3).at(z=-.036)).at(x, y, 0))
    for x, y, v in ((-4.55, 1.52, 0), (-4.55, -1.62, 0), (-3.0, 2.60, 0), (-3.0, -2.50, 0), (-.3, 2.62, 0), (-.3, -2.52, 0), (2.1, 1.66, 0), (2.1, -1.66, 0), (-4.86, .62, 1), (1.62, 1.95, 1), (1.30, -1.95, 1)):  # 搭在接缝上的连接板
        S(H, join(plate(rrect(.21, .062, .028, 5), [], .012, .003, 'ti').at(z=.028), bolt(.013, .010, washer=False).at(-.072, 0, .034), bolt(.013, .010, washer=False).at(.072, 0, .034)).at(rz=v * math.pi / 2).at(x, y, 0))
FIX = []
def fixings():  # 每块砖的角上一颗沉头螺栓，躲开球、过道和船体边线
    X = [-5.5, -4.55, -3.0, -1.82, -1.48, -.3, .94, 1.10, 2.1, 3.1]; Y = [-3, -1.95, -.62, .62, 1.95, 3]; out = []
    def ok(x, y):
        if not (np.interp(x, ST, BT) + .24 < y < np.interp(x, ST, TP) - .24) or abs(x + 1.65) < .27 or abs(x - 1.02) < .16: return 0
        if any(math.hypot(x - c['c'][0], y - c['c'][1]) < c['r'] + .16 for c in C) or math.hypot(x + 1.65, y) < L['core']['r'] + .24: return 0
        for a, b, _ in L['links']:
            A, B = np.array(C[a]['c']), np.array(C[b]['c']); d = B - A; l = np.linalg.norm(d); d = d / l; q = np.array([x, y]) - A
            if 0 < q @ d < l and abs(q[0] * d[1] - q[1] * d[0]) < .64: return 0
        if any(math.hypot(x - u, abs(y) - v) < .17 for u, v in ((1.24, 2.20), (1.24, 1.95), (1.42, 1.54), (1.52, 1.95), (1.99, 1.80), (.62, .24), (.30, 0))) or any(math.hypot(x - u, y - v) < .16 for u, v in ((-4.95, .58), (-5.06, .60), (-4.86, -.44), (-4.02, .08), (-4.02, -.14))): return 0  # 管座和接头占着的地方
        return all(math.hypot(x - u, y - v) > .30 for u, v in out)
    for i in range(len(X) - 1):
        for j in range(len(Y) - 1):
            for m in (.13, .26, .42):
                for u in (X[i] + m, X[i + 1] - m):
                    for v in (Y[j] + m, Y[j + 1] - m):
                        if ok(u, v): out.append((u, v))
    return out
def thruster(r, mat='yellow'):  # 导管桨的导管，沿 +z；桨叶另做节点
    return join(lathe([(r, -.16), (r * 1.10, -.18), (r * 1.17, -.08), (r * 1.13, .12), (r * 1.03, .17), (r, .15), (r * .97, 0), (r, -.16)][::-1], 56, mat, split=1.4), cyl(r * .24, .40, 24, .03, 'dark').at(z=-.34), dome(r * .24, 24, 6, 1.2, 'dark').at(ry=math.pi).at(z=-.33), *[box(r * .85, .035, .10, .008, 2, 'dark').at(x=r * .62, z=-.14).at(rz=t * TAU / 4) for t in range(4)], *[torus(r * k, .007, 48, 6, 'steel').at(z=.17) for k in (.4, .7, 1.0)], *[cyl(.007, r, 8, .001, 'steel').at(ry=math.pi / 2).at(z=.17).at(rz=t * TAU / 8) for t in range(8)])
def prop(r, n=4, mat='brass'):
    out = [cyl(r * .22, .14, 24, .02, mat).at(z=-.05), dome(r * .20, 24, 6, 1.4, mat).at(z=.085)]
    for i in range(n):
        b = Piece(); m, w = 9, 6; G_ = [[], []]
        for s in (0, 1):
            for j in range(m):
                q = j / (m - 1); rr = r * (.18 + .79 * q); ch = r * (.30 + .36 * math.sin(q * 2.5)) * (1 - .55 * max(0, q - .75) / .25); tw = 1.0 - .62 * q
                for k in range(w):
                    c = (k / (w - 1) - .42) * ch; th = .022 * (1 - q * .7) * math.sin(math.pi * k / (w - 1)) * (1 if s else -1); an = c * math.cos(tw) / rr; G_[s].append((rr * math.cos(an), rr * math.sin(an), c * math.sin(tw) + th))
        for s in (0, 1):
            o = len(b.v); b.v += G_[s]
            for j in range(m - 1):
                for k in range(w - 1):
                    f = (o + j * w + k, o + j * w + k + 1, o + (j + 1) * w + k + 1, o + (j + 1) * w + k); f = f if s else f[::-1]; b.f.append(f); b.uv.append([(b.v[t][0], b.v[t][1]) for t in f]); b.isl.append(s); b.mat.append(mat)
        out.append(b.at(rz=i / n * TAU))
    return join(*out)
def flood(x, y, z, d, r=.13):  # 泛光灯：壳体、散热片、前圈、灯面
    FLOODS.append(dict(p=[x, y, z], d=[float(q) for q in np.array(d) / np.linalg.norm(d)], r=r)); S(H, aim(join(lathe([(0, -.20), (r * .6, -.20), (r * .72, -.17), (r * .95, 0), (r * 1.08, .01), (r * 1.08, .07), (r * .92, .075), (r * .86, .04), (r * .86, .03)], 32, 'dark', split=.9), *[ring(r * .5, r * .92, .012, 28, .002, 'dark').at(z=-.17 + i * .032) for i in range(5)], lathe([(r * .87, .035), (0, .045)], 28, 'lampf'), bolts(r * 1.0, 6, .010, .008, .072, washer=False)), (x, y, z), d))
def outside():
    # 龙骨梁：带减重孔，压载铁挂在下面
    hs = [circle(-4.0 + i * .42, 0, .085, 20) for i in range(15)]; S(H, plate(rrect(6.7, .26, .03, 3, -1.1, 0), hs, .05, .006, 'ti').at(y=-2.80, z=.10)); S(H, box(6.7, .035, .26, .006, 2, 'ti').at(-1.1, -2.67, .02), box(6.7, .035, .26, .006, 2, 'ti').at(-1.1, -2.93, .02))
    for i in range(6): x = -3.2 + i * .62; N(f'iron{i}', (x, -3.14, 0), H, *[box(.50, .062, .60, .008, 2, 'iron').at(y=.10 - j * .068) for j in range(4)], *[bolt(.03, .02).at(rx=math.pi / 2).at(a, -.135, b) for a in (-.17, .17) for b in (-.2, .2)], box(.10, .05, .62, .008, 2, 'orange').at(y=.145)); S(H, cyl(.035, .10, 14, .004, 'bright').at(rx=-math.pi / 2).at(x, -3.02, .16), box(.16, .07, .14, .01, 2, 'steel').at(x, -2.965, .16))
    # 滑橇
    for z in (.85, -.95):
        S(H, sweep(fillet([(-4.25, -3.10, z), (-3.75, -3.52, z), (2.2, -3.52, z), (2.9, -3.12, z)], .5, 9), .075, 18, 'yellow')); sd = 1 if z > 0 else -1; [S(H, sweep([(x, -2.80, .10 + sd * .05), (x + dx, -3.50, z)], .045, 14, 'ti'), ring(.044, .064, .03, 18, .006, 'steel').at(z=-.0).at(rx=-math.pi / 2 * 0).at(x, -2.80, .10 + sd * .06), join(box(.19, .19, .022, .008, 2, 'steel'), *[bolt(.013, .011, washer=False).at(a * .070, b * .070, .011) for a in (-1, 1) for b in (-1, 1)]).at(ry=0 if sd > 0 else math.pi).at(x, -2.80, .10 + sd * .036), ring(.074, .10, .16, 24, .01, 'steel').at(ry=math.pi / 2).at(x + dx - .08, -3.52, z), join(box(.16, .05, .05, .01, 2, 'steel'), bolt(.014, .012, washer=False).at(-.05, 0, .025), bolt(.014, .012, washer=False).at(.05, 0, .025)).at(x + dx, -3.42, z * 1.0)) for x, dx in ((-3.6, -.2), (-1.65, 0), (.6, .15), (1.8, .25))]
    for x in (-3.3, -1.65, .7, 1.95): S(H, sweep([(x, -3.48, .85), (x, -3.48, -.95)], .035, 10, 'ti'))
    # 指挥塔：流线截面，剖开一半露出出入筒
    foil = [(1.62, 1.95), (1.66, 2.55), (1.76, 2.98), (1.94, 3.12), (3.0, 3.16), (3.24, 3.05), (3.42, 2.6), (3.52, 2.0), (3.5, 1.72), (2.78, 1.88), (2.1, 1.98)][::-1]; S(H, plate(foil, [], .95, .06, 'yellow', 4).at(z=-.42)); S(H, plate([(1.92, 3.13), (3.04, 3.17), (3.04, 3.20), (1.92, 3.16)][::-1], [], .80, .006, 'black').at(z=-.42))
    S(H, join(cyl(.36, .12, 40, .015, 'ti'), cyl(.33, .08, 40, .02, 'red').at(z=.12), handwheel(.17, .016, 4, 'steel', .02).at(z=.27)).at(rx=-math.pi / 2).at(2.5, 3.16, -.42)); S(H, pipe([(1.98, 3.16, -.10), (1.98, 3.50, -.10), (3.10, 3.54, -.10), (3.10, 3.18, -.10)], .020, 'steel', .08), pipe([(1.98, 3.16, -.74), (1.98, 3.50, -.74), (3.10, 3.54, -.74), (3.10, 3.18, -.74)], .020, 'steel', .08), sweep([(2.54, 3.17, -.10), (2.54, 3.52, -.10)], .016, 10, 'steel'))
    for x, h in ((1.90, .95), (2.08, .62)): S(H, join(cyl(.022, h, 12, .003, 'steel', r2=.010), cyl(.04, .10, 16, .008, 'dark')).at(rx=-math.pi / 2).at(x, 3.12, -.55))
    S(H, join(cyl(.045, .06, 18, .006, 'dark'), dome(.040, 18, 6, 1.4, 'strobe').at(z=.055)).at(rx=-math.pi / 2).at(2.30, 3.18, -.12)); S(H, join(ring(.10, .15, .05, 32, .015, 'steel')).at(z=-.025).at(-1.65, 3.04, .0), box(.34, .12, .10, .02, 2, 'steel').at(-1.65, 2.90, 0))
    # 尾：主推、导管、尾舵
    S(H, axis(cyl(.36, .30, 40, .05, 'dark', r2=.30), 'x').at(-5.75, 0, 0), axis(cyl(.12, .55, 24, .01, 'bright'), 'x').at(-6.2, 0, 0)); R = .80
    for x in (-6.42, -5.96): S(H, axis(ring(R - .02, R + .06, .09, 72, .02, 'yellow').at(z=-.045), 'x').at(x, 0, 0))
    for i in range(8): t = (i + .5) / 8 * TAU; S(H, axis(box(.05, .05, .42, .01, 2, 'ti').at(x=R + .02).at(rz=t), 'x').at(-6.19, 0, 0))
    for i in range(4): t = (i + .5) / 4 * TAU; S(H, sweep([(-5.62, math.sin(t) * .34, math.cos(t) * .34), (-5.96, math.sin(t) * R, math.cos(t) * R)], .04, 10, 'ti'))
    N('prop', (-6.18, 0, 0), H, axis(prop(.74, 5), 'x').at(ry=math.pi))
    for s in (1, -1):
        fin = [(-5.30, 1.05), (-4.55, 1.95), (-4.72, 2.95), (-4.86, 3.06), (-5.62, 3.02), (-5.74, 2.90), (-5.78, 1.35)]; fin = [(x, y * s * (1 if s > 0 else .93)) for x, y in fin]; fin = fin if s > 0 else fin[::-1]; S(H, plate(fin, [], .10, .03, 'yellow', 3).at(z=.02)); S(H, axis(cyl(.035, 1.5, 14, .004, 'ti'), 'y').at(-5.86, s * 2.2 - .75, .02)); rd = [(-5.92, 1.42), (-5.90, 2.92), (-6.34, 2.80), (-6.42, 1.62)]; rd = [(x, y * s * (1 if s > 0 else .93)) for x, y in rd]; S(H, plate(rd if s < 0 else rd[::-1], [], .07, .02, 'orange', 3).at(z=.02))
        for i in range(5): S(H, rivet(.018).at(-5.6 + i * .16, s * (2.80 if s > 0 else 2.60), .072), rivet(.018).at(-5.62 + i * .10, s * (1.55 if s > 0 else 1.45), .072))
        for i in range(3): S(H, join(box(.21, .092, .056, .020, 3, 'zinc').at(z=.040), box(.33, .030, .010, .003, 1, 'steel').at(z=.012), bolt(.014, .011).at(-.142, 0, .017), bolt(.014, .011).at(.142, 0, .017)).at(-5.25, s * (1.75 + i * .22) * (1 if s > 0 else .93), .070))
    # 辅助推进器两只：顶上一只管横移，尾下一只管升降
    for i, (x, y, z, d, st) in enumerate(((.98, 3.10, .02, (.0, .10, 1), (1.02, 2.55, -.1)), (-4.72, -2.86, .10, (.25, -.2, 1), (-4.45, -2.2, -.1)))):
        S(H, sweep([st, (x, y, z - .15)], .06, 12, 'ti')); S(H, aim(thruster(.34, 'orange'), (x, y, z), d)); N(f'thr{i}', (x, y, z), H, aim(prop(.31, 4), (0, 0, 0), d))
    # 船头：灯架、摄像机、声呐
    S(H, sweep(fillet([(3.05, 2.55, .10), (3.75, 2.42, .10), (4.62, 1.98, .10)], .3, 6), .045, 12, 'ti'), sweep([(3.28, 1.50, .10), (3.80, 2.40, .10)], .034, 10, 'ti'), sweep([(3.90, 1.07, .10), (4.40, 2.08, .10)], .034, 10, 'ti'))
    for x, y in ((3.335, 1.595), (3.945, 1.16)): a = math.atan2(y, x - 2.78); S(H, join(box(.05, .20, .20, .012, 2, 'steel'), *[axis(bolt(.014, .012, washer=False), 'x').at(.025, b * .07, c * .07) for b in (-1, 1) for c in (-1, 1)]).at(rz=a).at(2.78 + math.cos(a) * 1.665, math.sin(a) * 1.665, .10))
    for x, y in ((3.80, 2.40), (4.40, 2.08)): S(H, join(box(.11, .11, .12, .014, 2, 'steel'), bolt(.016, .012, washer=False).at(z=.06)).at(rz=-.4).at(x, y, .10))
    for x, y, d, r in ((3.52, 2.60, (1, -.30, .20), .15), (4.02, 2.44, (1, -.42, .16), .15), (4.52, 2.16, (1, -.52, .10), .15), (4.78, 1.78, (1, -.42, .22), .11)): flood(x, y, .16, d, r)
    S(H, aim(join(cyl(.085, .30, 24, .012, 'dark'), cyl(.07, .02, 24, .003, 'glassd').at(z=.295), ring(.07, .095, .05, 24, .008, 'orange').at(z=.27)), (4.30, 1.72, .22), (1, -.5, .2)))
    S(H, join(cyl(.17, .16, 32, .02, 'black'), cyl(.11, .10, 28, .02, 'orange').at(z=.16)).at(rx=math.pi / 2).at(3.42, -1.92, .1), box(.30, .06, .30, .01, 2, 'ti').at(3.40, -1.86, .1))
    # 采样篮
    bx, by, w, h, d = 4.62, -2.72, 1.45, .46, .95; e = [];
    for y in (0, h): e.append([(-w / 2, y, -d / 2), (w / 2, y, -d / 2), (w / 2, y, d / 2), (-w / 2, y, d / 2), (-w / 2, y, -d / 2)])
    for q in e: S(H, sweep(fillet([(bx + a, by + b, c) for a, b, c in q], .06, 4), .020, 8, 'ti'))
    for i in range(9): x = -w / 2 + .03 + i * (w - .06) / 8; S(H, *[sweep([(bx + x, by, z), (bx + x, by + h, z)], .009, 6, 'steel') for z in (-d / 2, d / 2)], sweep([(bx + x, by, -d / 2), (bx + x, by, d / 2)], .009, 6, 'steel'))
    for i in range(5): S(H, sweep([(bx - w / 2, by + .01, -d / 2 + (i + .5) * d / 5), (bx + w / 2, by + .01, -d / 2 + (i + .5) * d / 5)], .009, 6, 'steel'))
    S(H, sweep([(3.02, -1.80, .12), (3.92, -2.44, .3)], .045, 12, 'ti'), sweep([(3.02, -1.80, -.4), (3.92, -2.44, -.4)], .045, 12, 'ti'), sweep([(2.16, -2.80, .10), (3.92, -2.68, .3)], .038, 12, 'ti'), sweep([(2.16, -2.80, -.02), (3.92, -2.68, -.4)], .038, 12, 'ti'), box(.14, .20, .16, .02, 2, 'steel').at(2.22, -2.80, .08))
    for i in range(4): S(H, join(cyl(.075, .42, 24, .01, ('glassd', 'white', 'white', 'glassd')[i]), cyl(.082, .05, 24, .01, 'red').at(z=.40)).at(rx=-math.pi / 2).at(4.12 + i * .20, by + .02, .22))
    S(H, box(.40, .26, .36, .03, 3, 'orange').at(5.02, by + .16, -.10), rockish(.17).at(5.12, by + .18, .28)); flood(5.30, -2.12, .30, (1, -.25, .15), .10)
    arms()
def rockish(r):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r); rs = [np.array([random.gauss(0, 1) for _ in range(3)]) for _ in range(9)]
    for v in bm.verts: a = np.array(v.co) / r; k = 1 + sum(.05 * math.sin(float(a @ q) * 2.2) for q in rs); v.co *= k
    return from_bm(bm, 'rock')
def link(p, q, r, mat='yellow'):  # 机械臂的一节：两根侧板加油缸
    p, q = np.array(p, float), np.array(q, float); d = q - p; ln = float(np.linalg.norm(d)); return aim(join(cyl(r, ln, 24, .02, mat), cyl(r * 1.25, .10, 24, .012, 'dark').at(z=ln * .16), cyl(r * 1.25, .10, 24, .012, 'dark').at(z=ln * .78), cyl(r * .42, ln * .52, 16, .006, 'dark').at(y=r * 1.5, z=ln * .10), cyl(r * .24, ln * .34, 14, .004, 'bright').at(y=r * 1.5, z=ln * .56)), p, d)
def joint(p, r): return join(cyl(r, r * 2.1, 28, .015, 'dark').at(z=-r * 1.05), bolts(r * .7, 6, .014, .012, r * 1.05, washer=False), cyl(r * .35, .03, 16, .006, 'brass').at(z=r * 1.05)).at(*p)
def arms():
    # 前面这条会动：肩、肘两个节点
    s = np.array([3.55, -1.62, .62]); e = np.array([4.75, -1.02, .74]); w = np.array([5.62, -1.62, .66]); S(H, join(box(.34, .30, .34, .03, 3, 'ti').at(3.40, -1.70, .50), joint(s, .15)))
    N('arm0', s, H, link((0, 0, 0), e - s, .085), joint(e - s, .125)); f = w - e; g = join(link((0, 0, 0), f, .070), joint(f, .09), aim(join(cyl(.075, .20, 20, .012, 'dark'), cyl(.095, .05, 20, .01, 'steel').at(z=.18), *[sweep(spline([(t * .05, 0, .20), (t * .15, 0, .32), (t * .13, 0, .46), (t * .03, 0, .56)], 6), lambda q: .030 - .014 * q, 10, 'steel') for t in (-1, 1)], *[box(.05, .05, .06, .008, 2, 'dark').at(t * .10, 0, .27) for t in (-1, 1)]), f, (1, -.45, .1)))
    N('arm1', e - s, H, g, parent='arm0'); S(H, cable([s + [-.2, .1, .1], s + [.1, .34, .16], (s + e) / 2 + [0, .30, .1]], .016, 'rubber'))
    # 后面那条收着
    s = np.array([3.45, -1.50, -.75]); e = np.array([4.45, -1.75, -.90]); w = np.array([5.05, -1.05, -.80]); S(H, link(s, e, .080, 'orange'), joint(e, .12), link(e, w, .065, 'orange'), joint(w, .085), joint(s, .14))
def port(x, y, r, m='steel'):  # 管子穿进浮力块的地方：座圈加四颗螺钉
    S(H, join(ring(r * .98, r * 2.1, .020, 24, .005, m), bolts(r * 1.6, 4, r * .24, .008, .020, off=.6, washer=False)).at(x, y, .020))
def plug(x, y, w, n, rz=0, m='steel'):  # 线缆的穿舱板：一排接头
    S(H, join(plate(rrect(.075, w, .02, 4), [], .016, .004, m), *[cyl(.024, .040, 14, .005, 'brass').at(0, (i - (n - 1) / 2) * w / n, .006) for i in range(n)], bolt(.009, .008, washer=False).at(0, w / 2 - .014, .008), bolt(.009, .008, washer=False).at(0, -w / 2 + .014, .008)).at(rz=rz).at(x, y, .028))
def dress():  # 浮力块前面的管线、接线罐、补偿器
    Z = .06
    def o(pts, r, m, j=(), rd=None, a='', b=''):  # a、b 写 'f'：这一头弯进浮力块
        pts = [tuple(p) for p in pts]
        for e, k in ((a, 0), (b, -1)):
            if e == 'f': x, y, z = pts[k]; q = (x, y, -.12); pts = [q] + pts if k == 0 else pts + [q]; port(x, y, r)
        S(H, pipe(pts, r, m, rd, joints=j))
    def clip(x, y, r, rz=0): S(H, join(box(r * 4.6, .034, .012, .003, 1, 'steel').at(z=.026), sweep([(math.cos(t) * r * 1.12, 0, Z + math.sin(t) * r * 1.12) for t in np.linspace(-.5, math.pi + .5, 11)], .009, 6, 'steel'), bolt(.010, .008, washer=False).at(-r * 1.85, 0, .032), bolt(.010, .008, washer=False).at(r * 1.85, 0, .032)).at(rz=rz).at(x, y, 0))
    for i, y in enumerate((.46, .10, -.30)): S(H, axis(join(cyl(.105, .62, 28, .02, ('ti', 'orange', 'ti')[i]), cyl(.120, .05, 28, .008, 'steel').at(z=.0), cyl(.120, .05, 28, .008, 'steel').at(z=.57), bolts(.095, 6, .011, .009, .62, washer=False)), 'x').at(-5.12, y, Z + .05), *[box(.05, .26, .05, .01, 2, 'dark').at(-5.12 + t, y, Z - .02) for t in (.16, .46)])
    for i in range(3):
        S(H, cable([(-4.50, .50 - i * .04, Z + .06), (-4.34, .49 - i * .05, Z + .07), (-4.22, .36 - i * .04, Z + .06), (-4.13 + i * .02, .20 - i * .035, Z + .045), (-4.02, .12 - i * .042, Z)], .020, ('orange', 'rubber', 'red')[i])); S(H, cable([(-4.50, -.26 - i * .04, Z + .06), (-4.32, -.28 - i * .04, Z + .07), (-4.18, -.24 - i * .02, Z + .06), (-4.02, -.10 - i * .042, Z)], .020, ('rubber', 'orange', 'rubber')[i]))
    plug(-4.02, .078, .150, 3); plug(-4.02, -.142, .150, 3)
    o([(-4.95, .58, Z), (-4.95, 1.20, Z), (-4.52, 2.02, Z), (-4.02, 2.40, Z)], .035, 'sea', (.3, .7), .2, 'f', 'f'); o([(-4.86, -.44, Z), (-4.86, -1.10, Z), (-4.50, -1.90, Z), (-4.02, -2.26, Z)], .035, 'air', (.3, .7), .2, 'f', 'f'); o([(-5.06, .60, Z), (-5.06, 1.14, Z), (-4.62, 2.08, Z), (-4.12, 2.46, Z)], .022, 'orange', (), .2, 'f', 'f')
    clip(-4.95, .96, .035); clip(-4.86, -.80, .035)
    # 溢流管：从一个舱的漫水线通到下一个舱，水往哪走看得见
    o([(-4.18, 1.35, .26), (-4.46, 1.35, .26), (-4.46, .10, .26), (-4.30, -.62, .26), (-3.92, -.74, .26)], .055, 'sea', (.3, .6), .16); o([(.86, 1.35, .30), (1.04, 1.35, .30), (1.04, .98, .16), (1.04, -.40, .16), (.62, -.62, .30)], .050, 'sea', (.30, .70), .12); o([(1.02, 1.35, .30), (1.36, 1.28, .30), (1.62, 1.08, .28)], .050, 'sea', (), .10); o([(.86, -1.35, .26), (1.10, -1.30, .26), (1.10, -.30, .30), (1.26, -.02, .36)], .050, 'sea', (.4,), .12)
    # 中间：气舱和载人球之间的三角区
    S(H, join(cyl(.15, .40, 32, .05, 'ti').at(z=-.2), ring(.15, .175, .05, 32, .01, 'steel').at(z=-.02)).at(rx=-math.pi / 2).at(.98, 0, .02), join(cyl(.05, .10, 20, .01, 'brass')).at(rx=-math.pi / 2).at(.98, .20, .02)); o([(.98, .28, .02), (.98, .46, .02), (.80, .50, .04), (.62, .24, .04)], .026, 'brass', (), .08, '', 'f'); o([(.98, -.20, .02), (.98, -.44, .02), (.80, -.50, .04), (.62, -.24, .04)], .026, 'sea', (), .08, '', 'f')
    # 主阀两侧的三角区：压力变送器、铭牌、线夹
    S(H, join(box(.24, .17, .075, .014, 2, 'enamel'), *[bolt(.011, .009, washer=False).at(a * .096, b * .062, .037) for a in (-1, 1) for b in (-1, 1)], axis(cyl(.026, .06, 6, .005, 'brass'), 'x').at(.11, .035, 0), axis(cyl(.026, .06, 6, .005, 'brass'), 'x').at(.11, -.035, 0)).at(.30, 0, .058)); S(H, cable([(.46, .035, Z), (.56, .05, Z + .02), (.68, .07, Z + .02), (.80, .05, Z), (.86, .02, Z - .02)], .013, 'rubber'), cable([(.46, -.035, Z), (.58, -.04, Z + .02), (.70, -.03, Z + .02), (.80, -.03, Z), (.86, -.04, Z - .02)], .013, 'orange')); DECALS.append(dict(t='label', k=H, s=[.19, .095], text='1.2 MPa', style='plate', rz=0, n=[0, 0, 1], p=[.30, 0, .0965]))
    for s_ in (1, -1):  # 上下两道竖缝里的管子：外头顶到船壳，里头进主阀后面
        o([(-1.65 - .06, s_ * 2.80, .0), (-1.65 - .06, s_ * 1.72, .0), (-1.65 - .06, s_ * .66, -.1)], .040, 'orange' if s_ > 0 else 'sea', (.25, .6)); o([(-1.65 + .06, s_ * 2.80, .0), (-1.65 + .06, s_ * 1.72, .0), (-1.65 + .06, s_ * .66, -.1)], .030, 'air' if s_ > 0 else 'steel', (.45,)); S(H, join(box(.30, .06, .05, .012, 2, 'ti'), bolt(.014, .011, washer=False).at(-.0, 0, .025)).at(-1.65, s_ * 2.36, -.055), join(box(.30, .06, .05, .012, 2, 'ti'), bolt(.014, .011, washer=False).at(-.0, 0, .025)).at(-1.65, s_ * 1.08, -.055))
        o([(1.24, s_ * 2.20, Z), (1.24, s_ * 1.80, Z), (1.42, s_ * 1.54, .02)], .034, 'sea' if s_ > 0 else 'orange', (.4,), .1, 'f', 'f')
        S(H, box(.24, .16, .10, .02, 2, 'orange' if s_ > 0 else 'dark').at(1.52, s_ * 1.98 - .06, .07), *[bolt(.012, .01, washer=False).at(1.52 + a * .09, s_ * 1.98 - .06 + b * .055, .12) for a in (-1, 1) for b in (-1, 1)]); [S(H, cable([(1.62, s_ * 1.98 - .06 + (i - 1) * .045, .07), (1.78, s_ * 1.98 - .06 + (i - 1) * .045, .08), (1.90, s_ * 1.86 - .02 + (i - 1) * .043, .07), (1.99, s_ * 1.80 + (i - 1) * .042, Z - .01)], .014, ('rubber', 'orange', 'rubber')[i])) for i in range(3)]; plug(1.99, s_ * 1.80, .150, 3)
    DECALS.append(dict(t='label', k=H, s=[1.5, .62], text='渊 07', style='hull', rz=0, n=[0, 0, 1], p=[2.52, 2.48, .061])); DECALS.append(dict(t='label', k=H, s=[.46, .22], text='07', style='hull', rz=0, n=[0, 0, 1], p=[-5.22, 2.42, .072])); DECALS.append(dict(t='label', k=H, s=[.70, .12], text='浮力块  严禁踩踏', style='foam', rz=0, n=[0, 0, 1], p=[-1.65, 1.02, .030])); DECALS.append(dict(t='label', k=H, s=[.52, .10], text='额定深度 1500 m', style='foam', rz=0, n=[0, 0, 1], p=[-4.58, -.30, .030]))
    for t, x, y in (('F-01', -5.02, 1.42), ('F-02', -3.86, 2.44), ('F-03', -2.26, 2.60), ('F-04', -1.06, 2.62), ('F-05', .42, 2.34), ('F-06', 1.40, 1.72), ('F-07', 2.42, 1.66), ('F-11', -3.90, -2.36), ('F-12', -2.26, -2.46), ('F-13', -1.06, -2.48), ('F-14', .50, -2.26), ('F-15', 1.62, -1.62), ('F-16', 2.40, -1.72)): DECALS.append(dict(t='label', k=H, s=[.24, .085], text=t, style='foam', rz=0, n=[0, 0, 1], p=[x, y, .030]))
def build():
    for f in (spheres, flanges, elec, gas, motor, pump, crew, labels, core, shell_hull, foam, dress, outside): f()
