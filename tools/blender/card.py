"""选关大图里的发动机：card.py -- [输出.webp] [采样数] [缩放]"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from scene import *; import mats, cylinder, core, assemble; from card_stage import stage, shoot
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; out = a[0] if a else os.path.join(HERE, '../../assets/cards/engine.webp')
sc = reset(); M = mats.build(); R = Reg(); cylinder.add(R); core.add(R); assemble.place(sc, R, M, a=.62, skip=('prop', 'frame'))
# 发动机架：两条斜腿、横梁和脚轮，托着后面的安装环
C = bpy.data.collections.new('stand'); sc.collection.children.link(C); y0 = -4.35 - .435; tube = lambda a, b, r: sweep([a, tuple((p + q) / 2 for p, q in zip(a, b)), b], r, raw=True, m=20)
G = [tube((s * 1.15, -.9, -2.5), (s * 2.5, y0 + .42, -2.7), .13) for s in (-1, 1)] + [tube((s * 2.5, y0 + .42, -4.4), (s * 2.5, y0 + .42, 1.7), .12) for s in (-1, 1)] + [tube((-2.5, y0 + .42, z), (2.5, y0 + .42, z), .09) for z in (-4.2, 1.5)] + [tube((-1.9, -2.7, -2.6), (1.9, -2.7, -2.6), .10)]
for i, g in enumerate(G): ob(f'stand{i}', to_mesh(f'stand{i}', g, M['steel']), C)
for x in (-2.5, 2.5):
    for z in (-4.2, 1.5): ob('wheel', to_mesh('wheel', lathe([(0, -.09), (.24, -.09, .03), (.24, .09, .03), (0, .09)], 40, 3), M['rubber']), C, T(x, y0 + .24, z) @ RY(pi / 2))
stage((-4.35, -4.35, -1.2), (4.35, 4.35, 1.), turn=.36); shoot(out, int(a[1]) if len(a) > 1 else 256, float(a[2]) if len(a) > 2 else 1.)
