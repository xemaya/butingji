"""Cycles 标杆静帧。机位和 view.html 的 S.shot({ v }) 一一对应：still.py -- 输出目录 名字:开盖:抽齿轮:转角 …"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from scene import *; import mats, cylinder, core, assemble
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; out = a[0] if a else os.path.join(HERE, 'build'); a = a[1:] or ['all:0:0:.6', 'cyl:0:0:.6', 'gear:1:0:.6', 'crank:1:1:.6']; SPP = int(os.environ.get('SPP', 160))
V = {'all': ((2.5, 1.5, 14.5), (0, 0, 0)), 'cyl': ((-1.2, 3.4, 5.6), (0, 2.75, .3)), 'front': ((.8, .8, 7), (0, 0, .3)), 'crank': ((0, -.5, 4.6), (0, -.5, .2)), 'back': ((5, 3, -9), (0, 0, -1)), 'gear': ((.9, .9, 2.6), (.2, .2, .4)), 'side': ((-3.4, 3.6, 3.4), (-.6, 1.6, .1)), 'rods': ((-.9, .5, 1.9), (0, .3, 0)), 'plug': ((-.9, 4.3, 2.2), (0, 3.65, .4))}
sc = reset(); M = mats.build(); R = Reg(); cylinder.add(R); core.add(R); lights(sc); c = bpy.data.collections.new('engine'); sc.collection.children.link(c); me = {}
for s in a:
    n, op, go, ang = s.split(':'); W = assemble.poses(float(ang), float(op), float(go)); [bpy.data.objects.remove(o) for o in list(c.objects)]
    for i, p in enumerate(R.parts):
        if p['node'] in W: me[i] = me.get(i) or to_mesh(p['node'], p['geo'], M[p['mat']]); [ob(p['node'], me[i], c, w @ m) for w in W[p['node']] for m in p['tfs']]
    p, l = V[n]; cam(sc, p, l); shoot(sc, f'{out}/still_{n}.jpg', 1360, 800, SPP)
