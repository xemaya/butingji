# 箭体：朝镜头的半边整片切掉。箭壳、环框、长桁、线束、仪器、隔热毯、推力架、燃料箱，还有标题画面才看得到的前段和头锥
from engine import *
HX0, HX1, HR = HULL['x0'], HULL['x1'], HULL['r']; TX, TR, TI, DOME = TANK['x'], TANK['r'], TANK['r'] - .05, .62; BL = L['blanket']; HOOP = -3.42
RIBS = [round(i * .62, 3) for i in range(-6, 4)]
def rib(x, h=.150, c=.050, holes=True):  # 环框：腹板上一排减轻孔，里外两道缘条
    S(3, back([(x + c, RI - h + .014), (x + c, RI - h), (x - c, RI - h), (x - c, RI - h + .014), (x + c, RI - h + .014)], 84, 'rib', .5)); S(2, back([(x + .046, RI), (x + .046, RI - .008), (x - .046, RI - .008), (x - .046, RI)], 84, 'rib', .5))
    if holes and LOD >= 1: S(2, web(x, RI, h - .012, .014, 'rib', 15, h * .27))
    else: S(2, back([(x + .007, RI), (x + .007, RI - h + .01)], 84, 'rib'), back([(x - .007, RI - h + .01), (x - .007, RI)], 84, 'rib'))
    pr = [(x - .046, RI), (x - .046, RI - .010), (x - .010, RI - .010), (x - .010, RI - h + .016), (x - c, RI - h + .016), (x - c, RI - h), (x + c, RI - h), (x + c, RI - h + .016), (x + .010, RI - h + .016), (x + .010, RI - .010), (x + .046, RI - .010), (x + .046, RI)]
    for a in (90, -90): S(3, orient(capface(pr, a, 'cutf'), (0, 0, 1)))
def run(x0, x1, sec, a, mat, den=3):  # 沿机身拉直的型材。sec 是 (沿圆周, 离壁多高)
    M = lambda x: [on(x, a + t / RI / D2R, RI - d) for t, d in sec]; p = strip(M(x1), M(x0), mat); S(den, orient(p, on(0, a, -1.)))
HAT = [(-.052, .0), (-.052, .006), (-.026, .008), (-.019, .062), (.019, .062), (.026, .008), (.052, .006), (.052, .0)]

