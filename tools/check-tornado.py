#!/usr/bin/env python3
"""在独立 Chrome 存档里通过真实页面和模拟手势逐场验证。允许用隔离交付目录覆盖源码。"""
import argparse,json,mimetypes,sys,zipfile
from pathlib import Path
from urllib.parse import unquote,urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
a=argparse.ArgumentParser()
a.add_argument('--out',type=Path,required=True)
a.add_argument('--overlay',type=Path,nargs='*',default=[])
a.add_argument('--apk',type=Path)
a.add_argument('--ids',nargs='+',default='engine sub v8 tbm fan mech fusion rocket'.split())
a.add_argument('--episodes',type=int,nargs='+',default=[1,2,3,4])
a.add_argument('--size',default='750x270')
a.add_argument('--hard',action='store_true')
a.add_argument('--left',action='store_true')
a.add_argument('--home',action='store_true')
a.add_argument('--slow',type=float,default=1)
a.add_argument('--seed',type=int,default=1227)
a.add_argument('--moves',action='store_true')
a.add_argument('--strategy',default='normal')
a.add_argument('--expect-loss',action='store_true',help='验证指定错误打法会输，重试时工具栏重新出现')
a.add_argument('--think',type=float,default=0,help='每次操作前的反应延迟，单位秒（星形、深潜、聚变、火箭）')
a.add_argument('--pit',default='1')
a.add_argument('--idle',action='store_true')
a.add_argument('--double-tap',action='store_true',help='01-4 在自动点火和复飞时各多按一下，确认不会被打断')
a.add_argument('--touch',action='store_true',help='请 Chrome 按真实触点分派单指事件，等待每个触点送达再推进模拟时间')
opt=a.parse_args()
if opt.touch and (opt.home or not set(opt.ids)<=set(['fusion','rocket','sub'])):
    a.error('--touch 当前覆盖 fusion、rocket、sub 独立页面的单指操作')
