#!/usr/bin/env python3
"""从样板生成一台新机器的空架子：python3 tools/new.py <id> <名字>      例如 python3 tools/new.py demo 样板机
id 只用小写字母和数字，字母开头，定了就不改（玩家的成绩按它存）；名字两到五个字。
生成 <id>.html、css/<id>.css、js/<id>/、assets/cards/<id>-wide.webp，并在 js/machines.js 末尾加一项。不改一行就能从主界面进去玩。
有同名的文件就停下，什么都不动。撤掉重来：把上面几样删掉，再删掉 js/machines.js 里那一行。"""
import pathlib, re, shutil, sys
R = pathlib.Path(__file__).resolve().parent.parent; S = R / 'tools/starter'
if len(sys.argv) != 3: sys.exit(__doc__)
i, name = sys.argv[1:]
if not re.fullmatch('[a-z][a-z0-9]*', i): sys.exit(f'id 只能用小写字母和数字，字母开头：{i}')
if not re.fullmatch(r'\w{2,5}', name): sys.exit(f'名字要两到五个字，不带标点和空格：{name}')
out = [R / f'{i}.html', R / f'css/{i}.css', R / f'js/{i}', R / f'assets/cards/{i}-wide.webp']; page, css, js, card = out
have = [str(p.relative_to(R)) for p in out if p.exists()]
if have: sys.exit('已经有了，没有动任何文件：' + '、'.join(have))
M = R / 'js/machines.js'; m = M.read_text(encoding='utf-8')
if re.search(rf"\bid: '{i}'", m): sys.exit(f'js/machines.js 里已经有 {i}，没有动任何文件')
if len(re.findall(r'^\];', m, re.M)) != 1: sys.exit('js/machines.js 的格式变了，找不到清单的结尾，没有动任何文件')
used = {c.lower() for c in re.findall(r'#[0-9a-fA-F]{6}', m)}; color = next((c for c in ('#6fb7c9', '#e08a5b', '#a9a4dc', '#d98fa4', '#8fc48a') if c not in used), '#c9c2a8')
def put(a, b): b.write_text(a.read_text(encoding='utf-8').replace('__ID__', i).replace('__NAME__', name), encoding='utf-8')
js.mkdir(parents=True); put(S / 'page.html', page); put(S / 'page.css', css); shutil.copyfile(S / 'card.webp', card)
for f in sorted((S / 'js').glob('*.js')): put(f, js / f.name)
M.write_text(re.sub(r'^\];', f"  {{ id: '{i}', name: '{name}', line: '主轴越转越慢，再不修就停了。', color: '{color}', still: 'assets/cards/{i}-wide.webp', page: '{i}.html' }},\n];", m, flags=re.M), encoding='utf-8')
print(f"""好了。看：python3 tools/serve.py 8808，打开 http://localhost:8808/?phone ，滑到{name}；直接开修是 {i}.html?phone#full-0
检查：python3 tools/check.py --draft {i}
从 js/{i}/ 的 layout.js、tools.js、faults.js、mission.js 改起；主诉和颜色在 js/machines.js""")
