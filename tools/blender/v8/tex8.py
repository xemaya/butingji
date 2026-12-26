"""把烤好的 .npy 转成游戏用的 WebP。build8.py 烤完会自己调；只想重新导出，不重烤：blender -b --factory-startup --python tex8.py -- e m c"""
import os, sys, json, numpy as np; sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')]
import textures
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'build', 'v8'); DST = os.path.join(HERE, '..', '..', '..', 'assets', 'v8')
def fill(a, ok):
    """空处用周围画到的颜色补满，缩小以后零件边上也不会发黑"""
    w = ok.astype(np.float32); c = np.where(ok[..., None], a, 0); st = [(c, w)]
    while c.shape[0] > 1: q = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]); W = q(w); c = q(c * w[..., None]) / np.maximum(W, 1e-6)[..., None]; w = np.minimum(W, 1); st.append((c, w))
    o = st[-1][0]
    for c, w in st[-2::-1]: o = np.repeat(np.repeat(o, 2, 0), 2, 1); o = c * w[..., None] + o * (1 - w[..., None])
    return o
def dead(ST, S):
    """圆心那些面积为零的三角形也占着贴图，烤出来是乱值，缩小后会混进旁边。找出来当空处补"""
    M = json.load(open(f'{OUT}/mesh_{ST}.json')); v = np.fromfile(f'{OUT}/v_{ST}.bin', np.float32).reshape(-1, 3); u = np.fromfile(f'{OUT}/u_{ST}.bin', np.float32).reshape(-1, 2).astype(np.float64); ix = np.fromfile(f'{OUT}/i_{ST}.bin', np.uint32); u[:, 1] = 1 - u[:, 1]; o = np.zeros((S, S), bool); n = 0
    for q in {q['i']: q for L in M['nodes'].values() for q in L}.values():
        F = ix[q['i']:q['i'] + q['c']].reshape(-1, 3) + q['v']; P = v[F]; T = u[F] * S; a3 = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); a2 = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 1, 1] - T[:, 0, 1]) * (T[:, 2, 0] - T[:, 0, 0])
        for t, s2 in zip(T[(a3 < 1e-8) & (abs(a2) > .2)], a2[(a3 < 1e-8) & (abs(a2) > .2)]):
            x0, y0 = np.maximum(0, np.floor(t.min(0))).astype(int); x1, y1 = np.minimum(S, np.ceil(t.max(0)) + 1).astype(int); X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); k = np.ones(X.shape, bool)
            for i in range(3): p, r = t[i], t[(i + 1) % 3]; e = ((r[0] - p[0]) * (Y - p[1]) - (r[1] - p[1]) * (X - p[0])) * np.sign(s2); k &= e >= -.5 * np.hypot(*(r - p)) * (np.hypot(*(r - p)) < 1e-6) - 1e-9
            o[y0:y1, x0:x1] |= k; n += 1
    print(f'  {ST} 补掉 {n} 个空三角形，{o.sum()} 个像素', flush=True); return o
def fitto(a, n):
    """按面积平均缩到 n×n"""
    while a.shape[0] >= n * 2: a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    if a.shape[0] == n: return a
    m = a.shape[0]; e = np.linspace(0, m, n + 1); W = np.maximum(0, np.minimum(e[1:, None], np.arange(m) + 1) - np.maximum(e[:-1, None], np.arange(m))).astype(np.float32); W /= W.sum(1, keepdims=True); return np.einsum('ik,jl,klc->ijc', W, W, a, optimize=True)
def convert8(ST):
    """四档：_x 4096 只给电脑凑近看，不带后缀是 2048，_m 给手机，_s 512 先上场"""
    SZ = {'e': dict(_m=1536), 'c': dict(_m=1024), 'm': dict(_m=1024)}[ST]
    for ps, q in (('base', 82), ('orm', 78), ('nrm', 86)):
        a = np.load(f'{OUT}/{ST}_{ps}.npy').astype(np.float32); D = dead(ST, a.shape[0]) if ps == 'base' else D; a = fill(a, ~D); tot = []
        for tag, n, k in (('_x', 4096, q - 8), ('', 2048, q - 2), ('_m', SZ['_m'] if ps != 'orm' else 1024, q), ('_s', 512, q - 8)):
            if tag == '_x' and (ps == 'orm' or ST == 'c'): continue
            b = fitto(a, n)
            if ps == 'base': b = np.where(b <= .0031308, b * 12.92, 1.055 * np.maximum(b, 1e-6) ** (1 / 2.4) - .055)
            elif ps == 'nrm': v = b * 2 - 1; b = v / np.maximum(1e-6, np.linalg.norm(v, axis=2))[..., None] * .5 + .5
            tot.append(f'{tag or "2k"} {textures.save(b, f"{DST}/{ST}_{ps}{tag}.webp", k) / 1e6:.2f}')
        print(' ', ST, ps, ' '.join(tot), 'MB', flush=True)
if __name__ == '__main__' and '--' in sys.argv and os.path.basename(__file__) in ' '.join(sys.argv):
    for k in sys.argv[sys.argv.index('--') + 1:]: convert8(k)
