#!/usr/bin/env python3
"""机器入库前的静态检查，几秒钟跑完：python3 tools/check.py [--draft] [id ...]    不写 id 就查全部机器和主界面
--draft 灰盒阶段用：还没做的模型、大图和消息只提醒
✗ 是必须改的，! 是提醒。有 ✗ 时退出码为 1。这里只查命令能查的，画面、手指、难度见 .claude/skills/add-machine/references/accept.md"""
import json, pathlib, re, struct, subprocess, sys
R = pathlib.Path(__file__).resolve().parent.parent; bad = 0; DRAFT = '--draft' in sys.argv
BUTTON = set('继续观看 返回主界面 重新播放 开始游戏 练手 练习工具 重练 主界面 成就 档案 选关 观摩 进入严苛 个人成就 设置 返回 工具提示 开始 严苛 继续 重来 再来 退出 下一台 看穿 跳过 扳手 钳子 焊枪 冷却 油壶 铁锤 重新载入'.split())  # 重新载入只在显卡断线、载入失败时出现
BAN = '毛糙 绝了 利落 抢修 下潜 接诊 出院 登机 工况 下一位 机长 飞机师'.split()
HOSTS = r'https://(cdn\.jsdelivr\.net/npm/|cdnjs\.cloudflare\.com/|fonts\.googleapis\.com|fonts\.gstatic\.com)'
rel = lambda p: str(p.relative_to(R))
def say(ok, text, warn=False):
    global bad; bad += not ok and not warn; print('  ' + ('✓' if ok else '!' if warn else '✗'), text)
def bare(p):  # 去掉注释
    s = p.read_text(); s = re.sub(r'<!--.*?-->', '', s, flags=re.S) if p.suffix == '.html' else s
    return re.sub(r'/\*.*?\*/|(?<![:\'"\\/])//[^\n]*', '', s, flags=re.S)
def closure(page):  # 页面顺着引用能走到的全部代码
    seen, todo, miss = [], [page], []
    while todo:
        p = todo.pop().resolve()
        if p in seen: continue
        if not p.exists(): miss.append(p); continue
        seen.append(p); s = bare(p); refs = re.findall(r'''(?:from|import)\s*\(?\s*['"](\.[^'"\s]+\.js)['"]''', s)
        if p.suffix == '.html': refs += [x for x in re.findall(r'''(?:src|href)=["']([^"']+\.(?:js|css))["']''', s) if '://' not in x]
        todo += [p.parent / x for x in refs]
    return seen, miss
def webp(p):
    b = p.read_bytes()[:30]; k = b[12:16]
    if k == b'VP8X': return 1 + int.from_bytes(b[24:27], 'little'), 1 + int.from_bytes(b[27:30], 'little')
    if k == b'VP8L': n = int.from_bytes(b[21:25], 'little'); return 1 + (n & 0x3fff), 1 + (n >> 14 & 0x3fff)
    return tuple(v & 0x3fff for v in struct.unpack('<HH', b[26:30]))
def code(page, own=()):
    files, miss = closure(page); say(not miss, '引用的文件都在' if not miss else '引用了不存在的文件：' + '、'.join(map(str, miss)))
    out = sorted({u for p in files for u in re.findall(r'''https?://[^\s"'`)]+''', bare(p)) if 'w3.org' not in u and not re.match(HOSTS, u)})
    say(not out, '没有多余的外网地址' if not out else '不能连的外网地址：' + ' '.join(out))
    hit = [f'{w}（{rel(p)}:{i}）' for p in files if p.suffix != '.css' for i, l in enumerate(p.read_text().split('\n'), 1) for w in BAN if re.search(w.replace('机长', '机长(?!度)'), re.sub(r'(?<![:\'"\\/])//.*|/\*.*?\*/|<!--.*?-->', '', l))]
    say(not hit, '没有禁用词' if not hit else f'{len(hit)} 处禁用词：' + '、'.join(hit[:6]) + (' ……' if len(hit) > 6 else ''))
    btn = sorted({t for p in files for t in re.findall(r'<button[^>]*>(?:<(?:b|span)[^>]*>)?([\u4e00-\u9fff][^<$]*)', bare(p))} - BUTTON - set(own))
    say(not btn, '按钮都在词表里' if not btn else '词表以外的按钮：' + '、'.join(btn))
    return ''.join(bare(p) for p in files)
