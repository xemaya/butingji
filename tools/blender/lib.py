"""建模小库：放样、车削、拉伸、扫掠、体素铸件、螺栓。坐标与游戏一致：x 右、y 上、z 朝镜头。"""
import bpy, math
import numpy as np
import openvdb as vdb
from math import pi, tau, sin, cos, sqrt, atan2, hypot, radians
from mathutils import Matrix, Vector

LOD = 1.0                      # 1 = 桌面，约 .4 = 手机
def sg(n, lo=6): return max(lo, int(round(n * (LOD if LOD >= 1 else .35 + .65 * LOD))))

# ---------- 变换 ----------
def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def RX(a): return Matrix.Rotation(a, 4, 'X')
def RY(a): return Matrix.Rotation(a, 4, 'Y')
def RZ(a): return Matrix.Rotation(a, 4, 'Z')
def S(x, y=None, z=None): return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1))
Z2Y = RX(-pi / 2)              # 把 z 轴的零件立到 y 轴
Z2X = RY(pi / 2)
def aim(p, d, up=(0, 0, 1)):
    """把 z 轴零件放到 p，朝向 d"""
    return Matrix.Translation(p) @ Vector(d).to_track_quat('Z', 'Y').to_matrix().to_4x4()

# ---------- 网格 ----------
class Geo:
    """verts (N,3)、faces（不等长多边形）、uv（每个面角一个，世界尺寸）、nrm（可选，每顶点）"""
    def __init__(s, v, f, uv=None, nrm=None, mir=False): s.mir = mir; s.v = np.asarray(v, float).reshape(-1, 3); s.f = f; s.uv = uv; s.nrm = nrm
    def tf(s, m):
        a = np.array(m); v = s.v @ a[:3, :3].T + a[:3, 3]; flip = np.linalg.det(a[:3, :3]) < 0; f, uv = s.f, s.uv
        if flip:
            f = [q[::-1] for q in f]
            if uv is not None:
                o = []; i = 0
                for q in s.f: o.append(uv[i:i + len(q)][::-1]); i += len(q)
                uv = np.concatenate(o)
        n = s.nrm
        if n is not None: n = n @ np.linalg.inv(a[:3, :3]); n = n / np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
        return Geo(v, f, uv, n, s.mir != bool(flip))
def merge(gs):
    v, f, uv, n, o = [], [], [], [], 0; hu = all(g.uv is not None for g in gs); hn = all(g.nrm is not None for g in gs)
    for g in gs:
        v.append(g.v); f += [tuple(i + o for i in q) for q in g.f]; o += len(g.v)
        if hu: uv.append(g.uv)
        if hn: n.append(g.nrm)
    return Geo(np.concatenate(v), f, np.concatenate(uv) if hu else None, np.concatenate(n) if hn else None)

def grid(P, wu=False, wv=False, uvscale=None):
    """P[i][j] 点阵 → 四边形面；wu/wv 首尾相接。uv 按实际长度展开"""
    P = np.asarray(P, float); nu, nv = P.shape[:2]; Q = P
    if wu: Q = np.concatenate([Q, Q[:1]], 0)
    if wv: Q = np.concatenate([Q, Q[:, :1]], 1)
    du = np.linalg.norm(np.diff(Q, axis=0), axis=2).max(1); dv = np.linalg.norm(np.diff(Q, axis=1), axis=2).max(0); U = np.concatenate([[0], np.cumsum(du)]); W = np.concatenate([[0], np.cumsum(dv)])
    f, uv = [], []
    if U[-1] > 1.9: k = np.floor(np.append(U[:-1], U[-2]) / 1.9); st = np.array([U[np.argmax(k == q)] for q in k]); off = k * (W[-1] + .05)
    else: st = np.zeros(len(U)); off = st
    for i in range(Q.shape[0] - 1):
        for j in range(Q.shape[1] - 1):
            a, b = i % nu, (i + 1) % nu; c, d = j % nv, (j + 1) % nv; f.append((a * nv + c, b * nv + c, b * nv + d, a * nv + d)); u0, u1, o = U[i] - st[i], U[i + 1] - st[i], off[i]; uv += [(u0, W[j] + o), (u1, W[j] + o), (u1, W[j + 1] + o), (u0, W[j + 1] + o)]
    return Geo(P.reshape(-1, 3), f, np.array(uv))

