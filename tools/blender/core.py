"""曲轴、连杆、行星齿轮、机匣、前盖、点火线总成、排气环、机架、螺旋桨。"""
from lib import *
N9 = 9; RC, KN, ROD = .42, .27, 2.16; D20 = radians(20)
rs, rp, rr, ro, MOD = .34, .32, .98, .66, .04
th = lambda k: pi / 2 - k * tau / 9

# ---------- 齿轮：20° 压力角渐开线，齿顶正对 0° ----------
def gear(r, z, add=1., ded=1.22, back=.0035, nf=5, tip=.0):
    rb = r * cos(D20); inv = lambda a: math.tan(a) - a; ra, rf = r + MOD * add, r - MOD * ded; psi = lambda q: pi / (2 * z) + inv(D20) - (inv(math.acos(min(1, rb / q))) if q > rb else 0) - back / (2 * r); o = []; nf = nf if LOD >= 1 else 2
    q0 = max(rf + .008, rb); L = [(q, psi(q)) for q in np.linspace(q0, ra, nf)]; pr = psi(q0); g = pi / z
    for i in range(z):
        c = tau * i / z; pts = [(rf, -g * .985, 0), (rf, -(pr + (g - pr) * .16), .009)] + [(q, -a, 0) for q, a in L] + [(q, a, 0) for q, a in L[::-1]] + [(rf, pr + (g - pr) * .16, .009)]
        o += [(cos(c + a) * q, sin(c + a) * q, f) for q, a, f in pts]
    return [tuple(p) for p in fillet(o, 2, True)]
def scale2(L, k): return [(x * k, y * k) for x, y in L]

def gears(P):
    zz = (-.010, .130)
    # 太阳轮
    P('sun', 'ground', prism(gear(rs, 17), [circle(.225, 48)], *zz, .007, 2), d=1.6); P('sun', 'steel', prism(circle(.232, 48), [circle(.100, 32)] + [circle(.030, 18, cos(tau * i / 8) * .170, sin(tau * i / 8) * .170) for i in range(8)], .018, .100, .006, 2), d=1.5)
    P('sun', 'blk', merge([lathe([(.098, .10), (.140, .10, .006), (.140, .128, .006), (.098, .128), (.098, .10)], sg(48, 20), 2, mod=lambda a, r, z: r - (.014 if r > .12 and (a * 6 / tau) % 1 < .22 else 0))]), d=1.4)
    # 行星轮：薄辐板、减重孔、滚针
    P('planet', 'ground', prism(gear(rp, 16), [circle(.222, 48)], *zz, .007, 2), d=1.8); P('planet', 'steel', prism(circle(.230, 48), [circle(.070, 28)] + [circle(.044, 22, cos(tau * j / 5) * .160, sin(tau * j / 5) * .160) for j in range(5)], .026, .094, .007, 3), d=1.6)
    P('planet', 'brass', lathe([(.058, -.004), (.094, -.004, .006), (.094, .124, .006), (.058, .124), (.058, -.004)], sg(36, 18), 2), d=1.4)
    # 齿圈
    P('ring', 'brass', prism(circle(1.062, sg(144, 72)), [gear(rr, 49, 1.22, 1.0, -.0035)], -.012, .132, .007, 2).tf(RZ(pi / 49)), d=1.2)
    sc = []; n = sg(216, 108)
    for i in range(n):
        a = tau * i / n; da = (a + pi / 6) % (pi / 3) - pi / 6; R = 1.318; q = 1.29 * sin(da); e = .172 ** 2 - q * q
        if e > 0: R = min(R, 1.29 * cos(da) - sqrt(e) * .92)
        sc.append((cos(a) * R, sin(a) * R))
    P('ring', 'brass', prism(sc, [circle(1.050, sg(120, 60))] + [circle(.022, 12, cos(a) * 1.262, sin(a) * 1.262) for a in np.arange(12) * tau / 12 + tau / 24], .006, .104, .010, 3), d=1.2)
    bz = bolt(.034, .034, True, m=14); P('ring', 'blk', bz, [RZ(tau * i / 12 + tau / 24) @ T(1.165, 0, .103) @ RZ(i) for i in range(12)], d=1.3)
    # 上止点刻线
    P('ring', 'blk', merge([rbox(.0055, .034 if abs(i) % 3 else .058, .004, .001, .001, 1, 1).tf(RZ(i * radians(2.5)) @ T(0, 1.040 if abs(i) % 3 else 1.052, .131)) for i in range(-9, 10) if i]), d=1.)
    P('tdc', 'mark', lathe([(0, 0), (.052, 0), (.052, .034, .008), (0, .040)], sg(28, 14), 3).tf(T(0, 1.17, .102)), d=1.4); P('ring', 'steel', lathe([(.050, .0), (.076, 0), (.076, .022, .006), (.050, .022)], sg(32, 16), 2).tf(T(0, 1.17, .102)), d=1.2)
    # 行星架：三爪锻件
    def car(x, y, z):
        d = scyl(x, y, z - .168, .235, .033, .012)
        for i in range(3): a = i * tau / 3; u, v = x * cos(a) + y * sin(a), -x * sin(a) + y * cos(a); w = .150 - .035 * np.clip((u - .2) / .4, 0, 1); d = smin(d, smax(np.maximum(np.abs(v) - w / 2, np.abs(u - .33) - .33), np.abs(z - .166) - .030, .014), .07); d = smin(d, scyl(u - ro, v, z - .167, .130, .034, .012), .05); d = smax(d, -sbox(u - .37, v, z - .200, .24, .050, .030, .018), .010)
        return smax(d, .135 - z, .004)
    P('carrier', 'forge', voxel(car, (-.50, -.75, .11), (.84, .75, .23), .0065, 9000), d=1.6)
    P('carrier', 'blk', lathe([(.098, .20), (.170, .20, .006), (.170, .222, .008), (.098, .222), (.098, .20)], sg(48, 24), 2), d=1.2); hb = bolt(.020, .020, True, m=12); P('carrier', 'cad', hb, [RZ(tau * (i + .5) / 9) @ T(.202, 0, .200) for i in range(9)], d=1.3)
    cp = lathe([(0, .205), (.012, .205), (.016, .240, .004), (.030, .240, .006), (.036, .222, .01), (.072, .216, .010), (.080, .198), (0, .198)], sg(36, 18), 3); P('carrier', 'brass', cp, [RZ(i * tau / 3) @ T(ro, 0, 0) for i in range(3)], d=1.6); P('carrier', 'steel', bolt(.0125, .012, False, m=10), [RZ(i * tau / 3) @ T(ro, 0, 0) @ RZ(j * tau / 3 + .5) @ T(.100, 0, .200) for i in range(3) for j in range(3)], d=1.2)
    P('carrier', 'steel', lathe([(0, -.012), (.056, -.012, .006), (.056, .14), (0, .14)], sg(28, 14), 2), [RZ(i * tau / 3) @ T(ro, 0, 0) for i in range(3)], d=.8)
    # 中心铜帽：滚花，方便夹
    P('cap', 'copper', lathe([(0, .398), (.046, .398, .012), (.060, .372, .01), (.088, .366, .010), (.092, .30, .01), (.098, .285), (.098, .275), (.146, .262, .012), (.150, .205, .004), (.150, .200), (0, .200)][::-1], sg(96, 40), 3, mod=lambda a, r, z: r * (1 + (.022 * abs(sin(a * 20)) if .30 < z < .365 and r > .07 else 0))), d=2.)

