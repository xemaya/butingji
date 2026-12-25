"""blender -b --factory-startup --python build8.py -- e|m|c [分辨率]
e 缸体、缸盖、排气管；m 会动的零件、小零件和四件工具；c 车头。每张图集一个进程：建模、展开、烘焙、转 WebP。分辨率写 0 只出网格"""
import os, sys; sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
import time; t0 = time.time()
from common import *; import bake, textures, mats, mats8, engine, car, pose, hand
from bake import *
a = sys.argv[sys.argv.index('--') + 1:]; ST = a[0]; RES = int(a[1]) if len(a) > 1 else 2048; OUT = os.path.join(HERE, '..', 'build', 'v8'); os.makedirs(OUT, exist_ok=True); DST = os.path.join(ROOT, 'assets', 'v8'); os.makedirs(DST, exist_ok=True)
MOV = 'crank piston rod damper pump alt spr tpul link clamp tens flange cap filler chainc lead spring lever nut shard rag'.split()
ATL = {'e': ['block', 'head', 'exh'], 'm': MOV + hand.NODES, 'c': ['car']}; bake.WHERE = {n: k for k, v in ATL.items() for n in v}; bake.WHERE.update(fin='-', belt='-')
FIX = ['block', 'exh', 'car', 'fin']
bake.GROUPS = [(['block'], ['block', 'exh', 'car'], .75), (['exh'], ['exh', 'block', 'head'], .45), (['head'], ['head'], .45), (['car'], ['car', 'fin', 'block'], 1.0), (['crank'], ['crank', 'block'], .40), (['damper'], ['damper'], .20), (['spr'], ['spr'], .12), (['tl'], ['tl', 'tll'], .25), (['tll'], ['tll'], .05)] + [([n], [n], d) for n, d in (('piston', .30), ('rod', .25), ('pump', .15), ('alt', .12), ('tpul', .1), ('link', .05), ('clamp', .1), ('tens', .1), ('flange', .12), ('cap', .1), ('filler', .15), ('chainc', .15), ('lead', .12), ('spring', .05), ('lever', .1), ('nut', .15), ('shard', .15), ('rag', .15), ('sk', .25), ('gl', .25), ('wa', .25))]
sc = reset(); M = {**mats.build(), **mats8.build8()}; R = Reg(); engine.add(R); car.add(R); pose.belt(R)
if ST == 'm': hand.add(R)
N = pose.rig(); N.update({n: [T(0, 0, 60 + 5 * i)] for i, n in enumerate(hand.NODES)}); N['shard'] = [T(0, 30, 0)]; N['rag'] = [T(0, 33, 0)]
ANG, MARG = float(os.environ.get('ANG', 62)), float(os.environ.get('MARG', .0010)); V8 = json.load(open(os.path.join(HERE, 'cams.json'))); VIEW = np.array([[c['m'][8], c['m'][9], c['m'][10]] for c in V8.values()])

