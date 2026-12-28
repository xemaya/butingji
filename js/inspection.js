import { V, box, tube, cyl, at, mg, mesh, grp, THREE as T } from './kit.js';
import {Fault,qt} from './chain.js';
import {XR} from './gear.js';
import {Xray,shell,inner} from './xray.js';

// 在封闭检查槽里找断头和漏点。透明壳只在真实探针框里剖开。
const steel=c=>new T.MeshStandardMaterial({color:c,metalness:.32,roughness:.38});
export class Channel extends Fault{
  constructor(E,c,opt,A) {
    const idx=opt.index??Math.floor(Math.random()*5);
    const site=i=>c.clone().add(V((i-2)*.354,0,.054));
    const pos=site(idx);
    super({label:opt.label||'查盖板下方',size:.18,haste:6,blind:1,E,pos,
      steps:[{k:XR,m:'scan',h:'沿盖板扫，找到那一根'}]});
    this.A=A;this.center=c;this.index=idx;
    this.box=grp();this.box.position.copy(c);E.root.add(this.box);
    const add=(m,...geo)=>this.box.add(mesh(geo.length>1?mg(geo):geo[0],m,false));
    add(steel(0x1a272e),box(1.96,.677,.17).translate(0,0,-.15));
    const plates=[],wire=[],sides=[],bolts=[],detail=[];
    for(let n=0;n<5;n++){
      const a=(n-2)*.354;
      plates.push(box(.339,.496,.051).translate(a,0,.105));
      sides.push(box(.287,.052,.025).translate(a,.067,.143));
      for(const b of [-1,1])bolts.push(at(cyl(.034,.02,6),a,b*.17,.145,Math.PI/2));
      const pin=(x,y,z,h)=>at(cyl(.037,h,16),x,y,z);
      if(n!==idx)wire.push(pin(a,0,.022,.44));
      else if(opt.kind==='magnet'){
        for(const i of [-1,0,1]){
          const d=i*.067;
          detail.push(tube([[a+d,-.18,.045],[a+d-.015,-.067,.048],
            [a+d+.126,.025,.06],[a+d+.043,.139,.049],[a+d,.196,.043]],.009,15,6));
        }
      }else if(opt.kind==='leak'){
        wire.push(pin(a,-.13,.023,.208),pin(a,.136,.023,.18));
        for(let i=0;i<6;i++)detail.push(new T.SphereGeometry(.02,7,5).translate(a+.056*Math.sin(i*2),i*.03,.074));
      }else if(opt.kind==='bypass'){
        detail.push(tube([[a,-.248,.035],[a-.062,-.031,.058],[a+.055,.071,.06],[a+.094,.27,.029]],.045,11,8));
      }else {
        detail.push(pin(a,-.155,.031,.156),pin(a+.079,.116,.031,.19));
      }
      for(const b of [-1,1])wire.push(pin(a,b*.208,.025,.069));
    }
    add(shell(steel(0x52707b)),...plates);
    add(shell(steel(0xd39342)),...sides);
    add(shell(steel(0xafbabc)),...bolts);
    add(inner(steel(0x95bfb8)),...wire);
    this.blip=inner(steel(0xe14e18),[2.76,.32,.082]);
    add(this.blip,...detail);
    this.x=new Xray(this,{a:site(0),b:site(4),pos,near:.18,half:.258,hold:.52,
      kind:'pipe',hint:opt.hint||'拿探针扫一遍盖板。',hint2:opt.hint2||'找断了的那一根。',
      beat:v=>A.tn(560+320*v,.06,.045+.09*v,'sine')});
  }
  upd(dt){
    this.t+=dt;
    const G=this.E.G;
    if(this.done){this.dead=true;return;}
    if(this.x.upd(dt)){
      this.blind=0; this.next(qt(this.x.tw,[6,11,18]));
      G.go(.42);this.A.clang?.(.7);
      return;
    }
    const now=G.tool===XR && !G.cur;
    if(now!==!!this.focused){this.focused=now;G.go(.4);}
    this.blip.emissive.setRGB(.74+.72*Math.sin(this.t*7),.14,0);
  }
  gone(){
    this.x.shut=1;
    this.box.visible=false;
    this.E.channel=null;
  }
}
export function scope(G,E=G.E){
  const c=E?.channel;
  if(!c||G.cur||G.tool!==XR||c.done||c.dead)return null;
  const B=G.hud.box.bite;
  const q=G.fit(B,c.center,1.16,.58,V(0,.35,1));
  // 探针镜框比手指中心高，给下面的手柄留位置，避免落在工具栏上。
  if(G.hud.touch)q.y=Math.min(q.y,G.hud.box.solid[3].t-87);
  return q;
}