def web(front):
    a = .42; o = [(cos(q) * .25, RC + sin(q) * .25) for q in np.linspace(0, pi, sg(28, 14))] + [(-.262, .20, .10), (-.30, -.10, .06)]; o += [(cos(pi + a) * 1.06, sin(pi + a) * 1.06, .045)] + [(cos(q) * 1.06, sin(q) * 1.06) for q in np.linspace(pi + a, tau - a, sg(48, 20))[1:-1]] + [(cos(tau - a) * 1.06, sin(tau - a) * 1.06, .045), (.30, -.10, .06), (.262, .20, .10)]; return [tuple(p) for p in fillet(o, 4, True)]
def crank(P):
    P('crank', 'ground', prism(web(1), [circle(.092, 32, s * .38, -.72) for s in (-1, 1)] + [circle(.105, 36, 0, RC)], .118, .258, .014, 3), d=1.8); P('crank', 'forge', prism(web(0), [], -.425, -.262, .018, 3), d=.5)
    # 配重销、油堵、曲柄销螺塞
    P('crank', 'steel', lathe([(.052, .14), (.094, .14), (.094, .262, .006), (.052, .262), (.052, .14)], sg(40, 20), 2), [T(s * .38, -.72, 0) for s in (-1, 1)], d=1.4); P('crank', 'blk', lathe([(0, .15), (.054, .15), (.054, .246, .006), (.030, .246), (.024, .232), (0, .232)], sg(32, 16), 2), [T(s * .38, -.72, 0) for s in (-1, 1)], d=1.3)
    P('crank', 'brass', merge([lathe([(.0, .20), (.104, .20), (.104, .264, .006), (.072, .268), (.066, .246, .006), (.0, .246)], sg(48, 24), 2), hexhead(.034, .022, sg(30, 12)).tf(T(0, 0, .245))]).tf(T(0, RC, 0)), d=1.6)
    P('crank', 'steel', lathe([(0, -.30), (.198, -.30), (.198, .135), (0, .135)], sg(56, 28), 1).tf(T(0, RC, 0)), d=.4)
    P('crank', 'steel', lathe([(0, .25), (.170, .25), (.170, .284, .006), (0, .284)], sg(56, 28), 2), d=1.3); P('crank', 'ground', lathe([(0, .28), (.096, .28), (.096, .56, .01), (.080, .57), (.080, .64, .01), (0, .64)], sg(120, 48), 2, mod=lambda a, r, z: r - (.012 if r > .085 and (a * 20 / tau) % 1 < .42 else 0)), d=1.4)
    P('crank', 'steel', lathe([(0, -.95), (.236, -.95, .01), (.236, -.44, .02), (.30, -.43, .01), (.30, -.42), (0, -.42)], sg(64, 28), 2), d=.35)
    P('mark', 'mark', lathe([(0, .250), (.060, .250), (.060, .300, .004), (.056, .345, .010), (0, .352)], sg(32, 16), 3).tf(T(0, -.68, 0)), d=1.5); P('crank', 'steel', lathe([(.058, .25), (.086, .25), (.086, .276, .006), (.058, .276)], sg(36, 18), 2).tf(T(0, -.68, 0)), d=1.2)
    for s, sz, p, r in (('9-R 1340', .062, (0, .10), 0), ('No. 0417', .044, (0, .02), 0), ('INSP ✓'.replace(' ✓', ''), .034, (.62, -.66), .7)): P('crank', 'blk', text(s, sz, .0016).tf(T(p[0], p[1], .2584) @ RZ(r)), d=1.)
