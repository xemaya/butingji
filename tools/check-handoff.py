#!/usr/bin/env python3
"""Play to a real handoff, measure the arm and tray, and touch them from Chromium.
Both hands test returning the part and taking it back during the push.
Use --inset 68 for a simulated cutout, --reduced to test limited motion.
"""
from pathlib import Path
import argparse,json,time
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser()
ap.add_argument('--out',required=True,type=Path)
ap.add_argument('--base',default='http://127.0.0.1:8810')
ap.add_argument('--ids',nargs='+',default='engine sub v8 tbm fan loco clock rocket'.split())
ap.add_argument('--sizes',default='750x270,764x353,650x390,844x390,1360x800')
ap.add_argument('--hands',default='RL')
ap.add_argument('--inset',type=int,default=0,help='Safe inset on the tested hand side, CSS pixels')
ap.add_argument('--reduced',action='store_true')
ap.add_argument('--place',action='store_true',help='Drag straight from the tray into the socket using one trusted touch.')
ap.add_argument('--seed',type=int,default=14082)
a=ap.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
data=[]
failures=[]
# Start an episode that actually includes a replacement part on this machine.
pickup=dict(engine=3,sub=1,v8=1,tbm=2,fan=4,loco=1,clock=1,rocket=1)
run="""async ({side,sl,sr,reduced,id,ext,place})=>{
 const {Player}=await import('/tools/test/play.js');
 const p=window.player=new Player(window,{side,raceCrew:id==='v8'});
 if(ext){const driver=await import('/tools/test/'+id+'.js');await(driver.drive||driver.driveLoco)(p);}
 const h=p.hud,r=JH.r,b=h.e.part,slot=b.querySelector('.plate'),safe=document.documentElement.style;
 safe.setProperty('--sl',sl+'px');safe.setProperty('--sr',sr+'px');
 h.room();
 const err=(ok,msg)=>{if(!ok)throw Error(msg);};
 const round=v=>Math.round(v*100)/100;
 const center=r=>[r.left+r.width/2,r.top+r.height/2];
 const inside=(x,y)=>b.contains(document.elementFromPoint(x,y));
 const touch=({x,y},el)=>el.contains(document.elementFromPoint(x,y));
 const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
     Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
 const dist=(x,y,r)=>Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));
 const timeline=window.timeline=[],initial=p.grab.bind(p),step=p.step.bind(p);
 let checking=false,complete=false,wait=0,motion;
 function sample(){
   const d=h.delivery,c=d.cv,robot=d.bot;
   err(robot&&robot.actor&&robot.pivot&&robot.elbow&&robot.arm.hand===robot.hand,'没有实物手臂');
   const t=b.getBoundingClientRect(),q=slot.getBoundingClientRect(),R=c.getBoundingClientRect();
   const [x,y]=center(q);
   const toScreen=o=>{
     const v=o.getWorldPosition(o.position.clone()).project(robot.actor.cam);
     return {x:round(R.left+(v.x+1)*R.width/2),y:round(R.top+(1-v.y)*R.height/2)};
   };
   const wrist=toScreen(robot.hand),shoulder=toScreen(robot.pivot),elbow=toScreen(robot.elbow);
   const gap=Math.hypot(wrist.x-q.right,wrist.y-y);
   const upper=Math.hypot(shoulder.x-elbow.x,shoulder.y-elbow.y);
   const lower=Math.hypot(wrist.x-elbow.x,wrist.y-elbow.y);
   const cvBuf=c.getContext('2d'),alpha=cvBuf.getImageData(0,0,c.width,c.height).data;
   let count=0,x0=c.width,y0=c.height,x1=0,y1=0;
   for(let i=3;i<alpha.length;i+=4){
     if(alpha[i]<72)continue; const j=i>>2,u=j%c.width,v=(j/c.width)|0;
     count++;x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
   }
   err(count>300,'助手画布是空的');
   const ink={left:R.left+R.width*x0/c.width,right:R.left+R.width*x1/c.width,
       top:R.top+R.height*y0/c.height,bottom:R.top+R.height*y1/c.height};
   err(x0>0 && y0>0 && x1<c.width-1 && y1<c.height-1,'画布切到助手 '+[x0,y0,x1,y1,c.width,c.height]);
   for(const rect of [t,ink])err(rect.left>=sl-.5&&rect.right<=h.W-sr+.5&&rect.top>=0&&rect.bottom<=h.H,'超出安全区');
   err(t.width<=q.width+8&&t.height<=q.height+16&&q.width>=44&&q.height>=44,'取件区尺寸');
   err(inside(x,y)&&inside(x,t.top-2),'托盘中心或上缘点不到');
   err(!inside(t.left-14,y)&&!inside(t.right+15,y),'托盘外冒出大块触控区');
   err(!touch(wrist,h.e.pz)&&!touch(elbow,b)&&!touch(shoulder,b),'手肘或肩关节抢输入');
   const pause=h.e.pz.getBoundingClientRect(),dg=dist(x,y,pause);
   err(dg>=q.height/2+14&&!h.paused,'误触暂停风险');
   for(const k of ['mini','pz','rail','tip','say','mate','pal']){
      const e=h.e[k];
      if(!p.look.seen(e))continue;
      const r=e.getBoundingClientRect();
      err(!overlaps(t,r),'托盘覆盖 '+k);
      err(!overlaps(ink,r),'机械臂覆盖 '+k);
   }
   const targets=[...h.reading.spots||[],...(h.reading.fog?.at||[]).filter(v=>v.v>.3)];
   for(const point of targets){
      if(point.x<0||point.x>h.W||point.y<0||point.y>h.H)continue;
      const radius=point.r||22;
      err(dist(point.x,point.y,t)>=radius-2,'托盘挡住亮圈或蒸汽 '+[point.x,point.y,radius]);
      err(dist(point.x,point.y,ink)>=radius-2,'机械臂挡住亮圈或蒸汽 '+[point.x,point.y,radius]);
   }
   err(gap>=5&&gap<=26,'爪子没抓稳 '+gap);
   const a={x:round(x),y:round(y),p:round(d.k),elbow,shoulder,wrist,upper:round(upper),lower:round(lower),
      turn:round(robot.r.rotation.z),gap:round(gap),pause:round(dg),name:h.pt.name};
   timeline.push(a);return a;
 }
 p.step=async(n=1)=>{
   if(complete||checking)return step(n);
   for(let i=0;i<n;i++){
     await step();
     if(h.giving&&h.delivery?.on&&timeline.length<44)sample();
   }
 };
 const renderScene=window.renderScene=()=>{
   const original=r.render;r.render=p.render;JH.frame(.000001,true);r.render=original;
 };
 async function ask(mode){
   const a=sample(),t=b.getBoundingClientRect();
   const receipt={...a,mode,top:t.top,focus:h.host.near?.(h.pt.t)&&h.host.ready()};
   const f=h.pt.t,stage=f.st;
   if(place){
     const v=h.grip.h.at(f),c=h.cv.getBoundingClientRect();
     receipt.target={x:v.x+c.left,y:v.y+c.top,step:stage,part:f.label};
   }
   receipt.rx=(receipt.x-sl)/(h.W-sl-sr);receipt.ry=receipt.y/h.H;
   if(mode==='settled'){
     err(receipt.rx>=.757&&receipt.rx<=.803&&receipt.ry>=.397&&receipt.ry<=.476,'落点 '+[receipt.rx,receipt.ry]);
     const img=b.querySelector('img');await img.decode();
     err(img.complete&&img.naturalWidth>0,'零件图丢失');
   }else err(a.p>.05&&a.p<.97,'没有在推送途中接取 '+a.p);
   window.trusted=false;b.addEventListener('pointerdown',e=>{window.trusted=e.isTrusted&&e.pointerType==='touch';},{once:true});
   await new Promise(resolve=>{
      window.drop=resolve;renderScene();window.request=receipt;
   });
   if(place){
     err(window.trusted&&!JH.G.got&&!h.paused&&(f.done||f.st>stage),'从托盘直接拖入失败');
     err(!h.root.querySelector('.h-carried'),'松手后零件残留');
   }else{
     err(window.trusted&&h.got&&JH.G.got&&!h.paused,'真实触控未交接或误暂停');
     err(!receipt.focus||h.grip.t===h.pt.t,'接取时丢失当前工位');
   }
   err(!inside(a.x,a.y)&&b.disabled&&!h.giving,'交接后仍有残留热区');
   const wrist=h.delivery.bot.hand.position.clone();
   await step(reduced?2:9);
   err(h.delivery.bot.hand.position.distanceTo(wrist)>.045,'松爪后没有收臂');
   await step(13);
   err(h.delivery.zone.hidden,'交接后机械臂未收回');
 }
 p.grab=async function(){
   if(checking||complete||!h.pt||h.got||!h.giving)return initial();
   checking=true;
   await step(8);
   while(h.delivery.k<1&&wait++<65){await step();sample();}
   const start=timeline[0],last=sample();
   const delta=last.x-start.x;
   const movement=timeline.map(q=>q.turn);
   motion=window.motion={travel:round(-delta),turn:round(Math.max(...movement)-Math.min(...movement)),
     frames:timeline.length,range:Array.from(new Set(timeline.map(q=>q.x))).length,
     elbow:round(Math.hypot(start.elbow.x-last.elbow.x,start.elbow.y-last.elbow.y)),
     linkDrift:Math.max(...timeline.map(q=>Math.max(Math.abs(q.upper-last.upper),Math.abs(q.lower-last.lower))))};
   err(motion.linkDrift<1,'连杆长度漂移 '+motion.linkDrift);
   if(reduced)err(motion.travel<=11&&motion.frames>=3,'精简动效未生效');
   else{
     err(motion.travel>=20&&motion.range>=8,'托盘移动不足 '+JSON.stringify(motion));
     err(motion.elbow>3&&motion.turn>.12,'手臂没有展开 '+JSON.stringify(motion));
     err(timeline.every((v,i)=>!i||v.x<=timeline[i-1].x+.65),'托盘倒退');
   }
   await p.tool(0);
   await p.tap(last.x,last.y);
   err(h.giving&&!h.got&&!JH.G.got&&!h.paused,'不是抓钳也拿到了新件');
   await p.tool(h.o.parts);await step(5);
   const btn=el=>center(el.getBoundingClientRect());
   await p.tap(...btn(h.e.pz));err(h.paused&&!inside(last.x,last.y),'暂停后托盘仍拦截输入');
   await p.tap(...btn(h.pz.querySelector('button')));err(!h.paused&&h.giving&&inside(last.x,last.y),'继续后无法交接');
   await ask('settled');
   if(!reduced&&!place){
     await p.tool(0);await p.tool(h.o.parts);await step(side<0?3:1);
     err(h.giving&&!h.got,'归还后没再次出现');await ask('moving');
   }
   complete=true;
 };
 const result=await p.game(520);
 p.free(true);
 return {won:result.win,ended:result.end,alerts:p.look.bad,received:complete,motion,reduced:h.log.reduced,story:{time:result.time,note:result.note,left:JH.G.faults.map(f=>f.label),stage:JH.G.sim.stage}};
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader','--disable-background-networking'])
    for size in a.sizes.split(','):
        w,h=map(int,size.split('x'))
        for id in a.ids:
            for hand in a.hands:
                c=browser.new_context(is_mobile=True,has_touch=True,device_scale_factor=1,viewport={'width':w,'height':h},reduced_motion='reduce' if a.reduced else 'no-preference')
                c.route('**/favicon.ico',lambda r:r.fulfill(status=204))
                c.add_init_script('{window.JH_HOLD=true;window.JH_BOT=true;let n='+str(a.seed)+';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}')
                p=c.new_page()
                errors=[]
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
                name=id+'-'+size+'-'+hand
                sl,sr=(a.inset,0) if hand=='L' else (0,a.inset)
                row={'id':id,'size':size,'hand':hand,'sl':sl,'sr':sr,'errors':errors,'taps':[]}
                try:
                    episode=pickup[id]
                    ext=id not in ('clock','v8') and (Path(__file__).parent/'test'/(id+'.js')).is_file()
                    row['episode']=episode
                    p.goto(a.base+'/'+id+'.html?phone&episode='+str(episode)+'#full-0',wait_until='domcontentloaded')
                    p.wait_for_function('window.JH?.G?.hud?.on && JH.G.state==="play"',timeout=65000)
                    p.evaluate("""args=>{("""+run+""")(args).then(x=>window.done=x).catch(e=>window.failed=String(e.stack));}""",
                               {'side':1 if hand=='R' else -1,'sl':sl,'sr':sr,'reduced':a.reduced,'id':id,'ext':ext,'place':a.place})
                    for i in range(3):
                        p.wait_for_function('window.request||window.done||window.failed',timeout=80000)
                        sample=p.evaluate('window.request')
                        if not sample:break
                        if i==0:row.update(sample)
                        p.screenshot(path=str(a.out/(name+('-moving' if i else '')+'.png')))
                        if a.place:
                            finger=c.new_cdp_session(p)
                            point=sample['target']
                            for j in range(13):
                                pt={k:sample[k]+(point[k]-sample[k])*j/12 for k in ['x','y']}
                                finger.send('Input.dispatchTouchEvent',dict(type='touchMove' if j else 'touchStart',touchPoints=[pt]))
                            p.screenshot(path=str(a.out/(name+'-drag.png')))
                            finger.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
                            finger.detach()
                        else:
                            p.touchscreen.tap(sample['x'],sample['top']-2 if hand=='L' and not i else sample['y'])
                        tap=p.evaluate("""()=>{
                          const h=JH.G.hud;
                          return {has:!!h.got&&!!JH.G.got,bite:!!h.grip.t,paused:h.paused,touch:window.trusted,hidden:h.e.part.disabled};
                        }""")
                        row['taps'].append(tap)
                        assert tap['has']!=a.place and tap['touch'] and tap['hidden'] and not tap['paused'],tap
                        p.evaluate('window.request=null;window.drop();undefined')
                    row['result']=p.evaluate('window.done||window.failed')
                    row['timeline']=p.evaluate('window.timeline')
                    result=row['result']
                    assert isinstance(result,dict) and result['ended'] and result['won'] and result['received'] and not result['alerts'],result
                    assert len(row['taps'])==(1 if a.reduced or a.place else 2)
                    assert not errors,errors
                except Exception as ex:
                    row['failure']=str(ex)[:500]
                    failures.append(name)
                    row['timeline']=p.evaluate('window.timeline')
                    p.screenshot(path=str(a.out/(name+'-issue.png')))
                print(name,row.get('failure','PASS'),flush=True)
                data.append(row)
                c.close()
                (a.out/'result.json').write_text(json.dumps(data,indent=2,ensure_ascii=False))
    browser.close()
if failures:raise SystemExit(str(failures))
