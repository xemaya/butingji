#!/usr/bin/env python3
"""Drive the real V8 touch flow, without writing to a user's Chrome profile or APK."""
import argparse, json, mimetypes, pathlib, re, zipfile
from urllib.parse import urlparse,unquote
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser()
ap.add_argument('--apk',type=pathlib.Path)
ap.add_argument('--out',type=pathlib.Path,required=True)
ap.add_argument('--ids',type=int,nargs='+',default=list(range(1,6)))
ap.add_argument('--size',default='764x353')
ap.add_argument('--hands',default='R')
ap.add_argument('--hard',action='store_true')
ap.add_argument('--slow',type=float,default=1)
ap.add_argument('--seed',type=int,default=1227)
ap.add_argument('--images',action='store_true')
ap.add_argument('--late-pit',action='store_true')
ap.add_argument('--pit-guard',action='store_true',help='Compare early/late service and intentional losing routes on the same race')
ap.add_argument('--trace',action='store_true')
ap.add_argument('--dual',action='store_true')
ap.add_argument('--cornering',action='store_true')
ap.add_argument('--post',choices=['normal','no-repair','lift','floor','hesitate','last-lift','last-only','brake-only'],default='normal',
    help='Test recovery after service with the same touch driver. no-repair still controls heat.')
opt=ap.parse_args()
opt.out.mkdir(parents=True,exist_ok=True)
assert re.fullmatch('R|L|LR|RL',opt.hands)
width,height=map(int,opt.size.split('x'))
z=zipfile.ZipFile(opt.apk) if opt.apk else None
def serve(route):
    path=unquote(urlparse(route.request.url).path).lstrip('/')
    if path=='favicon.ico':
        return route.fulfill(status=204)
    try:
        f=(ROOT/path).resolve()
        if not f.is_relative_to(ROOT) or path.startswith('.'):
            return route.abort()
        data=z.read('assets/www/'+path) if z and not path.startswith('tools/test/') else f.read_bytes()
        route.fulfill(status=200,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream',body=data)
    except (FileNotFoundError, KeyError):
        route.fulfill(status=404,body='missing')
game="""async opt=>{
const {Player}=await import('/tools/test/play.js');
const {G,UI}=JH,p=new Player(window,{side:opt.hand==='L'?-1:1,slow:opt.slow,raceCrew:opt.dual}),h=G.hud,s=G.sim;
p.cornering=opt.cornering;
const series=[], incidents=[], repairs=[];
const brake={samples:0,stillFaster:0,impossible:0,pullingAway:0,examples:[]};
if(typeof s.integrate==='function'){
  // Read before and after each original substep. A lead can grow during deceleration
  // if both speeds are falling and the other car is even slower.
  const step=s.integrate;
  s.integrate=function(dt,e){
    if(this!==s)return step.call(this,dt,e);  // ahead() runs a separate copy
    const {speed:v,rivalSpeed:u,d,slow,stopped,t}=s;
    step.call(this,dt,e);
    if(!slow || !s.slow || stopped || s.stopped || s.t===t)return;
    brake.samples++;
    if(s.speed > v+1e-8 || (v<=u && s.speed<=s.rivalSpeed && s.d>d+1e-8))brake.impossible++;
    if(s.speed>s.rivalSpeed)brake.stillFaster++;
    if(d>0 && s.d>d+1e-8){
      brake.pullingAway++;
      if(!brake.examples.length || t>brake.examples.at(-1).time+4)
        brake.examples.push({time:+t.toFixed(2),self:+(s.speed*3.6).toFixed(2),rival:+(s.rivalSpeed*3.6).toFixed(2),gap:+s.d.toFixed(2)});
    }
  };
}
const tick=p.step.bind(p);
let last='',t=-1,pitIn=null,pitOut=null,peakAfter=-Infinity,nearEnd=null,minRival=Infinity,fixAfter=0;
const read=()=>({at:Math.round(s.distance),gap:+s.d.toFixed(1),other:Math.round(s.other),time:+s.t.toFixed(1)});
p.step=async n=>{
  await tick(n);
  if(s.stopped) {pitIn ||= read();minRival=Math.min(minRival,s.rivalSpeed);}
  if(s.serviced) {pitOut ||= read();peakAfter=Math.max(peakAfter,s.d);}
  if(s.remaining<700)nearEnd ||= read();
  const active=G.open_().map(f=>f.constructor.name+'.'+f.st).join(' ');
  if (opt.trace && (active!==last||G.sim.t>t+3)) {
    t=s.t;last=active;
    series.push([+s.t.toFixed(1),Math.round(s.distance),+s.d.toFixed(1),+s.T.toFixed(2),
      +s.coolant.toFixed(2),+s.oil.toFixed(2),s.gear,+(s.speed*3.6).toFixed(),s.slow,active,G.service]);
  }
};
const add=G.add.bind(G);G.add=f=>{
  incidents.push({name:f.constructor.name,time:+s.t.toFixed(2),at:Math.round(s.distance)});
  const next=f.next.bind(f);
  f.next=(...a)=>{const result=next(...a);if(f.done){repairs.push(f.constructor.name);if(s.serviced)fixAfter++;}return result};
  return add(f);
};
if(opt.latePit){
  const story=p.story.bind(p);
  p.story=async()=>{if(h.one?.text==='进站'){await p.step(6);return true}return story()};
}
if (opt.post && opt.post!=='normal') {
 const standard=p.story.bind(p);
 p.story=async()=>{
    const last=opt.post.startsWith('last-');
    if(h.calling || !h.on || (last ? s.remaining>2700 : !s.serviced) ||
       (opt.post==='hesitate' && pitOut && s.t-pitOut.time>12))return standard();
    if(['lift','floor','last-lift','brake-only'].includes(opt.post)){
      if(p.finger)p.crewStep(true);
      p.raceCrew=false;
      if(!h.stuck && !h.one && h.held!==(opt.post!=='floor'))await p.flip();
      if(opt.post==='brake-only')return false;
    }
    await p.step(6);return true;
 };
}
const r=await p.game(410);
p.free(true);
return {...r,brake,limited:+(s.limitedFor||0).toFixed(2),post:opt.post,pitIn,pitOut,fixAfter,minRival:isFinite(minRival)?minRival:null,peakAfter:isFinite(peakAfter)?peakAfter:null,nearEnd,id:G.raceId,hard:G.hard,hand:opt.hand,lead:Math.round(s.d),low:Math.round(s.minimum),
  passes:s.passes,dualTaps:p.dualTaps,overlaps:p.overlaps,boils:s.boils,slows:s.slows,laps:s.lap,elapsed:+s.t.toFixed(2),pit:+s.pitTime.toFixed(2),
  rival:Math.round(s.other),self:Math.round(s.distance),incidents,repairs,issues:p.look.bad,series,
  active:G.open_().map(f=>f.constructor.name),status:G.state,stored:UI.finish};
}"""
def one(b,id,hand):
    c=b.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,device_scale_factor=1)
    c.add_init_script('''{window.JH_HOLD=true;window.JH_BOT=true;let n='''+str(opt.seed)+''';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}''')
    c.route('**/*',serve)
    p=c.new_page()
    errors=[]
    p.on('console',lambda m:errors.append(m.text[:800]) if m.type=='error' else None)
    p.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    name=f'{id}-{hand}'
    if opt.pit_guard: name+='-'+('late-' if opt.late_pit else 'early-')+opt.post
    def snap(tag):
        p.screenshot(path=opt.out/f'{name}-{tag}.png')
    try:
        p.goto(f'http://localhost/v8.html?phone&race={id}#full-{int(opt.hard)}',wait_until='domcontentloaded')
        p.wait_for_function('window.JH?.G?.state==="play"',timeout=22000)
        r=p.evaluate(game,dict(hand=hand,slow=opt.slow,trace=opt.trace,latePit=opt.late_pit,dual=opt.dual,post=opt.post,cornering=opt.cornering))
        if opt.images:
            p.wait_for_timeout(970)
            snap('finish')
        r['errors']=errors
        print(name, {k:v for k,v in r.items() if k not in ('incidents','repairs','stored','series','brake')},len(r['repairs']),'repairs',flush=True)
        assert r['id']==id
        if r['brake']['impossible']:
            r['issues']['减速后速度回升或相对车速矛盾']=r['brake']['impossible']
    except Exception as e:
        snap('failure')
        print(name,errors,e,flush=True)
        r={'errors':errors+[str(e)],'id':id,'win':False}
    finally:
        p.goto('about:blank',wait_until='commit')
        c.close()
    (opt.out/(name+'.json')).write_text(json.dumps(r,ensure_ascii=False,indent=2))
    return r
