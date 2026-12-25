"""标杆图：blender -b --factory-startup --python-exit-code 1 --python still.py -- 输出目录 宽 采样 画面名…（机位从 cams.json 来，是游戏里的同一个机位）"""
import os, sys; sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
from common import *; import engine, car, pose, mats8
A = sys.argv[sys.argv.index('--') + 1:]; OUT, W, SPP, VIEWS = A[0], int(A[1]), int(A[2]), A[3:]; CAM = json.load(open(os.environ.get('CAMS', os.path.join(HERE, 'cams.json')))); sc = reset(); M = mats8.build8(); R = Reg(); t0 = time.time(); engine.add(R); car.add(R); pose.belt(R); print('build', round(time.time() - t0))
tri = {}
for p in R.parts: tri[p['node']] = tri.get(p['node'], 0) + sum(len(f) - 2 for f in p['geo'].f) * len(p['tfs'])
print('tris', tri, sum(tri.values()))
ME = [(p, to_mesh(p['node'], p['geo'], M[p['mat']], 34)) for p in R.parts]
def put(N, hide=(), N2=None):
    c = bpy.data.collections.new('m'); sc.collection.children.link(c)
    for p, me in ME:
        if p['node'] in hide: continue
        for i, X in enumerate(N.get(p['node'], ())):
            for t in p['tfs']:
                o = ob(p['node'], me, c, X @ t)
                if N2 and p['node'] in ('piston', 'rod', 'crank'):  # 在动的零件：前后各打一个关键帧，快门里就有拖影
                    o.rotation_mode = 'QUATERNION'
                    for f, Q in ((0, N), (2, N2)): o.matrix_world = Q[p['node']][i] @ t; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    return c
def night():
    c = bpy.data.collections.new('l'); sc.collection.children.link(c); GY = car.GY
    def sun(n, d, e, col, ang=.05): s = bpy.data.lights.new(n, 'SUN'); s.energy = e; s.angle = ang; s.color = col; o = bpy.data.objects.new(n, s); c.objects.link(o); o.rotation_euler = (-Vector(d)).to_track_quat('-Z', 'Y').to_euler()
    sun('key', (-5, 7, 9), 2.6, (.88, .95, 1.), .08); sun('street', (3, 7, 2.5), 1.3, (1., .70, .38), .12); sun('rim', (6, 3.5, -6), 2.2, (.62, .80, 1.), .1)
    emit(c, 9, 5, (.72, .85, 1.), 3.2, (-8, 9, 8)); emit(c, 14, 1.0, (1., .78, .5), 5, (1, 9, -5), (0, 1, 0)); emit(c, 1.4, 9, (.9, .95, 1.), 4, (-11, 3, 3)); emit(c, 5, .8, (1, .95, .88), 24, (-.6, -.8, 4.6), (0, .8, .8)); emit(c, 3.6, .06, (1, .93, .82), 26, (.1, -.97, 1.72), (.1, .9, 1.1))
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.018, .028, .040, 1); b.inputs[1].default_value = 1.
    s = mats8.B('road'); P = s.P; n = s.noise(s.vscale(P, (.12, 9., 9.)), 1., 4.); n2 = s.noise(s.vscale(P, (.5, 34., 34.)), 1., 3.); x = s.xyz(P); col = s.mix(s.st(s.add(s.mul(n, .6), s.mul(n2, .4)), .3, .7), (.012, .014, .016), (.045, .048, .052)); ln = s.st(s.f('ABSOLUTE', s.f('SUBTRACT', x[1], 6.2)), .12, .07); col = s.mix(s.mul(ln, .8), col, (.55, .55, .50)); cb = s.mul(s.st(x[1], 8.2, 8.25), s.st(x[1], 9.7, 9.65)); sw = s.st(s.f('ABSOLUTE', s.f('SUBTRACT', s.f('FRACT', s.mul(x[0], .22)), .5)), .20, .30); col = s.mix(cb, col, s.mix(sw, (.40, .030, .016), (.44, .42, .38))); col = s.mix(s.st(x[1], 9.7, 9.8), col, (.008, .014, .010)); m = s.done(col, 0., .52)
    me = bpy.data.meshes.new('road'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 13, 0), (-60, 13, 0)], [], [(0, 1, 2, 3)]); me.materials.append(m); ob('road', me, c, T(0, GY, 0) @ RX(-pi / 2))
    s = mats8.B('wall'); x = s.xyz(s.P); n = s.noise(s.vscale(s.P, (.2, 6., 6.)), 1., 4.); col = s.mix(s.st(n, .3, .7), (.030, .034, .040), (.065, .070, .078)); sw = s.st(s.f('ABSOLUTE', s.f('SUBTRACT', s.f('FRACT', s.mul(x[0], .16)), .5)), .22, .28); col = s.mix(s.st(x[1], 1.02, 1.05), col, s.mix(sw, (.44, .075, .020), (.46, .44, .38))); col = s.mix(s.st(x[1], 1.52, 1.55), col, (.02, .024, .028)); W = s.done(col, 0., .6)
    me = bpy.data.meshes.new('wall'); me.from_pydata([(-60, 0, 0), (60, 0, 0), (60, 1.9, 0), (-60, 1.9, 0)], [], [(0, 1, 2, 3)]); me.materials.append(W); ob('wall', me, c, T(0, GY, -13)); me = bpy.data.meshes.new('fence'); me.from_pydata([(x, y, 0) for x in range(-40, 41, 4) for y in (0, 7)], [(i * 2, i * 2 + 1) for i in range(21)], []); 
    post = merge([tube((x, GY, -13.2), (x, GY + 6.5, -13.2), .05, 6) for x in range(-40, 41, 4)] + [tube((-60, GY + h, -13.2), (60, GY + h, -13.2), .02, 5) for h in (2.6, 3.4, 4.2, 5.0, 5.8)]); ob('post', to_mesh('post', post, W), c)
    rg = np.random.default_rng(4)
    for i in range(150):
        x = rg.uniform(-26, 24); y = rg.uniform(1.2, 9.5); k = rg.uniform(.5, 3.2) * (1.5 if rg.random() < .15 else 1); q = (1, .55, .22) if rg.random() < .62 else (.45, .68, 1.); e = emit(c, rg.uniform(.5, 1.9), .05, q, k, (x, y, -24), (x, y, 0)); e.visible_camera = True; e.visible_diffuse = False
    for i in range(7): e = emit(c, 2.6, .10, (1., .80, .50), 12, (-24 + i * 8, 8.4, -22), (-24 + i * 8, 8.4, 0)); e.visible_camera = True
night(); H = {'all': dict(ang=.62), 'head': dict(ang=.62, op=1.)}; col = None
for v in VIEWS:
    if col: [bpy.data.objects.remove(o) for o in list(col.objects)]
    k = H.get(v, H['head'] if v == 'Shard' else H['all']); mv = v in ('all', 'head'); sc.render.use_motion_blur = mv; sc.render.motion_blur_shutter = .5; sc.frame_set(1); col = put(pose.rig(**k), N2=pose.rig(**{**k, 'ang': k['ang'] + .34}) if mv else None); sc.frame_set(1); q = CAM[v]; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); m = q['m']; o.matrix_world = Matrix([[m[j * 4 + i] for j in range(4)] for i in range(4)]); c.sensor_fit = 'VERTICAL'; c.angle = radians(q['fov']); h = int(W * q['h'] / q['w']); c.shift_x, c.shift_y = q['sx'], q['sy']; c.clip_end = 200; sc.camera = o; sc.render.film_transparent = False; shoot(sc, os.path.join(OUT, f'still-{v}.jpg'), W, h, SPP)
