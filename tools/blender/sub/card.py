"""选关大图里的深潜器：Blender -b --factory-startup -P tools/blender/sub/card.py -- [输出.webp] [采样数] [缩放] [转角] [机位压低]
布景、灯光和压缩都在 card_stage.py，那是从发动机那边原样复制来的，两张图才是一套；要改布景两边一起改。
材质、字、掉漆和水渍在 look.py，和标杆图同一套"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); os.environ.setdefault('SUB_FULL', '1'); os.environ.setdefault('SUB_WEAR', '1')
from look import *
from card_stage import stage, shoot
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; out = a[0] if a and a[0] != '-' else os.path.join(ROOT, 'assets/cards/sub.webp'); spp = int(a[1]) if len(a) > 1 else 256; sc_ = float(a[2]) if len(a) > 2 else 1.; turn = float(a[3]) if len(a) > 3 else .80
bpy.ops.wm.read_factory_settings(use_empty=True); build(); sc = gpu()
for e in DECALS:
    if e.get('text') == '渊 07': e['p'][0] -= .17; e['s'] = [1.30, .56]  # 斜着看灯架会挡住字，往后挪一点
objects()
# 滑橇斜撑的上端：正面看不到，斜着看是悬空的，大图里补上横梁
for x in (-3.6, -1.65, .6, 1.8): add('bar', join(sweep([(x, -2.60, -.82), (x, -2.60, .74)], .055, 16, 'ti'), *[ring(.05, .085, .07, 24, .01, 'steel').at(x, -2.60, z) for z in (-.86, .70)]))
# 舱里亮着自己的灯，暖一点，和外面的冷光分开
for k, q in LAMPS: l = bpy.data.lights.new('lamp', 'POINT'); l.energy = 20 if k < 4 else 26; l.color = (1, .84, .62); l.shadow_soft_size = .1; o = bpy.data.objects.new('lamp', l); o.location = (q[0], q[1] - .12, q[2] + .08); sc.collection.objects.link(o)
A = np.concatenate([np.array(pc.v) for _, pc in STAT]); lo, hi = A.min(0), A.max(0); print('## 包围盒', lo.round(2), hi.round(2)); keep = float(a[4]) if len(a) > 4 else .76
stage((lo[0] * keep * .93, lo[1], -1.6), (hi[0] * keep * 1.22, hi[1], .8), turn=turn, drop=0.); shoot(out, spp, sc_)
