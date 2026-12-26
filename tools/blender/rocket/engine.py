# 发动机本体：推力室、喷注盘、两台涡轮泵、三个阀、管路。会坏的零件是单独的节点，名字和 js/rocket/body.js 里一致
from rlib import *
X0, X1 = W[0][0], L['lip']; A0, A1 = 180 - L['cut'][0], 540 - L['cut'][1]  # 外壁留下来的那一段角度，中间的缺口朝镜头
P0, P1 = L['pumps']; VA, VB, VC = L['valves']; FK, FH = L['flanges']['K'], L['flanges']['H']; GAS, JET = L['gas'], L['jet']; RINGX = L['ring']; RY = rad(RINGX) + .075

# ---------- 推力室：一圈冷却管钎焊成的壁，剖口上看得见管子里的冷却液 ----------
def chamber():
    n = 96 if LOD >= 1 else 52; xs = [X0 + (X1 - X0) * i / n for i in range(n + 1)]; T_ = .050; a, b = .010, .038
    S(4, rev([(x, rad(x)) for x in xs], A0, A1, 176, 'tube', 9)); S(4, rev([(x, rad(x) - T_) for x in reversed(xs)], A0, A1, 132, 'tubein', 9))
    for ang, sg_ in ((A0, 1), (A1, -1)):  # 两道剖口：外皮、冷却液、内皮
        e = lambda d, r: [on(x, ang + sg_ * d / rad(x) / D2R, rad(x) - r) for x in xs]; f = (0, .97, .24) if sg_ > 0 else (0, 0, 1)
        S(5, orient(strip(e(0, 0), e(0, a), 'cutw'), f), orient(strip(e(0, b), e(0, T_), 'cutw'), f), orient(strip(e(.014, a), e(.014, b), 'chan'), f), strip(e(0, a), e(.014, a), 'cutw'), strip(e(.014, b), e(0, b), 'cutw'))
    def band(x, w=.052, h=.030, mat='band'):  # 加强箍：压型的薄钢带，断口看得见
        pr = [(x - w / 2, rad(x - w / 2) - .004), (x - w * .30, rad(x) + h), (x + w * .30, rad(x) + h), (x + w / 2, rad(x + w / 2) - .004)]; S(4, rev(pr, A0, A1, 150, mat, .5))
        for g, s in ((A0, 1), (A1, -1)): S(5, orient(capface(pr, g, 'cutw'), (0, .97, .24) if s > 0 else (0, 0, 1)))
    for x in (-.17, .02, .20, .36, 1.115, 1.845, 2.14, 2.815, 2.905, 2.995): band(x)
    band(1.02, .085, .042)
    # 总管：进口在顶上最粗，往两边绕下去越来越细
    for s in (1, -1): m = 40 if LOD >= 1 else 22; S(5, sweep([(RINGX, RY * math.cos(i / m * math.pi), s * RY * math.sin(i / m * math.pi)) for i in range(m + 1)], lambda t: .096 - .034 * t, 18, 'steel', False))
    S(4, rev([(RINGX - .10, rad(RINGX - .10)), (RINGX - .07, RY - .06), (RINGX - .02, RY - .02)], 0, 360, 120, 'steel'), rev([(RINGX + .02, RY - .02), (RINGX + .075, RY - .045), (RINGX + .115, rad(RINGX + .115))], 0, 360, 120, 'steel'))
    for i in range(22):
        t = 180 + (i + .5) / 22 * 360
        if A0 - 360 + 4 < t - 360 < A1 - 360 - 4 or A0 + 4 < t < A1 - 4: S(4, turn(box(.060, .070, .008, .002, 1, 'steel'), np.stack([[1, 0, 0], on(0, t, 1), np.cross([1, 0, 0], on(0, t, 1))], 1), on(RINGX + .118, t, rad(RINGX + .118) + .020)))
    q = torus(rad(X1), .038, 168, 14, 'steel').at(ry=HP).at(x=X1); S(5, q); S(4, rev([(X1 - .065, rad(X1 - .065)), (X1 - .05, rad(X1) + .012), (X1 - .03, rad(X1) + .022)], A0, A1, 150, 'steel'))
    # 喷注盘和推力室的大法兰，一圈螺栓两头都露着
    f = lambda x0, x1, r0, r1, mt: rev([(x0, r0), (x0, r1 - .006), (x0 + .006, r1), (x1 - .006, r1), (x1, r1 - .006), (x1, r0)], 0, 360, 128, mt, .5)
    S(5, f(-.402, -.352, .46, .632, 'steel'), f(-.346, -.296, .50, .632, 'steel'), rev([(-.353, .622), (-.345, .622)], 0, 360, 96, 'rubber'))
    nb = 40 if LOD >= 1 else 28
    for i in range(nb):
        t = (i + .5) / nb * 360; c = on(0, t, .592); S(5, xaxis(bolt(.019, .018), -.296, c[1], c[2]), bolt(.019, .018).at(ry=-HP).at(-.402, c[1], c[2]))
    # 从剖口看进去的喷注盘面：一圈圈喷孔环，铜隔板
    pr = [(-.285, .468)]; r = .452
    while r > .05: pr += [(-.285, r), (-.297, r - .006), (-.297, r - .020), (-.285, r - .026)]; r -= .040
    S(4, rev(pr + [(-.285, .02), (-.285, .0)], 0, 360, 96, 'copper', .5))
    for i in range(8): t = i * 45 + 22.5; d = on(0, t, 1); S(4, turn(box(.110, .20, .014, .004, 1, 'copper'), np.stack([[1, 0, 0], d, np.cross([1, 0, 0], d)], 1), d * .355 + np.array([-.235, 0, 0])))
    S(4, rev([(-.29, .262), (-.18, .262), (-.18, .248), (-.29, .248)], 0, 360, 72, 'copper', .5))

