# 深潜器模型：Blender -b --factory-startup -P tools/blender/sub/build.py -- [bake|geo|look 名字...]
#   不带参数：建模、烘焙、导出全做；geo 只重导几何；look 渲染几张素模看造型
#   不带参数时会接着做手机档，段数减半，单独装箱和烘焙，结果放在 assets/sub/m。只做手机档：前面加 SUB_LOD=.36 SUB_RES=2048
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import time, json, zlib, base64, tempfile
from hull import *
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; OUT = os.path.join(ROOT, 'assets/sub/m' if LOD < 1 else 'assets/sub'); OUT = os.environ.get('SUB_OUT') or OUT; TMP = os.environ.get('SUB_TMP') or tempfile.gettempdir(); N_ = 4096; T0 = time.time()
def log(*a): print('##', round(time.time() - T0, 1), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); build(); log('零件', len(STAT), '节点', len(NODES), '面', sum(len(p.f) for _, p in STAT) + sum(len(d['piece'].f) for d in NODES.values()))
MATS = sorted({m for _, p in STAT for m in p.mat} | {m for d in NODES.values() for m in d['piece'].mat}); MI = {m: i for i, m in enumerate(MATS)}

# ---------- 合并成大网格 ----------
def origin(n): d = NODES[n]; o = np.array(d['pos']); return o + origin(d['parent']) if d['parent'] else o
def gather():
    items = [(k, p, None, 'main') for k, p in STAT] + [(d['comp'], d['piece'], n, d['group']) for n, d in NODES.items()]; V, F, U, I, K, M, O, G_, R_ = [], [], [], [], [], [], [], [], []; vo = io = 0; names = [None] + list(NODES); gi = ['main', 'cover', 'disc', 'leaf']
    for k, p, n, g in items:
        a = np.array(p.v, float) + (origin(n) if n else 0); V.append(a); F += [[i + vo for i in f] for f in p.f]; U += p.uv; I += [i + io for i in p.isl]; R_ += [i in p.rad for i in p.isl]; K += [k] * len(p.f); M += [MI[m] for m in p.mat]; O += [names.index(n)] * len(p.f); G_ += [gi.index(g)] * len(p.f); vo += len(a); io += max(p.isl) + 1
    return np.concatenate(V), F, U, np.array(I), np.array(K), np.array(M), np.array(O), np.array(G_), names, np.array(R_)
V, F, U, I, K, M, O, G_, names, RD = gather(); FL = np.array([len(f) for f in F]); FS = np.concatenate([[0], np.cumsum(FL)[:-1]]); FI = np.concatenate([np.array(f) for f in F]); UV = np.concatenate([np.array(u, float) for u in U])