def fillet(pts, n=3, closed=False):
    """折线倒圆：点可以带第三个数作圆角半径"""
    P = [tuple(p) for p in pts]; out = []; N = len(P)
    for i, p in enumerate(P):
        r = p[2] if len(p) > 2 else 0
        if r <= 0 or (not closed and i in (0, N - 1)): out.append((p[0], p[1])); continue
        a = np.array(P[i - 1][:2], float); b = np.array(p[:2], float); c = np.array(P[(i + 1) % N][:2], float); u, w = a - b, c - b; lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        if lu < 1e-9 or lw < 1e-9: out.append(tuple(b)); continue
        u /= lu; w /= lw; cs = np.clip(u @ w, -1, 1); an = math.acos(cs)
        if an > pi - .02 or an < .02: out.append(tuple(b)); continue
        t = min(r / math.tan(an / 2), lu * .49, lw * .49); r2 = t * math.tan(an / 2); m = b + (u + w) / np.linalg.norm(u + w) * (r2 / sin(an / 2)); s, e = b + u * t, b + w * t; a0 = atan2(*(s - m)[::-1]); a1 = atan2(*(e - m)[::-1]); d = (a1 - a0 + pi) % tau - pi
        for k in range(n + 1): q = a0 + d * k / n; out.append((m[0] + cos(q) * r2, m[1] + sin(q) * r2))
    return out

def lathe(prof, seg=48, n=3, a0=0, a1=tau, mod=None):
    """绕 z 轴车削；prof 是 (r, z, 圆角)。mod(angle, r, z) 可以改半径"""
    p = fillet(prof, n); full = abs(a1 - a0 - tau) < 1e-6; m = seg if full else seg + 1; P = []
    for i in range(m):
        a = a0 + (a1 - a0) * i / seg; P.append([(cos(a) * (R := (mod(a, r, z) if mod else r)), sin(a) * R, z) for r, z in p])
    g = grid(P, wu=full); return g if _out(p) else flip(g)
def _out(p):  # 轮廓走向：逆时针外轮廓朝外
    s = 0
    for (a, b), (c, d) in zip(p, p[1:] + p[:1]): s += a * d - c * b
    return s > 0 if abs(s) > 1e-9 else p[-1][1] > p[0][1]
def flip(g):
    o = []; i = 0
    for q in g.f: o.append(g.uv[i:i + len(q)][::-1]) if g.uv is not None else 0; i += len(q)
    return Geo(g.v, [q[::-1] for q in g.f], np.concatenate(o) if g.uv is not None else None, None if g.nrm is None else -g.nrm)

def orient(g):
    """封闭的块统一成面朝外；敞口的壳（缸套内壁之类）朝哪边由建模的人定，这里不动"""
    if g.nrm is not None: return g
    import bmesh; _, ix, inv = np.unique(np.round(g.v, 5), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); bm = bmesh.new(); vs = [bm.verts.new(g.v[i]) for i in ix]; fl = []
    for i, q in enumerate(g.f):
        k = [int(inv[j]) for j in q]; k = [a for a, b in zip(k, k[1:] + k[:1]) if a != b]
        if len(set(k)) < 3 or len(set(k)) != len(k): continue
        try: f = bm.faces.new([vs[j] for j in k])
        except ValueError: continue
        fl.append((i, f))
    bm.normal_update(); n0 = {f: f.normal.copy() for _, f in fl}; seen = set(); good = []
    for _, f in fl:
        if f in seen: continue
        isl = [f]; seen.add(f); ok = True
        for h in isl:
            for e in h.edges:
                if len(e.link_faces) != 2: ok = False
                for o in e.link_faces:
                    if o not in seen: seen.add(o); isl.append(o)
        if ok: good += isl
    if good: bmesh.ops.recalc_face_normals(bm, faces=good)
    bm.normal_update(); bad = {i for i, f in fl if f.normal.dot(n0[f]) < -.5}; bm.free()
    if not bad: return g
    F, U, k = [], [], 0
    for i, q in enumerate(g.f):
        r = i in bad; F.append(q[::-1] if r else q)
        if g.uv is not None: U.append(g.uv[k:k + len(q)][::-1] if r else g.uv[k:k + len(q)])
        k += len(q)
    return Geo(g.v, F, np.concatenate(U) if g.uv is not None else None, None, g.mir)