def skinline(a, x0, x1, up, r, mat, n=40, ripple=0):  # 贴着外壁走的细管
    n = sg(n, 16); return sweep([on(x, a + ripple * math.sin(x * 9), rad(x) + up) for x in (x0 + (x1 - x0) * i / n for i in range(n + 1))], r, 8, mat)

def gone(p, c):  # 缩成一粒埋进壳里：贴图岛一个不少，画面上看不见
    c = np.array(c, float); p.v = [c + (np.array(v, float) - c) * .02 for v in p.v]; return p
def injector():
    pr = spline([(-1.0, .165, 0), (-.965, .235, 0), (-.87, .355, 0), (-.74, .450, 0), (-.60, .512, 0), (-.47, .540, 0), (-.402, .545, 0)], 6); S(5, rev([(p[0], p[1]) for p in pr], 0, 360, 96, 'dome', 9)); S(5, rev([(-1.03, .0), (-1.03, .15), (-1.02, .165), (-1.0, .168)], 0, 360, 48, 'steel'))
    for x in (-.76, -.455): S(5, rev([(x - .010, rad_dome(x - .010)), (x, rad_dome(x) + .007), (x + .010, rad_dome(x + .010))], 0, 360, 96, 'weld', 9))
    for i in range(8):  # 八道放射筋
        t = i * 45 + 22.5; d = on(0, t, 1); w = shape([(-.995, .16), (-.955, .27), (-.80, .455), (-.60, .575), (-.41, .615), (-.41, .535), (-.60, .50), (-.80, .395), (-.93, .27), (-.985, .13)][::-1], .024, 'dome', 0, .005); S(5, turn(w, np.stack([[1, 0, 0], d, np.cross([1, 0, 0], d)], 1)))
    # 万向节：球头、十字块、护套
    S(5, xaxis(lathe([(.115 * math.sin(i / 10 * math.pi), -.115 * math.cos(i / 10 * math.pi)) for i in range(11)], 32, 'bright', split=9), -1.125), box(.10, .30, .26, .014, 2, 'steel').at(-1.055), box(.09, .27, .30, .014, 2, 'cast').at(-1.235), xaxis(ring(.10, .155, .030, 36, .006, 'rubber'), -1.17), xaxis(ring(.095, .145, .028, 36, .006, 'rubber'), -1.13))
    for y in (-.11, .11):
        for z in (-.09, .09): S(5, xaxis(bolt(.020, .020), -1.003, y, z), bolt(.020, .020).at(ry=-HP).at(-1.282, y, z))
    # 敲的地方：检查孔的座子
    z0 = math.sqrt(max(0, rad_dome(JET[0]) ** 2 - JET[1] ** 2)); S(6, lathe([(.150, z0 - .05), (.142, z0 + .015), (.128, JET[2] - .075), (.128, JET[2] - .068), (.0, JET[2] - .068)], 40, 'dome').at(JET[0], JET[1]), weld(.150, .009).at(JET[0], JET[1], z0 + .004))
    N('jet', JET, cyl(.122, .020, 32, .004, 'bright').at(z=-.068), hexnut(.098, .085, 'bright', .55).at(z=-.048), cyl(.052, .030, 24, .006, 'brass').at(z=.020), cyl(.030, .014, 6, .002, 'dark').at(z=.046), den=6)
    # 几个测压接头和细管。原来这里有一只点火器，故事里被拆走了：缩成一粒埋进穹顶里；不能删，删了装箱次序会变，烘好的贴图就错位
    t = 128; d = on(0, t, 1); b = on(-.62, t, rad_dome(-.62)); S(5, gone(aim(join(cyl(.050, .05, 24, .006, 'steel'), cyl(.036, .13, 24, .006, 'brass').at(z=.05), cyl(.042, .035, 6, .004, 'bright').at(z=.10), cyl(.028, .06, 16, .008, 'orange').at(z=.18)), b, d), b - d * .10)); S(4, gone(cable([b + d * .24, b + d * .34 + [-.10, 0, 0], (-1.0, .62, .10), (-1.08, .70, -.20), (-1.0, .75, -.7)], .013, 'cabo'), b - d * .10))
    for x, t in ((-.80, 118), (-.70, 208), (-.86, 238), (-.55, 236), (-.66, 246)):
        d = on(0, t, 1); b = on(x, t, rad_dome(x)); S(5, aim(join(cyl(.022, .030, 16, .003, 'steel'), cyl(.020, .026, 6, .002, 'brass').at(z=.026)), b, d)); S(4, sweep(spline([b + d * .05, b + d * .11, b + d * .10 + [-.12, 0, -.05], (-1.02 - (x + .8) * .2, b[1] * 1.15, -.10), (-1.10, b[1] * 1.1, -.55)], 7), .009, 7, 'steel'))
