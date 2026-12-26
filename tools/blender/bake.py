"""装箱、烘焙、导出。结果先落到 build/，再由 pack.mjs 压缩进 assets/。"""
import json, time
from scene import *
import assemble, tools
ATLAS = {'a': 'cyl plug0 plug1 plug2 wire nut rock0 rock1 spring0 spring1 push0 push1 piston', 'b': 'sector frame fixed prop door knob', 'c': 'sun planet ring tdc carrier cap crank mark hub rod mrod bolt6', 'd': ' '.join(tools.NODES), 'e': ' '.join(tools.NODES6)}
ATLAS = {k: v.split() for k, v in ATLAS.items()}; WHERE = {n: k for k, v in ATLAS.items() for n in v}
ST = ['cyl', 'plug0', 'plug1', 'plug2', 'wire', 'nut', 'rock0', 'rock1', 'spring0', 'spring1', 'push0', 'push1', 'sector', 'frame', 'fixed']
# (要烘的节点, 算遮蔽时能看见的节点, 遮蔽距离)
GROUPS = [(ST[:12], ST, .50), (['piston'], ['piston'], .30), (['sector', 'fixed'], ST, .80), (['frame'], ['frame', 'sector'], .60), (['prop'], ['prop', 'fixed'], .80)] + [([n], [n], d) for n, d in (('sun', .16), ('planet', .16), ('carrier', .20), ('cap', .12), ('mark', .1), ('rod', .25), ('bolt6', .2), ('hub', .25))] + [(['ring', 'tdc'], ['ring', 'tdc'], .22), (['crank'], ['crank', 'mark'], .35), (['mrod'], ['mrod', 'hub'], .25), (['door', 'knob'], ['door', 'knob'], .45)] + [([n], [k for k in tools.NODES + tools.NODES6 if k[:5] == n[:5]], .25) for n in tools.NODES + tools.NODES6]

def pick(objs):
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def area(me, m, layer):
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ np.array(m)[:3, :3].T; me.calc_loop_triangles(); n = len(me.loop_triangles); tl = np.empty(n * 3, int); me.loop_triangles.foreach_get('loops', tl); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); p = co[vi[tl]].reshape(-1, 3, 3); a3 = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1).sum() / 2; uv = np.empty(len(me.loops) * 2, np.float32); layer.data.foreach_get('uv', uv); q = uv.reshape(-1, 2)[tl].reshape(-1, 3, 2); u, w = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; return a3, np.abs(u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]).sum() / 2
def getuv(me): l = me.uv_layers['at']; a = np.empty(len(me.loops) * 2, np.float32); l.data.foreach_get('uv', a); return a.reshape(-1, 2)
def setuv(me, a): me.uv_layers['at'].data.foreach_set('uv', a.astype(np.float32).ravel()); me.update()