# ---------- 装箱：每个岛按用途给密度，横放，从高到低一排排码 ----------
DEN = [.22, .36, .5, .7, 1.0, 1.35, 1.8]
def pack():
    nz = np.zeros(len(F)); ar = np.zeros(len(F))
    for i, f in enumerate(F):
        p = V[f]; n = np.zeros(3)
        for j in range(1, len(f) - 1): n += np.cross(p[j] - p[0], p[j + 1] - p[0])
        l = np.linalg.norm(n); ar[i] = l / 2; nz[i] = n[2] / 2
    ni = I.max() + 1; A = np.bincount(I, ar, ni); Z = np.bincount(I, nz, ni) / np.maximum(A, 1e-12); first = np.full(ni, -1); first[I[::-1]] = np.arange(len(F))[::-1]; cl = np.full(ni, 4)
    hot = {names.index(n) for n in names if n and (n.rstrip('0123456789') in ('bolt', 'spool', 'disc', 'fuse', 'can', 'crank', 'valve', 'drum', 'pane', 'lever', 'wheel', 'floodw'))}
    for i in range(ni):
        f = first[i]; k = K[f]; m = MATS[M[f]]
        if O[f] in hot: cl[i] = 6 if names[O[f]] == 'spool' else 5
        if k == 6: cl[i] = 2 if m not in ('yellow', 'inner') else 1
        if m in ('inner',): cl[i] = 0
        if m == 'ti' and k < 5: cl[i] = 2
        if m == 'liner': cl[i] = 2
        if m == 'foam' and Z[i] < .5: cl[i] = 0
        if k == 2 and m == 'enamel' and cl[i] == 4: cl[i] = 3
        if Z[i] < -.35 and m not in ('liner',): cl[i] = max(0, min(cl[i], 4) - 3)
        elif Z[i] < -.05 and m not in ('liner', 'ti'): cl[i] = max(0, cl[i] - 1)
    li = np.repeat(I, FL); lo = np.full((ni, 2), 1e9); hi = np.full((ni, 2), -1e9); np.minimum.at(lo, li, UV); np.maximum.at(hi, li, UV); sz = (hi - lo) * np.array(DEN)[cl][:, None]; rot = sz[:, 1] > sz[:, 0]; w = np.where(rot, sz[:, 1], sz[:, 0]); h = np.where(rot, sz[:, 0], sz[:, 1]); od = np.lexsort((-w, -np.round(h, 3)))
    if 'share' in ARG:
        px = w * h; t = {}
        for i in range(ni): q = (int(K[first[i]]), MATS[M[first[i]]], int(cl[i])); t[q] = t.get(q, 0) + px[i]
        for q, v in sorted(t.items(), key=lambda e: -e[1])[:26]: log(q, round(v / px.sum() * 100, 1))
        sys.exit()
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
    a, b = 40, 700
    while b - a > 2: c = (a + b) / 2; a, b = (c, b) if fit(c) else (a, c)
    X, Y = fit(a); d = np.array(DEN)[cl][li] * a; q = (UV - lo[li]) * d[:, None]; r = rot[li]; out = np.where(r[:, None], q[:, ::-1], q) + np.stack([X[li], Y[li]], 1); occ = float((w * h).sum() * a * a / N_ ** 2); log('图集密度', round(a), '像素/单位，岛', ni, '占用', round(occ, 2)); return out / N_, cl, rot, a
def mesh_of(sel, name, uv):
    idx = np.nonzero(sel)[0]; loops = np.concatenate([np.arange(FS[i], FS[i] + FL[i]) for i in idx]); vs, inv = np.unique(FI[loops], return_inverse=True); m = bpy.data.meshes.new(name); m.vertices.add(len(vs)); m.vertices.foreach_set('co', V[vs].astype(np.float32).ravel()); m.loops.add(len(loops)); m.loops.foreach_set('vertex_index', inv.astype(np.int32)); m.polygons.add(len(idx)); m.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(FL[idx])[:-1]]).astype(np.int32)); m.polygons.foreach_set('use_smooth', np.ones(len(idx), bool)); m.polygons.foreach_set('material_index', M[idx].astype(np.int32))
    l = m.uv_layers.new(name='atlas'); l.data.foreach_set('uv', uv[loops].astype(np.float32).ravel()); m.update(calc_edges=True); m.set_sharp_from_angle(angle=math.radians(38)); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o, idx