def rad_dome(x):
    k = [(-1.0, .165), (-.965, .235), (-.87, .355), (-.74, .450), (-.60, .512), (-.47, .540), (-.402, .545)]
    for (a, r0), (b, r1) in zip(k, k[1:]):
        if x <= b: return r0 + (r1 - r0) * max(0, (x - a) / (b - a))
    return k[-1][1]

# ---------- 涡轮泵：蜗壳是一根越来越粗的管子绕一圈，正面开口看得见叶轮 ----------
RIN = .305; R0, R1 = .044, .098
def pump(k):
    c = (P0, P1)[k]; m = ('cast', 'green')[k]; body = Piece(); a0, a1 = 62 * D2R, -270 * D2R
    pts, rf = spiral(lambda t: RIN + R0 + (R1 - R0) * t, a0, a1, R0, R1, 72 if LOD >= 1 else 40, .055); body.add(sweep(pts, rf, 20, m)); body.add(sweep([pts[-1], (.14, pts[-1][1], .055)], R1, 20, m, False), aim(weld(R1, .007), (.10, pts[-1][1], .055), (1, 0, 0)))
    body.add(lathe([(.297, -.035), (.297, .118), (.303, .128), (.350, .128), (.358, .120), (.358, .060)], 88, 'bright', split=.5), lathe([(.297, .115), (.297, -.035)], 72, 'bright'), lathe([(.297, -.035), (.24, -.035), (.24, -.030), (.0, -.030)], 56, 'dark', split=.4), cyl(.060, .066, 28, .004, 'steel').at(z=-.030))
    body.add(lathe([(.352, .062), (.372, .040), (.372, -.055), (.352, -.075)], 72, m)); body.add(bolts(.327, 18 if LOD >= 1 else 12, .017, .016, .128))
    # 背后：轴承座、涡轮壳、排气弯管
    body.add(lathe([(.0, -.40), (.235, -.40), (.245, -.39), (.245, -.20), (.262, -.185), (.352, -.185), (.360, -.177), (.360, -.082), (.352, -.075), (.30, -.075)], 64, m, split=.5), lathe([(.0, -.62), (.20, -.62), (.31, -.58), (.335, -.54), (.335, -.45), (.31, -.41), (.24, -.395)], 56, 'exh', split=.5), bolts(.325, 14, .016, .014, -.075, washer=False)); body.add(torus(.336, .012, 64, 8, 'steel').at(z=-.495))
    body.add(sweep(fillet([(.12, .04, -.60), (.12, .04, -.86), (.62, .10, -.95), (.95, .12, -1.02)], .13, 7), .092, 18, 'exh'), flangepair((.40, .075, -.915), (1, .10, -.12), .092, 1.45, .022, 8, 'steel', .006, .010))
    # 小件：吊耳、转速探头、泄放堵头、注油嘴
    body.add(aim(join(cyl(.026, .05, 16, .004, 'steel'), cyl(.030, .030, 6, .003, 'bright').at(z=.045), cyl(.018, .07, 14, .006, 'black').at(z=.07)), (-.36, -.24, .06), (-.80, -.52, .28))); body.add(aim(join(cyl(.034, .018, 20, .003, 'steel'), cyl(.024, .022, 6, .003, 'brass').at(z=.016)), (.02, -.46 + .035, .10), (0, -.45, .9)))
    body.add(plate(circle(-.33, .335, .042, 24), [circle(-.33, .335, .022, 18)], .022, .004, m).at(z=-.02))
    if k: body = mirror(body)
    S(5, body.at(c[0], c[1])); s = -1 if k else 1
    S(3, cable([(c[0] - .52, c[1] - .34 * s, .12), (c[0] - .60, c[1] - .30 * s, .10), (c[0] - .62, c[1] - .02 * s, -.10), (c[0] - .52, c[1] + .16 * s, -.50), (c[0] - .46, c[1] + .22 * s, -.95)], .012, 'black'))
    rotor(k, c)
