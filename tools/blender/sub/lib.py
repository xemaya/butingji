# 造型小工具：每块零件自带按真实尺寸展开的 UV 岛，最后统一装箱成一张图集
# 坐标和游戏一致：x 向右（船头），y 向上，z 朝玩家
import bpy, bmesh, math, os, random
import numpy as np
TAU = math.tau
LOD = float(os.environ.get('SUB_LOD') or 1)  # 手机档把圆和倒角的段数按这个比例减
def sg(n, lo=8, big=0):  # big：半径。大圆看得出折线，多留几段
    return n if LOD >= 1 or n <= lo else max(lo, round(n * LOD * (1 + .75 * min(1, max(0, (big - .12) / .4)))))

class Piece:
    def __init__(s, v=None, f=None, uv=None, isl=None, mat='steel'):
        s.v = [] if v is None else v; s.f = [] if f is None else f; s.uv = [] if uv is None else uv; s.isl = [] if isl is None else isl
        s.mat = [mat] * len(s.f) if isinstance(mat, str) else mat; s.rad = set()  # rad：车出来的端面，纹路是同心圆；其余的面纹路顺着 u
    def copy(s): q = Piece(list(s.v), list(s.f), list(s.uv), list(s.isl), list(s.mat)); q.rad = set(s.rad); return q
    def add(s, *ps):
        for p in ps:
            if p is None: continue
            if isinstance(p, (list, tuple)): s.add(*p); continue
            o = len(s.v); k = (max(s.isl) + 1) if s.isl else 0
            s.v += p.v; s.f += [tuple(i + o for i in q) for q in p.f]; s.uv += p.uv; s.isl += [i + k for i in p.isl]; s.mat += p.mat; s.rad |= {i + k for i in p.rad}
        return s
    def at(s, x=0, y=0, z=0, rx=0, ry=0, rz=0, sc=1):
        a = np.array(s.v, float).reshape(-1, 3) * sc
        for ang, (i, j) in ((rx, (1, 2)), (ry, (2, 0)), (rz, (0, 1))):
            if ang:
                c, n = math.cos(ang), math.sin(ang); p, q = a[:, i].copy(), a[:, j].copy(); a[:, i] = p * c - q * n; a[:, j] = p * n + q * c
        a += np.array([x, y, z]); s.v = [tuple(t) for t in a]
        if sc != 1: s.uv = [[(u * sc, w * sc) for u, w in q] for q in s.uv]
        return s
    def paint(s, mat): s.mat = [mat] * len(s.f); return s
    def flip(s): s.f = [tuple(reversed(q)) for q in s.f]; s.uv = [list(reversed(q)) for q in s.uv]; return s

def join(*ps): return Piece().add(*ps)
def axis(p, a):  # 原本绕 z 的零件，改成绕 x 或 y
    return p.at(rx=-math.pi / 2) if a == 'y' else p.at(ry=math.pi / 2) if a == 'x' else p

