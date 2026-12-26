# 火箭模型：Blender -b --factory-startup -P tools/blender/rocket/build.py -- [bake|geo|look 名字...]
#   不带参数：建模、装箱、导出、烘焙全做，再做一遍手机档。geo 只重导几何；bake 通道… 只重烘；look 渲几张素模看造型
#   只做手机档：前面加 ROCKET_LOD=.36 ROCKET_RES=2048，结果在 assets/rocket/m
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import time, json, zlib, base64, tempfile
from bay import *
from mathutils import Matrix, Vector
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; OUT = os.environ.get('ROCKET_OUT') or os.path.join(ROOT, 'assets/rocket/m' if LOD < 1 else 'assets/rocket'); TMP = os.environ.get('ROCKET_TMP') or tempfile.gettempdir(); N_ = 4096; T0 = time.time()
def log(*a): print('##', round(time.time() - T0, 1), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); build(); tri = lambda p: sum(len(f) - 2 for f in p.f); log('零件', len(STAT), '节点', len(NODES), '三角形', sum(tri(p) for _, p in STAT) + sum(tri(d['piece']) for d in NODES.values()))
if ARG[:1] == ['look']:  # 看造型：低采样，每个角度一张
    import rlook as K; K.STATE.update(ice=(0, 0, 0)); sc = K.gpu(); K.objects(skip=('patch0', 'patch1', 'patch2')); K.stage(); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.012, .018, .028, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.
    sc.cycles.samples = int(os.environ.get('SPP', 24)); sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.render.resolution_x, sc.render.resolution_y = [int(v) for v in os.environ.get('RES', '1528x706').split('x')]
    V_ = dict(all=((.36, .62, 7.7 * 1.0), (-.2, 0, 0)), title=((8.2, 3.3, 4.0), (-1.2, 0, 0)), pump=((-1.1, .9, 3.0), (-1.35, .82, 0)), pump1=((-1.1, -.7, 3.0), (-1.35, -.86, 0)), throat=((1.5, .15, 2.4), (1.47, -.03, .2)), jet=((-.45, .2, 2.4), (-.5, .05, .4)), valve=((-2.5, .95, 2.4), (-2.6, .86, 0)), cool=((.25, .95, 2.3), (.10, .86, 0)), gas=((-3.1, .1, 2.4), (-3.25, 0, 0)), low=((.7, -.75, 2.6), (.5, -.85, 0)), lip=((2.9, -.6, 2.6), (2.8, -.7, 0)), tank=((-4.6, .2, 4.2), (-5.0, 0, -.4)), wall=((-.2, .3, 3.4), (-.4, .3, -1)), k=((2.1, .9, 2.3), (1.95, .8, 0)))
    for n in ARG[1:] or V_: p, t = V_[n]; K.camera(p, t); sc.render.filepath = f'{TMP}/look_{n}.png'; bpy.ops.render.render(write_still=True); log('看', n)
    sys.exit()
# ---------- 合并成大网格 ----------
MATS = sorted({m for _, p in STAT for m in p.mat} | {m for d in NODES.values() for m in d['piece'].mat}); MI = {m: i for i, m in enumerate(MATS)}; HIDE = ('patch0', 'patch1', 'patch2')  # 补板平时不在，烘别的零件时不能挡光
def origin(n): d = NODES[n]; o = np.array(d['pos']); return o + origin(d['parent']) if d['parent'] else o
def gather():
    items = [(k, p, None) for k, p in STAT] + [(d['den'], d['piece'], n) for n, d in NODES.items()]; V, F, U, I, K, M, O, R_ = [], [], [], [], [], [], [], []; vo = io = 0; names = [None] + list(NODES)
    for k, p, n in items:
        a = np.array(p.v, float) + (origin(n) if n else 0); V.append(a); F += [[i + vo for i in f] for f in p.f]; U += p.uv; I += [i + io for i in p.isl]; R_ += [i in p.rad for i in p.isl]; K += [k] * len(p.f); M += [MI[m] for m in p.mat]; O += [names.index(n)] * len(p.f); vo += len(a); io += max(p.isl) + 1
    return np.concatenate(V), F, U, np.array(I), np.array(K), np.array(M), np.array(O), names, np.array(R_)
V, F, U, I, K, M, O, names, RD = gather(); FL = np.array([len(f) for f in F]); FS = np.concatenate([[0], np.cumsum(FL)[:-1]]); FI = np.concatenate([np.array(f) for f in F]); UV = np.concatenate([np.array(u, float) for u in U])