def blade(t0, s0, s1, th=.008, jag=0):  # 一片后弯叶片：底边贴着轮盘，顶边越往外越低
    n = 11 if LOD >= 1 else 6; rail = [[], [], [], []]
    for i in range(n + 1):
        s = s0 + (s1 - s0) * i / n; r = .066 + .214 * s; a = t0 - 1.05 * s ** 1.15; top = .118 - .062 * s ** .8 - (jag * random.uniform(.0, .05) if jag else 0); w = th * (1 - .45 * s); lean = .16 * (1 - s)
        for j, (z, d, l) in enumerate(((-.008, -w, 0), (top, -w * .7, lean), (top, w * .7, lean), (-.008, w, 0))): q = a + l; rail[j].append((r * math.cos(q) - d * math.sin(q), r * math.sin(q) + d * math.cos(q), z))
    P = join(strip(rail[0], rail[1], 'blade'), strip(rail[1], rail[2], 'blade'), strip(rail[2], rail[3], 'blade'))
    for i in (0, n): q = [rail[j][i] for j in range(4)]; P.add(orient(Piece([*q], [(0, 1, 2, 3)], [[(0, 0), (.1, 0), (.1, .01), (0, .01)]], [0], 'blade'), np.array(rail[0][i]) - np.array(rail[0][n - i])))
    return P
def rotor(k, c):
    o = (c[0], c[1], c[2] - .30); f = mirror if k else (lambda p: p); q = join(lathe([(.283, -.024), (.287, -.018), (.287, -.010), (.283, -.006), (.078, -.002), (.074, .055), (.066, .105), (.060, .118)], 64, 'blade', split=.5), lathe([(.060, .118), (.060, .132), (.046, .150), (.018, .165), (.0, .167)], 32, 'bright', split=.5), cyl(.034, .018, 6, .003, 'bolt').at(z=.160))
    for i in range(9):
        if i < 7: q.add(blade(i / 9 * TAU, 0, 1))
        else: q.add(blade(i / 9 * TAU, 0, .42, .006, 1))
        if i != 7: q.add(blade((i + .5) / 9 * TAU, .50, 1, .0065))
    N(f'rotor{k}', o, f(q), den=6); N(f'blade{k}', (0, 0, 0), f(join(*[blade(i / 9 * TAU, 0, 1, .0085) for i in (7, 8)])), den=6, parent=f'rotor{k}')

