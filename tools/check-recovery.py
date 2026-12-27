#!/usr/bin/env python3
"""Real pointer checks for optional actions, tool handoff, probe readability and film exits."""
from pathlib import Path
import json
import runpy
from playwright.sync_api import sync_playwright

lib = runpy.run_path(str(Path(__file__).with_name("check-v8.py")))
args = lib["opt"]
size = {"width": lib["width"], "height": lib["height"]}
out = args.out

run = """async ({m,scene,side})=>{
 const {Player}=await import('/tools/test/play.js');
 const {G,r,frame}=JH,p=new Player(window,{side,raceCrew:m==='v8'}),h=p.hud;
 if(!['clock','fan','v8'].includes(m)){
   const code=await import('/tools/test/'+m+'.js');
   await (code.drive||code.driveLoco)(p);
 }
 const tick=p.step.bind(p),stop={},states=[];
 const tap=async node=>{
   const b=node.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
   const button=node.closest('button') || node, actual=document.elementFromPoint(x,y);
   if(!button.contains(actual))throw Error('covered '+node.className+' by '+actual?.className);
   await p.tap(x,y);
 };
 let checking=false;
 p.step=async(n=1)=>{
   for(let i=0;i<n;i++){
     await tick(1);
     if(checking)continue;
     if(scene==='probe'){
       const cards=h.e.cards, active=p.look.d.hunt;
       if(!active || !h.grip.touch || !active.q || !cards.querySelector('button'))continue;
       checking=true;
       const shown=()=>getComputedStyle(cards.querySelector('button')).visibility==='visible';
       const covered=shown();
       p.thumb.up();await tick(2);
       states.push({covered,restored:shown()});
       throw stop;
     }
     if(scene==='switch'){
       const f=h.grip.t;
       if(!f || !p.thumb.on || !h.grip.touch || !h.host.ready() || f.s?.m!=='trace' ||
          f.p<.15 || f.p>.6 || h.les)continue;
       const cards=()=>Array.from(h.e.cards.querySelectorAll('button')).filter(b=>b.t&&!b.t.done);
       const alt=cards().find(b=>b.t!==f && !b.t.blind);
       if(!alt)continue;
       checking=true;
       const other=alt.t,b=alt.getBoundingClientRect();
       for(const type of ['pointerdown','pointerup']){
         alt.dispatchEvent(new PointerEvent(type,{pointerId:44,pointerType:'touch',bubbles:true,
           buttons:type==='pointerdown'?1:0,clientX:b.x+b.width/2,clientY:b.y+b.height/2}));
       }
       const kept=h.grip.t===f && h.grip.touch;
       p.thumb.up();await tick(3);
       const before=f.p;
       await tap(alt);await tick(40);
       const moved=G.cur===other && !h.grip.t;
       await tap(cards().find(b=>b.t===f));await tick(40);
       states.push({kept,moved,back:G.cur===f,loose:!h.grip.t,before,after:f.p});
       throw stop;
     }
     if(scene==='film'){
       const b=document.querySelector('.h-cut-skip');
       if(!b||b.hidden)continue;
       checking=true;
       const before=G.res.score;
       // User click. The simulation never receives a direct win/skip command.
       b.click();await tick(21);
       states.push({visible:h.end.classList.contains('on'),before,score:G.res.score,hidden:b.hidden});
       throw stop;
     }
     if(scene==='stop'){
       if(G.sim.light<=0||h.les||h.calling||p.thumb.on)continue;
       checking=true;
       const label=h.one?.text;
       await tick(12);
       await tap(h.e.pal.querySelector('.ring'));await tick(3);
       states.push({label,park:G.sim.park});throw stop;
     }
     if(!h.on||G.over||h.calling||h.les||!h.live()||!h.host.ready()||p.thumb.on||
        G.cur||h.grip.t||!p.look.d.aid?.n||!p.look.d.spots?.length||p.time<2.5)continue;
     checking=true;
     for(const how of ['switch','cancel']){
       const before=p.look.d.shots.n;
       await p.tool(5);await tick(10);
       const port=p.look.d.aid;
       if(!port)throw Error('port unavailable');
       await p.tap(port.x,port.y);await tick(36);
       const armed=!!h.grip.t?.aid&&!!G.cur?.aid&&!h.e.withdraw.hidden;
       if(!armed)throw Error('injection did not engage');
       if(how==='switch')await p.tool(3);
       else await tap(h.e.withdraw);
       await tick(39);
       states.push({how,armed,returned:!G.cur&&!h.grip.t&&h.e.withdraw.hidden,
         before,left:p.look.d.shots.n,buffer:p.look.d.shots.v});
     }
     throw stop;
   }
 };
 try{await p.game(470);}catch(e){if(e!==stop)throw e;}
 finally{p.free(true);frame(1/60,true);}
 return states;
}"""