# ---------- 装箱：每个岛按用途给密度，横放，从高到低一排排码 ----------
DEN = [.10, .30, .42, .60, .85, 1.15, 1.6]; LOW = dict(hullo=0, hullb=0, hullk=0, tanko=0, cutf=0, foam=0, tanki=1, felt=1, rib=2, baffle=1, band=3)
def pack():
    nz = np.zeros(len(F)); ar = np.zeros(len(F))
    for i, f in enumerate(F):
        p = V[f]; n = np.zeros(3)
        for j in range(1, len(f) - 1): n += np.cross(p[j] - p[0], p[j + 1] - p[0])
        l = np.linalg.norm(n); ar[i] = l / 2; nz[i] = n[2] / 2
    ni = I.max() + 1; A = np.bincount(I, ar, ni); Z = np.bincount(I, nz, ni) / np.maximum(A, 1e-12); first = np.full(ni, -1); first[I[::-1]] = np.arange(len(F))[::-1]; cl = np.zeros(ni, int)
    for i in range(ni):
        f = first[i]; m = MATS[M[f]]; c = min(int(K[f]), LOW.get(m, 9)); cl[i] = c if c == 0 or m in ('tube', 'tubein') else max(0, c - 3) if Z[i] < -.35 else max(0, c - 1) if Z[i] < -.05 else c  # 朝后的面镜头看不到，贴图少给
    li = np.repeat(I, FL); lo = np.full((ni, 2), 1e9); hi = np.full((ni, 2), -1e9); np.minimum.at(lo, li, UV); np.maximum.at(hi, li, UV); sz = (hi - lo) * np.array(DEN)[cl][:, None]; rot = sz[:, 1] > sz[:, 0]; w = np.where(rot, sz[:, 1], sz[:, 0]); h = np.where(rot, sz[:, 0], sz[:, 1]); od = np.lexsort((-w, -np.round(h, 3)))
    if 'share' in ARG:
        px = w * h; t = {}
        for i in range(ni): q = (int(K[first[i]]), MATS[M[first[i]]], int(cl[i])); t[q] = t.get(q, 0) + px[i]
        for q, v in sorted(t.items(), key=lambda e: -e[1])[:28]: log(q, round(v / px.sum() * 100, 1))
    def fit(D, pad=3):
        X = np.zeros(ni); Y = np.zeros(ni); W_ = np.ceil(w * D) + pad * 2; H_ = np.ceil(h * D) + pad * 2; shelves = []; y = 0
        if W_.max() > N_: return None
        for i in od:
            for s in shelves:
                if s[1] + W_[i] <= N_ and H_[i] <= s[2]: X[i], Y[i] = s[1], s[0]; s[1] += W_[i]; break
            else:
                if y + H_[i] > N_: return None
                shelves.append([y, W_[i], H_[i]]); X[i], Y[i] = 0, y; y += H_[i]
            if len(shelves) > 40 and shelves[0][1] > N_ - 12: shelves.pop(0)
        return X + pad, Y + pad
    a, b = 40, 900
    while b - a > 2: c = (a + b) / 2; a, b = (c, b) if fit(c) else (a, c)
    X, Y = fit(a); d = np.array(DEN)[cl][li] * a; q = (UV - lo[li]) * d[:, None]; r = rot[li]; out = np.where(r[:, None], q[:, ::-1], q) + np.stack([X[li], Y[li]], 1); log('图集密度', round(a), '像素/单位，岛', ni, '占用', round(float((w * h).sum() * a * a / N_ ** 2), 2)); return out / N_, cl, rot, a
def mesh_of(sel, name, uv):
    idx = np.nonzero(sel)[0]; loops = np.concatenate([np.arange(FS[i], FS[i] + FL[i]) for i in idx]); vs, inv = np.unique(FI[loops], return_inverse=True); m = bpy.data.meshes.new(name); m.vertices.add(len(vs)); m.vertices.foreach_set('co', V[vs].astype(np.float32).ravel()); m.loops.add(len(loops)); m.loops.foreach_set('vertex_index', inv.astype(np.int32)); m.polygons.add(len(idx)); m.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(FL[idx])[:-1]]).astype(np.int32)); m.polygons.foreach_set('use_smooth', np.ones(len(idx), bool))
    l = m.uv_layers.new(name='atlas'); l.data.foreach_set('uv', uv[loops].astype(np.float32).ravel()); m.update(calc_edges=True); m.set_sharp_from_angle(angle=math.radians(38)); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o, idx

