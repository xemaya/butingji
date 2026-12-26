#!/usr/bin/env python3
"""Run the touch harness in fresh contexts. Requires Playwright + Chromium and tools/serve.py."""
import argparse, os, json, pathlib, sys, time
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser()
ap.add_argument('ids', nargs='*')
ap.add_argument('--base',default='http://127.0.0.1:8810')
ap.add_argument('--out', type=pathlib.Path, required=True)
ap.add_argument('--do',default='game,slips')
ap.add_argument('--size',default='764x353')
ap.add_argument('--slow',type=float,default=1)
ap.add_argument('--seed',type=int,default=14082)
ap.add_argument('--timeout',type=int,default=420)
args=ap.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
nfail=0
with sync_playwright() as pw:
    app=pw.chromium.launch(channel=os.environ.get('CHROME_CHANNEL','chrome'),headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
    if not args.ids:
        p=app.new_page()
        p.goto(args.base+'/tools/test/')
        args.ids=p.evaluate("async () => (await import('/js/machines.js')).MACHINES.map(m=>m.id)")
        p.close()
    for name in args.ids:
        c=app.new_context(has_touch=True,viewport={'width':1500,'height':940})
        if args.seed:
            c.add_init_script(f"{{ let n={args.seed}; Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296); }}")
        p=c.new_page()
        errs=[]
        p.on('pageerror', lambda err: errs.append(err.stack or str(err)))
        p.on('response', lambda r: errs.append(str(r.status)+' '+r.url) if r.status>=400 else None)
        t=time.time()
        print('Start',name,args.do,args.size,flush=True)
        try:
            p.goto(f'{args.base}/tools/test/?id={name}&do={args.do}&size={args.size}&slow={args.slow}',wait_until='domcontentloaded')
            p.wait_for_function('window.DONE',timeout=args.timeout*1000)
        except Exception as e: errs.append(str(e))
        body=p.evaluate("window.report?.() || document.body.innerText")
        ok=body.endswith('全部通过') and not errs
        if not ok:
            nfail+=1
            p.screenshot(path=str(args.out/(name+'.png')),full_page=True)
        report=body+'\n'+'\n'.join(errs[:8])
        (args.out/(name+'.txt')).write_text(report)
        print(name,round(time.time()-t,1),body.splitlines()[-1],errs[:2],flush=True)
        for s in body.splitlines():
            if s.startswith('不过') or '评级' in s:print(s[:230],flush=True)
        c.close()
    app.close()
sys.exit(bool(nfail))