def shell():
    S(1, back([(HX1, RI), (TX - .9, RI)], 96, 'skin')); S(0, back([(TX - .9, RI), (HX0, RI)], 64, 'skin')); S(1, back([(HX0, HR), (HX1, HR)], 96, 'hullo'))
    for x in RIBS: rib(x)
    for a in range(-78, 79, 12): run(TX - .15, BL['x0'] + .03, HAT, a, 'str')
    # 推力环：比别的环框高一截，双腹板，隔一段一块加强角板
    h = .215; S(3, back([(HOOP + .085, RI - h + .02), (HOOP + .085, RI - h), (HOOP - .085, RI - h), (HOOP - .085, RI - h + .02)], 84, 'steel', .5), back([(HOOP + .055, RI), (HOOP + .055, RI - h + .02)], 84, 'rib'), back([(HOOP - .055, RI - h + .02), (HOOP - .055, RI)], 84, 'rib'))
    for i in range(13): a = -84 + i * 14; S(3, stick(shape([(.055, 0), (.055, h - .02), (.085, h - .02), (.20, .0)][::-1], .012, 'rib', 0, .002).at(rx=HP), HOOP, a, RI) if LOD >= 1 else None, stick(shape([(-.055, 0), (-.20, .0), (-.085, h - .02), (-.055, h - .02)][::-1], .012, 'rib', 0, .002).at(rx=HP), HOOP, a, RI) if LOD >= 1 else None)
    for a in (90, -90): S(3, orient(capface([(HOOP - .055, RI), (HOOP - .055, RI - h + .02), (HOOP - .085, RI - h + .02), (HOOP - .085, RI - h), (HOOP + .085, RI - h), (HOOP + .085, RI - h + .02), (HOOP + .055, RI - h + .02), (HOOP + .055, RI)], a, 'cutf'), (0, 0, 1)))
    # 剖面：上下各一道，尾端收成半圈
    for s in (1, -1): S(3, orient(Piece([(HX0, s * RI, 0), (HX1, s * RI, 0), (HX1, s * HR, 0), (HX0, s * HR, 0)], [(0, 1, 2, 3)], [[(0, 0), (HX1 - HX0, 0), (HX1 - HX0, .1), (0, .1)]], [0], 'cutf'), (0, 0, 1)))
    S(3, back([(HX1, HR), (HX1, RI - .03)], 96, 'cutf')); S(3, back([(HX1, RI - .03), (HX1 - .004, RI - .185), (HX1 - .012, RI - .20), (HX1 - .09, RI - .20), (HX1 - .10, RI - .19), (HX1 - .10, RI)], 96, 'rib', .5)); [S(3, xaxis(bolt(.014, .010), HX1 - .001, *on(0, t, RI - .115)[1:])) for t in range(-87, 90, 6)]
    # 检修口盖、铭牌座、加强板
    for x, a, w, hh in ((-1.55, 44, .30, .26), (-2.17, -36, .30, .26), (.31, -42, .32, .26), (.31, 20, .26, .22), (-.93, 24, .24, .20)):
        q = join(plate(rrect(w + .07, hh + .07, .06), (), .012, .003, 'rib', 1).at(z=.008), plate(rrect(w, hh, .045), (), .012, .003, 'boxp', 1).at(z=.018)); n = 10
        for i in range(n): t = i / n * TAU; q.add(bolt(.011, .008, 'bolt', False).at((w / 2 + .012) * (abs(math.cos(t)) ** .5) * (1 if math.cos(t) > 0 else -1), (hh / 2 + .012) * (abs(math.sin(t)) ** .5) * (1 if math.sin(t) > 0 else -1), .014))
        S(3, stick(q, x, a, RI))

def loom():  # 线束：几股拧在一起的电缆，隔一段扎一道，走到环框就用卡子压住
    def bundle(a, x0, x1, cols, r, d, seed):
        rnd = random.Random(seed); n = len(cols); m = 34 if LOD >= 1 else 16
        for i, c in enumerate(cols):
            ph = i / n * TAU; tw = rnd.uniform(.7, 1.3); pts = []
            for j in range(m + 1): x = x0 + (x1 - x0) * j / m; w = ph + x * tw; q = .5 + .5 * math.cos(x / .62 * TAU); pts.append(on(x, a + math.cos(w) * r * .95 * n ** .5 / RI / D2R, RI - d + math.sin(w) * r * .85 * n ** .5 - .012 * (1 - q)))
            S(3, sweep(pts, r * rnd.uniform(.85, 1.1), 8, c))
        for x in RIBS:
            if x0 + .05 < x < x1 - .05: R = r * n ** .5 * 1.55; S(3, stick(join(ring(R, R + .008, .034, 24, .002, 'bright').at(z=-.017).at(ry=HP).at(z=d - .0), box(.034, .012, d - R - .15 + .01, .002, 1, 'bright').at(y=R + .004, z=.152 + (d - R - .15) / 2) if d - R > .16 else None), x, a, RI))
        k = x0 + .16
        while k < x1: R = r * n ** .5 * 1.30; S(3, stick(ring(R, R + .006, .016, 14, .001, 'black').at(ry=HP).at(z=d), k, a, RI)); k += .155
    bundle(31, -3.95, 1.36, ['cabk', 'cabo', 'cabk', 'cabw', 'cabk', 'cabb'], .021, .200, 1); bundle(-25, -3.95, 1.36, ['cabk', 'cabw', 'cabk', 'cabo', 'cabk'], .023, .205, 2); bundle(-47, -3.0, .9, ['cabk', 'cabk', 'cabr', 'cabk'], .019, .190, 3); bundle(12, -3.0, -.9, ['cabw', 'cabk', 'cabb'], .017, .185, 4)
    for a, r, c in ((56.5, .032, 'steel'), (60, .024, 'copper'), (63, .032, 'steel'), (-56, .040, 'steel'), (-60.5, .026, 'copper')):  # 几根硬管
        S(3, sweep([on(x, a, RI - .185) for x in np.linspace(-3.95, 1.05, 30 if LOD >= 1 else 14)], r, 10, c))
        for x in RIBS:
            if x < 1: S(3, stick(box(.044, .02 + r * 2.4, .012, .002, 1, 'bright').at(z=.185 + r + .004), x, a, RI))
        for x in (-2.75, -.35): S(3, xaxis(join(cyl(r * 1.55, .05, 6, .004, 'brass'), cyl(r * 1.4, .03, 20, .003, 'steel').at(z=.05)), 0, 0, 0).at(*on(x, a, RI - .185)))