# ---------- 烘焙：八张灰度图，运行时合成两张 ----------
# 舱灯、遮蔽、磨损、主光；三段壁各自发红时照出来的光、火焰的光。壁发红在这里就让那一段壁真的发光，泵和管子的影子、层层反弹都在里面
sc = bpy.context.scene; ALB = dict(tube=.30, tubein=.22, blanket=.55, skin=.22, rib=.28, hullo=.70, dome=.60, copper=.45, cutf=.40, tanki=.22, felt=.45, black=.03, rubber=.03, cabk=.03, dark=.05, lampw=.8)
def zone(x, k): e = lambda a, b: np.clip((x - a) / (b - a), 0, 1); s = lambda t: t * t * (3 - 2 * t); a, b = s(e(.45, 1.30)), s(e(1.55, 2.15)); return [1 - a, a * (1 - b), a * b][k]
def bake(uv, res, only=None):
    import rlook as Q; from rlook import Nd; Q.gpu(); c = sc.cycles; c.use_adaptive_sampling = False; c.max_bounces = 5; c.diffuse_bounces = 4; c.glossy_bounces = 1; c.sample_clamp_indirect = 4; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .50; c.film_exposure = 1
    hid = np.isin(O, [names.index(n) for n in HIDE]); obs = [mesh_of(~hid, 'main', uv), mesh_of(hid, 'patch', uv)]; mats = {}; redk = [0]
    def gray(name, a, wall):
        m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF'); q = Nd(t); b.inputs['Base Color'].default_value = (a, a, a, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; im = t.nodes.new('ShaderNodeTexImage'); em = None
        if wall: x = q.n('SeparateXYZ', {'Vector': q.n('NewGeometry').outputs['Position']}).outputs[0]; k0 = q.n('Value'); k1 = q.n('Value'); k2 = q.n('Value'); s0, s1 = q.rng(x, .45, 1.30), q.rng(x, 1.55, 2.15); inv = lambda v: q.ma('SUBTRACT', 1., v); f = q.ma('ADD', q.mul(inv(s0), k0.outputs[0]), q.ma('ADD', q.mul(s0, inv(s1), k1.outputs[0]), q.mul(s0, s1, k2.outputs[0]))); b.inputs['Emission Color'].default_value = (1, 1, 1, 1); q.set(b.inputs['Emission Strength'], f); em = (k0, k1, k2)
        return m, im, em
    for n in MATS: mats[n] = gray(n, ALB.get(n, .35), n in ('tube', 'tubein'))
    we = bpy.data.materials.new('w'); we.use_nodes = True; w = we.node_tree; w.nodes.clear(); ou = w.nodes.new('ShaderNodeOutputMaterial'); em = w.nodes.new('ShaderNodeEmission'); im2 = w.nodes.new('ShaderNodeTexImage'); w.links.new(em.outputs[0], ou.inputs[0])
    a, b = w.nodes.new('ShaderNodeAmbientOcclusion'), w.nodes.new('ShaderNodeAmbientOcclusion'); a.inside = True; a.samples = b.samples = 12; a.inputs['Distance'].default_value = .020; b.inputs['Distance'].default_value = .040; m = w.nodes.new('ShaderNodeMath'); m.operation = 'SUBTRACT'; w.links.new(b.outputs['AO'], m.inputs[0]); w.links.new(a.outputs['AO'], m.inputs[1]); m2 = w.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY_ADD'; m2.inputs[1].default_value = .5; m2.inputs[2].default_value = .5; w.links.new(m.outputs[0], m2.inputs[0]); w.links.new(m2.outputs[0], em.inputs['Color'])
    g = {'lamp': [Q.light('POINT', tuple(np.array(p) * [1, .93, .93]), 34, .05) for p in LAMPS], 'key': [Q.light('AREA', (-5, 7, 9), 1700, 4, to=(-.5, 0, 0)), Q.light('AREA', (7, 4, -7), 700, 3, to=(1, 0, 0)), Q.light('AREA', (-.5, .5, 12), 620, 9, to=(-.5, 0, 0)), Q.light('AREA', (-.5, 5.5, 6.5), 620, 3, to=(-.5, 0, 0)), Q.light('AREA', (-.5, -5., 6.5), 200, 3, to=(-.5, 0, 0))], 'fire': [Q.light('POINT', (x, 0, 0), e, r) for x, e, r in ((.1, 46, .22), (.9, 46, .18), (1.45, 40, .12), (2.2, 80, .25), (3.1, 110, .35), (4.2, 150, .5))]}
    bk = sc.render.bake; bk.margin = 6 if res > 2048 else 3; bk.margin_type = 'EXTEND'; info = {}; q_ = float(os.environ.get('ROCKET_SPP', 1)) * (1 if res > 2048 or LOD < 1 else .125)
    for ch, typ, smp in (('ao', 'AO', 128), ('wear', 'EMIT', 40), ('lamp', 'DIFFUSE', 256), ('key', 'DIFFUSE', 192), ('red0', 'DIFFUSE', 224), ('red1', 'DIFFUSE', 224), ('red2', 'DIFFUSE', 224), ('fire', 'DIFFUSE', 224)):
        if only and ch not in only: continue
        img = bpy.data.images.new(ch, res, res, alpha=False, float_buffer=True, is_data=True); im2.image = img; w.nodes.active = im2; sc.cycles.samples = max(4, int(smp * q_))
        for n, (m, im, e) in mats.items():
            im.image = img; m.node_tree.nodes.active = im
            for i in range(3 if e else 0): e[i].outputs[0].default_value = 1. if ch == f'red{i}' else 0.
        for k, L_ in g.items():
            for o in L_: o.hide_render = k != ch
        for o, idx in obs:
            o.data.materials.clear()
            if typ == 'EMIT': o.data.materials.append(we); o.data.polygons.foreach_set('material_index', np.zeros(len(idx), np.int32))
            else: [o.data.materials.append(mats[n][0]) for n in MATS]; o.data.polygons.foreach_set('material_index', M[idx].astype(np.int32))
            o.data.update()
        for i, (o, _) in enumerate(obs):  # 烘主体时把补板整个拿走；只关渲染，它的影子还会留在壁上
            cl_ = bpy.context.collection; [cl_.objects.unlink(obs[1][0]) if i == 0 and obs[1][0].name in cl_.objects else cl_.objects.link(obs[1][0]) if i and obs[1][0].name not in cl_.objects else 0]; bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type=typ, use_clear=i == 0, **({'pass_filter': {'DIRECT', 'INDIRECT'}} if typ == 'DIFFUSE' else {}))
        p = np.empty(res * res * 4, np.float32); img.pixels.foreach_get(p); p = p.reshape(-1, 4)[:, :3].mean(1); mx = 1.0
        if typ == 'DIFFUSE': mx = float(np.percentile(p[p > 0], 99.7)) * 1.1; p = np.sqrt(np.clip(p / mx, 0, 1))
        info[ch] = round(mx, 4); save(p, res, f'{ch}.webp', dict(wear=58, ao=74).get(ch, 78)); bpy.data.images.remove(img); log('烘', ch, '最亮', round(mx, 3))
    f = os.path.join(OUT, 'light.json'); old = json.load(open(f)) if os.path.exists(f) else {}; old.update(info); json.dump(old, open(f, 'w'))