def pit_guard(browser):
    """Run real input with the same seed, changing only pit call and post-service policy."""
    opt.dual=opt.trace=True
    checks=[]; failures=[]
    for late,modes in ((False,['normal','no-repair','lift','floor','last-only','hesitate']),(True,['normal','no-repair'])):
        opt.late_pit=late
        for mode in modes:
            opt.post=mode
            r=one(browser,4,opt.hands[0])
            if r.get('errors') or r.get('issues') or not r.get('end') or not r.get('pitOut'):
                failures.append((late,mode,'no finish or touch issues'));continue
            start,end=r['pitIn'],r['pitOut']
            meters=end['other']-start['other']
            checks.append(dict(late=late,policy=mode,delta=r['delta'],rivalDuringPit=meters,minimumRivalSpeed=r['minRival'],
                pitIn=start['gap'],pitOut=end['gap'],repairsAfter=r['fixAfter'],won=r['win']))
            if not (meters>0 and r['minRival']>0 and end['at']>start['at'] and end['gap']<start['gap']):
                failures.append((late,mode,'towing or rival stopped moving'))
            if mode=='normal' and (not r['win'] or not r['fixAfter']):
                failures.append((late,mode,'clean route did not recover'))
            if mode in ('lift','floor','no-repair') and (r['win'] or r['fixAfter']):
                failures.append((late,mode,'repair-free win or pilot still repairing'))
            if mode=='last-only' and r['win']:
                failures.append((late,mode,'finished without any final lap repair'))
    (opt.out/'comparison.json').write_text(json.dumps(dict(seed=opt.seed,checks=checks,failures=failures),indent=2))
    if failures:raise AssertionError(failures)

if __name__=='__main__':
    with sync_playwright() as driver:
        b=driver.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        if opt.pit_guard:
            pit_guard(b)
        else:
            played=[one(b,i,h) for i in opt.ids for h in opt.hands]
            if any(r['errors'] or r.get('issues') or not r['end'] or not r['win'] and opt.post=='normal' for r in played):raise SystemExit(1)