def avionics():
    def unit(x, a, w, h, d, name, seed, fin=True, col='boxp'):
        rnd = random.Random(seed); z0 = .16; q = Piece()
        for i in (-1, 1):
            for j in (-1, 1): q.add(box(.05, .06, z0, .006, 1, 'rib').at(i * w * .42, j * h * .44, z0 / 2), bolt(.014, .010, 'bolt').at(i * (w * .5 + .022), j * h * .44, z0 + .016))
            q.add(box(.05, h * .98, .012, .002, 1, 'rib').at(i * (w * .5 + .012), 0, z0 + .008))
        q.add(box(w, h, d, .018, 3, col).at(z=z0 + d / 2), box(w * .94, h * .94, .014, .005, 1, col).at(z=z0 + d + .005))
        for i in range(-1, 2):
            for j in (-1, 1): q.add(cyl(.009, .006, 10, .001, 'bolt').at(i * w * .43, j * h * .43, z0 + d + .012))
        if fin: q.add(fins(w * .50, h * .52, .040, 9 if LOD >= 1 else 6, col).at(-w * .17, h * .10, z0 + d + .030))
        n = max(2, int(w / .15))
        for i in range(n):  # 底边一排圆插头，尾线弯下去
            cx = -w * .36 + w * .72 * i / max(1, n - 1); q.add(aim(join(cyl(.034, .022, 20, .003, 'bright'), cyl(.030, .055, 20, .006, 'dark').at(z=.022), cyl(.016, .03, 12, .003, 'black').at(z=.075)), (cx, -h / 2, z0 + d * .55), (0, -1, 0)))
            q.add(sweep(spline([(cx, -h / 2 - .09, z0 + d * .55), (cx + rnd.uniform(-.02, .02), -h / 2 - .15, z0 + d * .5), (cx + rnd.uniform(-.06, .06), -h / 2 - .20, z0 * .8), (cx + rnd.uniform(-.1, .1), -h / 2 - .26, .06)], 5), .0135, 8, rnd.choice(['cabk', 'cabo', 'cabw', 'cabk'])))
        for i in range(3): q.add(cyl(.0105, .008, 10, .002, ['ledg', 'ledg', 'leda'][i]).at(w * .20 + i * .038, h * .34, z0 + d + .012))
        S(4, stick(q, x, a, RI)); M = lambda u, v, zz: np.array([x + u, 0, 0]) + on(0, a, RI - zz) + v * np.array([0, math.cos(a * D2R), math.sin(a * D2R)]); label(name, M(w * .24, h * .08, z0 + d + .0135), w * .36, h * .17, 'plate', (0, -math.sin(a * D2R), math.cos(a * D2R)), (0, math.cos(a * D2R), math.sin(a * D2R)))
    unit(-2.17, 5, .50, .46, .20, '箭载计算机', 5); unit(-1.55, -7, .40, .40, .16, '点火控制', 6); unit(-2.79, -10, .34, .34, .14, '遥测', 7, False); unit(-.31, 42, .34, .28, .13, '阀门驱动', 8); unit(.31, -22, .36, .30, .12, '温度采集', 9, False)
    # 舱灯：带护栏的长条灯
    for x, a in ((-2.79, 68), (-1.55, 68), (-.31, 68), (.93, 68), (-2.17, -66), (-.93, -66), (.31, -66)):
        q = join(box(.46, .15, .05, .012, 2, 'dark').at(z=.045), box(.42, .11, .012, .003, 1, 'bright').at(z=.070), xaxis(cyl(.020, .36, 14, .006, 'lampw'), -.18, 0, .096), box(.03, .05, .05, .006, 1, 'dark').at(-.195, 0, .094), box(.03, .05, .05, .006, 1, 'dark').at(.195, 0, .094))
        for u in (-.12, 0, .12): q.add(sweep([(u, .062 * math.cos(t * math.pi), .070 + .066 * math.sin(t * math.pi)) for t in np.linspace(0, 1, 9)], .0045, 6, 'steel'))
        q.add(xaxis(sweep([(0, 0, 0), (0, 0, .34)], .0045, 6, 'steel'), -.17, 0, .137)); S(4, stick(q, x, a, RI)); LAMPS.append([round(float(v), 4) for v in on(x, a, RI - .115)])