def save(p, r, name, q): i = bpy.data.images.new('s', r, r, alpha=False, is_data=True); x = np.ones((r * r, 4), np.float32); x[:, :3] = p[:, None]; i.pixels.foreach_set(x.ravel()); os.makedirs(OUT, exist_ok=True); s = sc.render.image_settings; s.file_format = 'WEBP'; s.color_mode = 'RGB'; s.quality = q; sc.view_settings.view_transform = 'Raw'; i.save_render(os.path.join(OUT, name), scene=sc); bpy.data.images.remove(i)

# ---------- 导出几何：量化、按首次使用排序、差分、拆字节，再压缩 ----------
def zig(a): a = a.astype(np.int64); return np.where(a >= 0, a * 2, -a * 2 - 1)
def planes(a, n): return b''.join(((a >> (8 * i)) & 255).astype(np.uint8).tobytes() for i in range(n))
sg1 = lambda v: np.where(v >= 0, 1, -1)
def octn(nr): d = nr / np.maximum(1e-9, np.abs(nr).sum(1, keepdims=True)); x, y = d[:, 0], d[:, 1]; x, y = np.where(d[:, 2] < 0, (1 - np.abs(y)) * sg1(x), x), np.where(d[:, 2] < 0, (1 - np.abs(x)) * sg1(y), y); return np.round(np.stack([x, y], 1) * 1023).astype(np.int64)
def index(tr, Q): u, inv = np.unique(Q[tr], axis=0, return_inverse=True); inv = inv.ravel(); _, fst = np.unique(inv, return_index=True); od = np.argsort(fst); rk = np.empty(len(u), np.int64); rk[od] = np.arange(len(u)); ix = rk[inv]; hw = np.maximum.accumulate(np.concatenate([[-1], ix]))[:-1] + 1; return u[od], hw - ix
def geo(uv, cl, rot, dens):
    STEP = 1 / 3000; o, idx = mesh_of(np.ones(len(F), bool), 'geo', uv); m = o.data; m.calc_loop_triangles(); nt = len(m.loop_triangles); T = np.empty(nt * 3, np.int32); m.loop_triangles.foreach_get('loops', T); TP_ = np.empty(nt, np.int32); m.loop_triangles.foreach_get('polygon_index', TP_); nl = len(m.loops); vi = np.empty(nl, np.int32); m.loops.foreach_get('vertex_index', vi); co = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]; nr = np.empty(nl * 3, np.float32); m.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); pl = np.repeat(np.arange(len(F)), FL)
    ob = O[pl]; org = np.array([origin(n) if n else np.zeros(3) for n in names]); P_ = np.round((co - org[ob]) / STEP).astype(np.int64); assert np.abs(P_).max() < 32767, '坐标超出量化范围'; N8 = octn(nr); UQ = np.round(uv * 65535).astype(np.int64); isl = I[pl]; GR = grain(V, FS, FL, FI, UV, RD); _, gi = np.unique(np.stack([FI, isl], 1), axis=0, return_inverse=True); gi = gi.ravel(); GR = np.stack([np.bincount(gi, GR[:, i]) for i in range(3)], 1)[gi]
    qx, qy = N8[:, 0] / 1023, N8[:, 1] / 1023; qz = 1 - np.abs(qx) - np.abs(qy); nx, ny = np.where(qz < 0, (1 - np.abs(qy)) * sg1(qx), qx), np.where(qz < 0, (1 - np.abs(qx)) * sg1(qy), qy); nn = np.stack([nx, ny, qz], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); ax = np.where((np.abs(nn[:, 2]) < .9137)[:, None], [[0., 0, 1]], [[1., 0, 0]]); t1 = np.cross(ax, nn); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(nn, t1); GA = (np.round(np.arctan2((GR * t2).sum(1), (GR * t1).sum(1)) / TAU * 128).astype(np.int64) % 128) | (RD[pl].astype(np.int64) << 7)
    KQ = np.stack([K[pl], M[pl], cl[isl] | rot[isl].astype(int) << 3, GA], 1); Q = np.concatenate([P_, N8, UQ, KQ], 1); out = dict(step=STEP, dens=[round(dens * x / N_, 5) for x in DEN], mats=MATS, decals=DECALS, lamps=LAMPS, meshes=[]); vb, ib = [], []
    for k, n in enumerate(names): u, d = index(T.reshape(-1, 3)[O[TP_] == k].ravel(), Q); ib.append(d); vb.append(u); e = NODES.get(n); out['meshes'].append(dict(n=n or '', p=e['pos'] if e else [0, 0, 0], parent=e['parent'] if e else None, v=len(u), i=len(d)))
    # 冰：每个顶点多带两样，从哪儿长出来、冰结到多厚才开始长
    from ice import ice; ic = []; iq = []
    for k in range(3): P, Nn, Fi, R, B = ice(k); q = np.concatenate([np.round(P / STEP), octn(Nn), np.round(R / STEP), np.round(B * 255)[:, None]], 1).astype(np.int64); u, d = index(Fi.ravel(), q); ic.append(dict(v=len(u), i=len(d))); iq.append((u, d))
    vb = np.concatenate(vb); ib = np.concatenate(ib); iv = np.concatenate([u for u, _ in iq]); ii = np.concatenate([d for _, d in iq]); df = lambda a: np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), np.int64)); dl, di = df(vb), df(iv); raw = b''.join([planes(zig(dl[:, i]), 3 if i < 7 else 1) for i in range(11)]) + planes(ib, 3) + b''.join(planes(zig(di[:, i]), 2) for i in range(9)) + planes(ii, 2)
    out.update(nv=len(vb), ni=len(ib), ice=ic, data=base64.b64encode(zlib.compress(raw, 9)).decode()); f = os.path.join(OUT, 'engine.json'); json.dump(out, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); bpy.data.objects.remove(o); log('几何', len(vb), '顶点', len(ib) // 3, '三角形，冰', len(ii) // 3, round(os.path.getsize(f) / 1e6, 2), 'MB')

os.makedirs(OUT, exist_ok=True); uv, cl, rot, dens = pack(); RES = int(os.environ.get('ROCKET_RES', N_))
if ARG[:1] == ['share']: sys.exit()
if ARG[:1] != ['bake']: geo(uv, cl, rot, dens)
if ARG[:1] != ['geo']: bake(uv, RES, ARG[1:])
if LOD >= 1 and not ARG and not os.environ.get('ROCKET_OUT'):  # 接着做手机档
    import subprocess; subprocess.run([bpy.app.binary_path, '-b', '--factory-startup', '-P', os.path.abspath(__file__)], env={**os.environ, 'ROCKET_LOD': '.36', 'ROCKET_RES': '2048'}, check=True)
