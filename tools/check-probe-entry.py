#!/usr/bin/env python3
"""Check tool taps on the first frame of a concealed fault and after the camera settles.

The game runs from the APK or checkout in a new browser context per scenario.
Only input and observation come from the driver. A deliberate 1.72 s gap in
rendering represents a device that was busy before presenting the next frame.
"""
from pathlib import Path
import json
import runpy
from playwright.sync_api import sync_playwright

harness = runpy.run_path(str(Path(__file__).with_name("check-v8.py")))
opts = harness["opt"]
out = opts.out
cases = ['engine-4', 'v8-3', 'v8-4', 'v8-2', 'rocket-2', 'sub-4']
trials = [f'{k}-{mode}' for k in cases for mode in ('early', 'late')]
trials += ['rocket-2-center','engine-4-delay', 'engine-4-before', 'v8-3-near', 'engine-4-pause']
run = """async ({m, mode}) => {
  const {Player} = await import('/tools/test/play.js');
  const p = new Player(window, {side:1, raceCrew:m==='v8'});
  if (m !== 'v8') {
    const {drive} = await import('/tools/test/'+m+'.js');
    await drive(p);
  }
  const {G, frame} = JH, h = p.hud;
  const state = () => ({
    age:G.scan?.t, name:G.scan?.constructor.name, view:G.view, tool:h.tool,
    camera:G.scan?.view, xray:!!p.look.d.hunt, ask:p.asked(), near:G.cur?.constructor.name,
    paused:h.paused, title:h.reading?.objective
  });
  const step = p.step.bind(p), q = [], exit = {};
  let trial = false, fire = false;
  p.step = async(n=1) => {
    for(let i=0; i<n; i++){
      await step(1);
      if(trial || h.calling || !h.on || !h.host.live() || h.les || p.thumb.on || h.tool===4) continue;
      if(mode==='before'){
        if(G.open_().some(t=>t.constructor.name==='Fire')) fire=true;
        if(!fire || G.cur || G.scan || G.open_().length) continue;
      }else{
        if(!G.scan?.x || (G.cur && mode!=='near')) continue;
        if(mode==='late' && G.scan.t<.55) continue;
      }
      trial=true;
      q.push(state());
      if(mode==='pause'){
        const tap = async el=>{
          const b=el.getBoundingClientRect();
          await p.tap(b.x+b.width/2,b.y+b.height/2);
        };
        await tap(h.e.pz);
        await step(220);
        q.push(state());
        await tap(h.pz.querySelector('.h-b'));
        await step(15);
        q.push(state());
      }else if(mode==='delay'){
        await p.card();
        await new Promise(resolve=>setTimeout(resolve,1720));
        q.push(state());
        await step(160);
        q.push(state());
      }else{
        await p.tool(4);
        q.push(state());
        await step(mode==='before'?190:105);
        if(mode==='center'){
          // Simulate a first-time player starting on the visible pump, not on the off-hand guide.
          const scan=G.scan.x, S=scan.span;
          if(!S.c) throw Error('expected the pump inspection face');
          const x=(S.b.x+S.c.x)/2, y=(S.b.y+S.c.y)/2;
          p.thumb.down(x,y);await step(12);
          const scope=scan.q;
          q.push({...state(),held:scan.held,offset:scope?Math.hypot(scope.x-x,scope.y-y):null});
        } else q.push(state());
      }
      throw exit;
    }
  };
  try{await p.game(360)}catch(e){if(e!==exit)throw e;}
  p.free(true);
  frame(1/60,true);
  return q;
}"""
rows = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True,
        args=['--enable-unsafe-swiftshader','--disable-renderer-backgrounding','--mute-audio'])
    for name in trials:
        machine, scene, mode = name.split('-')
        ctx = browser.new_context(viewport={'width':harness['width'],'height':harness['height']},
            is_mobile=True,has_touch=True,device_scale_factor=1)
        ctx.add_init_script('{window.JH_BOT=window.JH_HOLD=true;let n='+str(opts.seed)+
            ';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}')
        ctx.route('**/*',harness['serve'])
        page = ctx.new_page()
        errors = []
        page.on('pageerror',lambda e:errors.append(e.stack[:400]))
        key = 'race' if machine=='v8' else 'episode'
        page.goto(f'http://localhost/{machine}.html?phone&{key}={scene}#full-0')
        page.wait_for_function('window.JH?.G.hud.on')
        path = page.evaluate(run, {'m':machine, 'mode':mode})
        ok = len(path)==3 and not errors
        if mode=='pause':
            ok = ok and path[1]['paused'] and not path[2]['paused'] and path[2]['ask']==4
        elif mode=='delay':
            ok = ok and path[1]['ask']==4 and path[2]['ask']!=4
        else:
            ok = ok and path[2]['tool']==4 and path[2]['xray'] and path[2]['camera']==path[2]['view']
        if mode=='center':
            ok = ok and path[-1].get('held') and path[-1].get('offset') is not None and path[-1]['offset'] <= 30
        if mode=='before':
            ok = ok and not path[0].get('name')
        if mode=='early' and machine=='engine':
            ok = ok and path[0]['age']<.1
        rows.append(dict(case=name,passed=ok,steps=path,errors=errors))
        page.screenshot(path=out/(name+'.png'))
        print(name,ok,[(x.get('view'),x.get('ask'),x.get('xray')) for x in path],errors,flush=True)
        page.goto('about:blank',wait_until='commit')
        ctx.close()
    browser.close()
(out/'report.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
assert all(row['passed'] for row in rows),[row['case'] for row in rows if not row['passed']]
