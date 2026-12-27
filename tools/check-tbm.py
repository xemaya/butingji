#!/usr/bin/env python3
"""Check the displayed balance controls and compare the forged dial with visible ground cues."""
import argparse, json, mimetypes, zipfile
from pathlib import Path
from urllib.parse import unquote,urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser()
ap.add_argument('--apk',type=Path)
ap.add_argument('--out',type=Path,required=True)
ap.add_argument('--size',default='764x353')
ap.add_argument('--seed',type=int,default=71)
o=ap.parse_args()
o.out.mkdir(exist_ok=True,parents=True)
apk=zipfile.ZipFile(o.apk) if o.apk else None
w,h=map(int,o.size.split('x'))
errors=[];runs=[]
def serve(route):
    url=urlsplit(route.request.url)
    path=unquote(url.path).lstrip('/')
    if path=='favicon.ico':return route.fulfill(status=204)
    target=(root/path).resolve()
    if url.hostname!='localhost' or not target.is_relative_to(root):return route.abort()
    try:
        body=apk.read('assets/www/'+path) if apk and not path.startswith('tools/test/') else target.read_bytes()
        return route.fulfill(body=body,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
    except (FileNotFoundError,KeyError):
        errors.append(path);return route.fulfill(status=404,body='missing')
def start(b,ep,hard):
    ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=1)
    ctx.add_init_script('{window.JH_HOLD=window.JH_BOT=true;let n='+str(o.seed)+';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}')
    p=ctx.new_page()
    ctx.route('**/*',serve)
    p.on('pageerror',lambda e:errors.append(e.stack[:500]))
    p.goto(f'http://localhost/tbm.html?phone&episode={ep}#full-{int(hard)}',wait_until='domcontentloaded')
    p.wait_for_function('window.JH?.G?.hud?.on')
    return ctx,p
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-background-timer-throttling','--enable-unsafe-swiftshader'])
    ctx,p=start(b,2,False)
    p.evaluate("""async()=>{
        const {Player}=await import('/tools/test/play.js');
        const r=window.hand=new Player(window);
        for(let i=0;i<250&&!r.hud.les;i++){
            if(r.hud.calling)await r.story();else await r.step(5);
        }
        if(!r.hud.les)throw Error('missing balance lesson');
    }""")
    for x,left in ((25,True),(93,False)):
        box=p.locator('.h-mini').bounding_box()
        p.touchscreen.tap(box['x']+box['width']*x/118,box['y']+box['height']*37/60)
        moved=p.evaluate("""async left=>{
          const {G,r,frame}=JH;const h=window.hand;
          for(let i=0;i<240&&(left?G.sim.w>-.91:G.sim.w<.91);i++)await h.step();
          let old=r.render;r.render=h.render;frame(1/60,true);r.render=old;
          return {left:G.sim.vent,position:G.sim.w,stage:h.hud.les?.st};
        }""",left)
        print('balance',x,moved,flush=True)
        p.screenshot(path=o.out/f'balance-{x}.png')
        assert moved['left']==left and (moved['position']<-.85 if left else moved['position']>.85)
    p.goto('about:blank',wait_until='commit');ctx.close()
    for hard in (False,True):
        for how in ('signs','gauge'):
            ctx,p=start(b,4,hard)
            def shot(tag):p.screenshot(path=o.out/f'lie-{int(hard)}-{how}-{tag}.png')
            p.evaluate("""policy=>{ (async()=>{
              const capture=key=>new Promise(resolve=>{window.captureKey=key;window.keepPlaying=resolve;});
              const {Player}=await import('/tools/test/play.js');
              const {drive}=await import('/tools/test/tbm.js');
              const {G}=JH, p=new Player(window);p.policy=policy==='signs'?'pairedSigns':'pairedGauge';
              await drive(p);
              const tick=p.step.bind(p),kinds=new Set(),h=G.hud;
              let leak=0,seen=0,wrong=0;
              p.step=async(n=1)=>{
                await tick(n);
                const s=G.sim,f=s.lie,a=p.look.d.act;
                if(!f||!a||!h.on||h.les||h.calling)return;
                seen++;
                if(Math.abs(s.pressure-s.real)>.13)wrong++;
                if(a.want||a.line<=1||a.advice||h.e.pal.classList.contains('recommend'))leak++;
                const tag=f.lag?'lag':'offset';
                if(!kinds.has(tag)&&s.noticed&&Math.abs(G.body.sign)>.3){
                  kinds.add(tag);const old=JH.r.render;JH.r.render=p.render;JH.frame(.000001,true);JH.r.render=old;
                  await capture(tag);
                }
              };
              const result=await p.game(450);
              p.free(true);JH.frame(1/60,true);
              return {...result,miniSamples:seen,displaced:wrong,hints:leak,lowest:G.sim.low,errors:p.look.bad,signs:[...kinds]};
            })().then(result=>window.finished=result,e=>window.scriptError=e.stack||String(e)); }""",how)
            while True:
                p.wait_for_function('!!(window.finished||window.captureKey||window.scriptError)',timeout=40000)
                key,finish,error=p.evaluate('[window.captureKey,!!window.finished,window.scriptError]')
                assert not error,error
                if finish:break
                shot(key)
                p.evaluate('window.captureKey=null;window.keepPlaying();undefined')
            report=p.evaluate('window.finished')
            runs.append(dict(policy=how,hard=hard,**report))
            print(hard,how,report,flush=True)
            (o.out/'report.json').write_text(json.dumps({'runs':runs,'errors':errors},ensure_ascii=False,indent=2))
            assert report['end'] and not report['errors'] and report['miniSamples']>0
            assert not report['hints'],report
            p.goto('about:blank',wait_until='commit');ctx.close()
    for a,c in ((runs[0],runs[1]),(runs[2],runs[3])):
        assert a['win'] and a['lowest']>c['lowest']
    assert not errors
