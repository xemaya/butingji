#!/usr/bin/env python3
"""Observe actual inter-tool prompts, pressure control location and ice coverage in every standard episode."""
from pathlib import Path
import argparse,json
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser()
ap.add_argument('--out',type=Path,required=True)
ap.add_argument('--base',default='http://127.0.0.1:8810')
ap.add_argument('--size',default='750x270')
ap.add_argument('--ids',nargs='+',default='engine sub v8 tbm fan loco clock rocket'.split())
ap.add_argument('--episodes',nargs='+',type=int,choices=range(1,6))
ap.add_argument('--hands',default='LR')
args=ap.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
w,h=map(int,args.size.split('x'))
trial=r"""async ([id,side,ext])=>{
  const {Player}=await import('/tools/test/play.js');
  const {G}=JH,h=G.hud,p=new Player(window,{side,raceCrew:id==='v8'});
  if(ext){const mod=await import('/tools/test/'+id+'.js');await(mod.drive||mod.driveLoco)(p);}
  const steps=[],issues=[],frames=new WeakMap();
  const base=h.e.pal.getBoundingClientRect();
  const palette=h.tools.map(t=>t.getAttribute('aria-label'));
  let fixed=0,paint=0,heating=0,repeats=0,multi=0,priority=0,welds=0;
  const failures=new Set();
  const conflict=(type,...detail)=>{
    if(!failures.has(type))issues.push([type,...detail]);
    failures.add(type);
  };
  const count=new Map();
  function observe(){
    if(!h.on||h.paused||h.calling||h.les||!h.live())return;
    const d=p.look.d;
    const lit=h.tools.filter(b=>b.classList.contains('ask')||b.classList.contains('want'));
    if(lit.length>1)conflict('two suggested tools',lit.map(b=>b.getAttribute('aria-label')));
    if(d.cards?.length>1)multi++;
    const chosen=h.grip.t||d.tip?.target||d.spots?.find(s=>s.top)?.t;
    if(chosen && d.cards?.some(c=>c.t===chosen)){
      const red=h.e.cards.querySelector('.top');
      if(red?.t!==chosen)conflict('card disagrees with repair',chosen.label,red?.textContent);
    }
    if(G.cur?.pressureWeld && h.held){
      welds++;
      if(d.act?.command===false || h.e.pal.classList.contains('return-now') || h.e.condition.textContent.includes('加速'))
        conflict('accelerate while fixing radiator',h.e.condition.textContent);
    }
    // The door takes priority during flooding. Check that no other target competes with
    // the door, then test the original tool prompt when the hazard clears.
    if(id==='sub' && G.E?.gate && !G.rv){
      priority++;
      if(lit.length || d.spots.length || d.cards.length || d.tip || !h.e.tip.classList.contains('off') ||
         !/关门|开门|换气/.test(d.objective))
        conflict('sub conflicting commands',G.E.gate,d.objective,d.tip?.text,lit.length);
      return;
    }
    const target=h.grip.t||G.cur;
    if(!target || target.done || target.dead || target.blind || !target.s || !target.hint || G.airy || !h.host.ready())return;
    const key=target.constructor.name+'/'+target.st;
    const need=[].concat(target.need()),active=h.grip.t===target;
    const required=active?h.tool:need[0];
    if(!Number.isInteger(required)||!palette[required]||!target.hint()?.[1])return;
    const receiving=!!target.want && G.got!==target.want;
    const change=!active&&h.tool!==need[0];
    const quiet=!!p.look.d.tip?.quietTool;
    const phase=quiet?'quiet':active?'engaged':change?'switch':receiving?'pickup':'picked';
    const seen=frames.get(target)||new Set(),tag=key+'/'+phase+'/'+required;
    if(seen.has(tag))return;
    seen.add(tag);frames.set(target,seen);
    const tip=h.e.tip,rect=tip.getBoundingClientRect(),style=getComputedStyle(tip);
    const text=tip.textContent.trim();
    const marked=h.tools[required].classList.contains('want') || h.tools[required].classList.contains('ask');
    const ready=!!text && !tip.classList.contains('off') && style.visibility!=='hidden' && style.display!=='none' && rect.width>0;
    const only=!!d.tip?.actionOnly;
    const hidden=getComputedStyle(tip.firstChild).display==='none';
    const icon=only?hidden:(!hidden && tip.firstChild.getAttribute('src')===h.o.tools[required].icon);
    const repeat=count.get(tag)||0;
    count.set(tag,repeat+1);
    if(repeat>1)repeats++;
    const row={key,phase,tool:palette[required],text,ready,marked,icon,repeat};
    if(quiet && id==='sub' && G.E?.urgentAir){
      if(marked || !only || !text.includes('开门'))issues.push(['air prompt',row]);
    }else if(quiet && id==='fan' && G.rule.state==='hit'){
      if(marked || !only || !G.rule.block(target) || !text.includes(G.sim.ease?'等风过':'先减速'))
        issues.push(['wake prompt',row]);
    }else if(quiet){
      if(marked || !/灯/.test(text) || change&&!text.includes(palette[required]))issues.push(['noise prompt',row]);
    }else if(change && (!marked || !text.includes(palette[required])))issues.push(['wrong tool',row]);
    if(!ready||!icon)issues.push(['missing hint',row]);
    if(active && required===3){
      if(h.grip.mode!=='paint'||!h.grip.spec.patch||text.includes('按住'))issues.push(['no paint',row]);
      paint++;
    }
    if(active && required===2 && h.grip.mode==='hold')heating++;
    if(id!=='clock'&&h.P?.flip){
      const b=h.e.pal.getBoundingClientRect();
      if(b.left>h.W/2||Math.abs(b.left-base.left)>1||Math.abs(b.top-base.top)>1)issues.push(['button moved',Math.round(b.left),Math.round(b.top)]);
      fixed++;
    }
    steps.push(row);
  }
  const update=h.frame.bind(h);
  h.frame=(...a)=>{update(...a);observe()};
  const result=await p.game(560);
  p.free(true);
  return {id,side,win:result.win,end:result.end,notes:result.note,fixed,paint,heating,repeats,multi,priority,welds,issues:issues.slice(0,20),count:steps.length,steps};
}"""
all_runs=[]
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
    for id in args.ids:
        ext=id not in ['v8','clock'] and (Path(__file__).parent/'test'/(id+'.js')).is_file()
        for n in (args.episodes or range(1,6 if id=='v8' else 5)):
          if id!='v8' and n>4:continue
          which='race' if id=='v8' else 'episode'
          for side in args.hands:
            c=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=1)
            c.add_init_script("""{window.JH_HOLD=true;window.JH_BOT=true;let n=14082;Math.random=()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);}""")
            p=c.new_page()
            p.route('**/favicon.ico',lambda r:r.fulfill(status=204))
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(f'{args.base}/{id}.html?phone&{which}={n}#full-0')
            p.wait_for_function('window.JH?.G?.hud?.on && JH.G.state==="play"')
            row=p.evaluate(trial,[id,1 if side=='R'else -1,ext]);row['episode']=n
            print(id,n,side,row['win'],row['count'],row['paint'],row['repeats'],row['issues'][:1],flush=True)
            if not row['win'] or not row['end'] or row['issues']:errors.append(id+'/'+str(n)+'/'+side)
            all_runs.append(row)
            p.goto('about:blank',wait_until='commit');c.close()
            (args.out/'report.json').write_text(json.dumps({'runs':all_runs,'errors':errors},ensure_ascii=False,indent=1)+'\n')
    if not args.episodes:
        for id in args.ids:
            for side in args.hands:
                if not any(r['id']==id and r['side']==(1 if side=='R' else -1) and r['paint'] for r in all_runs):
                    errors.append(id+'/'+side+' no liquid nitrogen coverage')
    (args.out/'report.json').write_text(json.dumps({'runs':all_runs,'errors':errors},ensure_ascii=False,indent=1)+'\n')
assert not errors,errors