def blanket():  # 隔热毯：一格格缝起来的，缝线处抽紧，格子中间鼓
    x0, x1, nx, na = BL['x0'], BL['x1'], BL['nx'], BL['na']; mx, ma = (12, 14) if LOD >= 1 else (6, 7); U = nx * mx; V_ = na * ma; rnd = random.Random(4); jit = [[rnd.uniform(.80, 1.12) for _ in range(na)] for _ in range(nx)]; P = Piece(); hgt = {}
    def top(i, j):
        u, w = i / mx, j / ma; a, b = abs(math.sin(u * math.pi)), abs(math.sin(w * math.pi)); c = jit[min(nx - 1, int(u))][min(na - 1, int(w))]; e = min(a, b); fold = math.sin(u * 31 + w * 17) * .5 + math.sin(w * 43 - u * 11) * .5
        return .150 + c * .088 * (a * b) ** .42 + .011 * fold * math.exp(-e * 5) * min(1, e * 12) + .005 * math.sin(u * 9 + w * 14)
    for i in range(U + 1):
        for j in range(V_ + 1): x = x0 + (x1 - x0) * i / U; a = -90 + 180 * j / V_; hgt[i, j] = top(i, j); P.v.append(tuple(on(x, a, RI - hgt[i, j])))
    for i in range(U):
        for j in range(V_): q = (i * (V_ + 1) + j, (i + 1) * (V_ + 1) + j, (i + 1) * (V_ + 1) + j + 1, i * (V_ + 1) + j + 1); P.f.append(q); P.uv.append([((x1 - x0) * (k // (V_ + 1)) / U, math.pi * RI * (k % (V_ + 1)) / V_) for k in q]); P.isl.append(0); P.mat.append('blanket')
    c = np.array(P.v)[list(P.f[len(P.f) // 2])]; n = np.cross(c[1] - c[0], c[2] - c[0]); P = P if n[2] > 0 else P.flip(); S(3, P)
    for a, j in ((-90, 0), (90, V_)):  # 剖口上看得见里面的白棉
        pr = [(x0 + (x1 - x0) * i / U, RI - hgt[i, j]) for i in range(U + 1)]; S(3, orient(capface([(x0, RI - .112), *pr, (x1, RI - .112)], a, 'felt'), (0, 0, 1)))
    S(3, back([(x0 + .035, RI - .162), (x0 - .010, RI - .160), (x0 - .014, RI - .14), (x0 - .014, RI - .112)], 96, 'tapeb', .5), back([(x0 - .014, RI - .112), (x1, RI - .112)], 48, 'tapeb'))
    for i in range(nx + 1):  # 格子角上的固定钉
        for j in range(1, na):
            if i in (0, nx) or LOD >= 1 or (i + j) % 2: x = x0 + (x1 - x0) * i / nx + (.016 if i == 0 else -.016 if i == nx else 0); S(4, stick(lathe([(.030, 0), (.027, .006), (.010, .007), (.009, .016), (.0, .017)], 14, 'bright', split=9), x, -90 + 180 * j / na, RI - .150))

def thrust():  # 推力架：四根撑杆把推力从万向节传到推力环
    for a in (57, 20, -20, -57):
        p = on(HOOP, a, RI - .25); g = np.array([-1.27, .10 * (1 if a > 0 else -1), .0 if abs(a) > 30 else -.08]); d = (p - g) / np.linalg.norm(p - g); S(3, rod(g + d * .10, p - d * .14, .042, 'strut', 18)); S(3, aim(join(cyl(.030, .12, 16, .004, 'bright'), cyl(.046, .05, 6, .004, 'steel').at(z=.09)), g, d), aim(join(cyl(.030, .14, 16, .004, 'bright'), cyl(.046, .05, 6, .004, 'steel').at(z=.10)), p, -d))
        S(3, stick(join(box(.20, .20, .024, .006, 1, 'steel').at(z=.225), box(.12, .022, .11, .005, 1, 'steel').at(y=.050, z=.285), box(.12, .022, .11, .005, 1, 'steel').at(y=-.050, z=.285), bolt(.020, .016).at(.075, .078, .237), bolt(.020, .016).at(-.075, .078, .237), bolt(.020, .016).at(.075, -.078, .237), bolt(.020, .016).at(-.075, -.078, .237)), HOOP, a, RI)); S(3, cyl(.024, .16, 16, .003, 'bright').at(z=-.08).at(rx=HP).at(rx=a * D2R).at(*p))
    for c, s in ((P0, 1), (P1, -1)):  # 泵的吊架
        for u in (-1, 1): p = np.array([c[0] + .26 * u, c[1] - .02 * s, -.30]); w = c[1] * 1.10; q = np.array([c[0] + .36 * u, w, -math.sqrt(max(.01, (RI - .15) ** 2 - w * w))]); S(3, rod(p, q, .030, 'strut', 14), cyl(.050, .03, 16, .004, 'steel').at(*p).at(z=-.015)); S(3, aim(cyl(.060, .03, 6, .004, 'steel'), q, p - q))

def tr(x, r):  # 燃料箱在 x 处的半径，尾部是半个椭圆
    q = (x - (TX - DOME)) / DOME; return r * math.sqrt(max(0, 1 - q * q)) if q > 0 else r
def tank():
    n = 22 if LOD >= 1 else 12; tx = [TX - DOME + DOME * math.sin(i / n * HP) for i in range(n + 1)]; po = [(HX0, TR)] + [(x, tr(x, TR)) for x in tx]; pi = [(HX0, TI)] + [(TX - DOME + (x - TX + DOME) * (DOME - .05) / DOME, tr(x, TI)) for x in tx]
    S(1, back(po, 80, 'tanko', 9)); S(1, back(pi[::-1], 80, 'tanki', 9))
    for a in (90, -90): S(3, orient(capface(po + pi[::-1], a, 'cutf'), (0, 0, 1)))
    e = TX - DOME; S(2, back([(e - .05, TI), (e - .05, TI - .012), (e + .05, TI - .012), (e + .05, TI)][::-1], 80, 'weld', .5), back([(e - .06, TR), (e - .055, TR + .010), (e + .045, TR + .010), (e + .05, TR)], 80, 'steel', .5))
    for x in (TX - .20, TX - .42): r = tr(x, TR); S(2, back([(x - .012, tr(x - .012, TR)), (x, r + .006), (x + .012, tr(x + .012, TR))], 80, 'weld', 9))
    S(3, aim(join(cyl(.16, .02, 36, .004, 'steel'), cyl(.12, .03, 36, .004, 'steel').at(z=.02), bolts(.140, 12, .011, .010, .02)), (TX - .012, 0, -.10), (1, 0, -.12)))
    # 防晃隔板：带孔的环板，里缘翻一道边
    for x in (-5.05, -5.75, -6.45, -7.15, -7.85, -8.55):
        h = .19
        if LOD >= 1: S(2, web(x, TI, h, .014, 'baffle', 18, .052))
        else: S(2, back([(x + .007, TI), (x + .007, TI - h)], 80, 'baffle'), back([(x - .007, TI - h), (x - .007, TI)], 80, 'baffle'))
        S(2, back([(x + .030, TI - h + .008), (x + .030, TI - h), (x - .030, TI - h), (x - .030, TI - h + .008), (x + .030, TI - h + .008)], 80, 'baffle', .5))
        for a in (90, -90): S(3, orient(capface([(x - .009, TI), (x - .009, TI - h + .01), (x - .030, TI - h + .01), (x - .030, TI - h), (x + .030, TI - h), (x + .030, TI - h + .01), (x + .009, TI - h + .01), (x + .009, TI)], a, 'cutf'), (0, 0, 1)))
    # 吸油管、喇叭口、防涡流十字板、液位计
    S(3, sweep(fillet([(TX - .20, .95, -.02), (-4.58, .95, -.06), (-4.72, .72, -.08), (-4.74, 0, -.08), (-4.74, -TI + .26, -.08)], .22, 8), .10, 20, 'steel'), aim(lathe([(.0, 0), (.10, 0), (.115, .08), (.20, .15), (.195, .155), (.105, .085)], 36, 'steel', split=.8), (-4.74, -TI + .27, -.08), (0, -1, 0)))
    for y in (.30, -.55): S(3, clip((-4.74, y, -.08), (0, 1, 0), .102, (0, 0, -1), 1.05))
    for t in (0, HP): S(3, box(.34, .10, .010, .002, 1, 'steel').at(ry=t).at(-4.74, -TI + .06, -.08))
    S(3, sweep([(-5.40, math.sqrt(TI ** 2 - .09) + .004, -.30), (-5.40, -math.sqrt(TI ** 2 - .09) - .004, -.30)], .030, 14, 'bright'), *[aim(cyl(.075, .03, 18, .005, 'steel'), (-5.40, s * (math.sqrt(TI ** 2 - .09) - .012), -.30), (0, -s, 0)) for s in (1, -1)]); [S(3, aim(ring(.031, .056, .075, 20, .010, 'cabo' if i % 2 else 'red'), (-5.40, y, -.30), (0, 1, 0))) for i, y in enumerate(np.linspace(-1.02, 1.02, 7))]
    # 箱子和箭壳之间：撑环，外面喷一层保温泡沫
    for x in (e - .02, -6.1, -7.6):
        S(2, back([(x + .05, RI), (x + .05, TR), (x - .05, TR), (x - .05, RI)], 80, 'rib', .5))
        for a in (90, -90): S(3, orient(capface([(x - .05, TR), (x + .05, TR), (x + .05, RI), (x - .05, RI)], a, 'cutf'), (0, 0, 1)))
    for a in (90, -90): S(2, orient(capface([(HX0, TR), (e - .08, TR), (e - .10, TR + .055), (HX0, TR + .055)], a, 'foam'), (0, 0, 1)))
    S(1, back([(HX0, TR + .055), (e - .10, TR + .055), (e - .08, TR)], 80, 'foam', .8)); label('燃料箱', (TX - DOME - 1.1, -.2, -math.sqrt(TI ** 2 - .04) + .02), .9, .28, 'stencil')

FX = HX0 - 9.85
def front():  # 没切开的前段和头锥，尾部的横切面。单独一个节点：离原点太远，坐标量化装不下
    N_ = HULL['nose']; F = Piece(); add = lambda *q: F.add(*[p.at(x=-FX) for p in q]); og = [(N_ + 6.5 * k / 20, HR * math.sin(k / 20 * HP) ** .84) for k in range(21)]; cuts = [(N_ + 6.5, 'hullo'), (N_ + 6.62, 'hullk'), (N_ + 9.2, 'hullo'), (N_ + 10.4, 'hullb'), (HX0 - 4.2, 'hullo'), (HX0 - 1.25, 'hullo'), (HX0 - 1.10, 'hullk'), (HX0 - 1.0, 'hullo'), (HX0 - .45, 'hullb'), (HX0, 'hullo')]; add(rev(og, 0, 360, 96, 'hullo', 9))
    for (a, _), (b, m) in zip(cuts, cuts[1:]): add(rev([(a, HR), (b, HR)], 0, 360, 96, m))
    for x in (N_ + 6.5, N_ + 12, HX0 - 4.2, HX0 - 2.9, HX0 - .05): add(rev([(x - .06, HR), (x - .05, HR + .018), (x + .05, HR + .018), (x + .06, HR)], 0, 360, 96, 'hullo', .5))
    for i in range(48 if LOD >= 1 else 24):  # 级间段外面的一圈加强桁条
        d = on(0, i / (48 if LOD >= 1 else 24) * 360, 1); add(turn(box(1.12, .055, .040, .010, 1, 'hullo'), np.stack([[1, 0, 0], np.cross(d, [1, 0, 0]), d], 1), d * (HR + .014) + np.array([HX0 - 3.55, 0, 0])))
    def duct(a, x0, x1): d = on(0, a, 1); return turn(box(x1 - x0, .20, .10, .035, 2, 'hullo'), np.stack([[1, 0, 0], np.cross(d, [1, 0, 0]), d], 1), d * (HR + .02) + np.array([(x0 + x1) / 2, 0, 0]))
    add(duct(58, N_ + 8.8, HX0 - .01), duct(122, N_ + 8.8, HX0 - .3)); S(0, duct(58, HX0, HX1 - .5))  # 走线槽的整流罩
    hf = lambda a, b, x, m, d: S(d, orient(rev([(x, a), (x, b)], 90, 270, 64, m), (1, 0, 0))); hf(RI, HR, HX0 + .02, 'cutf', 3); hf(TI, TR, HX0 + .02, 'cutf', 3); hf(TR, RI, HX0, 'dark', 0); add(orient(rev([(HX0 - .7 * math.cos(i / 10 * HP), TI * math.sin(i / 10 * HP)) for i in range(11)], 90, 270, 48, 'tanko'), (1, 0, 0)))
    N('front', (FX, 0, 0), F, den=0); label('机急 07', on(HX0 - 2.0, 150, HR + .004), 1.35, .52, 'hull', on(0, 150, 1), (0, math.cos(30 * D2R), -math.sin(30 * D2R)))

def signs():
    for t, x, y, z, w, h in (('上泵', P0[0] - .02, P0[1] - .55, .10, .20, .082), ('下泵', P1[0] - .02, P1[1] + .55, .10, .20, .082)): S(5, plate(rrect(w + .03, h + .03, .012), (), .010, .002, 'steel', 1).at(x, y, z), rod((x, y, z - .006), (x, y + (.20 if y > 0 else -.20), z - .09), .008, 'steel')); label(t, (x, y, z + .0065), w, h)
    for t, x, y, z, w in (('上阀', -3.065, VA[1], .163, .15), ('下阀', -3.065, VB[1], .163, .15), ('冷却阀', .60, .876, .100, .20)): S(5, plate(rrect(w + .02, .085, .010), (), .008, .002, 'steel', 1).at(x, y, z)); label(t, (x, y, z + .0055), w, .066)
    for t, x, a, w, h, st in (('检修口', -1.55, 44, .22, .070, 'warn'), ('小心高温', .31, 20, .22, .07, 'warn'), ('检修口', .31, -42, .24, .07, 'warn'), ('检修口', -2.17, -36, .22, .07, 'warn')): label(t, on(x, a, RI - .0265), w, h, st, (0, -math.sin(a * D2R), math.cos(a * D2R)), (0, math.cos(a * D2R), math.sin(a * D2R)))
def build(): build_engine(); shell(); loom(); avionics(); blanket(); thrust(); tank(); front(); signs()