w,h=map(int,opt.size.split('x'))
directory=opt.out
directory.mkdir(parents=True,exist_ok=True)
source=zipfile.ZipFile(opt.apk) if opt.apk else None
layers=[d.resolve() for d in reversed(opt.overlay)]+[root]
runs=[]
issues=[]
def serve(route):
    u=urlsplit(route.request.url)
    path=unquote(u.path).lstrip('/')
    if u.hostname!='localhost' or any(s.startswith('.') for s in path.split('/')):
        issues.append('拒绝 '+u.path)
        return route.abort()
    if path=='favicon.ico':return route.fulfill(status=204)
    try:
        if source and not path.startswith('tools/test/'):data=source.read('assets/www/'+path)
        else:
            for layer in layers:
                f=(layer/path).resolve()
                if f.is_relative_to(layer) and f.is_file():
                    data=f.read_bytes()
                    break
            else:raise FileNotFoundError(path)
        route.fulfill(body=data,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
    except (FileNotFoundError,KeyError):
        issues.append('缺文件 '+path)
        route.fulfill(status=404,body=b'')
RUN="""async a=>{
  const {Player}=await import('/tools/test/play.js');
  const {G,UI}=JH,h=G.hud;
  const p=new Player(window,{side:a.side,slow:a.slow});
  const log=(await import('/tools/test/service-log.js')).observeService(G);
  const extra=[];
  if(a.doubleTap && a.id==='engine' && h.currentScene?.id===4) {
    const step=p.step.bind(p);
    p.step=async (...args)=>{
      await step(...args);
      const phase=h.palBusy;
      if(!['点火中','正爬升'].includes(phase) || extra.includes(phase) ||
          !h.live() || h.pid!=null || h.calling || p.thumb.on)return;
      const r=h.e.pal.querySelector('.ring').getBoundingClientRect();
      const e={pointerId:77,pointerType:'touch',clientX:r.left+r.width/2,
        clientY:r.top+r.height/2,button:0,cancelable:true,bubbles:true};
      const el=document.elementFromPoint(e.clientX,e.clientY);
      if(!h.e.pal.contains(el))throw Error('复飞键被遮挡');
      const engaged=()=>h.held && (phase==='点火中'?G.ep.want:G.sim.up);
      if(!engaged())throw Error(phase+' 档位与文字不符');
      el.dispatchEvent(new PointerEvent('pointerdown',{...e,buttons:1}));
      el.dispatchEvent(new PointerEvent('pointerup',{...e,buttons:0}));
      if(!engaged())throw Error(phase+' 被第二次按键打断');
      extra.push(phase);
    };
  }
  if(a.touch){
    const {realTouch}=await import('/tools/test/thumb.js');
    realTouch(p,(type,pts)=>new Promise(resolve=>{
      window.sendMotion={type,pts};
      window.motionDone=resolve;
    }));
  }
  if(a.moves){
    const seen=new Set(),step=p.step.bind(p);
    p.step=async (...args)=>{
      const ret=await step(...args);
      const m=h.grip.mode,t=h.grip.t;
      let label;
      if(Object.keys(p.look.bad).length)label='check-layout';
      else if(h.calling)label=G.ep?.light?'relight':'call';
      else if(a.id==='engine'&&G.ep?.dead&&G.ep?.want)label='closing';
      else if(a.id==='engine'&&h.palBusy==='正爬升')label='climb';
      else if(h.reading?.hunt && h.grip.touch)label='probe';
      else if(t&&['pump','paint','trace','drag'].includes(m) && !t.done && t===h.grip.t){
        const n=t.p??0;
        if(m==='pump'&&(G.fl??1)>=1&&!h.grip.touch)label=t.s?.dir<0?'push':'pull';
        if(m==='paint'&&n<.03)label='heat';
        if(m==='paint'&&n>.26&&n<.8)label='freeze';
        if(m==='trace'&&n>.32&&n<.74)label='seam';
        if(m==='drag'&&h.grip.touch)label='clamp';
      }else if(!h.calling&&p.time>7&&h.host.live()&&!t)label='wide';
      if(label&&!seen.has(label)){
        seen.add(label);
        const off=JH.r.render;
        JH.r.render=p.render;
        JH.frame(1e-6,true);JH.r.render=off;
        await window.takeMove(label);
        if(label==='push'||label==='pull'){
          const {piston}=await import('/js/workpiece.js');
          console.debug('handle',JSON.stringify(piston));
        }
      }
      return ret;
    };
  }
  const mod=await import('/tools/test/'+a.id+'.js');
  const player=mod.drive;
  const start=performance.now();
  const way=a.strategy==='normal'?'rule':a.strategy;
  const opts=a.id==='v8'?{kind:a.strategy,pit:a.pit}
    :a.id==='mech'?{style:way,think:a.think}
    :a.id==='fan'?{policy:way==='rule'?'normal':way,think:a.think}
    :a.id==='engine'?{way,think:a.think}
    :a.id==='sub'?{think:a.think,plan:way==='rule'?'mix':way}
    :['rocket','fusion'].includes(a.id)?{way,lag:a.think}:{};
  if(a.id==='tbm'){if(way!=='rule')p.policy=way;p.think=a.think;}
  let result,scene;
  try{
    if(a.idle){
      for(let i=0;i<60*350 && h.on;i++){
        if(h.calling||h.les)await p.story();
        else await p.step();
      }
      for(let i=0;i<900&&!h.end.classList.contains('on')&&UI.screen!=='result';i++)await p.step();
      result={win:!!(G.res?.won||h.end.classList.contains('win')),time:+p.time.toFixed(1),end:h.end.classList.contains('on')||UI.screen==='result'};
    }else{
      const hand=await player(p,opts);
      if(hand?.race)result={...hand.race,end:hand.race.result,win:hand.race.won,time:hand.race.t};
      else if(hand?.end!==undefined&&hand!==p)result=hand;
      else result=await p.game(420);
    }
    scene=G.raceId||h.currentScene?.id||null;
    return {extra,service:log.finish(),drops:G.rule?.drop?.struck,win:result.win,end:result.end,time:result.time,rank:result.rank||'',delta:result.delta,
      race:G.raceId?{dives:result.dives,lost:result.lost,lines:result.lines,coast:result.coast,pitTime:result.tow,
        low:G.sim.minimum,gaps:result.gaps,boils:result.boils,feat:result.feat,marks:result.cur,lock:result.lock,entry:result.why,open:result.open}:undefined,
      screen:scene,stops:G.raceId?G.sim.visits:G.ep?.stops,tow:G.sim.release&&G.sim.towIn?G.sim.release.d-G.sim.towIn.d:undefined,clock:+p.time.toFixed(1),note:result.note||G.why||'',taps:p.taps,elapsed:Math.round(performance.now()-start),
      active:G.faults?.filter(f=>!f.done).map(f=>f.label),objective:h.reading?.objective,
      overlaps:Object.keys(p.look.bad||{}),log:(Array.isArray(p.log)?p.log:p.log?.events)?.slice(-5)};
  }finally{
    log.restore();p.free(true);
    JH.frame(1/60,true);
  }
}"""
def run(b,m,n):
    label=f'{m}-{n}'
    c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=1)
    c.route('**/*',serve)
    c.add_init_script('{let n='+str(opt.seed)+';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}')
    p=c.new_page()
    if opt.touch:dev=c.new_cdp_session(p)
    p.set_default_timeout(30000)
    p.on('pageerror',lambda e:issues.append((label,(e.stack or str(e))[:490])))
    p.on('console',lambda e:issues.append((label,e.text[:220])) if e.type=='error' else None)
    t=len(issues)
    try:
        if opt.home:
            p.goto('http://localhost/index.html?phone',wait_until='domcontentloaded')
            p.wait_for_function('window.frames[0]?.HOME')
            home=p.frames[1]
            home.evaluate('HOME.skipIntro()')
            home.wait_for_function('!document.querySelector("#boot-desk")')
            home.evaluate("""async m=>{const {MACHINES}=await import('/js/machines.js');const i=MACHINES.findIndex(x=>x.id===m);if(i<0)throw Error(m);HOME.to(i)}""",m)
            home.wait_for_function('HOME.s.live?.ready')
            if opt.hard:
                home.locator('[data-action=level]').tap()
                assert home.locator('.desk-level').get_attribute('aria-checked')=='true'
            home.locator(f'[data-action=stage-{n}]').tap()
            home.locator('.desk-play').tap()
            stage=next(f for f in p.frames if f'/{m}.html' in f.url)
        else:
            key='race' if m=='v8' else 'episode'
            p.goto(f'http://localhost/{m}.html?phone&{key}={n}#full-{int(opt.hard)}',wait_until='domcontentloaded')
            stage=p.main_frame
        stage.wait_for_function('!!window.JH?.G?.hud?.on')
        payload=dict(id=m,side=-1 if opt.left else 1,slow=opt.slow,idle=opt.idle,moves=opt.moves,touch=opt.touch,think=opt.think,doubleTap=opt.double_tap,strategy=opt.strategy,pit=opt.pit)
        stage.evaluate('''params=>{
          window.takeMove=key=>new Promise(resolve=>{window.moveShot=key;window.resumeMotion=resolve;});
          ('''+RUN+''')(params).then(info=>window.finishCheck=info,err=>window.failedCheck=String(err.stack||err));
        }''',payload)
        touches=0
        while True:
            if opt.touch:
                item=stage.evaluate('''()=>window.sendMotion || (window.moveShot||window.finishCheck||window.failedCheck ? true:null)''')
                if not item:
                    stage.wait_for_function('window.sendMotion||window.moveShot||window.finishCheck||window.failedCheck',timeout=42000)
                    continue
                if isinstance(item,dict):
                    dev.send('Input.dispatchTouchEvent',dict(type=item['type'],touchPoints=[
                        dict(id=i+1,x=x,y=y,radiusX=1,radiusY=1,force=.7) for i,(x,y) in enumerate(item['pts'])]))
                    touches+=1
                    stage.evaluate('()=>{window.sendMotion=null;window.motionDone()}')
                    continue
            else:stage.wait_for_function("window.moveShot || window.finishCheck || window.failedCheck",timeout=42000)
            key=stage.evaluate('window.moveShot')
            if not key:break
            p.screenshot(path=directory/(label+'-'+key+'.png'),timeout=5000)
            stage.evaluate('()=>{window.moveShot=null;window.resumeMotion()}')
        error=stage.evaluate('window.failedCheck')
        if error:raise RuntimeError(error)
        result=stage.evaluate('window.finishCheck')
        if opt.double_tap and m=='engine' and n==4:
            assert result['extra']==['点火中','正爬升'],result['extra']
        if opt.touch:
            result['touchEvents']=touches
            assert touches or opt.idle,'没有触摸事件'
        p.wait_for_timeout(545 if m=='v8' else 180)
        p.screenshot(path=directory/(label+'.png'))
        savekey=('v8.races.3.' if m=='v8' else 'stories.1.'+m+'.')+('h' if opt.hard else 'n')
        saved=p.evaluate("([k,n])=>JSON.parse(localStorage.getItem('butingji.'+k))?.[n]?.rank||''",[savekey,n])
        result['saved']=saved
        if opt.idle or opt.expect_loss:
            assert result['end'] and not saved and not result['win'],result
            ctl=stage.locator('[data-act=retry]' if m=='v8' else '.h-page.on .h-re')
            ctl.tap()
            # Test time is frozen after the result. Let the opening shot finish before checking the controls.
            if m in ("mech","fusion"):
                stage.evaluate("()=>{for(let i=0;i<180&&(JH.G.pre>0||JH.G.hud.root.classList.contains('grid-opening'));i++)JH.frame(1/60,false);JH.frame(1/60,true)}")
            stage.wait_for_function('''()=>{
              const h=JH.G.hud;if(!h.on||document.querySelector("#app.lost"))return false;
              const el=h.e.rail,cs=getComputedStyle(el);
              return h.calling || (el.getBoundingClientRect().width>0 && cs.visibility!=='hidden' && Number(cs.opacity)>.95);
            }''')
            result['retry']=True
        elif opt.home:
            assert result['screen']==n and saved and saved==result['rank'],result
            stage.locator('[data-pk=finish] [data-act=exit]' if m=='v8' else '.h-page.on .h-row button:last-child').tap()
            home.wait_for_function('HOME.s.state==="title"')
            assert home.locator('[data-action=stage-'+str(n)+']').get_attribute('data-won')=='1'
        if not result['end'] or bool(result['win'])==(opt.idle or opt.expect_loss):issues.append((label,'unexpected outcome'))
        runs.append(dict(id=m,n=n,**result))
        print(label,result['win'],result['rank'],result['time'],result.get('delta'),str(result['overlaps'])[:124],str(issues[t:])[:150],flush=True)
    except Exception as exc:
        print('FAIL',label,str(exc)[:380],str(issues[t:])[:320],flush=True)
        issues.append((label,str(exc)[:680]))
        try:p.screenshot(path=directory/(label+'-error.png'),timeout=2400)
        except Exception:pass
    finally:
        (directory/'report.json').write_text(json.dumps(dict(build=opt.apk.name if opt.apk else 'source',size=[w,h],side='L' if opt.left else 'R',
                hard=opt.hard,seed=opt.seed,strategy='idle' if opt.idle else opt.strategy,think=opt.think,
                transport='cdp' if opt.touch else 'pointer',slow=opt.slow,runs=runs,issues=issues),ensure_ascii=False,indent=2))
        # Run the chapter's pagehide handler while its render context still exists.
        # This releases WebGL and audio before the next browser context starts.
        try:
            if not p.is_closed():
                p.goto('about:blank',wait_until='commit',timeout=5000)
        finally:
            c.close()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
    for m in opt.ids:
        for n in opt.episodes:run(b,m,n)
    b.close()
sys.exit(int(bool(issues)))
