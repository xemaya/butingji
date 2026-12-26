import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit6 import *
a = sys.argv[sys.argv.index('--') + 1:]; RX, SPP, OUT = int(a[0]), int(a[1]), a[2]; setup(RX, int(RX * .46), SPP)
ns = {}; b4 = set(C.objects); b = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mate', 'bot.py'), encoding='utf-8').read(); b = b[:b.index('def stage():')].replace("bpy.ops.wm.read_factory_settings(use_empty=True); ", '').replace("arg = sys.argv[sys.argv.index('--') + 1:]", "arg = ['D', 'calm', '100', '100', '8', '.']"); exec(b, ns)  # 小机器人直接用定稿的脚本; ns['buildD']('joy'); bpy.context.view_layer.update()
M = T(-5.15, 0, -1.95) @ R(16, 'Z') @ Matrix.Scale(1.42, 4)
for o in set(C.objects) - b4: o.matrix_world = M @ o.matrix_world
W1 = mat('w1', '#000000', .9, emit='#efece0', es=1); W2 = mat('w2', '#000000', .9, emit='#7fa39d', es=1); TI_ = mat('tile', '#000000', .9, emit='#0d1a18', es=1); ED = mat('edge', '#000000', .9, emit='#23504a', es=1)
rr = lambda w, h, q=.16: [(sx * (w - q) + q * cos(t), sz * (h - q) + q * sin(t)) for sx, sz, t0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 1.5 * pi)) for t in np.linspace(t0, t0 + pi / 2, 10)]
FX[0] = 0; IC = [(0, .335, -.02, 0), (-38, .298, .015, .0), (-24, .285, .0, .03), (0, .340, -.03, .0), (0, .298, -.01, .01), (-32, .298, .01, -.02)]
def row(x0, z, step, sz, lab):
    for i in range(6):
        x = x0 + i * step; obj([(x + p, 1.3, z + q) for p, q in rr(sz * .5, sz * .5, sz * .14)], [tuple(range(40))], ED if i == 0 and lab else TI_, False);
        if i == 0 and lab: obj([(x + p, 1.29, z + q) for p, q in rr(sz * .5 - .025, sz * .5 - .025, sz * .13)], [tuple(range(40))], TI_, False)
        make(i, T(x + sz * IC[i][2], .4, z + sz * IC[i][3]) @ R(IC[i][0]) @ R(26, 'Z') @ R(7, 'X') @ Matrix.Scale(sz * IC[i][1], 4));
        if lab: text(KINDS[i][1], x, z - sz * .5 - .26, .4, .17, W1)
row(-2.02, .95, 1.62, 1.46, True); row(-2.42, -1.62, .76, .66, False)
text('放大看', -2.74, 2.00, .4, .19, W2, 'LEFT'); text('缩小看', -2.74, -1.08, .4, .19, W2, 'LEFT')
fl = mat('floor', '#17211f', .75); obj([(-30, -9, -1.95), (30, -9, -1.95), (30, 2.2, -1.95), (-30, 2.2, -1.95)], [(0, 1, 2, 3)], fl) if 0 else None; obj([(-30, 2.6, -20), (30, 2.6, -20), (30, 2.6, 20), (-30, 2.6, 20)], [(0, 1, 2, 3)], fl)
area((-9, -10, 8), (-3, 0, 0), 5, 2000, '#fff4e4'); area((9, -11, 3), (2, 0, 0), 6, 900, '#dff0f0', False); area((9, 1.0, 7), (2, 0, 0), 3, 500, '#8fe4ea', False); area((-10, 1.5, 3), (-5, 0, 0), 2, 420, '#8fe4ea', False); area((0, -4, 10), (0, 0, 0), 5, 700, '#eef8f6')
cam((0, -34, 0), (0, 0, 0), 85, 14.9); render(OUT)
