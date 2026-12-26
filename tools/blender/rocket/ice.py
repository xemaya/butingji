# 三个阀上的冰：贴着阀长出来的冰壳，和往下挂的冰柱。每个顶点记着自己从哪儿长出来（root）、冰结到多厚才开始长（birth）
# 游戏里按 sim.ice 让它们一点点冒出来；霜不在这里，在大着色器里
from rlib import *
from mathutils import noise as mn, Vector
def fbm(p, o=4): return sum(mn.noise(Vector(p) * 2 ** i) * .5 ** i for i in range(o))
def crust(k):  # 冰壳：几团大块并在一起，重新铺网格，再按噪声鼓起来
    s = 1 if k < 2 else .82; rnd = random.Random(40 + k); q = join(xaxis(cyl(.185, .50, 40, .03), -.25), xaxis(cyl(.225, .10, 40, .03), -.275), xaxis(cyl(.225, .10, 40, .03), .175), cyl(.165, .20, 32, .03), xaxis(cyl(.150, .30, 32, .03), .22), xaxis(cyl(.150, .30, 32, .03), -.52)); sph = lambda r: lathe([(r * math.sin(i / 8 * math.pi), -r * math.cos(i / 8 * math.pi)) for i in range(9)], 16, split=9)
    for i in range(15): a = rnd.uniform(-math.pi, .35 * math.pi) if i % 3 else rnd.uniform(-2.4, -.7); x = rnd.uniform(-.36, .36); r = rnd.uniform(.055, .105) * (1.15 if math.sin(a) < 0 else .85); q.add(sph(r).at(x, math.sin(a) * .20, math.cos(a) * .17))
    m = bpy.data.meshes.new('i'); m.from_pydata(q.v, [], q.f); o = bpy.data.objects.new('i', m); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('r', 'REMESH'); d.mode = 'VOXEL'; d.voxel_size = .013; e = o.modifiers.new('s', 'SMOOTH'); e.factor = .7; e.iterations = 9
    ev = lambda: bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.context.view_layer.update(); m2 = ev(); o.modifiers.clear(); o.data = m2
    for v in m2.vertices: p = v.co; n = v.normal; l = fbm(p * 6 + Vector((k * 9, 0, 0)), 2) * .045 + abs(mn.noise(p * 15)) * .014; v.co = p + n * (l + .008 + .016 * max(0, -n.y))
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, (5200 if LOD >= 1 else 1700) / (2 * len(m2.polygons))); bpy.context.view_layer.update(); m3 = ev(); m3.calc_loop_triangles(); V = np.array([v.co for v in m3.vertices]); N = np.array([v.normal for v in m3.vertices]); F = [tuple(t.vertices) for t in m3.loop_triangles]; bpy.data.objects.remove(o)
    B = np.array([min(.66, max(.03, .24 + .34 * fbm(Vector(p) * 5 + Vector((3, k, 1)), 2) + .42 * max(0, abs(p[0]) - .16) - .10 * (p[1] < -.05))) for p in V]); R = V * [.96, .55, .45]; return V * s, N, F, R * s, B
def drips(k):  # 冰柱：挂在冰壳底下，一节一节的。冷却阀正好在燃烧室上头，那里的短一点，不挡喷喉和故障圈
    s = 1 if k < 2 else .82; rnd = random.Random(77 + k * 5); V, N, F, R, B = [], [], [], [], []; n = 13; seg = 11 if LOD >= 1 else 7; m = 13 if LOD >= 1 else 8; xs = [-.44 + .88 * (i + rnd.uniform(-.3, .3)) / (n - 1) for i in range(n)]; rnd.shuffle(xs)
    for i, x in enumerate(xs):
        ln = ((.32, .23, .13) if k < 2 else (.19, .15, .09))[0 if i < 2 else 1 if i < 6 else 2] * rnd.uniform(.8, 1.15); r0 = .022 + ln * .125; z = rnd.uniform(-.06, .13); y0 = -.165 if abs(x) < .30 else -.115; ph = rnd.uniform(0, 9); bend = rnd.uniform(-.05, .05); o = len(V); b = min(.70, .18 + .05 * i + rnd.uniform(0, .05))
        for j in range(m + 1):
            t = j / m; r = r0 * (1 - t) ** .72 * (1 + .13 * math.sin(t * ln * 95 + ph)) * (1 + .55 * math.exp(-t * 9)) + .0015
            for c in range(seg): a = c / seg * TAU; V.append((x + math.cos(a) * r + bend * t * t * ln, y0 - ln * t, z + math.sin(a) * r)); N.append((math.cos(a), -.12, math.sin(a))); R.append((x, y0, z)); B.append(b)
        for j in range(m):
            for c in range(seg): a, b_ = o + j * seg + c, o + j * seg + (c + 1) % seg; F += [(a, b_, a + seg), (b_, b_ + seg, a + seg)]
    N = np.array(N); return np.array(V) * s, N / np.linalg.norm(N, axis=1)[:, None], F, np.array(R) * s, np.array(B)
def ice(k): a, b = crust(k), drips(k); n = len(a[0]); return np.vstack([a[0], b[0]]), np.vstack([a[1], b[1]]), np.array(a[2] + [tuple(i + n for i in f) for f in b[2]]), np.vstack([a[3], b[3]]), np.concatenate([a[4], b[4]])
def grown(k, v):  # 冰结到 v 时的样子，标杆图用；着色器里同一条公式
    P, N, F, R, B = ice(k); q = np.clip((v - B) / .30, 0, 1); q = q * q * (3 - 2 * q); return R + (P - R) * (q * (1 + .12 * v))[:, None], F
