"""blender -b --factory-startup --python build.py -- a|b|c|d|e [分辨率]
a 气缸、b 机匣机架桨前盖、c 齿轮曲轴连杆、d 前两台的工具、e 之后公用的六件工具。每张图集一个进程：建模、展开、烘焙、转 WebP。分辨率写 0 只出网格"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import time; t0 = time.time()
from scene import *; import mats, cylinder, core, tools, bake, textures
a = sys.argv[sys.argv.index('--') + 1:]; stage = a[0]; res = int(a[1]) if len(a) > 1 else 2048; OUT = os.path.join(HERE, 'build'); os.makedirs(OUT, exist_ok=True); ROOT = os.path.join(HERE, '..', '..', 'assets')
sc = reset(); M = mats.build(); R = Reg()
if stage in 'abcde':
    if stage == 'd': tools.add(R)
    elif stage == 'e': tools.add6(R)
    else: cylinder.add(R); core.add(R)
    B = bake.Bake(sc, R, M, stage); B.mesh(OUT)
    if res: B.run(OUT, res); textures.convert(OUT, {stage: os.path.join(ROOT, 'tools' if stage in 'de' else 'engine')}, stage)
print(f'{stage} {time.time() - t0:.0f}s')
