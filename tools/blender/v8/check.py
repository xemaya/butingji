"""穿插和悬空检查：曲轴转两整圈，活塞、连杆、曲轴两两比对，也和不动的零件比；缸盖从合上掀到最大也走一遍；再数有没有谁也没挨着的碎件。
用法：Blender -b --factory-startup --python check.py -- [原始网格目录]。只读 ../build/v8 里建好的网格，不改东西"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pose import *
from mathutils.bvhtree import BVHTree
import collections, time; from math import degrees
ar = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; B = ar[0] if ar else os.path.join(HERE, '..', 'build', 'v8'); t0 = time.time(); G = {}
for at in 'emc':
    M = json.load(open(f'{B}/mesh_{at}.json')); v = np.fromfile(f'{B}/v_{at}.bin', np.float32).reshape(-1, 3); ix = np.fromfile(f'{B}/i_{at}.bin', np.uint32)
    for n, L in M['nodes'].items():
        for q in L:
            P = v[q['v']:q['v'] + q['n']]; F = ix[q['i']:q['i'] + q['c']].reshape(-1, 3)
            for m in q['t']: m = np.array(m, float).reshape(3, 4); G.setdefault(n, []).append((P @ m[:, :3].T + m[:, 3], F, q['mat']))
def mv(L, m): m = np.array(m); return [(P @ m[:3, :3].T + m[:3, 3], F, k) for P, F, k in L]
def tree(L):
    V = np.concatenate([p for p, _, _ in L]); o = 0; F = []; K = []
    for p, f, k in L: F.append(f + o); K += [k] * len(f); o += len(p)
    return BVHTree.FromPolygons(V.tolist(), np.concatenate(F).tolist()), K, V
def hit(a, b): return a[0].overlap(b[0])
print('读完', f'{time.time() - t0:.0f}s', flush=True)
N0 = rig(0); ST = {k: tree(mv(G[k], N0[k][0])) for k in ('block', 'exh', 'car')}; ST['head'] = tree(mv(G['head'], N0['head'][0]) + mv(G['head'], N0['head'][1])); R = collections.defaultdict(lambda: [0, 0, 0])
def note(n, a, b, h, ang):
    C = collections.Counter((a[1][i], b[1][j]) for i, j in h)
    for (x, y), c in C.items(): r = R[(n, x, y)]; r[0] += 1; r[2] = ang if c > r[1] else r[2]; r[1] = max(r[1], c)
SN = 40
for s in range(SN):
    a = tau * 2 * s / SN; N = rig(a); cr = tree(mv(G['crank'], N['crank'][0])); pi_ = [tree(mv(G['piston'], m)) for m in N['piston']]; ro = [tree(mv(G['rod'], m)) for m in N['rod']]; d = round(degrees(a))
    for k, t in ST.items():
        note(f'曲轴×{k}', cr, t, hit(cr, t), d)
        for p in pi_: note(f'活塞×{k}', p, t, hit(p, t), d)
        for p in ro: note(f'连杆×{k}', p, t, hit(p, t), d)
    for p in pi_: note('活塞×曲轴', p, cr, hit(p, cr), d)
    for i, p in enumerate(ro):
        note('连杆×曲轴', p, cr, hit(p, cr), d)
        for j in range(i): note('连杆×连杆', p, ro[j], hit(p, ro[j]), d)
        for j, q in enumerate(pi_): note('连杆×自己的活塞' if i == j else '连杆×别的活塞', p, q, hit(p, q), d)
print('转两圈', SN, '步', f'{time.time() - t0:.0f}s', flush=True)
for k, r in sorted(R.items(), key=lambda q: (q[0][0], -q[1][1])): print('  ', *k, f'出现 {r[0]} 步，最多 {r[1]} 面，在 {r[2]}°')
R.clear(); oth = {k: tree(sum((mv(G[k], m) for m in N0[k]), [])) for k in ('block', 'car', 'exh', 'clamp', 'filler', 'cap', 'lever', 'flange', 'spring', 'pump', 'alt', 'damper', 'spr')}
for s in range(9):
    op = s / 8; h = tree(mv(G['head'], NB @ HN @ RX(-op * 1.22)))
    for k, t in oth.items(): note(f'缸盖掀开×{k}', h, t, hit(h, t), round(op * 100))
print('掀缸盖', f'{time.time() - t0:.0f}s'); [print('  ', *k, f'出现 {r[0]} 步，最多 {r[1]} 面，在 {r[2]}%') for k, r in sorted(R.items(), key=lambda q: -q[1][1])]
# 悬空：每个连着的小块都要挨着别的东西
P = []
for n in ('block', 'head', 'headv', 'exh', 'car', 'damper', 'pump', 'alt', 'spr', 'tpul', 'clamp', 'tens', 'flange', 'cap', 'filler', 'chainc', 'spring', 'lever', 'nut', 'lead', 'crank'):
    for m in N0[n]:
        for V, F, k in mv(G[n], m):
            _, w = np.unique(np.round(V, 4), axis=0, return_inverse=True); w = w.ravel(); par = np.arange(w.max() + 1); E = np.concatenate([w[F][:, :2], w[F][:, 1:]])
            while True:
                q = par[E].min(1); p2 = par.copy(); np.minimum.at(p2, E[:, 0], q); np.minimum.at(p2, E[:, 1], q); p2 = p2[p2]
                if (p2 == par).all(): break
                par = p2
            c = par[w][F[:, 0]]
            for u in np.unique(c): f = F[c == u]; i = np.unique(f); P.append((n, k, V[i], i, f, V))
print('小块', len(P), f'{time.time() - t0:.0f}s', flush=True); allv = [(p[2].min(0), p[2].max(0)) for p in P]; lo = np.array([a for a, _ in allv]); hi = np.array([b for _, b in allv]); T = [None] * len(P); par = list(range(len(P)))
def find(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
def tr(i):
    if T[i] is None: n, k, _, ii, f, V = P[i]; r = np.zeros(len(V), int); r[ii] = range(len(ii)); T[i] = BVHTree.FromPolygons(V[ii].tolist(), r[f].tolist())
    return T[i]
GAP = .025
for i in range(len(P)):
    for j in np.nonzero((lo[i] - GAP < hi).all(1) & (hi[i] + GAP > lo).all(1))[0]:
        if j <= i or find(i) == find(j): continue
        a, b = (i, j) if len(P[i][2]) < len(P[j][2]) else (j, i); ok = bool(tr(a).overlap(tr(b)))
        if not ok: Q = P[a][2]; ok = any(tr(b).find_nearest(Vector(p), GAP)[0] is not None for p in Q[::max(1, len(Q) // 60)])
        if ok: par[find(i)] = find(j)
C = collections.defaultdict(list); [C[find(i)].append(i) for i in range(len(P))]; S = sorted(C.values(), key=len, reverse=True); print('连成', len(S), '堆，最大一堆', len(S[0]), f'{time.time() - t0:.0f}s')
for q in S[1:]: print('   悬空', [(P[i][0], P[i][1]) for i in q][:4], len(q), '块，在', np.round((lo[q].min(0) + hi[q].max(0)) / 2, 2).tolist(), '大小', np.round(hi[q].max(0) - lo[q].min(0), 2).tolist())
