#!/usr/bin/env python3
"""Force Android-like horizontal display insets, then check the full playable target areas."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('--base',default='http://127.0.0.1:8810')
ap.add_argument('--out',type=Path,required=True)
ap.add_argument('--stages',nargs='+',default='engine sub v8 tbm fan loco clock rocket'.split())
opt=ap.parse_args()
opt.out.mkdir(exist_ok=True,parents=True)
report=[];errors=[]
with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
  for machine in opt.stages:
    c=browser.new_context(is_mobile=True,has_touch=True,viewport={'width':764,'height':353},device_scale_factor=1)
    c.add_init_script('window.JH_HOLD=true;window.JH_BOT=true')
    c.route('**/favicon.ico',lambda r:r.fulfill(status=204))
    p=c.new_page()
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    p.goto(f'{opt.base}/{machine}.html?phone#full-0')
    p.wait_for_function('window.JH?.G?.hud?.on && JH.G.state==="play"')
    p.evaluate("""async()=>{
      const {Player}=await import('/tools/test/play.js');
      const pl=new Player(window);
      let reached=false;
      for(let i=0;i<550;i++){
        await pl.step(8);
        if(await pl.story()) continue;
        // Rocket 1 deliberately hides both leaks on depressurization. The first actual
        // repair can start here even though neither spot is painted until the player taps it.
        const e=JH.G.ep;
        const recalled=location.pathname.endsWith('/rocket.html') && e.stage===1 && !e.on && e.leaks.length===2;
        if(!pl.hud.les && !pl.hud.calling && !JH.G.sim.lesson && pl.hud.host.ready() &&
           (recalled || pl.spot() || JH.G.scan && pl.look.d.cards?.length)){reached=true;break;}
      }
      if(!reached || !pl.hud.on || !pl.hud.host.live())throw Error('layout test never reached live controls');
      pl.free(true);
      JH.frame(1/60,true);
    }""")
    for w,h in [(764,353),(750,270),(650,390),(844,390),(904,407),(854,480)]:
      p.set_viewport_size({'width':w,'height':h})
      for left,right in [(68,0),(0,68),(0,0)]:
        # Same custom properties that the Android adapter forwards to each iframe.
        row=p.evaluate("""async ([l,r])=>{
          const game=JH.G,h=game.hud,E=h.e;
          for(const [k,v] of [['--sl',l],['--sr',r]])document.documentElement.style.setProperty(k,v+'px');
          await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)));
          h.room();JH.frame(1/60,true);
          const get=e=>e.getBoundingClientRect();
          const rect=e=>{const b=get(e);return [b.left,b.top,b.right,b.bottom].map(n=>Math.round(n*10)/10)};
          const leftPad=E.helmR || E.pal;
          const bad=[];
          const points=[...h.tools,E.pz,...(E.helmR?[E.helmL,E.helmR]:[])];
          for(const b of points){
            const q=get(b);
            if(q.left<l-.5||q.right>innerWidth-r+.5||q.top<0||q.bottom>innerHeight+.5)bad.push(['edge',b.className,rect(b)]);
            for(const u of [.12,.5,.88]) {
              const owner=document.elementFromPoint(q.left+q.width*u,q.top+q.height*.5);
              if(!b.contains(owner))bad.push(['touch',b.className,u,owner?.className]);
            }
          }
          const gap=get(E.rail).left-get(leftPad).right;
          if(gap<4)bad.push(['helm',gap]);
          if(!E.helmR&&get(E.rail).right>innerWidth-r-4-get(E.pal).width-16)bad.push(['other-side',rect(E.rail)]);
          return {gap,rail:rect(E.rail),leftPad:rect(leftPad),bad};
        }""",[left,right])
        row.update(id=machine,w=w,h=h,sl=left,sr=right)
        report.append(row)
        if row['bad'] or (machine=='clock' and left==68 and w in (764,650)):
          p.screenshot(path=opt.out/f'{machine}-{w}x{h}-{left}-{right}.png')
        if row['bad']:print('FAIL',machine,w,left,right,row['bad'][:3],flush=True)
    c.close()
    print(machine,'checked',len(report),'layouts',flush=True)
    (opt.out/'results.json').write_text(json.dumps({'tests':report,'errors':errors},ensure_ascii=False,indent=2))
assert not errors and not any(r['bad'] for r in report),(errors[:3],sum(bool(r['bad'])for r in report))
