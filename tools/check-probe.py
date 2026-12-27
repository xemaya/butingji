#!/usr/bin/env python3
"""Inspect what the probe actually draws in a live round, including a controlled miss."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:8810')
parser.add_argument('--out', required=True, type=Path)
parser.add_argument('--size', default='764x353')
parser.add_argument('--slow',type=float,default=1,help='Scale simulated thumb duration, as in check-package.py')
parser.add_argument('--ids', nargs='+', default=['fan','engine','sub','v8','tbm','loco','clock','rocket'])
parser.add_argument('--hard', action='store_true')
args = parser.parse_args()
args.out.mkdir(exist_ok=True, parents=True)
w,h = map(int,args.size.split('x'))
# A full playable scene with at least one concealed fault on each machine.
scenes=dict(engine=4,v8=3,sub=4,tbm=4,fan=4,loco=4,clock=1,rocket=2)
run = r"""async ([id,slow,ext])=>{
  const {Player} = await import('/tools/test/play.js');
  const {Xray} = await import('/js/xray.js');
  const p=new Player(window,{slow,raceCrew:id==="v8"}), T=p.thumb, G=JH.G, r=JH.r;
  if(ext){
    const mod=await import('/tools/test/'+id+'.js');
    await (mod.drive||mod.driveLoco)(p);
  }
  const samples=[], seen={}, failures=[];
  let scan, frame, injected=false;
  const paint=Xray.prototype.readout;
  Xray.prototype.readout=function(painter) {
    scan=this;
    const ctx=painter.g, text=ctx.fillText, line=ctx.stroke;
    frame={valid:!!scan.aligned, edge:scan.edge||0, still:scan.still, value:scan.v, text:'', gold:false};
    ctx.fillText=function(s,...other){frame.text=s;return text.call(this,s,...other);};
    ctx.stroke=function(){if(this.strokeStyle==='#ffbc42')frame.gold=true;return line.call(this);};
    try{paint.call(this,painter);}finally{ctx.fillText=text;ctx.stroke=line;}
    if((frame.gold||frame.text==='别松手') && (!frame.valid||G.hard))failures.push(['false lock',frame]);
    if(frame.text==='居中' && (frame.edge<=0||frame.valid||frame.gold))failures.push(['bad edge',frame]);
    if(G.hard && frame.text)failures.push(['hard hint',frame]);
    if(frame.text)seen[frame.text]=(seen[frame.text]||0)+1;
  };
  async function sample(name,expected){
    const skip=r.render;
    r.render=p.render;JH.frame(1/60,true);r.render=skip;
    samples.push({name,...frame});
    if(!frame||frame.text!==(G.hard?'':expected)||frame.gold!==(!G.hard && expected==='别松手'))failures.push([name,frame]);
    await new Promise(f=>{window.next=f;window.snap=name;});
    window.snap=null;
  }
  const normal=p.hunt.bind(p);
  p.hunt=async function(){
    if(!injected && (id==='fan'||id==='engine')){
      injected=true;
      await this.sec(.52);
      if(!scan.lay){
        const look=scan.look, z=G.scr(scan.pos);
        const direction=z.x>(look.a.x+look.b.x)/2?-1:1;
        const y=z.y-look.oy+7;
        const u=distance=>z.x-look.ox+direction*distance*look.w;
        T.down(u(2.2),y);
        await this.sec(.32);
        await sample('clear','继续扫');
        T.move(u(1.02),y);
        await this.sec(.47);
        await sample('edge','居中');
        T.move(u(0),y);
        await this.sec(.43);
        await sample('fault','别松手');
        await this.sec(.87);
        if(!scan.found)failures.push(['not found',scan.kind]);
      }else{
        const a=scan.ph, L=scan.lay;
        const pos=angle=>[L.X+Math.cos(angle)*L.r,L.Y-Math.sin(angle)*L.r];
        T.down(...pos(a));
        await this.sec(.29);
        await sample('clear','继续扫');
        T.move(...pos(a+Math.PI-.76/2.78));
        // The camera slews across four cylinders before the dwell begins.
        await this.until(()=>scan.edge>=.32,1.3);
        await sample('edge','居中');
        T.move(...pos(a+Math.PI));
        await this.sec(.41);
        await sample('fault','别松手');
        await this.sec(.81);
        if(!scan.found)failures.push(['not found',scan.kind]);
      }
      T.up();
      await this.step(3);
      return;
    }
    await normal();
  };
  const result=await p.game(540);
  p.free(true);
  return {id,hard:G.hard,slow,samples,seen,failures:failures.slice(0,3),win:result.win,end:result.end,summary:result.note,alerts:p.look.bad};
}"""
report=[]
issues=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
    for stage in args.ids:
        c=browser.new_context(is_mobile=True,has_touch=True,viewport={'width':w,'height':h},device_scale_factor=1)
        c.add_init_script("""{window.JH_HOLD=true;window.JH_BOT=true;let n=14082;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}""")
        c.route('**/favicon.ico',lambda r:r.fulfill(status=204))
        p=c.new_page()
        p.on('pageerror',lambda e:issues.append(str(e)))
        key='race' if stage=='v8' else 'episode'
        ext=stage not in ('v8','clock') and (Path(__file__).parent/'test'/(stage+'.js')).is_file()
        p.goto(f'{args.base}/{stage}.html?phone&{key}={scenes[stage]}#full-{int(args.hard)}')
        p.wait_for_function('window.JH?.G?.hud?.on && JH.G.state==="play"')
        p.evaluate("a=>{("+run+")(a).then(x=>window.done=x).catch(e=>window.failed=String(e.stack));}",[stage,args.slow,ext])
        while True:
            p.wait_for_function('window.snap||window.done||window.failed',timeout=60000)
            if p.evaluate('!!window.failed'):raise RuntimeError(p.evaluate('window.failed'))
            tag=p.evaluate('window.snap')
            if not tag:break
            p.screenshot(path=args.out/f'{stage}-{tag}.png')
            p.evaluate('()=>{window.snap=null;window.next()}')
        row=p.evaluate('window.done')
        if not row['end'] or not row['win'] or row['failures'] or row['alerts'] or (not args.hard and not row['seen'].get('别松手')) or (stage in ('engine','fan') and len(row['samples'])!=3):
            issues.append(stage)
        print(stage,row['seen'],row['failures'],row['win'],row['alerts'],flush=True)
        report.append(row)
        (args.out/'report.json').write_text(json.dumps({'tests':report,'errors':issues},ensure_ascii=False,indent=2)+'\n')
        c.close()
assert not issues,issues