# ---------- 旋转体 ----------
def lathe(prof, seg=48, mat='steel', a0=0, a1=TAU, split=.6):
    seg = sg(seg, 8, max(q[0] for q in prof)); full = abs(a1 - a0 - TAU) < 1e-6; P = Piece(); rings = []; n = seg if full else seg + 1
    for r, z in prof:
        if r < 1e-6: rings.append([len(P.v)]); P.v.append((0, 0, z)); continue
        rings.append(list(range(len(P.v), len(P.v) + n)))
        for i in range(n):
            t = a0 + (a1 - a0) * i / seg; P.v.append((r * math.cos(t), r * math.sin(t), z))
    d = [(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]) for i in range(len(prof) - 1)]; groups = []; cur = [0]
    for i in range(1, len(d)):
        a, b = math.atan2(*d[i - 1]), math.atan2(*d[i]); t = abs((b - a + math.pi) % TAU - math.pi)
        if t > split: groups.append(cur); cur = [i]
        else: cur.append(i)
    groups.append(cur); k = 0
    for g in groups:
        dr = sum(abs(d[i][0]) for i in g); dz = sum(abs(d[i][1]) for i in g); flat = dr > dz * 1.4; rr = max(max(prof[i][0], prof[i + 1][0]) for i in g); w = 0
        if flat: P.rad.add(k)
        for i in g:
            L = math.hypot(*d[i]); A, B = rings[i], rings[i + 1]; r0, r1 = prof[i][0], prof[i + 1][0]
            for j in range(seg):
                j1 = (j + 1) % n if full else j + 1; t0 = a0 + (a1 - a0) * j / seg; t1 = a0 + (a1 - a0) * (j + 1) / seg
                q = []; u = []
                def put(ring, rad, jj, t, ww):
                    q.append(ring[0] if len(ring) == 1 else ring[jj]); u.append((rad * math.cos(t), rad * math.sin(t)) if flat else (t * rr, ww))
                put(A, r0, j, t0, w)
                if len(A) > 1: put(A, r0, j1, t1, w)
                put(B, r1, j1, t1, w + L)
                if len(B) > 1: put(B, r1, j, t0, w + L)
                if len(q) > 2: P.f.append(tuple(q)); P.uv.append(u); P.isl.append(k); P.mat.append(mat)
            w += L
        k += 1
    return P

def cyl(r, h, seg=32, b=.008, mat='steel', r2=None):  # 底在 z=0，顶在 z=h，两头倒角
    r2 = r if r2 is None else r2; b = min(b, h * .4, r * .4); k = b * .3
    if LOD < 1: return lathe([(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)] if b > .004 else [(0, 0), (r, 0), (r2, h), (0, h)], seg, mat, split=.5)
    return lathe([(0, 0), (r - b, 0), (r - k, k), (r, b), (r2, h - b), (r2 - k, h - k), (r2 - b, h), (0, h)], seg, mat, split=1.0)
def ring(r0, r1, h, seg=48, b=.006, mat='steel'):
    b = min(b, h * .4, (r1 - r0) * .4); k = b * .3
    if LOD < 1: return lathe([(r0 + b, 0), (r1 - b, 0), (r1, b), (r1, h - b), (r1 - b, h), (r0 + b, h), (r0, h - b), (r0, b), (r0 + b, 0)], seg, mat, split=.5)
    return lathe([(r0 + b, 0), (r1 - b, 0), (r1 - k, k), (r1, b), (r1, h - b), (r1 - k, h - k), (r1 - b, h), (r0 + b, h), (r0 + k, h - k), (r0, h - b), (r0, b), (r0 + k, k), (r0 + b, 0)], seg, mat, split=1.0)
def torus(R, r, seg=48, sm=12, mat='steel', a0=0, a1=TAU):
    sm = sg(sm, 6); return lathe([(R + r * math.cos(i / sm * TAU), r * math.sin(i / sm * TAU)) for i in range(sm + 1)], seg, mat, a0, a1, split=9)
def dome(r, seg=32, n=8, k=1.0, mat='steel'):
    n = sg(n, 5); return lathe([(r * math.cos(i / n * TAU / 4), k * r * math.sin(i / n * TAU / 4)) for i in range(n + 1)], seg, mat, split=9)

def umbrella(p):  # 小零件：从正上方往下摊开成一个岛
    a = np.array(p.v); zt, rm = a[:, 2].max(), max(1e-6, np.hypot(a[:, 0], a[:, 1]).max())
    p.uv = [[(p.v[i][0] * (1 + (zt - p.v[i][2]) / rm * .7), p.v[i][1] * (1 + (zt - p.v[i][2]) / rm * .7)) for i in q] for q in p.f]; p.isl = [0] * len(p.f); p.rad = set(); return p
def bolt(r=.03, h=.022, mat='bolt', washer=True):
    p = lathe([(r, 0), (r, h * .8), (r * .84, h), (0, h)], 6, mat, split=9)
    if washer and (LOD >= 1 or r > .034): p = join(lathe([(r * 1.42, 0), (r * 1.42, h * .22), (r * .9, h * .24)], 14 if LOD >= 1 else 8, mat, split=9), p.at(z=h * .2))
    return umbrella(p)
