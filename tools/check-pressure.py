#!/usr/bin/env python3
"""在独立浏览器里采集八关风险与操作记录。用 --apk 读取安装包，或先运行 python3 tools/serve.py 8810。
python3 tools/check-pressure.py --out /tmp/eight-pressure --reps 4
可指定 --ids v8 clock、--policy fixed0、--think 2.5、--hands L 或 --hard。
"""
import argparse, datetime, gzip, json, pathlib, re, sys, time
import mimetypes, zipfile
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

root=pathlib.Path(__file__).resolve().parent
ids='engine sub v8 tbm fan loco clock rocket'.split()
ap=argparse.ArgumentParser()
ap.add_argument('--out',type=pathlib.Path,required=True)
ap.add_argument('--port',type=int,default=8810)
ap.add_argument('--apk',type=pathlib.Path,help='Use the app as the entire game source. Does not need a running server.')
ap.add_argument('--ids',nargs='+',default=ids,choices=ids)
ap.add_argument('--reps',type=int,default=2);ap.add_argument('--think',type=float,default=1.25)
ap.add_argument('--policy',choices=['normal','fixed0','fixed1','straight'],default='normal')
ap.add_argument('--slow',type=float,default=1);ap.add_argument('--hands',default='RL')
ap.add_argument('--tapping',choices=['beat','blind','rush'],default='beat')
ap.add_argument('--interrupt',action='store_true')
ap.add_argument('--dual',action='store_true',help='Simulate a separate thumb following the crew warning while the repair finger is busy (loco or clock)')
ap.add_argument('--visible',action='store_true',help='Use only the red ring and return arrows to initiate non-tutorial crew taps')
ap.add_argument('--hard',action='store_true')
ap.add_argument('--seed',type=int,default=14082)
opt=ap.parse_args()

if not re.fullmatch('[RL]{1,2}',opt.hands) or len(set(opt.hands))!=len(opt.hands):
    ap.error('hands must be R, L, RL or LR')
if opt.reps<1 or opt.think<0 or opt.slow<=0: ap.error('invalid workload')
if opt.dual and (opt.interrupt or opt.policy!='normal' or set(opt.ids)-{'clock','loco'}):
    ap.error('--dual requires --ids loco clock or either of them and the normal policy without --interrupt')
if opt.policy=='straight' and opt.ids!=['clock']:ap.error('--policy straight only applies to the navigation clock')
if opt.visible and (not opt.dual or opt.hard):
    ap.error('--visible needs --dual and the standard difficulty')
target=opt.out.resolve()
target.mkdir(parents=True,exist_ok=True)
base=f'http://127.0.0.1:{opt.port}'
study=(root/'test/pressure.js').read_text()
site={}
if opt.apk:
    with zipfile.ZipFile(opt.apk) as apk:
        for entry in apk.namelist():
            if entry.startswith('assets/www/') and not entry.endswith('/'):
                site[entry[len('assets/www/'):]]=apk.read(entry)
    for name in ('look.js','thumb.js','play.js','helm.js'):
        site['tools/test/'+name]=(root/'test'/name).read_bytes()

def route_game(route):
    url=route.request.url
    if not url.startswith(base+'/'):return route.abort()
    if not opt.apk:return route.continue_()
    key=unquote(urlsplit(url).path).lstrip('/')
    if key=='favicon.ico':return route.fulfill(status=204)
    if key not in site:return route.fulfill(status=404)
    mime=mimetypes.guess_type(key)[0] or 'application/octet-stream'
    return route.fulfill(body=site[key],content_type=mime)

def collect(browser,id,hand,seed):
    err=[];started=time.time()
    c=browser.new_context(viewport={'width':764,'height':353},has_touch=True,is_mobile=True,device_scale_factor=1)
    c.add_init_script('''{window.JH_HOLD=true;window.JH_BOT=true;let n='''+str(seed)+''';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}''')
    c.route("**/*",route_game)
    p=c.new_page();p.on('pageerror',lambda e:err.append(e.stack or str(e)))
    p.on('response',lambda r:err.append(str(r.status)+' '+r.url.replace(base,'')) if r.status>=400 else None)
    meta={'id':id,'hand':hand,'seed':seed,'think':opt.think,'slow':opt.slow,'policy':opt.policy,'interrupt':opt.interrupt,'tapping':opt.tapping,'hard':opt.hard}
    if opt.dual:meta['dual']=True
    if opt.visible:meta['visible']=True
    name=f"{id}-{hand}-{seed}";data={}
    try:
        p.goto(f'{base}/{id}.html?phone#full-{int(opt.hard)}',wait_until='domcontentloaded')
        p.wait_for_function('window.JH?.G?.hud?.on && window.JH?.G?.state==="play"',timeout=60000)
        p.evaluate('''(input)=>{window.finished=false;('''+study+''')(input).then(v=>window.finalData=v).catch(e=>window.errDump=e.stack).finally(()=>window.finished=true)}''',meta)
        p.wait_for_function('window.finished',timeout=105000)
        data=p.evaluate('window.finalData||{error:window.errDump}')
        if data.get('error'):err.append(data['error'])
        if 'trace' in data:
            with gzip.open(target/(name+'.json.gz'),'wt',encoding='utf8',compresslevel=6) as f:
                json.dump({'meta':meta,'columns':data.pop('columns'),'trace':data.pop('trace'),'changes':data.pop('changes')},f,ensure_ascii=False,separators=(',',':'))
    except Exception as e: err.append(str(e))
    finally:c.close()
    row={**meta,**data,'errors':list(dict.fromkeys(err))[:5]}
    (target/(name+'.json')).write_text(json.dumps(row,ensure_ascii=False,separators=(',',':')))
    print(f"{id}-{hand} {seed}: {row.get('rank','?')} win={row.get('win',False)}, active={row.get('active')}, n={row.get('repairs')}, min={row.get('min')}, peak={row.get('peak')}, {str(row.get('why',''))[:80]}, errors={str(row.get('errors'))[:125]}, took {time.time()-started:.1f}s",flush=True)
    return row

with sync_playwright() as driver:
    browser=driver.chromium.launch(channel='chrome',headless=True,
        args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
    run={'captured':datetime.datetime.now().astimezone().isoformat(),'chrome':browser.version,'runs':[]}
    if opt.apk:run['build']=opt.apk.name
    for i in range(opt.reps):
        for hand in opt.hands:
            for id in opt.ids:
                run['runs'].append(collect(browser,id,hand,opt.seed+i*101))
                (target/'stats.json').write_text(json.dumps(run,ensure_ascii=False,indent=2))
    # Each isolated context is already closed. Let the Playwright context manager stop its
    # driver and browser together. On macOS another browser.close() can hang after Chrome exits.
print('通过',sum(int(r.get('win',False)) for r in run['runs']),'/',len(run['runs']))
# 固定档、慢手或故意错拍可以失败。脚本异常和触点问题才使采集命令失败。
if any(r.get('errors') or r.get('issues') for r in run['runs']):sys.exit(1)