def text(s, size, h, font=None):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.extrude = h / 2; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 2 if LOD >= 1 else 1; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); v = np.array([x.co for x in me.vertices]); f = [tuple(q.vertices) for q in me.polygons]; bpy.data.objects.remove(o); bpy.data.curves.remove(c); bpy.data.meshes.remove(me); return Geo(v, f)

def hub(P):
    L = []; n = sg(216, 108)
    for i in range(n):
        a = tau * i / n; d = (a - pi / 2 + tau / 18) % (tau / 9) - tau / 18; e = .088 ** 2 - (KN * sin(d)) ** 2; R = .312
        if e > 0: R = max(R, KN * cos(d) + sqrt(e))
        L.append((cos(a) * R, sin(a) * R))
    kn = [(cos(th(k)) * KN, sin(th(k)) * KN) for k in range(9)]; h = [circle(.046, 20, *p) for p in kn]
    P('hub', 'ground', prism(L, [circle(.200, 48)] + h, .072, .106, .006, 2), d=1.6); P('hub', 'ground', prism(L, [circle(.200, 48)] + h, -.140, -.076, .006, 2), d=.5); P('hub', 'brass', lathe([(.198, -.150), (.222, -.150), (.222, .112, .004), (.198, .112), (.198, -.150)], sg(56, 28), 2), d=1.2)
    P('hub', 'steel', merge([lathe([(0, -.150), (.045, -.150), (.045, .109, .005), (.018, .109), (.014, .098), (0, .098)], sg(24, 12), 2), rbox(.052, .008, .004, .002, .001, 1, 1).tf(T(0, 0, .1085))]), [T(*p, 0) @ RZ(i) for i, p in enumerate(kn)], d=1.2)
def rods(P):
    def rod(m):
        def f(x, y, z):
            t = np.clip(y / ROD, 0, 1); w = (.155 + .020 * t) if not m else .19 + .02 * np.abs(t - .5); d = smax(np.abs(x) - w / 2, smax(np.abs(z) - (.056 if not m else .064), np.abs(y - ROD / 2) - ROD / 2, .01), .018); d = smax(d, -sbox(x, y - ROD / 2 - (0 if not m else .12), np.abs(z) - .060, (.098 if not m else .125), ROD - (.44 if not m else .66), .066, .028), .014)
            d = smin(d, scyl(x, y - ROD, z, .124, .082, .012), .045); d = smin(d, scyl(x, y, z, .078, .064, .010), .04) if not m else smin(d, smax(scyl(x, y + KN, z, .315, .066, .012), -(y + .06), .03), .16)
            d = smax(d, -scyl(x, y - ROD, z, .068, .2, .004), .006); d = smax(d, -scyl(x, y, z, .047, .2, .004), .006)
            if m: d = smax(d, -scyl(x, y + KN, z, .222, .3, .004), .006)
            return d
        return f
    for n, m, t in (('rod', 0, 8000), ('mrod', 1, 9500)): P(n, 'forge', voxel(rod(m), (-.36, -.14 if not m else -.40, -.11), (.36, ROD + .15, .11), .0085, t), d=1.1); P(n, 'brass', lathe([(.050, -.085), (.070, -.085, .004), (.070, .085, .004), (.050, .085), (.050, -.085)], sg(32, 16), 2).tf(T(0, ROD, 0)), d=.8)
    P('rod', 'brass', lathe([(.044, -.067), (.052, -.067, .003), (.052, .067, .003), (.044, .067), (.044, -.067)], sg(28, 14), 2), d=.8)