def rivet(r=.012, mat='bolt'): return umbrella(lathe([(r, 0), (r * .8, r * .45), (r * .35, r * .66), (0, r * .7)] if LOD >= 1 else [(r, 0), (r * .7, r * .55), (0, r * .7)], 8 if LOD >= 1 else 6, mat, split=9))
def bolts(R, n, r=.03, h=.022, z=0, mat='bolt', off=0, washer=True): return join(*[bolt(r, h, mat, washer).at(rz=random.random() * 6).at(R * math.cos(off + i / n * TAU), R * math.sin(off + i / n * TAU), z) for i in range(n)])

# ---------- bmesh ----------
def side_uv(p):  # 按朝向分六面投影，相连的同向面算一个岛
    a = np.array(p.v); side = []
    for q in p.f:
        c = a[list(q)]; n = np.zeros(3)
        for i in range(len(q)): u, w = c[i], c[(i + 1) % len(q)]; n += np.cross(u, w)
        k = int(np.argmax(np.abs(n))); side.append(k * 2 + (n[k] < 0))
    edge = {}; par = list(range(len(p.f)))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for fi, q in enumerate(p.f):
        for i in range(len(q)):
            e = (min(q[i], q[(i + 1) % len(q)]), max(q[i], q[(i + 1) % len(q)]))
            if e in edge and side[edge[e]] == side[fi]: par[find(fi)] = find(edge[e])
            else: edge[e] = fi
    ax = {0: (2, 1), 1: (0, 2), 2: (0, 1)}; p.uv = [[(p.v[i][ax[s // 2][0]], p.v[i][ax[s // 2][1]]) for i in q] for q, s in zip(p.f, side)]; ids = {}
    p.isl = [ids.setdefault(find(i), len(ids)) for i in range(len(p.f))]; return p
def from_bm(bm, mat, uv=side_uv):
    bm.verts.ensure_lookup_table(); bm.verts.index_update(); p = Piece([tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], None, None, mat); bm.free(); return uv(p)
def box(w, h, d, b=.012, seg=2, mat='steel'):  # 中心在原点
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co.x *= w; v.co.y *= h; v.co.z *= d
    b = min(b, w * .45, h * .45, d * .45)
    if b > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg if LOD >= 1 else 1, profile=.5, affect='EDGES', clamp_overlap=True)
    return from_bm(bm, mat)
def from_obj(o, mat, uv=side_uv):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); m = e.to_mesh(); p = Piece([tuple(v.co) for v in m.vertices], [tuple(f.vertices) for f in m.polygons], None, None, mat); e.to_mesh_clear(); bpy.data.objects.remove(o); return uv(p)
def plate(outer, holes=(), depth=.05, b=.008, mat='steel', res=2):  # 带孔的板：外轮廓逆时针，厚度沿 z 居中
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(.0005, depth / 2 - b); c.bevel_depth = b; c.bevel_resolution = res if LOD >= 1 else 0; c.offset = -b
    for L in (outer, *holes):
        s = c.splines.new('POLY'); s.points.add(len(L) - 1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, L): q.co = (x, y, 0, 1)
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); return from_obj(o, mat)
def circle(x, y, r, n=32, a0=0):
    n = sg(n, 16 if r > .07 else 10 if r > .03 else 7, r); return [(x + r * math.cos(a0 + i / n * TAU), y + r * math.sin(a0 + i / n * TAU)) for i in range(n)]
def rrect(w, h, r=.03, n=5, x=0, y=0):
    n = sg(n, 2); out = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 1), (-w / 2 + r, -h / 2 + r, 2), (w / 2 - r, -h / 2 + r, 3)): out += [(x + cx + r * math.cos((a + i / n) * TAU / 4), y + cy + r * math.sin((a + i / n) * TAU / 4)) for i in range(n + 1)]
    return out
