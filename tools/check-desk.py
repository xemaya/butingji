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

def check_title(home):
    # 检查实际着色。即使路径存在，横线也可能只画出下面的黑影。
    visible=home.locator('.desk-logo svg').evaluate("""async svg=>{
      const img=new Image(), canvas=document.createElement('canvas');
      const {width,height}=svg.viewBox.baseVal;
      canvas.width=width; canvas.height=height;
      img.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();
      const ctx=canvas.getContext('2d');
      ctx.drawImage(img,0,0,width,height);
      // 「风」顶横的左、中、右，避开与两侧竖笔相交的部分。
      return [156,176,196].every(x=>{
        const [r,g,b,a]=ctx.getImageData(x,17,1,1).data;
        return a>240 && Math.min(r,g,b)>180;
      });
    }""")
    assert visible,'标题「风」的顶横没有正常着色'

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
        try:
            snap('title')
            check_title(home)
            tap('[data-action="practice"]')
            home.wait_for_function("document.querySelectorAll('.bench nav img').length===6 && [...document.querySelectorAll('.bench nav img')].every(x=>x.naturalWidth)")
            snap('practice')
            tap('[data-instrument="4"]')
            snap('practice-scan')
            p.keyboard.press('Escape')
            home.locator('.bench').wait_for(state='detached')
            for what in ['options','badges','case']:
                tap('[data-action="'+what+'"]')
                snap(what)
                if what=='options':
                    for k in ['assist','buzz','sound','motion']:
                        loc=home.locator('[data-action="toggle-'+k+'"]')
                        v=loc.get_attribute('aria-checked');click(loc)
                        assert v!=loc.get_attribute('aria-checked'), k
                        click(loc)
                    for mix in ['sfx','music']:
                        slider=home.locator(f'input[data-mix="{mix}"]')
                        slider.fill('70')
                        assert int(home.evaluate("m=>JSON.parse(localStorage.getItem('butingji.'+m+'Level'))",mix))==70
                tap('[data-action="close"]')
            if args.desktop:
                for i in range(1,8):
                    tap('[data-action="next"]')
                    home.wait_for_function('(i)=>HOME.s.live?.i===i && HOME.s.live?.ready',arg=i,timeout=45000)
                    p.wait_for_timeout(900)
                    snap('desktop-stage-'+str(i+1))
                tap('[data-action="next"]')
            tap('[data-action="prev"]')
            assert home.evaluate("HOME.s.cur===7")
            for _ in range(3):tap('[data-action="next"]')
            home.wait_for_function('HOME.s.cur===2 && HOME.s.live?.ready')
            tap('[data-action="stage-3"]')
            p.wait_for_timeout(400)
            snap('select')
            assert home.locator('.desk-stages [aria-pressed=true]').get_attribute('data-action')=='stage-3'
            tap('[data-action="film"]')
            home.wait_for_function("HOME.s.state==='show'")
            p.wait_for_timeout(400)
            if args.desktop: p.mouse.click(int(w*.7),int(h*.45))
            else: p.touchscreen.tap(int(w*.7),int(h*.45))
            home.locator('#reel-menu').wait_for(state='visible')
            snap('reel')
            tap('[data-reel="exit"]')
            assert home.evaluate("HOME.s.state==='title'&&HOME.s.cur===2&&HOME.s.frames===1")
            if args.full:
                tap('.desk-play');home.wait_for_function('HOME.s.state==="play"')
                home.wait_for_function('frames[0].JH.G.raceId===3 && frames[0].JH.G.state==="play"')
                snap('start')
            print(dim,'OK',errors,flush=True)
        except Exception as e:
            print('FAIL',dim,str(e),errors,flush=True)
            p.screenshot(path=str(args.out/f'error-{dim}.png'));raise
        p.goto('about:blank',wait_until='commit')
        c.close()
if errors: sys.exit(1)