# ---------- 三个阀：球阀体夹在两片法兰之间，正面是压盖和手柄 ----------
def valve(k):
    p = L['valves'][k]; s = 1 if k < 2 else .82; r = .135 if k < 2 else .088; m = 'alu'; q = Piece(); rb = .185 * s
    q.add(xaxis(lathe([(r, -.20 * s), (r * 1.08, -.165 * s), (rb * .96, -.10 * s), (rb, -.04 * s), (rb, .04 * s), (rb * .96, .10 * s), (r * 1.08, .165 * s), (r, .20 * s)], 48, m, split=.9)))
    for e in (-1, 1): q.add(flangepair((e * .225 * s, 0, 0), (1, 0, 0), r, 1.62 if k < 2 else 1.75, .030, 8, 'steel', .010, .017 * s))
    q.add(cyl(.128 * s, .12 * s, 40, .008, m).at(z=.05 * s), cyl(.160 * s, .026, 40, .005, 'steel').at(z=.145 * s), bolts(.138 * s, 8, .014, .013, .145 * s + .026), cyl(.074 * s, .040 * s, 32, .006, 'bright').at(z=.145 * s + .024))
    # 背后的电动头和插头
    q.add(cyl(.10 * s, .16 * s, 32, .008, m).at(ry=math.pi).at(z=-.10 * s), box(.27 * s, .34 * s, .20 * s, .02, 2, 'dark').at(z=-.34 * s), fins(.24 * s, .030, .17 * s, 7, 'dark').at(y=.18 * s, z=-.34 * s), aim(join(cyl(.032, .03, 20, .003, 'steel'), cyl(.028, .05, 20, .004, 'bright').at(z=.03)), (-.08 * s, -.17 * s, -.32 * s), (0, -1, 0)))
    S(5, q.at(p[0], p[1])); b = (p[0] - .08 * s, p[1] - .25 * s, -.32 * s); S(3, cable([b, (b[0], b[1] - .07, b[2]), (b[0] - .12, b[1] - .08, b[2] - .25), (b[0] - .20, b[1] + .02, -.95)], .015, 'black'))
    h = p[2] - .22 * s; lever = plate([(-.030, -.045), (.030, -.045), (.036, 0), (.024, .10), (.020, .235), (0, .250), (-.020, .235), (-.024, .10), (-.036, 0)], [circle(0, .222, .009, 14)], .016, .004, 'steel'); grip_ = plate([(-.027, .095), (.027, .095), (.026, .205), (.018, .215), (-.018, .215), (-.026, .205)], (), .034, .008, 'red')
    N(f'valve{k}', p, join(cyl(.040, .05, 24, .003, 'steel').at(z=-.045), lever, grip_, hexnut(.066, .050, 'bright', .5).at(z=.012), cyl(.030, .018, 20, .004, 'steel').at(z=.050)).at(sc=s), den=6)

# ---------- 会震松的接头：一道抱箍，锁紧螺母正对镜头 ----------
def flange(k, c):
    q = flangepair((c[0], c[1], 0), (1, 0, 0), .088, 1.72, .034, 8, 'steel', .012, .014); q.add(xaxis(lathe([(.158, -.030), (.172, -.026), (.176, 0), (.172, .026), (.158, .030)], 56, 'bright', split=9), c[0], c[1]))
    q.add(box(.115, .200, .07, .010, 2, 'steel').at(c[0], c[1], c[2] - .020 - .035), box(.070, .235, .030, .006, 1, 'steel').at(c[0], c[1], c[2] - .070)); S(5, q)
    N('flange' + k, c, cyl(.108, .012, 40, .003, 'bright').at(z=-.018), hexnut(.094, .070, 'bright', .5).at(z=-.006), cyl(.045, .040, 28, .006, 'steel').at(z=.036), cyl(.018, .004, 6, 0, 'dark').at(z=.0755), den=6)

