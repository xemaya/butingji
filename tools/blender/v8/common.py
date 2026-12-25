"""V8 的公共部分：读 js/v8/layout.js 的坐标，两排缸的坐标系，几个这台机器自己要用的基本形。
坐标和游戏一致：x 是曲轴方向，负的那头是车头；y 向上；z 朝玩家。1 单位合真车 129 毫米"""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
from scene import *
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..')); Y = json.loads(open(os.path.join(ROOT, 'js/v8/layout.js'), encoding='utf8').read().split('\nexport default', 1)[1].strip().rstrip(';'))
LN = radians(Y['lean']); NEAR, FAR = Y['near'], Y['far']; BR, CR, RL, DK, HD, CV, HF, LEN = (Y[k] for k in ('bore', 'crank', 'rod', 'deck', 'head', 'cover', 'half', 'len'))
NB = RX(LN); FB = T(.2, 0, 0) @ S(1, 1, -1) @ NB                  # 排里的坐标 (x, 沿缸往外, 往外侧) → 世界；远的一排是近的照镜子
HN = T(0, DK, -HF)                                                # 缸盖自己的原点在缸口平面靠里那条边上，掀开时绕着它转
def BK(b, x, t, o=0): return ((x), cos(LN) * t - sin(LN) * o, (-1 if b else 1) * (sin(LN) * t + cos(LN) * o))
UP = Z2Y                                                          # 平面图形 (x, -o) 拉伸以后立起来
AX = RY(pi / 2)                                                   # 平面图形 (-z, y) 拉伸以后沿 x
zy = lambda L: [(-p[0], p[1], *p[2:]) for p in L][::-1]           # (z, y[, 圆角]) 的轮廓，换成 AX 要的写法
def inset(P, d):
    """把闭合轮廓往里收 d"""
    P = np.array([p[:2] for p in P], float); n = len(P); a = np.roll(P, 1, 0); b = np.roll(P, -1, 0); u = P - a; w = b - P; u /= np.linalg.norm(u, axis=1)[:, None]; w /= np.linalg.norm(w, axis=1)[:, None]; nu = np.stack([-u[:, 1], u[:, 0]], 1); nw = np.stack([-w[:, 1], w[:, 0]], 1); m = nu + nw; m /= np.linalg.norm(m, axis=1)[:, None]; s = 1 if sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)) > 0 else -1; return [tuple(p) for p in P + m * (s * d / np.maximum(.35, (m * nu).sum(1)))[:, None]]
def hull(P):
    P = sorted(set(map(tuple, P))); X = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    def h(Q):
        r = []
        for p in Q:
            while len(r) > 1 and X(r[-2], r[-1], p) <= 0: r.pop()
            r.append(p)
        return r[:-1]
    return h(P) + h(P[::-1])
def tube(a, b, r, m=16): return sweep([a, tuple((p + q) / 2 for p, q in zip(a, b)), b], r, raw=True, m=sg(m))
def pipe(pts, r, n=40, m=16, rad=None, cap=True):
    """直管加圆弯头"""
    P = [np.array(p, float) for p in pts]; o = [P[0]]; R = rad or r * 3
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1:i + 2]; u, w = a - b, c - b; lu, lw = np.linalg.norm(u), np.linalg.norm(w); u, w = u / lu, w / lw; an = math.acos(np.clip(u @ w, -1, 1))
        if an > pi - .03: o.append(b); continue
        t = min(R / math.tan(an / 2), lu * .47, lw * .47); q = t * math.tan(an / 2); ce = b + (u + w) / np.linalg.norm(u + w) * (q / sin(an / 2)); v0, v1 = b + u * t - ce, b + w * t - ce; om = pi - an; k = max(3, int(om / .22))
        for j in range(k + 1): s = j / k; o.append(ce + (sin((1 - s) * om) * v0 + sin(s * om) * v1) / sin(om))
    o.append(P[-1]); return sweep([tuple(p) for p in o], r, raw=True, m=sg(m), cap=cap)
def text(s, size=.2, depth=.02, bev=.002):
    """凸出来的字，用 Blender 自带的字体"""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth / 2; cu.bevel_depth = bev; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 10 if size > 1 else 3; o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); v = np.array([x.co for x in me.vertices]); f = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return Geo(v, f)
def gear(r, z, h=.026, w0=.30, w1=.15):
    """链轮：齿根圆、齿顶窄"""
    o = []
    for i in range(z):
        for u, k in ((-w0, -1), (-w1, 1), (w1, 1), (w0, -1)): a = (i + u) / z * tau; q = r + h * k; o.append((cos(a) * q, sin(a) * q))
    return o
def sheet(P, th=.02):
    """曲面点阵 P[i][j] 加厚成薄壳"""
    P = np.asarray(P, float); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); n = np.cross(du, dv); n /= np.maximum(1e-9, np.linalg.norm(n, axis=2))[..., None]; Q = P - n * th; a = grid(P); b = flip(grid(Q)); E = []
    for A, B in ((P[0], Q[0]), (P[-1], Q[-1]), (P[:, 0], Q[:, 0]), (P[:, -1], Q[:, -1])): E.append(grid(np.stack([A, B])))
    return a, b, merge(E)
def turns(n, f): return [f(tau * i / n) for i in range(n)]
