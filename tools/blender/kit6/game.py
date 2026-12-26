# 新六件工具，进游戏用的一版：blender -b --factory-startup --python-exit-code 1 --python kit6/game.py，再 node pack.mjs gear
# 和效果图同一份模型，只是分段少。没有烘焙：每种材质占色卡上的一列，竖着那一维存遮蔽，贴图一共不到两千字节
import sys, os, json; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import kit6; from kit6 import *
from mathutils.bvhtree import BVHTree
B = os.path.join(H, '..', 'build'); AS = os.path.join(H, '..', '..', '..', 'assets', 'tools'); os.makedirs(B, exist_ok=True); kit6.SEG[0] = .42; kit6.FX[0] = 0
S_ = .85  # 比效果图小一点，不挡要修的地方
D = T(-1.44, 0, -.62) @ R(-52) @ Matrix.Scale(1.26, 4)
ORG = [(-1.46, 0, 0), (-1.93, 0, 0), tuple(D @ Vector((-.17, 0, 0))), (-1.655, 0, 0), (-.62, -.03, .18), (-1.725, 0, 0)]  # 工作点
W = lambda p, o: (S_ * (p[0] - o[0]), S_ * (p[2] - o[2]), -S_ * (p[1] - o[1]))  # Blender 的坐标换成游戏的：z 朝镜头
# 色卡：名字、底色、粗糙、金属
PAL = [('shell', '#ece8da', .34, 0), ('acc', '#2c9786', .36, 0), ('gum', '#232e2c', .60, 0), ('gum2', '#161d1c', .72, 0), ('steel', '#c9cfcf', .24, 1), ('gun', '#77838a', .32, 1), ('alu', '#a9b3b6', .32, 1), ('dark', '#0b1214', .12, 0), ('black', '#060908', .8, 0), ('copper', '#d08455', .30, 1), ('frost', '#e2f2f8', .62, 0), ('ti', '#8578ab', .28, 1), ('ti2', '#c08f52', .28, 1), ('led', '#000000', .4, 0), ('print', '#2b3a38', .5, 0),
       ('bg', '#06303a', .5, 0), ('xd', '#1c7f92', .5, 0), ('xr', '#58d9ee', .5, 0), ('xb', '#e9fdff', .5, 0), ('oil', '#e08a18', .10, 0), ('ln2', '#58b4f4', .10, 0), ('glass', '#ffffff', .05, 0)]
COL = {n: i for i, (n, *_) in enumerate(PAL)}; SKIP = {'arc', 'arc2', 'halo', 'halo2', 'fog', 'flm', 'flm2', 'haloh'}; N = 32
def corners(v, f):  # 夹角小于 38 度的面合着算法线，硬边分开；法线按面积加权，大平面不会鼓起来
    F = [np.array(q) for q in f]; n = []
    for q in F: p = v[q]; c = np.zeros(3); [c.__iadd__(np.cross(p[i] - p[0], p[i + 1] - p[0])) for i in range(1, len(q) - 1)]; n.append(c)
    n = np.array(n); l = np.linalg.norm(n, axis=1, keepdims=True); u = n / np.maximum(l, 1e-12); at = {}; [at.setdefault(int(i), []).append(k) for k, q in enumerate(F) for i in q]; V, Nn, I, seen = [], [], [], {}
    for k, q in enumerate(F):
        if l[k] < 1e-10: continue
        ids = []
        for i in q:
            s = sum(n[j] for j in at[int(i)] if u[j] @ u[k] > .79); s = s / np.linalg.norm(s); key = (int(i), *np.round(s, 2))
            if key not in seen: seen[key] = len(V); V.append(v[i]); Nn.append(s)
            ids.append(seen[key])
        I += [t for j in range(1, len(ids) - 1) for t in (ids[0], ids[j], ids[j + 1]) if len({ids[0], ids[j], ids[j + 1]}) == 3]
    return np.array(V), np.array(Nn), I