# ---------- 能整根换的冷却管 ----------
def tube(k, t):
    p = np.array(t['p'], float); an = -.26 if k == 'b' else 0; d = np.array([math.cos(an), math.sin(an), 0]); q = join(sweep([(-.215, 0, 0), (.215, 0, 0)], .058, 20, 'copper'))
    for e in (-1, 1): q.add(aim(join(cyl(.082, .062, 6, .006, 'brass'), cyl(.072, .022, 28, .005, 'brass').at(z=.060), cyl(.064, .016, 24, .003, 'steel').at(z=.082)), (e * .245, 0, 0), (-e, 0, 0)))
    q.add(xaxis(ring(.058, .064, .06, 28, .002, 'steel'), -.03)); N('tube' + k, p, q.at(rz=an), den=6); return p - d * .245, p + d * .245, d
def stub(a, d): S(5, aim(join(cyl(.050, .055, 24, .003, 'steel'), cyl(.072, .030, 6, .004, 'steel').at(z=.050), cyl(.056, .020, 24, .003, 'steel').at(z=.078)), a, d))

def plumbing():
    ho = lambda pts, r, mat, rd=.16, j=(): S(4, sweep(fillet(pts, rd, 8), r, 22, mat))
    for s, V_, P_ in ((1, VA, P0), (-1, VB, P1)):  # 进料：箱底 → 波纹管 → 包着保温层的一段 → 阀 → 泵背后
        x = TANK['x']; ho([(x - .24, .95 * s, 0), (x + .10, .95 * s, 0)], .135, 'cold'); S(5, flangepair((x + .115, .95 * s, 0), (1, 0, 0), .135, 1.5, .030, 12, 'steel', .010, .015)); S(5, bellows((x + .17, .945 * s, 0), (x + .56, .885 * s, 0), .132, 8, 'steel')); ho([(x + .55, .887 * s, 0), (x + .74, .86 * s, 0), (V_[0] - .22, .86 * s if s > 0 else V_[1], 0)], .135, 'cold', .3)
        S(4, sweep([(-3.20, V_[1] * 1.0, 0), (-2.93, V_[1], 0)], .152, 24, 'lag')); [S(5, xaxis(ring(.150, .160, .018, 36, .002, 'bright'), xx - .009, V_[1])) for xx in (-3.17, -3.065, -2.96)]
        y = V_[1]; ho([(V_[0] + .22, y, 0), (-2.14, y, 0), (-1.86, y, -.27), (-1.58, y, -.29)], .135, 'cold', .2); S(5, flangepair((-2.27, y, 0), (1, 0, 0), .135, 1.42, .022, 10, 'steel', .008, .012))
    yo = RIN + R1; z = .055  # 泵的出口
    ho([(P0[0] + .12, P0[1] + yo, z), (-.84, P0[1] + yo - .01, z), (-.42, VC[1], 0), (VC[0] - .18, VC[1], 0)], .098, 'copper', .42); S(5, flangepair((-1.06, P0[1] + yo - .004, z), (1, 0, 0), .098, 1.62, .026, 8, 'steel', .008, .013))
    ho([(VC[0] + .18, VC[1], 0), (1.0, .885, 0), (FK[0] - .03, FK[1], 0)], .088, 'copper', .5); ho([(FK[0] + .03, FK[1], 0), (2.115, FK[1], 0), (2.085, RY - .03, 0)], .088, 'copper', .11); S(5, clip((.62, .874, 0), (1, .03, 0), .090, (0, .35, -1), .62), clip((1.42, .872, 0), (1, 0, 0), .090, (0, .35, -1), .66), aim(weld(.093, .010), (2.085, RY + .075, 0), (0, 1, 0)))
    ho([(P1[0] + .12, P1[1] - yo, z), (-.84, P1[1] - yo + .01, z), (-.42, FH[1], 0), (FH[0] - .03, FH[1], 0)], .098, 'copper', .42); S(5, flangepair((-1.06, P1[1] - yo + .004, z), (1, 0, 0), .098, 1.62, .026, 8, 'steel', .008, .013))
    ho([(FH[0] + .03, FH[1], 0), (.40, FH[1], -.02), (.38, -.79, -.26), (-.42, -.77, -.26), (-.66, -.70, -.16), (-.66, -.42, -.04)], .088, 'copper', .13); S(5, aim(weld(.094, .011), (-.66, -.505, -.08), (0, 1, .3)))
    # 两根细冷却管，中间那一截能换
    a, b, d = tube('a', L['tubes']['a']); stub(a, d); stub(b, -d); r = .046
    ho([b, b + d * .12, (1.62, -.90, .11), (1.86, -RY - .06, .10), (RINGX, -RY + .03, .07)], r, 'copper', .10); ho([a, a - d * .10, (.60, -.89, .10), (.585, -.66, .10), (.585, -.44, .10)], r, 'copper', .09); S(5, aim(join(cyl(.075, .024, 28, .005, 'steel'), weld(.050, .008).at(z=.026)), (.585, -.522, .10), (0, -1, .10)), clip((1.52, -.90, .108), d, r, (0, .2, -1), .5))
    a, b, d = tube('b', L['tubes']['b']); stub(a, d); stub(b, -d)
    ho([a, a - d * .10, (2.44, -.76, .43), (2.12, -RY + .02, .26), (RINGX + .02, -RY + .10, .20)], r, 'copper', .12); ho([b, b + d * .05, (3.235, -.955, .44), (3.12, -.895, .385)], r, 'copper', .05)
    # 贴着外壁走的几根测温、测压细管
    S(4, skinline(236, -.28, 1.86, .030, .012, 'steel'), skinline(239.5, -.28, 1.86, .030, .010, 'copper'), skinline(243, -.28, 2.98, .040, .011, 'steel', 56), skinline(118, 1.10, 1.90, .028, .010, 'steel'))
    for x in (-.10, .12, .28, 1.12, 1.84):
        for a in (237.8,): d = on(0, a, 1); S(5, turn(box(.030, .105, .012, .002, 1, 'bright'), np.stack([[1, 0, 0], np.cross(d, [1, 0, 0]), d], 1), on(x, a, rad(x) + .045)))
    # 推力室背后的两只摇摆作动筒
    for s in (1, -1): a = np.array([-1.75, .40 * s, -1.02]); b = np.array([1.02, .42 * s, -.44]); m = a + (b - a) * .55; S(3, rod(a, m, .062, 'dark', 20), rod(m, b, .030, 'bright', 14), aim(join(cyl(.075, .04, 24, .006, 'steel'), cyl(.075, .04, 24, .006, 'steel').at(z=float(np.linalg.norm(m - a)) - .04)), a, b - a), cyl(.055, .10, 20, .006, 'steel').at(*b).at(z=-.05), cyl(.060, .12, 20, .006, 'steel').at(*a).at(z=-.06)); q = b * [0, 1, 1]; q /= np.linalg.norm(q); w = np.array([a[0], a[1], -math.sqrt(RI ** 2 - a[1] ** 2)]); S(3, rod(b, q * (rad(b[0]) + .01) + [b[0], 0, 0], .034, 'steel', 14), rod(a, w, .040, 'steel', 14), aim(cyl(.10, .035, 24, .006, 'steel'), w, a - w))  # 一头拉在推力室上，一头座在箭壳上