# ---------- 机匣（一格 40°，转九次） ----------
def fold(x, y): a = np.arctan2(x, y); a = (a + D20) % (2 * D20) - D20; r = L2(x, y); return r * np.sin(a), r * np.cos(a), r, a
CUT = [((0, 0, 0), (cos(radians(20.15)) * s, -sin(radians(20.15)), 0)) for s in (-1, 1)]
def case_sdf(X, Y, z):
    x, y, r, a = fold(X, Y); c4, s4 = cos(2 * D20), sin(2 * D20); d = y - 1.470
    for s in (-1, 1): d = smax(d, y * c4 + s * x * s4 - 1.470, .10)
    d = smax(d, np.abs(z + .145) - .600, .035); bz = smax(scyl(x, z, y - 1.36, .585, .156, .015), z - .505, .02); d = smin(d, bz, .07)
    ax = np.abs(x); d = smin(d, scap(ax, y, z, (.42, 1.36, .30), (.468, 1.455, .575), .078), .06); d = smax(d, y - 1.516 - 9 * (ax < 0), .004)
    p = r * np.sin(D20 - np.abs(a)); rib = smax(p - .020, smax(r - (1.70 - .30 * np.clip((z + .1) / .5, -1, 1) ** 2), np.abs(z + .16) - .50, .05), .015); d = smin(d, rib, .06)
    d = smin(d, smax(scyl(p, z - .30, r - 1.58, .062, .10, .012), 0 * r - 9, .001), .03)                               # 线束支座
    d = smin(d, scyl(p, r - 1.50, z + .62, .075, .10, .02), .04)
    cav = smax(r - 1.330, -(z + .625), .04); d = smax(d, -cav, .012); d = smin(d, smax(r - .52, np.abs(z + .60) - .135, .02), .05)
    w = smax(p - .016, smax(np.abs(z + .60) - .105, r - 1.34, .01), .012); d = smin(d, smax(w, .40 - r, .02), .045); d = smin(d, smax(np.abs(L2(x, y - .93) - .175) - .016, np.abs(z + .62) - .055, .01), .02); d = smax(d, -scyl(x, y - .93, z + .68, .150, .30, .01), .008)
    d = smax(d, -scyl(x, z, y - 1.4, .440, .5, .004), .010); return smax(d, .38 - r, .01)
def nose_sdf(X, Y, z):
    x, y, r, a = fold(X, Y); t = np.clip((-z - .86) / 1.45, 0, 1); R = 1.33 - .72 * t ** 1.35; d = smax(r - R, smax(z + .80, -z - 2.32, .02), .03); d = smin(d, smax(r - 1.47, np.abs(z + .80) - .058, .012), .06); p = r * np.sin(D20 - np.abs(a))
    for q, h in ((np.abs(x), .060), (p, .085)): d = smin(d, smax(q - .017, smax(r - R - h * np.sin(np.clip(t * 1.12, 0, 1) * pi) ** .5, np.abs(z + 1.55) - .74, .03), .012), .05)
    d = smin(d, smax(r - .68, np.abs(z + 2.28) - .055, .012), .05); d = smin(d, scyl(x, y - 1.375, z + .80, .062, .085, .01), .025); d = smin(d, scyl(p, r - 1.375, z + .80, .062, .085, .01), .025); return smax(d, .30 - r, .01)