rg = np.random.default_rng(1); RAY = rg.normal(size=(40, 3)); RAY /= np.linalg.norm(RAY, axis=1, keepdims=True)
out = {k: [] for k in 'vnui'}; nodes = {}; vo = io = 0; tot = 0
for i, (fn, name, *_) in enumerate(KINDS):
    a = set(C.objects); kit6.tag(); kit6.CUR[1] = I4; fn(); new = [o for o in C.objects if o not in a]; bpy.context.view_layer.update(); parts = {}; AV, AF = [], []
    for o in new:
        m = o.data.materials[0].name.split('.')[0]
        if m in SKIP: continue
        v = np.array([W(o.matrix_world @ q.co, ORG[i]) for q in o.data.vertices]); f = [tuple(p.vertices) for p in o.data.polygons]; t = o['tag']; t += 'g' if m == 'glass' else ''
        c = v.mean(0); tri = [(q[0], q[j], q[j + 1]) for q in f for j in range(1, len(q) - 1)]; vol = sum(np.dot(v[x] - c, np.cross(v[y] - c, v[z] - c)) for x, y, z in tri); big = np.prod(np.sort(np.ptp(v, axis=0))[1:]) * .002  # 渲染时两面都画，进游戏只画正面：里外反了的翻过来，薄片两面都给
        f = f + [q[::-1] for q in f] if abs(vol) < big * .1 else [q[::-1] for q in f] if vol < 0 else f; parts.setdefault(t, {}).setdefault(m, []).append((v, f))
        if m != 'glass': k = len(AV); AV += [tuple(q) for q in v]; AF += [tuple(x + k for x in q) for q in f]
    bv = BVHTree.FromPolygons(AV, AF); tris = 0
    for t, ms in parts.items():
        P = []
        for m, L in ms.items():
            VV, NN, II = [], [], []; b = 0
            for v, f in L: x, y, z = corners(v, f); VV.append(x); NN.append(y); II += [q + b for q in z]; b += len(x)
            v, n = np.concatenate(VV), np.concatenate(NN); ao = []
            for p, q in zip(v, n):
                if m in ('glass', 'led') or t == 'v': ao.append(1.); continue
                d = RAY * np.sign(RAY @ q)[:, None] + q * .25; h = 0
                for e in d: r = bv.ray_cast(Vector(p + q * .004), Vector(e), .34); h += 0 if r[0] is None else 1 - (r[3] / .34) ** .7
                ao.append(1 - h / len(d))
            u = np.stack([np.full(len(v), (COL[m] + .5) / N), .06 + .88 * np.clip(np.array(ao) ** 1.15, 0, 1)], 1); P.append(dict(v=vo, n=len(v), i=io, c=len(II), mat=m, t=[[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]]))
            out['v'].append(v.astype('f4')); out['n'].append(n.astype('f4')); out['u'].append(u.astype('f4')); out['i'].append(np.array(II, 'u4')); vo += len(v); io += len(II); tris += len(II) // 3
        nodes[f'gear{i}{t}'] = P
    print(name, '面', tris, '部分', sorted(parts)); tot += tris
for k in 'vnui': np.concatenate(out[k]).tofile(os.path.join(B, f'{k}_g.bin'))
json.dump({'nodes': nodes}, open(os.path.join(B, 'mesh_g.json'), 'w')); print('一共', tot)
# 转轴：抓钳三个爪子的根和各自的轴；焊割枪的火口和朝向
ax = [(a // 120, W(T(-1.24) @ R(a, 'X') @ Vector((-.02, 0, .22)), ORG[1]), (R(a, 'X') @ Vector((0, 1, 0)))) for a in (90, 210, 330)]
print('FINGER', [[[round(x, 4) for x in p], [round(d.x, 4), round(d.z, 4), round(-d.y, 4)]] for _, p, d in ax]); e = W(D @ Vector((0, 0, 0)), ORG[2]); d = D.to_3x3() @ Vector((-1, 0, 0)); d.normalize(); print('TIP2', [round(x, 4) for x in e], [round(d.x, 4), round(d.z, 4), round(-d.y, 4)]); print('TRIG3', [round(x, 4) for x in W((-.02, 0, -.36), ORG[3])], 'NOZ3', [round(x, 4) for x in W((-1.335, 0, 0), ORG[3])], 'OIL5', round(W((-.625, 0, 0), ORG[5])[0], 4), round(W((-.04, 0, 0), ORG[5])[0], 4), '缩放', S_)
# 色卡贴图
def png(name, px, w, h, srgb):
    im = bpy.data.images.new(name, w, h, alpha=False); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; im.pixels = np.concatenate([px[::-1], np.ones((h, w, 1))], 2).astype('f4').ravel(); im.file_format = 'WEBP'
    for t in ('_s', '_m', ''): im.filepath_raw = os.path.join(AS, f'g_{name}{t}.webp'); im.save(quality=100)
K = 4; base = np.zeros((32, N * K, 3)); orm = np.zeros((32, N * K, 3)); orm[..., 0] = (np.arange(32) / 31)[:, None]
for i, (_, c, ro, me) in enumerate(PAL): base[:, i * K:(i + 1) * K] = [int(c[j:j + 2], 16) / 255 for j in (1, 3, 5)]; orm[:, i * K:(i + 1) * K, 1] = ro; orm[:, i * K:(i + 1) * K, 2] = me
png('base', base, N * K, 32, True); png('orm', orm, N * K, 32, False); png('nrm', np.full((4, 4, 3), (.5, .5, 1.)), 4, 4, False)
