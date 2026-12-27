#!/usr/bin/env python3
"""Exercise real menu buttons with mobile touch in an isolated browser context."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse, time, json, sys

ap=argparse.ArgumentParser()
ap.add_argument('--out',required=True,type=Path)
ap.add_argument('--base',default='http://127.0.0.1:8810')
ap.add_argument('--sizes',default='764x353,750x270,650x390,844x390,1360x800')
ap.add_argument('--full',action='store_true')
ap.add_argument('--desktop',action='store_true',help='Use desktop-size models, mouse, and all stage previews')
args=ap.parse_args()
args.out.mkdir(exist_ok=True,parents=True)
errors=[]
def check(response):
    if response.status>=400 or not response.url.startswith(args.base):
        errors.append((response.url,response.status))

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
    for dim in args.sizes.split(','):
        w,h=map(int,dim.split('x'))
        c=browser.new_context(viewport={'width':w,'height':h},has_touch=not args.desktop,device_scale_factor=1)
        c.route('**/favicon.ico',lambda route:route.fulfill(status=204))
        p=c.new_page(); p.set_default_timeout(14000)
        p.on('response',check)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda e:print(e.type,e.text[:160],flush=True) if e.type=='error' else None)
        p.goto(args.base+'/index.html'+('' if args.desktop else '?phone'),wait_until='domcontentloaded')
        p.wait_for_function('window.frames[0]?.HOME?.s?.live?.ready')
        home=p.frames[1]
        home.locator('#boot-desk').wait_for(state='hidden')
        def click(loc):
            return loc.click() if args.desktop else loc.tap()
        def tap(what):
            click(home.locator(what))
        def snap(key):
            p.wait_for_timeout(280)
            p.screenshot(path=str(args.out/f'{key}-{dim}.png'))
            out=home.evaluate("""()=>Array.from(document.querySelectorAll('button')).filter(e=>{
             const r=e.getBoundingClientRect();return e.offsetHeight && getComputedStyle(e).visibility==='visible' && (r.left<-.1||r.right>innerWidth+.1||r.top<-.1||r.bottom>innerHeight+.1)
            }).map(x=>x.textContent)""")
            if out: errors.append((key,dim,out))
            if key.startswith('desktop-stage-') or key=='select':
                margin = home.evaluate('''()=>{
                  const r=document.querySelector('.po.on h1').getBoundingClientRect();
                  return innerWidth*.518-r.bottom*.1361-r.right;
                }''')
                if margin<4: errors.append((key,dim,'title outside panel',margin))
        try:
            snap('title')
            tap('[data-action="practice"]')
            home.wait_for_function("document.querySelectorAll('.bench nav img').length===6 && [...document.querySelectorAll('.bench nav img')].every(x=>x.naturalWidth)")
            snap('practice')
            tap('[data-instrument="4"]')
            snap('practice-scan')
            p.keyboard.press('Escape')
            home.locator('.bench').wait_for(state='detached')
            for what in ['options','badges','case','grid']:
                tap('[data-action="'+what+'"]')
                snap(what)
                if what=='options':
                    for k in ['assist','buzz','sound','music','motion']:
                        loc=home.locator('[data-action="toggle-'+k+'"]')
                        v=loc.get_attribute('aria-checked');click(loc)
                        assert v!=loc.get_attribute('aria-checked'), k
                        click(loc)
                if what!='grid': tap('[data-action="close"]')
            if args.desktop:
                for i in [1,7,0,3,4,5,6]:
                    tap('[data-action="pick-'+str(i)+'"]')
                    home.wait_for_function('(i)=>HOME.s.live?.i===i && HOME.s.live?.ready',arg=i,timeout=45000)
                    p.wait_for_timeout(1200)
                    snap('desktop-stage-'+str(i+1))
                    tap('#dots .n')
            tap('[data-action="pick-2"]')
            home.wait_for_function('HOME.s.cur===2 && HOME.s.live?.ready')
            p.wait_for_timeout(500);snap('select')
            tap('[data-action="home"]')
            if args.full:
                tap('.desk-play');home.wait_for_function('HOME.s.state==="play"')
                p.wait_for_timeout(500);snap('start')
            print(dim,'OK',errors,flush=True)
        except Exception as e:
            print('FAIL',dim,str(e),errors,flush=True)
            p.screenshot(path=str(args.out/f'error-{dim}.png'));raise
        p.goto('about:blank',wait_until='commit')
        c.close()
if errors: sys.exit(1)