def rrect(w, h, r, n=5):
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4); o = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, pi / 2), (-w / 2 + r, -h / 2 + r, pi), (w / 2 - r, -h / 2 + r, 1.5 * pi)):
        for k in range(n + 1): q = a + pi / 2 * k / n; o.append((cx + cos(q) * r, cy + sin(q) * r))
    return o
def loft(loops, cap=True):
    """一组同点数的截面环（每环是三维点）连成壳"""
    P = np.asarray(loops, float); g = grid(np.swapaxes(P, 0, 1), wu=True); gs = [g]
    if cap:
        for L, s in ((P[-1], 1), (P[0], -1)): idx = tuple(range(len(L))); gs.append(Geo(L, [idx if s > 0 else idx[::-1]], np.array([(L[i][0], L[i][1]) for i in (idx if s > 0 else idx[::-1])])))
    return merge(gs)
def rbox(w, h, d, r=.03, e=.012, n=4, m=2):
    """圆角盒：w×h 截面、厚 d，四角圆角 r、上下棱倒圆 e；中心在原点"""
    e = min(e, d / 2.01, w / 2.2, h / 2.2); Ls = []
    for s in (-1, 1):
        for k in range(m + 1): q = pi / 2 * (k / m if s < 0 else 1 - k / m); ins = e * (1 - sin(q)); z = s * (d / 2 - e + e * cos(q)); Ls.append([(x, y, z) for x, y in rrect(w - 2 * ins, h - 2 * ins, max(.002, r - ins), n)])
    return loft(Ls)
def frustum(w0, h0, w1, h1, d, r=.04, e=.02, n=4, m=3):
    """上小下大的罩壳，底在 z=0"""
    Ls = [[(x, y, 0) for x, y in rrect(w0, h0, r, n)]]
    for k in range(m + 1): q = pi / 2 * k / m; ins = e * (1 - cos(q)); t = (d - e + e * sin(q)); f = min(1, t / d); Ls.append([(x, y, t) for x, y in rrect(w0 + (w1 - w0) * f - 2 * ins, h0 + (h1 - h0) * f - 2 * ins, max(.003, r - ins), n)])
    return loft(Ls)

def prism(outer, holes=(), z0=0, z1=.1, bev=.008, seg=2):
    """二维轮廓带孔拉伸，棱边倒圆（借用 Blender 的 2D 曲线填充）"""
    cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = max(1e-5, (z1 - z0) / 2 - bev); cu.bevel_depth = bev; cu.bevel_resolution = seg - 1; cu.offset = -bev
    for L in (outer, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(L) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, L): p.co = (q[0], q[1], 0, 1)
    ob = bpy.data.objects.new('p', cu); bpy.context.scene.collection.objects.link(ob); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.ensure_lookup_table()
    v = np.array([x.co for x in bm.verts]); v[:, 2] += (z0 + z1) / 2; f = [tuple(x.index for x in q.verts) for q in bm.faces]; bm.free(); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); bpy.data.meshes.remove(me); return Geo(v, f)
def circle(r, n=32, x=0, y=0, a=0): return [(x + cos(a + tau * i / n) * r, y + sin(a + tau * i / n) * r) for i in range(n)]

def spline(pts, n):
    """向心 Catmull-Rom，等距重采样"""
    P = np.array(pts, float); P = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); o = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]; t0 = 0; t1 = t0 + np.linalg.norm(p1 - p0) ** .5; t2 = t1 + np.linalg.norm(p2 - p1) ** .5; t3 = t2 + np.linalg.norm(p3 - p2) ** .5
        for t in np.linspace(t1, t2, 24, endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1; a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2; a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2; b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3; o.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    o.append(P[-2]); o = np.array(o); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]); return np.stack([np.interp(np.linspace(0, L[-1], n + 1), L, o[:, k]) for k in range(3)], 1)