def bottle():
    g = GAS; S(5, lathe([(.31 * math.sin(i / 22 * math.pi), -.31 * math.cos(i / 22 * math.pi)) for i in range(23)], 64, 'cham', split=9).at(rx=HP).at(g[0], 0, 0), torus(.310, .008, 72, 6, 'weld').at(ry=HP).at(g[0], 0, 0))
    S(5, lathe([(.090, .285), (.090, .318), (.082, .326), (.0, .326)], 32, 'steel').at(g[0], 0), weld(.092, .009).at(g[0], 0, .294)); S(5, ring(.283, .294, .034, 64, .003, 'steel').at(rx=HP).at(g[0], .140, 0), ring(.283, .294, .034, 64, .003, 'steel').at(rx=HP).at(g[0], -.106, 0))
    for y in (.122, -.122):
        for x in (-.12, .12): S(4, rod((g[0] + x, y, -.26), (g[0] + x * 1.5, y * 2.2, -RI + .12), .020, 'steel')); S(4, cyl(.035, .02, 16, .004, 'steel').at(g[0] + x * 1.5, y * 2.2, -RI + .12))
    S(5, sweep(fillet([(g[0] - .29, .0, .0), (-3.74, .0, .0), (-3.80, .16, .0), (TANK['x'] - .05, .16, 0)], .06, 6), .028, 14, 'steel'), aim(join(cyl(.044, .035, 6, .004, 'brass'), cyl(.036, .05, 20, .004, 'steel').at(z=-.05)), (g[0] - .33, 0, 0), (-1, 0, 0)), box(.13, .12, .11, .012, 2, 'cast').at(-3.70), aim(join(cyl(.030, .05, 20, .004, 'steel'), cyl(.040, .03, 20, .005, 'blue').at(z=.05)), (-3.70, .06, 0), (0, 1, 0)), aim(cyl(.075, .026, 28, .005, 'steel'), (TANK['x'] - .012, .16, 0), (1, 0, 0)))
    N('gas', g, ring(.082, .104, .062, 48, .008, 'bright').at(z=-.014), cyl(.090, .010, 40, 0, 'dial').at(z=.018), cyl(.060, .020, 32, .003, 'brass').at(z=-.030), cyl(.012, .016, 14, .003, 'dark').at(z=.028), den=6); N('needle', (0, 0, .040), box(.010, .066, .005, .001, 1, 'red').at(y=.024), den=6, parent='gas')

