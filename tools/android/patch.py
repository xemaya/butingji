# 把网页改成离线能跑：3D 库改用包里的；字体改成不挡启动，有网用原来的字体，没网用手机自带的
import re, sys, pathlib
W = pathlib.Path(sys.argv[1]); CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/'
for f in sorted(W.glob('*.html')):
    s = f.read_text(); assert s.count('</title>') == 1, f'{f.name} 要有一个 </title>'
    s = s.replace('./tools/android/three/', './three/').replace(CDN + 'build/three.module.min.js', './three/three.module.min.js').replace(CDN + 'examples/jsm/', './three/jsm/')
    s = re.sub(r'<link rel="stylesheet" href="(https://fonts\.googleapis\.com/[^"]+)">', r'<link rel="stylesheet" href="\1" media="print" onload="this.media=' + "'all'" + r'">', s)
    f.write_text(s.replace('</title>', '</title>\n<script src="./app.js"></script>'))
code = [p for p in W.rglob('*') if p.suffix in ('.html', '.js', '.css') and W / 'three' not in p.parents]
left = {m.split('?')[0] for p in code for m in re.findall(r'https?://[^\s"\'`)]+', re.sub(r'/\*.*?\*/|(?<!:)//[^\n]*', '', p.read_text(), flags=re.S)) if 'w3.org' not in m}
print('还会连的外网地址：', sorted(left) or '没有'); bad = [u for u in left if not re.match(r'https://fonts\.(googleapis|gstatic)\.com', u)]; assert not bad, f'包里不该再连这些：{bad}'
# 每一处引用都要在包里找得到
miss = []
for p in list(W.rglob('*.js')) + list(W.glob('*.html')):
    if p.name == 'three.module.min.js': continue
    for m in re.findall(r'''(?:from|import)\s*\(?\s*['"]([^'"\s]+\.js)['"]''', p.read_text()):
        t = W / 'three/jsm' / m[len('three/addons/'):] if m.startswith('three/addons/') else p.parent / m if m.startswith('.') else None
        if t is None or not t.exists(): miss.append(f'{p.relative_to(W)} 引用 {m}')
assert not miss, '\n缺文件：\n' + '\n'.join(miss) + '\n如果缺的是 three/addons，用 tools/android/three.py 补'