def frames(C, closed=False):
    """平行移动标架，不打转"""
    n = len(C); t = np.gradient(C, axis=0) if not closed else np.roll(C, -1, 0) - np.roll(C, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; a = np.array([0, 0, 1.]) if abs(t[0][2]) < .9 else np.array([1., 0, 0]); u = np.cross(t[0], a); u /= np.linalg.norm(u); U = [u]
    for i in range(1, n): u = U[-1] - t[i] * (U[-1] @ t[i]); u /= np.linalg.norm(u); U.append(u)
    U = np.array(U); return t, U, np.cross(t, U)
def sweep(pts, r, n=24, m=12, raw=False, cap=True, shape=None):
    """沿路径扫掠；r 可以是数或 r(s)，s 是 0–1"""
    C = np.array(pts, float) if raw else spline(pts, n); t, U, W = frames(C); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); L /= L[-1]; P = []
    for i in range(len(C)):
        R = r(L[i]) if callable(r) else r; P.append([C[i] + (U[i] * cos(a) + W[i] * sin(a)) * R * (shape(a) if shape else 1) for a in np.arange(m) / m * tau])
    g = flip(grid(P, wv=True)); gs = [g]
    if cap:
        for i, s in ((0, -1), (len(C) - 1, 1)): idx = tuple(range(m)); q = idx if s > 0 else idx[::-1]; gs.append(Geo(P[i], [q], np.array([(np.cos(tau * k / m) * .02, np.sin(tau * k / m) * .02) for k in q])))
    return merge(gs)
def ring(R, r, seg=96, m=12, a0=0, a1=tau, z=0, rad=None):
    full = abs(a1 - a0 - tau) < 1e-6; k = seg if full else seg + 1; P = []
    for i in range(k): a = a0 + (a1 - a0) * i / seg; q = rad((a - a0) / (a1 - a0)) if rad else r; P.append([(cos(a) * (R + q * cos(b)), sin(a) * (R + q * cos(b)), z + q * sin(b)) for b in np.arange(m) / m * tau])
    return grid(P, wu=full, wv=True)
def bead(pts, r=.02, pitch=.03, m=8, closed=False, seed=1):
    """焊缝：一片压一片的鱼鳞"""
    C = np.array(pts, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); n = max(4, int(L[-1] / pitch * 3)); D = np.stack([np.interp(np.linspace(0, L[-1], n + 1), L, C[:, k]) for k in range(3)], 1); rg = np.random.default_rng(seed); j = rg.uniform(-.12, .12, n + 1)
    return sweep(D, lambda s: r * (.80 + .30 * abs(sin(s * L[-1] / pitch * pi)) + j[int(s * n)]), raw=True, m=m)

def hexr(a, r): b = (a + pi / 6) % (pi / 3) - pi / 6; return r / cos(b)          # r 是对边半距
def hexhead(r, h, seg=None, cham=.18):
    """六角头：对边半距 r，顶角按圆锥倒角。底在 z=0"""
    seg = seg or sg(48, 24); R = r / cos(pi / 6); p = [(0, 0), (1, 0), (1, h * .72), (.97, h * .80), (.92, h * .89), (.86, h * .97), (.80, h), (0, h)]
    return lathe([(q[0], q[1]) for q in p], seg, mod=lambda a, k, z: min(hexr(a, r) if k > .5 else R * k, R * (k if k < 1 else 1.02)))
def bolt(r=.05, h=.06, wash=True, stud=0, seg=None, m=16):
    """螺栓头＋垫圈；stud>0 时是螺母加露出的螺柱。小件只用 12 边，够看出六角和倒角"""
    m = sg(m, 8); z = r * .28 if wash else 0; R = r / cos(pi / 6); gs = [lathe([(R, z), (R, z + h * .74), (R * .93, z + h * .88), (R * .80, z + h), (0, z + h)], 12, mod=lambda a, k, y: min(hexr(a, r), k * (1.03 if k < R else 1)))]
    if wash: gs.append(lathe([(r * 1.45, 0), (r * 1.45, r * .20), (r * 1.36, r * .28), (r * .8, r * .28)], m, 1))
    if stud: gs.append(lathe([(r * .52, h * .6), (r * .52, h + z + stud - r * .15), (r * .36, h + z + stud), (0, h + z + stud)], 8, 1))
    else: gs.append(lathe([(0, h + r * .28 - .002), (r * .52, h + r * .28 - .002), (r * .50, h + r * .28 + r * .05), (0, h + r * .28 + r * .05)], m, 1))
    return merge(gs)
