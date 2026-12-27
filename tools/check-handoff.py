#!/usr/bin/env python3
"""Bring each playable machine to its next handoff. Tap the real pick-up slot with Chromium touch input."""
from pathlib import Path
import argparse,json
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('--out',required=True,type=Path)
ap.add_argument('--base',default='http://127.0.0.1:8810')
ap.add_argument('--ids',nargs='+',default='engine sub v8 tbm fan loco clock rocket'.split())
ap.add_argument('--sizes',default='750x270,764x353,650x390,844x390,1360x800')
ap.add_argument('--hands',default='RL')
ap.add_argument('--inset',type=int,default=0,help='Simulate a cutout on the tested hand side, in CSS pixels')
a=ap.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
data=[]
failures=[]
run="""async side=>{
 const {Player}=await import('/tools/test/play.js');
 const p=window.player=new Player(window,{side});
 const h=p.hud, r=JH.r;
 const old=p.grab.bind(p);
 let handed=false;
 p.grab=async function(){
   if(handed||!h.pt||h.got)return old();
   await this.sec(.4);
   if(!h.pt||h.got||h.tool!==1||!h.giving)return old();
   handed=true;
   await new Promise(resolve=>{
     window.drop=resolve;
     window.renderScene=()=>{const orig=r.render;r.render=p.render;JH.frame(.000001,true);r.render=orig};
     window.renderScene();window.attention=true;
   });
   if(!window.hasPart)throw Error('托盘没交件');
   await this.step(2);
 };
 const result=await p.game(520);
 p.free(true);
 return {won:result.win,ended:result.end,alerts:p.look.bad,received:handed};
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
    for size in a.sizes.split(','):
        w,h=map(int,size.split('x'))
        for id in a.ids:
            for hand in a.hands:
                c=browser.new_context(is_mobile=True,has_touch=True,device_scale_factor=1,viewport={'width':w,'height':h})
                c.route('**/favicon.ico',lambda r:r.fulfill(status=204))
                c.add_init_script("""{window.JH_HOLD=true;window.JH_BOT=true;let n=14082;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}""")
                p=c.new_page()
                errors=[]
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
                name=id+'-'+size+'-'+hand
                sl,sr=(a.inset,0) if hand=='L' else (0,a.inset)
                row={'id':id,'size':size,'hand':hand,'sl':sl,'sr':sr,'errors':errors}
                try:
                    p.goto(a.base+'/'+id+'.html?phone#full-0',wait_until='domcontentloaded')
                    p.wait_for_function('window.JH?.G?.hud?.on && JH.G.state==="play"')
                    if a.inset:
                        p.evaluate("""async ([l,r])=>{
                            const style=document.documentElement.style;
                            style.setProperty('--sl',l+'px');
                            style.setProperty('--sr',r+'px');
                            await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)));
                            JH.G.hud.room();
                        }""",[sl,sr])
                    p.evaluate("""side=>{("""+run+""")(side).then(x=>window.done=x).catch(e=>window.failed=String(e.stack));}""",1 if hand=='R' else -1)
                    p.wait_for_function('window.attention||window.done||window.failed',timeout=55000)
                    assert p.evaluate('!!window.attention'),p.evaluate('window.failed||window.done')
                    p.wait_for_timeout(520)
                    sample=p.evaluate("""()=>{
                        const h=JH.G.hud, b=h.e.part, r=b.getBoundingClientRect(), face=b.querySelector('canvas')?.getBoundingClientRect();
                        const slot=b.querySelector('.plate').getBoundingClientRect(), pause=h.e.pz.getBoundingClientRect(), map=h.e.mini.getBoundingClientRect();
                        const cross=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
                        const x=slot.left+slot.width/2,y=slot.top+slot.height/2;
                        const owner=(x,y)=>document.elementFromPoint(x,y);
                        window.trusted=false;
                        b.addEventListener('pointerdown',e=>{window.trusted=e.isTrusted&&e.pointerType==='touch'},{once:true});
                        return {part:b.innerText,name:h.pt.name,x,y,left:r.left,right:r.right,top:r.top,
                            face:!!face,visible:b.contains(owner(x,y)),near:b.contains(owner(x,r.top-2)),
                            gap:r.top-pause.bottom,pauseMiss:h.e.pz.contains(owner(x,r.top-2)),overMap:cross(slot,map),
                            prompt:!!h.root.querySelector('.h-tip:not(.off)'),focus:h.host.near?.(h.pt.t)&&h.host.ready()};
                    }""")
                    row.update(sample)
                    if hand=='R' or size=='750x270':
                        p.screenshot(path=str(a.out/(name+'.png')))
                    assert sample['visible'] and sample['gap']>=14 and not sample['pauseMiss'] and not sample['overMap'],sample
                    assert sample['x']>sl+(w-sl-sr)*.83 and sample['y']<h*.50 and sample['right']<=w-sr and sample['left']>=sl,sample
                    assert sample['near'],sample
                    p.touchscreen.tap(sample['x'],sample['top']-2 if hand=='L' else sample['y'])
                    row['picked']=p.evaluate("""()=>{
                     const h=JH.G.hud;
                     window.hasPart=!!h.got||!!JH.G.got;
                     return {has:hasPart,bite:!!h.grip.t,paused:h.paused,touch:window.trusted};
                    }""")
                    picked=row['picked']
                    assert picked['has'] and not picked['paused'] and picked['touch'] and (not sample['focus'] or picked['bite']),picked
                    p.evaluate('window.drop()')
                    p.wait_for_function('window.done||window.failed',timeout=70000)
                    row['result']=p.evaluate('window.done||window.failed')
                    assert row['result']['ended'] and row['result']['won'] and not row['result']['alerts'],row['result']
                    assert not errors,errors
                except Exception as ex:
                    row['failure']=str(ex)[:440]
                    failures.append(name)
                    p.screenshot(path=str(a.out/(name+'-issue.png')))
                print(name, row.get('failure','PASS'),flush=True)
                data.append(row)
                c.close()
                (a.out/'result.json').write_text(json.dumps(data,indent=2,ensure_ascii=False))
if failures:raise SystemExit(str(failures))