# ---------- 场景里的灯 ----------
sc = bpy.context.scene
def light(kind, name, pos, power, size, col=(1, 1, 1), to=None):
    d = bpy.data.lights.new(name, kind); d.energy = power; d.color = col
    if kind == 'AREA': d.size = size
    elif kind != 'SUN': d.shadow_soft_size = size
    else: d.angle = size
    o = bpy.data.objects.new(name, d); o.location = pos; sc.collection.objects.link(o)
    if to is not None: from mathutils import Vector; o.rotation_euler = (Vector(to) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    return o
def setup_lights():
    g = {'lamp': [], 'red': [], 'ext': []}
    for k, p in LAMPS: g['lamp'].append(light('POINT', 'lamp', (p[0], p[1] - .12, p[2] + .05), 26 if k < 4 else 24, .10))
    cx, cy = L['core']['c']
    for a in (.9, 2.2): g['lamp'].append(light('POINT', 'lamp', (cx + math.cos(a) * .44, cy + math.sin(a) * .44, .34), 3.0, .05))
    for k in range(5): c = C[k]; g['lamp'].append(light('AREA', 'fill', (c['c'][0], c['c'][1] + .9, 1.8), 9 if k < 4 else 16, 1.4, to=(*c['c'], -.4)))  # 剖面方向一点补光，舱里不至于死黑
    for k, p in REDS: g['red'].append(light('POINT', 'red', (p[0], p[1], p[2] + .05), 14, .05))
    g['red'].append(light('POINT', 'red', (cx + .30, cy + .38, .40), 2, .04))
    g['ext'] += [light('AREA', 'key', (-3, 8, 5), 900, 5, to=(-.5, 0, 0)), light('AREA', 'nose', (9, 2.5, 4), 320, 3, to=(3, 0, 0)), light('AREA', 'rim', (-9, 3, -2), 260, 4, to=(-3, 0, 0)), light('AREA', 'floor', (0, -8, 5), 90, 6, to=(0, 0, 0))]
    return g
def engine(samples):
    sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; c = sc.cycles; c.device = 'GPU'; c.samples = samples; c.use_adaptive_sampling = False; c.max_bounces = 5; c.diffuse_bounces = 4; c.glossy_bounces = 1; c.sample_clamp_indirect = 4; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .55
def gray(name, a=.62):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (a, a, a, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; return m
COL = dict(yellow=(.85, .52, .05), orange=(.8, .24, .04), red=(.6, .05, .03), foam=(.75, .68, .50), brass=(.62, .42, .16), copper=(.7, .32, .16), rubber=(.03, .03, .03), black=(.03, .03, .035), dark=(.10, .11, .12), air=(.25, .48, .60), sea=(.10, .38, .36), pipe=(.4, .45, .45), liner=(.62, .66, .60), ti=(.42, .43, .42), cell=(.16, .18, .20), seat=(.10, .13, .15), iron=(.16, .13, .11), inner=(.2, .22, .22), cutedge=(.9, .85, .7))
def aim_cam(p, t):
    from mathutils import Matrix, Vector
    z = (Vector(p) - Vector(t)).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); return Matrix((x, y, z)).transposed().to_euler()
def look(which):
    engine(24); obs = [mesh_of(G_ == g, f'g{g}', UV)[0] for g in range(4)]; obs[3].hide_render = True
    for m in MATS:
        g = gray(m); g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*COL.get(m, (.6, .6, .6)), 1); [o.data.materials.append(g) for o in obs]
    setup_lights(); sc.world.use_nodes = True; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.angle = math.radians(50); sc.render.resolution_x, sc.render.resolution_y = 1200, 800
    from mathutils import Vector
    views = dict(all=((.6, 1.4, 14.5), (-.4, 0, 0)), side=((-9, 4, 11), (-.6, 0, 0)), core=((-1.55, .2, 3.2), (-1.65, 0, .1)), core1=((-1.55, .2, 3.0), (-1.65, 0, .1)), core2=((-1.55, .2, 2.6), (-1.65, 0, .1)), nose=((8.5, 1.5, 7), (3.4, -.6, 0)), tail=((-9.5, 1.5, 6.5), (-4.4, 0, 0)), **{f'c{k}': ((c['c'][0] + .1, c['c'][1] + .25, 3.3 if k < 4 else 4.3), (*c['c'], -.1)) for k, c in enumerate(C)})
    for n in which or views:
        p, t = views[n]; co.location = p; co.rotation_euler = aim_cam(p, t); obs[1].hide_render = n in ('core1', 'core2'); obs[2].hide_render = n == 'core2'; sc.render.filepath = f'{TMP}/look_{n}.png'; bpy.ops.render.render(write_still=True); log('看', n)
if ARG[:1] == ['look']: look(ARG[1:]); sys.exit()

