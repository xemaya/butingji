import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit6 import *
a = sys.argv[sys.argv.index('--') + 1:]; RX, SPP, OUT = int(a[0]), int(a[1]), a[2]; setup(RX, int(RX * .56), SPP)
DIRTY = mat('dirty', '#4a2c12', .12, 0, .8, emit='#4a2810', es=.55); PX, PZ = 4.75, 3.35
P = [(1, dict(claw=.60), '缩回', '平时', .36), (5, dict(pump=.33, oil=DIRTY), '往回拉', '吸走脏油', -.06), (2, dict(), '蓝火', '切开、焊上', .0), (1, dict(claw=-.52), '伸出', '够到深处', .36), (5, dict(pump=-.36), '往前推', '打进新油', -.06), (2, dict(heat=1), '橙火', '烧红再拧', .0)]
W1 = mat('w1', '#000000', .9, emit='#efece0', es=1); W2 = mat('w2', '#000000', .9, emit='#7fa39d', es=1); base = dict(POSE)
for i, (k, ps, n1, n2, dx) in enumerate(P):
    POSE.update(base); POSE.update(ps); x, z = (i % 3 - 1) * PX, (.5 - i // 3) * PZ; make(k, T(x + dx, 0, z + .26) @ R(26, 'Z') @ R(7, 'X') @ Matrix.Scale(1.10, 4)); text(n1, x, z - 1.22, -.6, .25, W1); text(n2, x, z - 1.50, -.6, .17, W2)
fl = mat('floor', '#17211f', .75); obj([(-30, 1.9, -20), (30, 1.9, -20), (30, 1.9, 20), (-30, 1.9, 20)], [(0, 1, 2, 3)], fl)
area((-7, -10, 9), (0, 0, 0), 5, 2300, '#fff4e4'); area((9, -11, 3), (2, 0, -1), 6, 1150, '#dff0f0', False); area((9, 1.0, 7), (2, 0, 0), 3, 800, '#8fe4ea', False); area((-9, 1.0, -5), (-2, 0, 0), 3, 420, '#bfe9e4', False); area((0, -4, 10), (0, 0, 0), 5, 900, '#eef8f6')
cam((0, -30, 0), (0, 0, 0), 85, 14.6); render(OUT)
