import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit6 import *
a = sys.argv[sys.argv.index('--') + 1:]; RX, SPP, OUT = int(a[0]), int(a[1]), a[2]; setup(RX, int(RX * .62), SPP)
PX, PZ = 4.35, 3.75
for i in range(6): make(i, T((i % 3 - 1) * PX, 0, (.5 - i // 3) * PZ + .24) @ R(26, 'Z') @ R(7, 'X') @ Matrix.Scale(1.10, 4))
fl = mat('floor', '#17211f', .75); obj([(-30, 1.9, -20), (30, 1.9, -20), (30, 1.9, 20), (-30, 1.9, 20)], [(0, 1, 2, 3)], fl)
W1 = mat('w1', '#000000', .9, emit='#efece0', es=1); W2 = mat('w2', '#000000', .9, emit='#7fa39d', es=1)
for i, k in enumerate(KINDS): x, z = (i % 3 - 1) * PX, (.5 - i // 3) * PZ - 1.60; text(k[1], x, z, -.6, .27, W1); text(k[2], x, z - .27, -.6, .17, W2)
area((-7, -10, 9), (0, 0, 0), 5, 2300, '#fff4e4'); area((9, -11, 3), (2, 0, -1), 6, 1150, '#dff0f0', False); area((9, 1.0, 7), (2, 0, 0), 3, 800, '#8fe4ea', False); area((-9, 1.0, -5), (-2, 0, 0), 3, 420, '#bfe9e4', False); area((0, -4, 10), (0, 0, 0), 5, 900, '#eef8f6')
cam((0, -30, 0.0), (0, 0, 0), 85, 13.3); render(OUT)