def to_obj(p, name='t'):
    m = bpy.data.meshes.new(name); m.from_pydata(p.v, [], p.f); m.validate(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o
def cut(p, cutters, mat=None, uv=side_uv, op='DIFFERENCE'):
    o = to_obj(p); cs = []
    for c in cutters:
        q = to_obj(c); cs.append(q); m = o.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.solver = 'EXACT'; m.object = q
    bpy.context.view_layer.update(); r = from_obj(o, mat or p.mat[0], uv)
    for q in cs: bpy.data.objects.remove(q)
    return r

# ---------- 管子和线缆 ----------
def fillet(pts, rad=.08, n=6):  # 直管加圆弯头
    n = sg(n, 7 if rad > .3 else 5 if rad > .1 else 3); P = [np.array(p, float) for p in pts]; out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; u, w = a - b, c - b; lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        if lu < 1e-6 or lw < 1e-6: continue
        u, w = u / lu, w / lw; ang = math.acos(max(-1, min(1, float(u @ w))))
        if ang > math.pi - .02: continue
        t = min(rad / math.tan(ang / 2), lu * .48, lw * .48); r = t * math.tan(ang / 2); bis = (u + w) / np.linalg.norm(u + w); ce = b + bis * (r / math.sin(ang / 2)); p0, p1 = b + u * t, b + w * t; v0, v1 = p0 - ce, p1 - ce; om = math.pi - ang
        for k in range(n + 1): s = k / n; out.append(ce + (math.sin((1 - s) * om) * v0 + math.sin(s * om) * v1) / math.sin(om))
    out.append(P[-1]); return out
def spline(pts, n=8):
    n = sg(n, 4); P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n): t = k / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-2]); return out
def sweep(pts, r, seg=12, mat='pipe', caps=True):  # r 可以是数，也可以是沿长度 0..1 的函数。少于十段时边会被当成棱，管子看着是多边形
    seg = sg(seg, 8 if callable(r) else 5 if r < .02 else 10 if r < .06 else 14); pts = [np.array(p, float) for p in pts]; n = len(pts); T = [pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)] for i in range(n)]; T = [t / (np.linalg.norm(t) or 1) for t in T]; ref = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); N = np.cross(T[0], ref); N /= np.linalg.norm(N); L = [0]
    for i in range(1, n): L.append(L[-1] + float(np.linalg.norm(pts[i] - pts[i - 1])))
    P = Piece(); rf = r if callable(r) else (lambda s: r); rm = max(rf(l / (L[-1] or 1)) for l in L)
    for i in range(n):
        if i: N = N - T[i] * (N @ T[i]); N /= np.linalg.norm(N)
        B = np.cross(T[i], N); q = rf(L[i] / (L[-1] or 1))
        for j in range(seg): t = j / seg * TAU; P.v.append(tuple(pts[i] + (N * math.cos(t) + B * math.sin(t)) * q))
    for i in range(n - 1):
        for j in range(seg):
            j1 = (j + 1) % seg; P.f.append((i * seg + j, i * seg + j1, (i + 1) * seg + j1, (i + 1) * seg + j)); u0, u1 = j / seg * TAU * rm, (j + 1) / seg * TAU * rm; P.uv.append([(u0, L[i]), (u1, L[i]), (u1, L[i + 1]), (u0, L[i + 1])]); P.isl.append(0); P.mat.append(mat)
    if caps:
        for k, i, rev in ((1, 0, True), (2, n - 1, False)):
            q = list(range(i * seg, i * seg + seg)); u = [(math.cos(j / seg * TAU) * rm, math.sin(j / seg * TAU) * rm) for j in range(seg)]
            if rev: q.reverse(); u.reverse()
            P.f.append(tuple(q)); P.uv.append(u); P.isl.append(k); P.mat.append(mat)
    return P
def aim(p, pos, d):  # 把沿 +z 的零件转到方向 d，放到 pos
    d = np.array(d, float); d /= np.linalg.norm(d); return p.at(rx=-math.asin(max(-1, min(1, d[1])))).at(ry=math.atan2(d[0], d[2])).at(*pos)
