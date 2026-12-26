# 穿插和悬空：数一遍有没有零件没挨着任何东西，会转的转一整圈有没有刮到别人
#   ROCKET_LOD=.36 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/rocket/touch.py
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bay import *
from mathutils import Matrix
from mathutils.bvhtree import BVHTree
T0 = time.time(); build(); GAP = .008  # 差 8 毫米以内算挨着：贴花、垫圈、漆面都有这么点缝
def origin(n): d = NODES[n]; o = np.array(d['pos']); return o + origin(d['parent']) if d['parent'] else o
def islands(p, off):  # 一个零件里不相连的块拆开算；同一个位置的点算连着
    v = np.array(p.v, float) + off; key = {}; par = list(range(len(v)))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i, q in enumerate(np.round(v, 4)): k = tuple(q); par[i] = key.setdefault(k, i)
    for f in p.f:
        a = find(f[0])
        for j in f[1:]: par[find(j)] = a
    g = {}
    for f, m in zip(p.f, p.mat): g.setdefault(find(f[0]), ([], m))[0].append(f)
    for fs, m in g.values():
        ix = sorted({i for f in fs for i in f}); mp = {i: j for j, i in enumerate(ix)}; yield v[ix], [[mp[i] for i in f] for f in fs], m
SKIP = ('patch0', 'patch1', 'patch2'); C = []
for k, p in STAT: C += [(v, f, m, '') for v, f, m in islands(p, 0)]
for n, d in NODES.items():
    if n not in SKIP: C += [(v, f, m, n) for v, f, m in islands(d['piece'], origin(n))]
lo = np.array([c[0].min(0) for c in C]) - GAP; hi = np.array([c[0].max(0) for c in C]) + GAP; B = [BVHTree.FromPolygons(c[0].tolist(), c[1], epsilon=GAP / 2) for c in C]; par = list(range(len(C)))
def find(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
near = lambda a, b: bool(B[a].overlap(B[b])) or any(B[b].find_nearest(q, GAP)[0] for q in C[a][0][:: max(1, len(C[a][0]) // 60)].tolist()) or any(B[a].find_nearest(q, GAP)[0] for q in C[b][0][:: max(1, len(C[b][0]) // 60)].tolist())
for i in range(len(C)):
    for j in np.nonzero(np.all(lo[i + 1:] <= hi[i], 1) & np.all(hi[i + 1:] >= lo[i], 1))[0] + i + 1:
        a, b = find(i), find(int(j))
        if a != b and near(i, int(j)): par[a] = b
G = {}
for i in range(len(C)): G.setdefault(find(i), []).append(i)
G = sorted(G.values(), key=len, reverse=True); print(f'## 一共 {len(C)} 块，连成一体 {len(G[0])} 块，悬空 {len(G) - 1} 组，{time.time() - T0:.0f} 秒')
for g in G[1:]: v = np.concatenate([C[i][0] for i in g]); print('## 悬空', len(g), '块', sorted({C[i][2] for i in g}), sorted({C[i][3] for i in g}), '在', np.round((v.min(0) + v.max(0)) / 2, 2).tolist(), '大小', np.round(v.max(0) - v.min(0), 3).tolist())
for n in ('rotor0', 'rotor1'):  # 泵的转子连着叶片，绕自己的轴转一圈
    me = [i for i, c in enumerate(C) if c[3] == n or (c[3] and NODES[c[3]]['parent'] == n)]; o = origin(n); bad = {}
    ot = [i for i in range(len(C)) if i not in me and np.all(lo[i] <= np.max(hi[me], 0)) and np.all(hi[i] >= np.min(lo[me], 0))]; ob = {i: BVHTree.FromPolygons(C[i][0].tolist(), C[i][1]) for i in ot}
    for s in range(24):
        R = np.array(Matrix.Rotation(s / 24 * math.tau, 3, 'Z'))
        for i in me:
            t = BVHTree.FromPolygons(((C[i][0] - o) @ R.T + o).tolist(), C[i][1])
            for j in ot:
                if t.overlap(ob[j]): bad.setdefault((C[i][2], C[j][2], C[j][3], tuple(np.round(C[j][0].mean(0), 2))), []).append(s)
    print('##', n, '转一圈', f'碰到 {len(bad)} 处' if bad else '没碰到别的零件'); [print('##   ', k, len(v), '格') for k, v in list(bad.items())[:12]]
