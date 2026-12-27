"""Stage the mobile set, including the first low-detail pass, without copying desktop data."""
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
DEST = pathlib.Path(sys.argv[1]).resolve()
ASSETS = ROOT / 'assets'
assert DEST.name == 'www' and DEST != ROOT
assert not (DEST / 'assets').exists(), 'Stage into an empty work directory'


def mobile(path):
    bank, *parts = path.parts
    file = path.name
    if file.startswith('.') or path.suffix not in ('.webp', '.png', '.svg', '.json', '.jpg', '.mp3'):
        return False
    if bank == 'cards':
        return file.endswith('-wide.webp')
    if bank == 'tools':
        return file == 'gear_s.json' or bool(re.fullmatch('g_(base|orm|nrm)_[ms][.]webp', file))
    if bank in ('sub','rocket') and len(parts)==1 and (ASSETS / bank / 'm' / file).exists():
        return False
    if bank in ('engine','v8'):
        if file=='mesh.json': return False
        if re.fullmatch('[a-z]_(base|nrm|orm)(_x)?[.]webp',file): return False
    return True


for folder in ('css', 'js'):
    shutil.copytree(ROOT / folder, DEST / folder, ignore=shutil.ignore_patterns('.*', '__pycache__'))
count = total = 0
for src in ASSETS.rglob('*'):
    if not src.is_file() or not mobile(src.relative_to(ASSETS)): continue
    assert not src.is_symlink()
    dst = DEST / src.relative_to(ROOT)
    dst.parent.mkdir(exist_ok=True, parents=True)
    shutil.copyfile(src,dst)
    count += 1
    total += dst.stat().st_size
print(f'手机素材 {count} 个文件，{total / 2**20:.2f} MiB')