def coupling(pos, d, r, mat='bolt', n=6, w=.05):  # 管子上的一对法兰
    k = r * 1.75; return aim(join(cyl(k, w * .46, 28, .005, mat).at(z=-w * .5), cyl(k, w * .46, 28, .005, mat).at(z=w * .04), cyl(k * .9, w * .1, 24, .001, 'rubber').at(z=-w * .05), bolts(r * 1.42, n, r * .22, r * .22, w * .5, 'bolt', washer=False), bolts(r * 1.42, n, r * .22, r * .22, 0, 'bolt', washer=False).at(ry=math.pi).at(z=-w * .5)), pos, d)
def pipe(pts, r=.035, mat='pipe', rad=None, seg=14, joints=()):
    q = fillet(pts, rad or r * 2.6); out = [sweep(q, r, seg, mat)]; L = [0]
    for i in range(1, len(q)): L.append(L[-1] + float(np.linalg.norm(q[i] - q[i - 1])))
    for s in joints:
        t = s * L[-1]; i = max(1, next((k for k, l in enumerate(L) if l >= t), len(L) - 1)); k = (t - L[i - 1]) / max(1e-6, L[i] - L[i - 1]); out.append(coupling(q[i - 1] + (q[i] - q[i - 1]) * k, q[i] - q[i - 1], r))
    return join(*out)
def cable(pts, r=.014, mat='rubber', n=7): return sweep(spline(pts, n), r, 10, {'red': 'cablr', 'orange': 'cablo'}.get(mat, mat))  # 电缆是橡胶皮，不掉漆
def gauge(r=.09, mat='bright'): return join(ring(r * .84, r, .045, 32, .008, mat), cyl(r * .9, .02, 28, .002, 'black').at(z=-.004), cyl(r * .30, .05, 6, .004, 'brass').at(z=-.05))
def handwheel(R=.17, r=.02, spokes=5, mat='red', dish=.03):
    out = [torus(R, r, 40, 10, mat), cyl(R * .24, .06, 20, .01, mat).at(z=-dish - .02), bolt(R * .13, .022).at(z=-dish + .04)]
    for i in range(spokes): t = i / spokes * TAU; out.append(sweep(spline([(math.cos(t) * R * .2, math.sin(t) * R * .2, -dish), (math.cos(t) * R * .6, math.sin(t) * R * .6, -dish * .7), (math.cos(t) * R * .98, math.sin(t) * R * .98, 0)], 5), r * .72, 8, mat))
    return join(*out)

# ---------- 纹路方向：拉丝和车削纹的走向，高光顺着它拉长 ----------
def grain(V, FS, FL, FI, UV, rad):  # rad：每个面是不是圆盘面。返回每个面角的方向
    a, b, c = FS, FS + 1, FS + 2; P = V[FI]; e1, e2 = P[b] - P[a], P[c] - P[a]; d1, d2 = UV[b] - UV[a], UV[c] - UV[a]; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; k = np.where(np.abs(det) < 1e-12, 0, 1 / np.where(np.abs(det) < 1e-12, 1, det))[:, None]
    tu = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * k; tv = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) * k; bad = np.linalg.norm(tu, axis=1) < 1e-9; tu[bad] = (1, 0, 0); pl = np.repeat(np.arange(len(FL)), FL); T = tu[pl].copy(); r = rad[pl]
    q = UV.copy(); z = np.hypot(q[:, 0], q[:, 1]) < 1e-6; n = np.bincount(pl); m = np.stack([np.bincount(pl, UV[:, i]) / n for i in (0, 1)], 1); q[z] = m[pl][z]; l = np.maximum(np.hypot(q[:, 0], q[:, 1]), 1e-9)[:, None]; q = q / l; R_ = tv[pl] * q[:, 0:1] - tu[pl] * q[:, 1:2]; T[r] = R_[r]; return T / np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]