class Bake8(bake.Bake):
    def __init__(s, sc, R, M, atlas):
        s.sc, s.R, s.M, s.at = sc, R, M, atlas; s.col = bpy.data.collections.new('bake'); sc.collection.children.link(s.col); by = {}
        for p in R.parts: by.setdefault(p['stack'], []).append(p)
        for L in by.values(): L[len(L) // 2]['rep'] = True
        s.obj = []; need = {n for g in bake.GROUPS if any(bake.WHERE.get(k) == atlas for k in g[0]) for n in (*g[0], *g[1])}
        for p in R.parts:
            if p['node'] not in need: continue
            me = p['me'] = to_mesh(p['node'], p['geo'], M[p['mat']], 34)
            for wi, a in enumerate(N[p['node']]):
                if wi and p['node'] in ('head', 'link'): continue
                for ti, b in enumerate(p['tfs']):
                    o = ob(p['node'], me, s.col, a @ b); o['node'] = p['node']; s.obj.append(o)
                    if wi == 0 and ti == 0: p['ob'] = o
        s.R.parts = [p for p in R.parts if 'me' in p]; s.unwrap(atlas)
    def unwrap(s, atlas):
        L = s.reps(atlas); t = time.time(); tot = 0; hid = 0
        for p in L:
            me = p['me']; me.uv_layers.active = me.uv_layers['at']
            if p['geo'].uv is None: pick([p['ob']]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=radians(ANG), island_margin=.001, rotate_method='AXIS_ALIGNED'); bpy.ops.object.mode_set(mode='OBJECT')
            a3, a2 = area(me, p['ob'].matrix_world, me.uv_layers['at'])
            if p['node'] in ('block', 'exh', 'car') and len(p['tfs']) == 1:  # 哪个机位都看不到的面少给点像素
                a = getuv(me); fl = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', fl); fl = fl.reshape(-1, 3) @ np.array(p['ob'].matrix_world)[:3, :3].T; lt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt); b = np.repeat((fl @ VIEW.T).max(1) < -.22, lt); a[b] = a[b] * .22 + np.array([3. + (np.ptp(a[:, 0]) if len(a) else 0), 0]); setuv(me, a); hid += b.mean()
            k = sqrt(a3 / max(a2, 1e-9)) * p['d']; setuv(me, getuv(me) * k * .05); p['k'] = .05 * p['d']; tot += a3 * p['d'] ** 2
        pick([p['ob'] for p in L]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=MARG, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
        q = max(L, key=lambda p: len(p['me'].loops)); a3, a2 = area(q['me'], q['ob'].matrix_world, q['me'].uv_layers['at']); print(f'  unwrap {atlas}: {len(L)} 件, 每单位 {sqrt(a2 / a3) / q["d"] * 2048:.0f} 像素, 占用 {a2 / a3 / q["d"] ** 2 * tot * 100:.0f}%, {time.time() - t:.1f}s', flush=True)
    def run(s, out, res):
        """三道：底色、(遮蔽,粗糙,金属)、法线。不用 Blender 自带的补边：它一件一件补，后烤的会盖住旁边先烤好的。这里先填一个不可能的数，烤完再统一把空处补满"""
        sc = s.sc; b = sc.render.bake; b.margin = 0; b.use_clear = False; b.use_selected_to_active = False; at = s.at; L0 = s.reps(at); MS = list({m.name: m for m in s.M.values()}.values())  # 有的材质登记了两个名字，只算一份
        for m in MS: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'TGT'; m.node_tree.nodes.active = n
        for ps in ('base', 'orm', 'nrm'):
            t = time.time(); sc.cycles.samples = {'base': 5, 'orm': 5, 'nrm': 4}[ps]; I = bpy.data.images.new(f'{at}_{ps}', res, res, float_buffer=True, is_data=True); I.pixels.foreach_set(np.full(res * res * 4, -9, np.float32))
            for m in MS: nt = m.node_tree; nt.links.new(nt.nodes[{'base': 'EC', 'orm': 'EO', 'nrm': 'BSDF'}[ps]].outputs[0], nt.nodes['OUT'].inputs[0]); nt.nodes['TGT'].image = I
            for nodes, vis, dist in bake.GROUPS:
                L = s.reps(at, nodes)
                if not L: continue
                for o in s.obj: o.hide_render = o['node'] not in vis
                if ps == 'orm':
                    for m in MS:
                        for n in m.node_tree.nodes:
                            if n.type == 'AMBIENT_OCCLUSION' and n.samples == 24: n.inputs['Distance'].default_value = dist
                pick([p['ob'] for p in L]); bpy.ops.object.bake(type='NORMAL' if ps == 'nrm' else 'EMIT', use_clear=False, margin=0)
            px = np.empty(res * res * 4, np.float32); I.pixels.foreach_get(px); px = px.reshape(res, res, 4)[..., :3]; ok = px[..., 0] > -1; bpy.data.images.remove(I); np.save(f'{out}/{at}_{ps}.npy', fill(px, ok).astype(np.float16)); print(f'  bake {ps} {time.time() - t:.0f}s 画到 {ok.mean() * 100:.0f}%', flush=True)
def fill(a, ok):
    """空处用周围画到的颜色补满，缩小以后零件边上也不会发黑"""
    w = ok.astype(np.float32); c = np.where(ok[..., None], a, 0); st = [(c, w)]
    while c.shape[0] > 1: q = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]); W = q(w); c = q(c * w[..., None]) / np.maximum(W, 1e-6)[..., None]; w = np.minimum(W, 1); st.append((c, w))
    o = st[-1][0]
    for c, w in st[-2::-1]: o = np.repeat(np.repeat(o, 2, 0), 2, 1); o = c * w[..., None] + o * (1 - w[..., None])
    return o
B = Bake8(sc, R, M, ST); B.mesh(OUT)
def fitto(a, n):
    """按面积平均缩到 n×n"""
    while a.shape[0] >= n * 2: a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    if a.shape[0] == n: return a
    m = a.shape[0]; e = np.linspace(0, m, n + 1); W = np.maximum(0, np.minimum(e[1:, None], np.arange(m) + 1) - np.maximum(e[:-1, None], np.arange(m))).astype(np.float32); W /= W.sum(1, keepdims=True); return np.einsum('ik,jl,klc->ijc', W, W, a, optimize=True)
def convert8():
    """四档：_x 4096 只给电脑凑近看，不带后缀是 2048，_m 给手机，_s 512 先上场"""
    SZ = {'e': dict(_m=1536), 'c': dict(_m=1024), 'm': dict(_m=1024)}[ST]
    for ps, q in (('base', 82), ('orm', 78), ('nrm', 86)):
        a = np.load(f'{OUT}/{ST}_{ps}.npy').astype(np.float32); tot = []
        for tag, n, k in (('_x', 4096, q - 8), ('', 2048, q - 2), ('_m', SZ['_m'] if ps != 'orm' else 1024, q), ('_s', 512, q - 8)):
            if tag == '_x' and (ps == 'orm' or ST == 'c'): continue
            b = fitto(a, n)
            if ps == 'base': b = np.where(b <= .0031308, b * 12.92, 1.055 * np.maximum(b, 1e-6) ** (1 / 2.4) - .055)
            elif ps == 'nrm': v = b * 2 - 1; b = v / np.maximum(1e-6, np.linalg.norm(v, axis=2))[..., None] * .5 + .5
            tot.append(f'{tag or "2k"} {textures.save(b, f"{DST}/{ST}_{ps}{tag}.webp", k) / 1e6:.2f}')
        print(' ', ST, ps, ' '.join(tot), 'MB', flush=True)
if RES > 1: B.run(OUT, RES)
if RES: convert8()
print(f'{ST} {time.time() - t0:.0f}s')