# ---------- 烘焙：五个灰度通道 ----------
def bake(uv, res, only=None):
    engine(8); obs = [mesh_of(G_ == g, f'g{g}', uv)[0] for g in range(4)]; g = setup_lights(); mt = gray('b'); t = mt.node_tree; im = t.nodes.new('ShaderNodeTexImage'); t.nodes.active = im
    we = bpy.data.materials.new('w'); we.use_nodes = True; w = we.node_tree; w.nodes.clear(); ou = w.nodes.new('ShaderNodeOutputMaterial'); em = w.nodes.new('ShaderNodeEmission'); im2 = w.nodes.new('ShaderNodeTexImage'); w.nodes.active = im2; w.links.new(em.outputs[0], ou.inputs[0])
    a, b = w.nodes.new('ShaderNodeAmbientOcclusion'), w.nodes.new('ShaderNodeAmbientOcclusion'); a.inside = True; a.samples = b.samples = 12; a.inputs['Distance'].default_value = .030; b.inputs['Distance'].default_value = .045; m = w.nodes.new('ShaderNodeMath'); m.operation = 'SUBTRACT'; w.links.new(b.outputs['AO'], m.inputs[0]); w.links.new(a.outputs['AO'], m.inputs[1]); m2 = w.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY_ADD'; m2.inputs[1].default_value = .5; m2.inputs[2].default_value = .5; w.links.new(m.outputs[0], m2.inputs[0]); w.links.new(m2.outputs[0], em.inputs['Color'])
    bk = sc.render.bake; bk.margin = 6 if res > 2048 else 3; bk.margin_type = 'EXTEND'; info = {}
    for ch, typ, smp in (('lamp', 'DIFFUSE', 320), ('red', 'DIFFUSE', 256), ('ext', 'DIFFUSE', 256), ('ao', 'AO', 160), ('wear', 'EMIT', 48)):
        if only and ch not in only: continue
        img = bpy.data.images.new(ch, res, res, alpha=False, float_buffer=True, is_data=True); im.image = im2.image = img; sc.cycles.samples = smp if res > 2048 or LOD < 1 else smp // 8
        for c, L_ in g.items():
            for o in L_: o.hide_render = c != ch
        for o in obs: o.data.materials.clear(); o.data.materials.append(we if typ == 'EMIT' else mt); o.data.polygons.foreach_set('material_index', np.zeros(len(o.data.polygons), np.int32))
        for i, o in enumerate(obs):
            for j, q in enumerate(obs): q.hide_render = j != i and (j == 1 or j == 3 or (j == 2 and i != 1))
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type=typ, use_clear=i == 0, **({'pass_filter': {'DIRECT', 'INDIRECT'}} if typ == 'DIFFUSE' else {}))
        p = np.empty(res * res * 4, np.float32); img.pixels.foreach_get(p); p = p.reshape(-1, 4)[:, :3].mean(1); mx = 1.0
        if typ == 'DIFFUSE': mx = float(np.percentile(p[p > 0], 99.6)) * 1.1; p = np.sqrt(np.clip(p / mx, 0, 1))
        info[ch] = round(mx, 4); save(p, res, f'{ch}.webp', dict(wear=62).get(ch, 80)); bpy.data.images.remove(img); log('烘', ch, '最亮', round(mx, 3))
    f = os.path.join(OUT, 'light.json'); old = json.load(open(f)) if os.path.exists(f) else {}; old.update(info); json.dump(old, open(f, 'w'))
def save(p, res, name, q):
    r, d = res, ''; i = bpy.data.images.new('s', r, r, alpha=False, is_data=True); x = np.ones((r * r, 4), np.float32); x[:, :3] = p[:, None]; i.pixels.foreach_set(x.ravel()); os.makedirs(os.path.join(OUT, d), exist_ok=True); s = sc.render.image_settings; s.file_format = 'WEBP'; s.color_mode = 'RGB'; s.quality = q; sc.view_settings.view_transform = 'Raw'; i.save_render(os.path.join(OUT, d, name), scene=sc); bpy.data.images.remove(i)

