# 顺着引用把用到的 three.js 文件收进 tools/android/three：python3 tools/android/three.py <three 0.170 的文件夹>
# 只有代码里新用到别的附加文件时才要重跑
import re, sys, pathlib, shutil
HERE = pathlib.Path(__file__).resolve().parent; SRC, OUT = pathlib.Path(sys.argv[1]).resolve(), HERE / 'three'; JSM = SRC / 'examples/jsm'
assert '"version": "0.170.0"' in (SRC / 'package.json').read_text(), '版本要和网页用的一样：0.170.0'
root = HERE.parent.parent; code = list((root / 'js').rglob('*.js')) + list(root.glob('*.html'))
todo = {m for p in code for m in re.findall(r'three/addons/([\w./-]+\.js)', p.read_text())}; done = set()
while todo:
    f = todo.pop(); done.add(f)
    for m in re.findall(r'''(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]''', (JSM / f).read_text()):
        g = str((JSM / f).parent.joinpath(m).resolve().relative_to(JSM))
        if g not in done: todo.add(g)
shutil.rmtree(OUT, ignore_errors=True)
for f in sorted(done): (OUT / 'jsm' / f).parent.mkdir(parents=True, exist_ok=True); shutil.copy(JSM / f, OUT / 'jsm' / f)
for f in ('build/three.module.min.js', 'LICENSE'): shutil.copy(SRC / f, OUT)
print(len(done), '个附加文件：', ' '.join(sorted(done)))