def patches():  # 补上去的钢板：弯成那一段外壁的弧度，中间压出一块凸台，边上一圈铆钉
    for z, (x, y) in enumerate(L['seams']):
        c = skin(x, y, .012); n = np.array([0, c[1], c[2]]); n /= np.linalg.norm(n); o = c + n * .02; g = Piece(); m = sg(24, 14); a = []; lift = lambda u, w: .012 * min(1, max(0, (min(.20 - abs(u), .17 - abs(w)) - .040) / .014)) - .010 * max(0, 1 - min(.20 - abs(u), .17 - abs(w)) / .010) ** 2
        for side, up in ((1, .040), (-1, .014)):
            v = []; f = []; uv = []
            for i in range(m + 1):
                for j in range(m + 1): u, w = -.20 + .40 * i / m, -.17 + .34 * j / m; r = rad(x + u) + up + (lift(u, w) if side > 0 else 0); th = math.atan2(y, c[2]) + w / rad(x); v.append((x + u - o[0], r * math.sin(th) - o[1], r * math.cos(th) - o[2])); uv.append((u, w))
            for i in range(m):
                for j in range(m): t = (i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1); f.append(t if side > 0 else t[::-1])
            g.add(Piece(v, f, [[uv[i] for i in t] for t in f], [0] * len(f), 'patch')); a.append(v)
        ed = [i * (m + 1) for i in range(m + 1)] + [m * (m + 1) + j for j in range(1, m + 1)] + [i * (m + 1) + m for i in range(m - 1, -1, -1)] + [j for j in range(m - 1, -1, -1)]; g.add(strip([a[1][i] for i in ed], [a[0][i] for i in ed], 'patch'))
        for u, w in [(s * .178, t * .148) for s in (-1, 1) for t in (-1, 0, 1)] + [(s * .062, t * .148) for s in (-1, 1) for t in (-1, 1)]: th = math.atan2(y, c[2]) + w / rad(x); r = rad(x + u) + .038; g.add(turn(dome(.012, 12, 4, .55, 'bolt'), frame_of((0, math.sin(th), math.cos(th))), (x + u - o[0], r * math.sin(th) - o[1], r * math.cos(th) - o[2])))
        N(f'patch{z}', o, g, den=5)

def build_engine(): chamber(); injector(); [pump(k) for k in (0, 1)]; [valve(k) for k in range(3)]; [flange(k, c) for k, c in L['flanges'].items()]; plumbing(); bottle(); patches()