# ---------- 导出几何：量化、按首次使用排序、差分、拆字节，再压缩 ----------
def zig(a): a = a.astype(np.int64); return np.where(a >= 0, a * 2, -a * 2 - 1)
def planes(a, n): return b''.join(((a >> (8 * i)) & 255).astype(np.uint8).tobytes() for i in range(n))
def geo(uv, cl, rot, dens):
    STEP = 1 / 3000; o, idx = mesh_of(np.ones(len(F), bool), 'geo', uv); m = o.data; m.calc_loop_triangles(); nt = len(m.loop_triangles); T = np.empty(nt * 3, np.int32); m.loop_triangles.foreach_get('loops', T); TP_ = np.empty(nt, np.int32); m.loop_triangles.foreach_get('polygon_index', TP_); nl = len(m.loops); vi = np.empty(nl, np.int32); m.loops.foreach_get('vertex_index', vi); co = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]; nr = np.empty(nl * 3, np.float32); m.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); pl = np.repeat(np.arange(len(F)), FL)
    ob = O[pl]; org = np.array([origin(n) if n else np.zeros(3) for n in names]); P_ = np.round((co - org[ob]) / STEP).astype(np.int64); d = nr / np.abs(nr).sum(1, keepdims=True); x, y = d[:, 0], d[:, 1]; sg = lambda v: np.where(v >= 0, 1, -1); x, y = np.where(d[:, 2] < 0, (1 - np.abs(y)) * sg(x), x), np.where(d[:, 2] < 0, (1 - np.abs(x)) * sg(y), y); N8 = np.round(np.stack([x, y], 1) * 1023).astype(np.int64); UQ = np.round(uv * 65535).astype(np.int64); isl = I[pl]; GR = grain(V, FS, FL, FI, UV, RD); _, gi = np.unique(np.stack([FI, isl], 1), axis=0, return_inverse=True); gi = gi.ravel(); GR = np.stack([np.bincount(gi, GR[:, i]) for i in range(3)], 1)[gi]
    qx, qy = N8[:, 0] / 1023, N8[:, 1] / 1023; qz = 1 - np.abs(qx) - np.abs(qy); nx, ny = np.where(qz < 0, (1 - np.abs(qy)) * sg(qx), qx), np.where(qz < 0, (1 - np.abs(qx)) * sg(qy), qy); nn = np.stack([nx, ny, qz], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); ax = np.where((np.abs(nn[:, 2]) < .9137)[:, None], [[0., 0, 1]], [[1., 0, 0]]); t1 = np.cross(ax, nn); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(nn, t1); GA = (np.round(np.arctan2((GR * t2).sum(1), (GR * t1).sum(1)) / TAU * 128).astype(np.int64) % 128) | (RD[pl].astype(np.int64) << 7)
    KQ = np.stack([K[pl], M[pl], cl[isl] | rot[isl].astype(int) << 3, GA], 1); Q = np.concatenate([P_, N8, UQ, KQ], 1); out = dict(step=STEP, dens=[round(dens * x / N_, 5) for x in DEN], mats=MATS, comps=len(C), decals=DECALS, lamps=LAMPS, reds=REDS, floods=FLOODS, meshes=[]); vb, ib = [], []; v0 = i0 = 0
    for k, n in enumerate(names):
        tr = T.reshape(-1, 3)[O[TP_] == k].ravel(); u, inv = np.unique(Q[tr], axis=0, return_inverse=True); inv = inv.ravel(); _, fst = np.unique(inv, return_index=True); order = np.argsort(fst); rk = np.empty(len(u), np.int64); rk[order] = np.arange(len(u)); u = u[order]; ix = rk[inv]; hw = np.maximum.accumulate(np.concatenate([[-1], ix]))[:-1] + 1; ib.append(hw - ix); vb.append(u); e = NODES.get(n); out['meshes'].append(dict(n=n or '', p=e['pos'] if e else [0, 0, 0], parent=e['parent'] if e else None, k=e['comp'] if e else -1, v=len(u), i=len(ix)))
    vb = np.concatenate(vb); ib = np.concatenate(ib); dl = np.diff(vb, axis=0, prepend=np.zeros((1, vb.shape[1]), np.int64)); raw = b''.join([planes(zig(dl[:, i]), 3 if i < 7 else 1) for i in range(11)]) + planes(ib, 3); z = zlib.compress(raw, 9); out['nv'], out['ni'] = len(vb), len(ib); out['data'] = base64.b64encode(z).decode(); f = os.path.join(OUT, 'boat.json'); json.dump(out, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); log('几何', len(vb), '顶点', len(ib) // 3, '三角形', round(os.path.getsize(f) / 1e6, 2), 'MB')

os.makedirs(OUT, exist_ok=True); uv, cl, rot, dens = pack(); RES = int(os.environ.get('SUB_RES', N_))
if ARG[:1] != ['bake']: geo(uv, cl, rot, dens)
if ARG[:1] != ['geo']: bake(uv, RES, ARG[1:])
if LOD >= 1 and not ARG and not os.environ.get('SUB_OUT'):  # 接着做手机档
    import subprocess; subprocess.run([bpy.app.binary_path, '-b', '--factory-startup', '-P', os.path.abspath(__file__)], env={**os.environ, 'SUB_LOD': '.36', 'SUB_RES': '2048'}, check=True)