class Bake:
    def __init__(s, sc, R, M, atlas):
        s.sc, s.R, s.M, s.at = sc, R, M, atlas; s.col = bpy.data.collections.new('bake'); sc.collection.children.link(s.col); W = assemble.poses(1.9, 0, 0)
        for n in tools.NODES + tools.NODES6: W[n] = [T(0, 0, 60 + 5 * int(n[4])) @ T(*tools.PIV.get(n, (0, 0, 0)))]
        by = {}
        for p in R.parts: by.setdefault(p['stack'], []).append(p)
        for L in by.values(): L[len(L) // 2]['rep'] = True
        s.obj = []
        for p in R.parts:
            me = p['me'] = to_mesh(p['node'], p['geo'], M[p['mat']]); w = W[p['node']]
            for wi, a in enumerate(w):
                for ti, b in enumerate(p['tfs']):
                    o = ob(p['node'], me, s.col, a @ b); o['node'] = p['node']; s.obj.append(o)
                    if wi == 0 and ti == 0: p['ob'] = o
        s.unwrap(atlas)
        for p in R.parts:
            if p.get('rep') or WHERE[p['node']] != atlas: continue
            r = next(q for q in by[p['stack']] if q.get('rep')); a = getuv(r['me'])
            if r['geo'].mir != p['geo'].mir: o = []; i = 0; [(o.append(a[i:i + len(f)][::-1]), i := i + len(f)) for f in r['geo'].f]; a = np.concatenate(o)
            assert len(a) == len(p['me'].loops), p['stack']; setuv(p['me'], a)
    def reps(s, atlas=None, nodes=None): return [p for p in s.R.parts if p.get('rep') and (atlas is None or WHERE[p['node']] == atlas) and (nodes is None or p['node'] in nodes)]
    def unwrap(s, atlas):
        L = s.reps(atlas); t = time.time(); tot = 0
        for p in L:
            me = p['me']; me.uv_layers.active = me.uv_layers['at']
            if p['geo'].uv is None: pick([p['ob']]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=radians(62), island_margin=.002, rotate_method='AXIS_ALIGNED'); bpy.ops.object.mode_set(mode='OBJECT')
            a3, a2 = area(me, p['ob'].matrix_world, me.uv_layers['at']); k0 = p['d']; back = atlas == 'c' and p['geo'].uv is None
            if back:   # 朝后的面镜头看不到，少给点像素
                a = getuv(me); fl = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', fl); lt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt); b = np.repeat(fl.reshape(-1, 3)[:, 2] < -.8, lt); a[b] = a[b] * .3 + np.array([3., 0]); setuv(me, a)
            k = sqrt(a3 / max(a2, 1e-9)) * p['d']; setuv(me, getuv(me) * k * .05); p['k'] = .05 * p['d']; tot += a3 * p['d'] ** 2
        pick([p['ob'] for p in L]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0018, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
        q = L[0]; a3, a2 = area(q['me'], q['ob'].matrix_world, q['me'].uv_layers['at']); print(f'  unwrap {atlas}: {len(L)} 件, 面积 {tot:.1f}, 每单位 {sqrt(a2 / a3) / q["d"] * 2048:.0f} 像素, 占用 {a2 / a3 / q["d"] ** 2 * tot * 100:.0f}%, {time.time() - t:.1f}s')
    def run(s, out, res, passes=('base', 'orm', 'nrm')):
        sc = s.sc; sc.render.bake.margin = max(3, res // 256); sc.render.bake.use_clear = False; sc.render.bake.use_selected_to_active = False; img = {}
        for m in s.M.values(): n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'TGT'; m.node_tree.nodes.active = n
        for ps in passes:
            t = time.time(); sc.cycles.samples = {'base': 5, 'orm': 5, 'nrm': 4}[ps] if res > 2048 else {'base': 8, 'orm': 10, 'nrm': 6}[ps]
            for m in s.M.values(): nt = m.node_tree; nt.links.new(nt.nodes[{'base': 'EC', 'orm': 'EO', 'nrm': 'BSDF'}[ps]].outputs[0], nt.nodes['OUT'].inputs[0])
            for at in s.at:
                I = img[at, ps] = bpy.data.images.new(f'{at}_{ps}', res, res, float_buffer=True, is_data=True)
                if ps == 'nrm': I.pixels.foreach_set(np.tile(np.array([.5, .5, 1, 1], np.float32), res * res))
                for m in s.M.values(): m.node_tree.nodes['TGT'].image = I
                for nodes, vis, dist in GROUPS:
                    L = s.reps(at, nodes)
                    if not L: continue
                    for o in s.obj: o.hide_render = o['node'] not in vis
                    if ps == 'orm':
                        for m in s.M.values():
                            for n in m.node_tree.nodes:
                                if n.type == 'AMBIENT_OCCLUSION' and n.samples == 24: n.inputs['Distance'].default_value = dist
                    pick([p['ob'] for p in L]); bpy.ops.object.bake(type='NORMAL' if ps == 'nrm' else 'EMIT', use_clear=False, margin=sc.render.bake.margin)
                px = np.empty(res * res * 4, np.float32); I.pixels.foreach_get(px); np.save(f'{out}/{at}_{ps}.npy', px.reshape(res, res, 4)[..., :3].astype(np.float16)); bpy.data.images.remove(I)
            print(f'  bake {ps} {time.time() - t:.0f}s', flush=True)
    def mesh(s, out):
        """每个零件只存一份，附一串摆放矩阵"""
        V, N, U, X, man = [], [], [], [], {}; vo = io = 0; seen = {}
        for p in s.R.parts:
            if WHERE[p['node']] != s.at: continue
            key = id(p['geo'])
            if key not in seen:
                me = p['me']; me.calc_loop_triangles(); n = len(me.loop_triangles); tl = np.empty(n * 3, int); me.loop_triangles.foreach_get('loops', tl); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]; nr = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); uv = getuv(me); uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1)
                q = np.concatenate([np.round(co, 5), np.round(nr, 2), np.round(uv, 4)], 1); _, ix, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); f = inv.ravel()[tl]; V.append(co[ix]); N.append(nr[ix]); U.append(uv[ix]); X.append(f); seen[key] = dict(v=vo, n=len(ix), i=io, c=len(f)); vo += len(ix); io += len(f)
            man.setdefault(p['node'], []).append(dict(seen[key], mat=p['mat'], t=[[round(x, 5) for r in np.array(m)[:3] for x in r] for m in p['tfs']]))
        np.concatenate(V).astype('<f4').tofile(f'{out}/v_{s.at}.bin'); np.concatenate(N).astype('<f4').tofile(f'{out}/n_{s.at}.bin'); np.concatenate(U).astype('<f4').tofile(f'{out}/u_{s.at}.bin'); np.concatenate(X).astype('<u4').tofile(f'{out}/i_{s.at}.bin'); json.dump(dict(nodes=man, atlas=s.at), open(f'{out}/mesh_{s.at}.json', 'w'), default=float); print(f'  mesh 顶点 {vo} 三角形 {io // 3}')