def machine(m):
    i = m['id']; line = m.get('line') or m.get('complaint') or ''; print(f"\n{m.get('name')}（{i}）"); say(bool(re.fullmatch('[a-z0-9]+', i)), 'id 只有小写字母和数字')
    say(2 <= len(m.get('name', '')) <= 5, f"名字 {len(m.get('name', ''))} 个字（2 到 5）"); say(0 < len(line) <= 20, f'主诉 {len(line)} 个字（20 以内）')
    page = R / f'{i}.html'; say(page.exists(), f'有页面 {i}.html' if page.exists() else f'缺页面 {i}.html')
    w = R / f'assets/cards/{i}-wide.webp'
    if w.exists(): z, k = webp(w), w.stat().st_size / 1024; say(z == (1600, 740) and k <= 200, f'主界面大图 {z[0]}×{z[1]}，{k:.0f} KB（1600×740，200 KB 以内）')
    else: say(False, f'缺 {rel(w)}', DRAFT)
    A = R / 'assets' / i; files = [p for p in A.rglob('*') if p.is_file()]
    procedural = i in ('mech','fusion')
    if not procedural: say(bool(files), f"assets/{i}/ {'有' if files else '还没有'}模型和贴图", DRAFT)
    odd = [rel(p) for p in files if p.suffix in ('.glb', '.avif') or p.stat().st_size > 32 << 20]; say(not odd, '没有网页版载不了的格式' if not odd else '网页版载不了：' + '、'.join(odd))
    if (A / 'm').exists(): k = sum(p.stat().st_size for p in (A / 'm').rglob('*') if p.is_file()) / 1048576; say(k <= 8, f'手机档 {k:.1f} MB（8 MB 以内）')
    note = R / f'docs/{i}.md'
    if procedural: note=next((R/'docs/ideas/tornado').glob(f'*-{i}.md'),note)
    say(note.exists(), f'设计文档 {rel(note)}', True)
    # 每一关真正的模型入口。运行时按几何结构生成的机器没有独立贴图烘焙。
    runtime = procedural or i in ('tbm','fan','loco','clock')
    source = R / ('tools/blender/build.py' if i=='engine' else f'js/{i}/body.js' if runtime else f'tools/blender/{i}/build.py')
    if procedural: source = R / f'js/{i}/model.js'
    if i == 'v8': source = R/'tools/blender/v8/build.sh'
    say(source.is_file(), f'{"运行时三维模型" if runtime else "建模入口"} {rel(source)}', DRAFT)
    if page.exists():
        s = code(page, m.get('act', ())); no = [k for k in ('load', 'ready', 'showend', 'done', 'next', 'exit') if not re.search(rf'''['"]{k}['"]''', s)]
        say(not no, '和主界面的消息齐全' if not no else '没找到这些消息：' + ' '.join(no), DRAFT); ok = 'title' in s and 'full-' in s; say(ok, ('支持' if ok else '还不支持') + ' #title 和 #full-0、#full-1'); ok = 'hud.js' in s and 'grip.js' in s; say(ok, '用了共用的操作界面和手势' if ok else '没用共用的 js/hud.js 和 js/grip.js')
js = "import('./js/machines.js').then(m => console.log(JSON.stringify(m.MACHINES)))"
L = json.loads(subprocess.run(['node', '-e', js], cwd=R, capture_output=True, text=True, check=True).stdout); want = [a for a in sys.argv[1:] if a != '--draft']
gone = set(want) - {m['id'] for m in L}
if gone: sys.exit('js/machines.js 里没有：' + ' '.join(gone))
say(len({m['id'] for m in L}) == len(L), f'机器清单 {len(L)} 台，编号不重复')
for m in L:
    if not want or m['id'] in want: machine(m)
if not want:
    for n in ('index.html', 'home.html'):
        print('\n' + n); say((R / n).exists(), '有' if (R / n).exists() else '还没有这个页面'); (R / n).exists() and code(R / n)
print(f'\n{bad} 处要改' if bad else '\n全部通过'); sys.exit(bool(bad))