def case(P):
    P('sector', 'enamel', voxel(case_sdf, (-.68, .30, -.80), (.68, 1.80, .70), .0105, 18000, CUT), d=1.15); P('sector', 'enamel', voxel(nose_sdf, (-.56, .24, -2.40), (.56, 1.56, -.70), .0125, 6500, CUT), d=.6)
    nt = bolt(.034, .042, True, .030, m=14); Rz = lambda a: RZ(radians(a)); P('sector', 'cad', nt, [Rz(a) @ T(0, 1.375, -.885) @ RX(pi) @ RZ(a) for a in (0, 20)], d=.8); P('sector', 'cad', nt, [Rz(a) @ T(0, .62, -2.335) @ RX(pi) for a in (-10, 10)], d=.8)
    # 磨过的盖口法兰、里圈螺栓
    f0, f1 = radians(90 - 20.05), radians(90 + 20.05); P('sector', 'steel', lathe([(1.322, .30), (1.452, .30), (1.452, .548, .008), (1.342, .548, .008), (1.334, .52), (1.322, .52), (1.322, .30)], sg(22, 9), 3, f0, f1), d=1.6); ib = bolt(.026, .026, True, m=12); P('sector', 'cad', ib, [Rz(a) @ T(0, .60, -.515) for a in (-10, 10)] + [Rz(a) @ T(0, 1.18, -.622) for a in (-13, 13)], d=1.1)
    # 点火线总成：黄铜环管、接头、卡子
    P('sector', 'brass', ring(1.83, .072, sg(26, 10), sg(18, 9), f0, f1, .86), d=1.3); P('sector', 'brass', lathe([(.03, -.03), (.055, -.03), (.055, .035, .008), (.03, .035)], sg(24, 12), 2).tf(aim((.366, 1.830, .885), (.02, .95, .28))), d=1.2)
    P('sector', 'brass', merge([lathe([(.071, -.055), (.086, -.055, .006), (.086, .055, .006), (.071, .055), (.071, -.055)], sg(28, 14), 2)]).tf(Rz(10) @ T(0, 1.83, .86) @ RY(pi / 2)), d=1.); L = Rz(20)
    P('sector', 'steel', merge([lathe([(.074, -.028), (.083, -.028, .003), (.083, .028, .003), (.074, .028), (.074, -.028)], sg(28, 14), 1).tf(T(0, 1.83, .86) @ RY(pi / 2)), rbox(.056, .10, .010, .006, .003, 2, 1).tf(T(0, 1.712, .855)), rbox(.056, .010, .46, .004, .003, 2, 1).tf(T(0, 1.664, .63)), rbox(.056, .10, .010, .006, .003, 2, 1).tf(T(0, 1.62, .40))]).tf(L), d=1.); P('sector', 'cad', bolt(.024, .024, True, .012, m=12), [L @ T(0, 1.715, .861), L @ T(0, 1.62, .406)], d=1.2)
    P('sector', 'brass', merge([hexhead(.046, .05, sg(30, 12)), lathe([(.02, .05), (.044, .05), (.040, .12, .008), (.02, .12)], sg(18, 9), 2)]), [aim((-.622, 1.722, .795), (.03, -.10, -1.))], d=1.2)
    P('sector', 'braid', sweep([(-.622, 1.720, .70), (-.612, 1.690, .45), (-.640, 1.760, .02), (-.715, 2.08, -.36), (-.50, 2.65, -.62), (-.12, 3.25, -.74), (0, 3.52, -.70), (0, 3.62, -.60)], .034, sg(70, 24), sg(12, 6)), d=.8); P('sector', 'brass', merge([hexhead(.075, .06, sg(30, 12)), lathe([(.02, .06), (.055, .06), (.050, .14, .01), (.02, .14)], sg(18, 9), 2)]).tf(T(0, 3.62, -.52) @ RX(pi)), d=.8)
    # 导流片
    def baf():   # 冲压薄板：两边卷边贴着缸，中间三道压筋，上沿翻边
        G = []; n = sg(30, 12); K = (-1, -.97, -.90, -.72, -.45, -.15, .15, .45, .72, .90, .97, 1)
        for i in range(n + 1):
            t = i / n; r = 1.80 + .98 * t; g = max(.045, r * sin(D20) - .560 - .05 * t); bd = .022 * max(0, sin(max(0, min(1, (t - .10) / .72)) * pi * 3)) ** .7 if .10 < t < .82 else 0
            G.append([(k * g, r + (.05 if i == n else 0) * 0, -.26 + .055 * abs(k) ** 6 + (bd if abs(k) < .8 else 0) - (.05 * max(0, (t - .95) / .05))) for k in K])
        g = grid(G); return merge([flip(g), Geo(g.v - np.array([0, 0, .008]), g.f, g.uv)])
    P('sector', 'enamel', baf().tf(Rz(20)), d=.6); P('sector', 'cad', bolt(.022, .022, True), [Rz(20) @ T(0, r, -.262) for r in (1.86, 2.70)], d=1.)
    # 排气总管：一节一节套起来，接口有卡箍和焊缝
    P('sector', 'exhc', ring(3.15, .23, sg(34, 12), sg(26, 12), f0, f1, -1.42, lambda s: .225 + .014 * sm01((s - .74) / .02) - .010 * sm01((s - .93) / .05)), d=.7); q = radians(90 + 11.); cb = aim((cos(q) * 3.15, sin(q) * 3.15, -1.42), (-sin(q), cos(q), 0)); P('sector', 'steel', clamp_band(.236, .05, .010, 36).tf(cb), d=.7)
    for a in (-6., 15.8): c = radians(90 + a); M = aim((cos(c) * 3.15, sin(c) * 3.15, -1.42), (-sin(c), cos(c), 0)); g = bead([(cos(t) * .232, sin(t) * .232, 0) for t in np.linspace(0, tau, 48)], .015, .030, sg(7, 5), seed=int(a) + 9).tf(M); P('sector', 'exhc', g, d=.6)