def spring(r, w, y0, y1, coils=5, m=6, seg=16):
    n = int(coils * sg(seg, 8)); C = [(cos(tau * coils * i / n) * r, sin(tau * coils * i / n) * r, y0 + (y1 - y0) * i / n) for i in range(n + 1)]; return sweep(C, w, raw=True, m=m)
def clamp_band(r, w=.05, t=.012, seg=32):
    """喉箍：钢带＋锁紧座＋螺丝，绕 z 轴"""
    e = lathe([(r, -w / 2), (r + t, -w / 2, t * .4), (r + t, w / 2, t * .4), (r, w / 2), (r, -w / 2)], sg(seg, 14), 1); b = rbox(.055, .05, w * 1.1, .008, .006, 2, 1).tf(T(r + t + .018, 0, 0)); s = hexhead(.018, .02, 18).tf(T(r + t + .02, .025, 0) @ RX(-pi / 2)); return merge([e, b, s])

# ---------- 体素铸件 ----------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def L2(*a): return np.sqrt(sum(q * q for q in a))
def sbox(x, y, z, w, h, d, r=.02):
    q = [np.abs(x) - w / 2 + r, np.abs(y) - h / 2 + r, np.abs(z) - d / 2 + r]; return L2(*[np.maximum(t, 0) for t in q]) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def scyl(a, b, h, R, H, r=.015):
    """a,b 是截面坐标，h 是轴向；R 半径、H 半长"""
    p, q = L2(a, b) - R + r, np.abs(h) - H + r; return np.minimum(np.maximum(p, q), 0) + L2(np.maximum(p, 0), np.maximum(q, 0)) - r
def scap(x, y, z, a, b, r):
    a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1); return L2(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - r
def voxel(f, lo, hi, h, tris, cut=None):
    """SDF → 网格 → 减面，法线直接取 SDF 梯度"""
    h = h if LOD >= 1 else h * 1.25; lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[k] + np.arange(n[k]) * h for k in range(3)]; A = np.empty(n, np.float32)
    for i in range(0, n[0], 24): X, Y, Z = np.meshgrid(ax[0][i:i + 24], ax[1], ax[2], indexing='ij'); A[i:i + 24] = f(X, Y, Z)
    np.clip(A, -3 * h, 3 * h, out=A); g = vdb.FloatGrid(3 * h); g.copyFromArray(A); g.gridClass = vdb.GridClass.LEVEL_SET; p, t, q = g.convertToPolygons(isovalue=0, adaptivity=.0); p = p * h + lo; fc = [tuple(x[::-1]) for x in q.tolist()] + [tuple(x[::-1]) for x in t.tolist()]
    me = bpy.data.meshes.new('v'); me.from_pydata(p.tolist(), [], fc); ob = bpy.data.objects.new('v', me); bpy.context.scene.collection.objects.link(ob)
    if cut:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me)
        for co, no in cut: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
        bm.to_mesh(me); bm.free()
    cnt = sum(len(x.vertices) - 2 for x in me.polygons); tr = int(tris * (1 if LOD >= 1 else LOD * .8)); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tr / cnt); dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg).to_mesh(); v = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', v); v = v.reshape(-1, 3); fs = [tuple(x.vertices) for x in e.polygons]
    ob.evaluated_get(dg).to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); ep = h * .7; G = np.stack([f(*(v + np.eye(3)[k] * ep).T) - f(*(v - np.eye(3)[k] * ep).T) for k in range(3)], 1); G /= np.maximum(1e-9, np.linalg.norm(G, axis=1))[:, None]
    # 减面后个别翻面的三角形按梯度纠正
    a = np.array([q[:3] for q in fs]); fn = np.cross(v[a[:, 1]] - v[a[:, 0]], v[a[:, 2]] - v[a[:, 0]]); s = np.einsum('ij,ij->i', fn, G[a].mean(1)); fs = [q if k >= 0 else q[::-1] for q, k in zip(fs, s)]; print(f'  voxel {tuple(n)} {cnt} -> {len(fs)}'); return Geo(v, fs, None, G)