# The isolated 08-3 pilot let go on the center of the end circle. It must seal
# before the next wave, not after another lap. The tap locations refer to the
# original 1280 wide screenshot of a fixed 844 x 390 viewport.
wet_weld = """async () => {
  const {G,frame,r}=JH, {Thumb}=await import('/tools/test/thumb.js');
  const thumb=new Thumb(window),render=r.render;
  const tick=sec=>{for(let i=0; i<Math.round(sec*60); ++i)frame(1/60,true);};
  const scale=xy=>xy.map(x=>x*844/1280);
  const A = [
    ['wait', 3], ['tap', 85, 520], ['wait', .7], ['tap', 85, 520], ['tap', 500, 520], ['tap', 85, 520], ['wait', 1.1],
    ['press', 300, 325, .8], ['drag', [[640, 360], [640, 200], [640, 60]], .8], ['wait', 2.3],
    ['drag', [[640, 360], [640, 360], [640, 200], [640, 40]], 1.2], ['tap', 594, 520], ['tap', 700, 46], ['tap', 500, 520],
    ['drag', [[640, 360], [640, 360], [640, 200], [640, 40]], 1.0], ['tap', 594, 520], ['tap', 555, 46], ['press', 620, 355, .6],
    ['tap', 85, 520], ['wait', 2.2], ['tap', 85, 520], ['wait', 1.1],
    ['drag', [[596, 360], [620, 348], [640, 354], [660, 350], [683, 342]], 1.2],
  ];
  r.render=()=>{};
  try {
    for(const [kind,x,y,duration] of A){
      if(kind==='wait'){tick(x);tick(.05);continue;}
      tick(.8);
      const path=(kind==='drag'?x:[[x,y]]).map(scale),dist=[0];
      for(let i=1;i<path.length;i++){
        const [u,v]=path[i], [l,t]=path[i-1];
        dist.push(dist[i-1]+Math.hypot(u-l,v-t));
      }
      const length=dist.at(-1), n=Math.round(60*(kind==='drag'?y:duration??.07));
      thumb.down(...path[0]);
      for(let f=1;f<=n;f++){
        tick(1/60);
        if(!length)continue;
        const d=length*f/n,k=dist.findIndex(t=>t>=d-1e-6),u=(d-dist[k-1])/(dist[k]-dist[k-1]);
        thumb.move(...path[k-1].map((a,i)=>a+(path[k][i]-a)*u));
      }
      thumb.up();tick(.05);
    }
    const claw=G.ep.claws[0];
    return [{time:+G.time.toFixed(2),progress:claw.p,done:!!claw.done,goal:G.ep.goal}];
  } finally { r.render=render; }
}"""


def accepted(scene, log):
    if not log:
        return False
    if scene == 'tail':
        x = log[0]
        return x['done'] and x['progress'] == 1 and abs(x['time'] - 31.48) < .035
    if scene == 'probe':
        return not log[0]['covered'] and log[0]['restored']
    if scene == 'switch':
        x = log[0]
        return all(x[k] for k in ['kept','moved','back','loose']) and 0 < x['before'] == x['after'] < 1
    if scene == 'stop':
        return log[0]['park'] and log[0]['label'] == '停推'
    if scene == 'film':
        event = log[0]
        return event['visible'] and event['hidden'] and event['before'] == event['score']
    return len(log) == 2 and all(x['armed'] and x['returned'] and
                                 x['left'] == x['before'] and x['buffer'] == 0 for x in log)


cases = [(m, 1 if m != 'loco' else 2, 'aid')
         for m in ['engine', 'sub', 'v8', 'tbm', 'fan', 'loco', 'clock', 'rocket']]
cases += [('tbm', 1, 'stop'), ('engine', 1, 'film'), ('engine', 2, 'film'), ('clock', 4, 'film')]
cases += [('sub', 4, 'probe'), ('rocket', 3, 'switch')]
if size == {'width': 844, 'height': 390}:
    cases.append(('rocket', 3, 'tail'))
rows = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=[
        '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--mute-audio'])
    for m, ep, mode in cases:
        for hand in args.hands:
            if mode == 'tail' and hand != 'R':
                continue
            context = browser.new_context(viewport=size, has_touch=True, is_mobile=True, device_scale_factor=2 if mode == 'tail' else 1)
            context.add_init_script('{window.JH_BOT=window.JH_HOLD=true;let n=' + str(args.seed)
                + ';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}')
            context.route('**/*', lib['serve'])
            page = context.new_page()
            errors, states = [], []
            page.on("pageerror", lambda e: errors.append(e.stack[:330]))
            case = f'{m}-{ep}-{mode}-{hand}'
            try:
                stage = 'race' if m == 'v8' else 'episode'
                page.goto(f'http://localhost/{m}.html?phone&{stage}={ep}#full-0')
                page.wait_for_function('window.JH?.G?.hud?.on')
                if mode == 'tail':
                    page.add_style_tag(content='*,*::before,*::after{transition:none!important;animation:none!important}')
                    states = page.evaluate(wet_weld)
                else:
                    states = page.evaluate(run, dict(m=m, scene=mode, side=1 if hand=='R' else -1))
                if args.images:
                    page.screenshot(path=out/f'{case}.png')
            except Exception as exc:
                errors.append(str(exc)[:320])
            finally:
                page.goto('about:blank', wait_until='commit')
                context.close()
            ok = accepted(mode, states) and not errors
            rows.append(dict(case=case, passed=ok, observations=states, errors=errors))
            (out/'report.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2))
            print(case, ok, errors or states, flush=True)
    browser.close()
assert all(row['passed'] for row in rows), [r['case'] for r in rows if not r['passed']]