def sm01(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def frame(P):
    f0, f1 = radians(90 - 20.05), radians(90 + 20.05); Rz = lambda a: RZ(radians(a)); L = Rz(20); n = sg(24, 9)
    P('frame', 'zinc', merge([ring(5.05, .066, n, sg(12, 7), f0, f1, z) for z in (-2.6, .2)] + [ring(2.42, .070, sg(20, 8), sg(14, 7), f0, f1, -1.14)]), d=.6)
    # 前圈：冲压槽型框，带翻边减重孔和铆钉
    P('frame', 'zinc', lathe([(5.17, 3.28), (5.20, 3.28), (5.20, 3.47, .02), (5.46, 3.47, .02), (5.46, 3.28), (5.49, 3.28), (5.49, 3.50, .03), (5.17, 3.50, .03), (5.17, 3.28)], n, 3, f0, f1), d=.7)
    P('frame', 'zinc', lathe([(.070, .0), (.098, .0), (.092, .020, .012), (.070, .012, .006)], sg(24, 12), 2), [Rz(a) @ T(0, 5.33, 3.498) for a in (-15, -5, 5, 15)], d=.8, stack='lh'); P('frame', 'blk', lathe([(0, 0), (.072, 0), (.072, .004), (0, .004)], sg(24, 12), 1), [Rz(a) @ T(0, 5.33, 3.499) for a in (-15, -5, 5, 15)], d=.3)
    rv = lathe([(0, 0), (.020, 0), (.018, .008, .005), (0, .012)], sg(10, 6), 2); P('frame', 'castc', rv, [Rz(a) @ T(0, r, 3.499) for r in (5.215, 5.445) for a in np.arange(-19, 20, 2.)], d=.8)
    tb = lambda a, b, r: sweep([a, tuple((np.array(a) + np.array(b)) / 2), b], r, sg(6, 2), sg(14, 8)); P('frame', 'zinc', merge([tb((0, 5.05, -2.6), (0, 5.05, .2), .055), tb((0, 5.05, .2), (0, 5.30, 3.36), .055), tb((0, 2.44, -1.12), (0, 5.27, 3.32), .078)]).tf(L), d=.6)
    # 节点：焊缝、三角片、橡胶座
    dr = np.array([0, 2.83, 4.44]) / hypot(2.83, 4.44); W = []
    for p, d, r in (((0, 5.05, .15), (0, 0, 1), .060), ((0, 5.05, .27), (0, .08, 1), .060), (tuple(np.array([0, 2.44, -1.12]) + dr * .10), dr, .084)): W.append(bead([(cos(t) * r, sin(t) * r, 0) for t in np.linspace(0, tau, 28)], .012, .026, 6, seed=3).tf(aim(p, d)))
    P('frame', 'zinc', merge(W).tf(L), d=.6); P('frame', 'steel', clamp_band(.079, .05, .008, 24), [L @ aim(tuple(np.array([0, 2.44, -1.12]) + dr * k), dr) for k in (1.6, 3.2)], d=.6)
    P('frame', 'zinc', prism([tuple(p) for p in fillet([(-.10, -.16, .04), (.10, -.16, .04), (.16, .16, .05), (-.16, .16, .05)], 3, True)], [circle(.035, 16)], -.012, .012, .004, 1).tf(L @ T(0, 5.15, 3.28)), d=.6)
    P('frame', 'rubber', lathe([(.03, -.11), (.115, -.11, .02), (.115, .11, .02), (.03, .11)], sg(24, 12), 3).tf(L @ T(0, 2.30, -1.14) @ RX(pi / 2)), d=.6); P('frame', 'steel', merge([lathe([(0, -.17), (.030, -.17), (.030, .17), (0, .17)], 14), lathe([(.02, -.128), (.125, -.128, .006), (.125, -.11, .006), (.02, -.11)], sg(24, 12), 2)]).tf(L @ T(0, 2.30, -1.14) @ RX(pi / 2)), d=.6); P('frame', 'castc', prism([tuple(p) for p in fillet([(-.13, 1.46, .02), (.13, 1.46, .02), (.075, 2.20, .06), (-.075, 2.20, .06)], 3, True)], [circle(.05, 18, 0, 1.75), circle(.034, 18, 0, 1.97)], -.035, .035, .010, 2).tf(L @ T(0, 0, -.86) @ T(0, 1.5, 0) @ RX(-.36) @ T(0, -1.5, 0)), d=.6)

def fixed(P):
    # 盖板螺栓座，齿圈让开的六个缺口就是给它们的
    P('fixed', 'enamel', voxel(lambda x, y, z: smax(smin(scyl(x - 1.29, y, z - .33, .140, .205, .015), sbox(x - 1.36, y, z - .30, .10, .34, .40, .02), .05), -scyl(x - 1.29, y, z - .50, .062, .16, .004), .004), (1.10, -.22, .06), (1.42, .22, .58), .010, 1800), [RZ(tau * i / 6) for i in range(6)], d=1.2); P('fixed', 'blk', flip(lathe([(0, .37), (.054, .37)] + [q for i in range(5) for q in ((.050, .39 + i * .03), (.058, .405 + i * .03))] + [(.060, .537), (.066, .541)], sg(24, 12), 1)), [RZ(tau * i / 6) @ T(1.29, 0, 0) for i in range(6)], d=1.2)
    P('fixed', 'brass', lathe([(.240, -.70), (.392, -.70), (.392, -.455, .008), (.262, -.450, .006), (.240, -.47)], sg(64, 28), 2), d=1.); P('fixed', 'steel', lathe([(.39, -.70), (.47, -.70), (.47, -.452, .008), (.39, -.452)], sg(64, 28), 2), d=1.)
    # 铰链座
    P('fixed', 'enamel', voxel(lambda x, y, z: smax(smin(scyl(x + 1.45, z - .62, np.abs(y) - .30, .088, .085, .012), sbox(x + 1.47, np.abs(y) - .30, z - .50, .12, .17, .30, .03), .04), -.0 * x - 9, .01), (-1.62, -.44, .30), (-1.32, .44, .76), .010, 3000), d=1.2)
    P('fixed', 'steel', merge([lathe([(0, -.44), (.036, -.44, .006), (.036, .44, .006), (0, .44)], 16), hexhead(.052, .035, sg(30, 12)).tf(T(0, 0, .40)), hexhead(.052, .035, sg(30, 12)).tf(T(0, 0, -.40) @ RX(pi))]).tf(T(-1.45, 0, .62) @ RX(-pi / 2)), d=1.)
    # 前端：轴承盖、轴
    P('fixed', 'steel', lathe([(.20, -2.50), (.30, -2.50, .02), (.30, -2.40, .02), (.56, -2.38, .02), (.56, -2.30), (.20, -2.30)], sg(72, 30), 3), d=.6)
def prop(P):
    a3 = [i * tau / 3 for i in range(3)]
    P('prop', 'steel', lathe([(0, .9), (.215, .9), (.215, 1.25), (0, 1.25)], sg(48, 20), 1, mod=None), d=.5); P('prop', 'ground', lathe([(0, -1.22), (.10, -1.22, .03), (.17, -1.12, .05), (.24, -.80, .06), (.31, -.62, .05), (.33, -.36, .02), (.42, -.33, .02), (.42, -.24), (0, -.24)], sg(72, 28), 4), d=.8)
    def h(x, y, z):
        r = L2(x, y); d = smax(r - .52, np.abs(z) - .36, .05); d = smin(d, smax(r - .34, np.abs(z - .55) - .48, .04), .08)
        for a in a3: u, v = x * cos(a) + y * sin(a), -x * sin(a) + y * cos(a); d = smin(d, scyl(v, z, u - .62, .285, .40, .03), .09); d = smin(d, scyl(v, z, u - .98, .345, .055, .015), .03); d = smin(d, sbox(np.abs(v) - .36, z, u - .72, .13, .30, .44, .03), .05)
        return d
    P('prop', 'castc', voxel(h, (-1.15, -1.15, -.48), (1.15, 1.15, 1.12), .017, 9000), d=.7); b = bolt(.045, .05, True, .03); P('prop', 'cad', b, [RZ(a) @ T(u, s * .36, t * .155) @ (RX(0) if t > 0 else RX(pi)) for a in a3 for s in (-1, 1) for u in (.60, .84) for t in (-1, 1)], d=.8); P('prop', 'cad', b, [RZ(tau * (i + .5) / 9) @ T(.375, 0, -.35) @ RX(pi) for i in range(9)], d=.8)
    # 桨叶：扭转的翼型
    def blade():
        L = []; n = sg(40, 16); m = sg(26, 14)
        for i in range(n + 1):
            u = 1.02 + 7.56 * i / n; t = (u - 1.02) / 7.56; k = sm01(t / .16); c = .54 * (1 - k) + k * (.98 * (1 - .10 * (t - .4) ** 2) * (1 - max(0, t - .90) ** 2 * 42) ** .5 if t < .999 else .30); tk = .54 * (1 - k) + k * (.150 * (1 - t) + .035); tw = radians(58 - 42 * t ** .62); R = []
            for j in range(m): q = tau * j / m; X = cos(q) * .5; Z = sin(q) * .5 * (1 if k < .02 else (1 - k) + k * (.74 - .55 * X) * (1.25 if sin(q) > 0 else .60)); v, z = X * c, Z * tk; R.append((u, v * cos(tw) - z * sin(tw), v * sin(tw) + z * cos(tw)))
            L.append(R)
        return L
    B = blade(); k = int(len(B) * .905); P('prop', 'blk', loft(B[:k + 1], True), [RZ(a) for a in a3], d=.45, stack='blade'); P('prop', 'mark', loft(B[k:], True), [RZ(a) for a in a3], d=.45, stack='bladet')

# ---------- 前盖 ----------
def door_sdf(x, y, z):
    r = L2(x, y); a = np.arctan2(y, x); q = (a + pi / 6) % (pi / 3) - pi / 6; u, v = r * np.cos(q), r * np.sin(q)
    top = .045 + .055 * smv((1.22 - r) / .5) + .115 * smv((.70 - r) / .42); d = smax(r - 1.440, smax(z - top, -.060 - z, .010), .012); d = smin(d, smax(np.abs(v) - .022 - .01 * (1.2 - u).clip(0, 1), smax(z - top - .042, np.abs(u - .70) - .56, .03), .014), .045)
    d = smin(d, scyl(u - 1.29, v, z - .0, .152, .067, .012), .045); d = smin(d, smax(np.abs(r - 1.10) - .020, z - top - .020, .010), .02); d = smin(d, sbox(x, y + .80, z - .03, .800, .440, .136, .030), .035)
    for s in (-1, 1): d = smin(d, scyl(x - 1.1, y - s * .2, z - .05, .070, .050, .01), .025)
    d = smin(d, sbox(x + 1.37, y, z - .015, .20, .34, .09, .02), .04)
    it = .000 + .050 * smv((1.10 - r) / .45) + .105 * smv((.66 - r) / .40); inn = smax(r - 1.165, smax(z - it, -.2 - z, .01), .05); d = smax(d, -inn, .015); d = smin(d, smax(np.abs(v) - .016, smax(np.abs(z - .01) - .060 - .05 * smv((.8 - r) / .4), np.abs(u - .74) - .45, .01), .010), .03); d = smin(d, smax(np.abs(r - .235) - .045, np.abs(z - .06) - .10, .01), .03); return smax(d, -scyl(u - 1.29, v, z, .062, .4, .002), .004)
def smv(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def door(P):
    O = T(1.45, 0, 0); P('door', 'castc', voxel(door_sdf, (-1.52, -1.48, -.10), (1.48, 1.48, .30), .0125, 24000).tf(O), d=1.15)
    P('door', 'alu', lathe([(.0, .300), (.030, .300), (.034, .288), (.150, .288, .010), (.170, .270, .010), (.262, .262, .010), (.270, .240, .008), (.330, .226, .008), (.330, .14), (0, .14)][::-1], sg(96, 40), 3).tf(O), d=1.6); P('door', 'cad', bolt(.024, .024, True, m=12), [O @ RZ(tau * (i + .5) / 8) @ T(.300, 0, .228) for i in range(8)], d=1.3); P('door', 'brass', lathe([(.155, -.035), (.20, -.035, .006), (.20, .10), (.155, .10), (.155, -.035)], sg(48, 24), 2).tf(O), d=1.)
    P('door', 'castc', merge([lathe([(.038, -.20), (.082, -.20, .01), (.082, .20, .01), (.038, .20), (.038, -.20)], sg(32, 16), 2).tf(RX(-pi / 2)), rbox(.18, .34, .06, .02, .01, 3, 2).tf(T(.10, 0, .0))]), d=1.)
    P('door', 'steel', merge([rbox(.030, .0045, .003, .001, .001, 1, 1).tf(T(0, 0, .0135)), lathe([(0, 0), (.021, 0), (.021, .008, .003), (.015, .014, .003), (0, .014)], sg(16, 8), 2)]), [O @ T(sx * .378, -.80 + sy * .198, .096) for sx in (-1, 1) for sy in (-1, 1)], d=1.2)
    P('knob', 'brass', merge([sweep([(0, -.2, .02), (.0, -.205, .10), (.0, -.175, .165), (0, -.09, .185), (0, .09, .185), (0, .175, .165), (0, .205, .10), (0, .2, .02)], lambda s: .030 + .010 * sm01((s - .25) / .1) * sm01((.75 - s) / .1), sg(48, 20), sg(16, 9))] + [lathe([(0, .0), (.062, .0), (.062, .018, .006), (.036, .030, .008), (0, .030)], sg(24, 12), 2).tf(T(0, s * .2, 0)) for s in (-1, 1)]).tf(T(2.55, 0, .098)), d=1.6)
    P('bolt6', 'blk', merge([hexhead(.105, .098, sg(54, 24), ).tf(T(0, 0, .012)), lathe([(0, -.010), (.148, -.010, .005), (.148, .012, .006), (0, .012)], sg(40, 20), 2)]), d=2.); P('bolt6', 'steel', lathe([(0, -.33), (.044, -.33, .010)] + [q for i in range(8) for q in ((.053, -.31 + i * .034), (.044, -.293 + i * .034))] + [(.050, -.03), (.050, .0), (0, 0)], sg(22, 12), 1), d=1.); P('bolt6', 'cad', merge([rbox(.050, .007, .003, .001, .001, 1, 1).tf(RZ(k * tau / 6) @ T(.052, 0, .1105)) for k in range(6)]), d=.8)
def add(P):
    for f in (gears, crank, hub, rods, case, frame, fixed, prop, door): f(P)
