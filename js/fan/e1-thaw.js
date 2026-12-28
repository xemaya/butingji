// 冰块扣在进气唇上。管口接通后才能借热，硬敲也能先敲出一道口子。
import { V, TAU, clamp, at, cyl, box, tube, THREE as T, mg, grp, mod } from '../kit.js';
import { IW, GR, XR, LN } from './tools.js';
import { S as A } from './audio.js';
import { Fault, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { Lip, Crust } from './faults.js';
import { G } from './game.js';
import { L, bore, slot, phase } from './layout.js';

export const oilPoint=V(2.14,-.632,1.618), startValve=V(...L.gate), firePoint=V(...L.jet);
const metal=(c,m=.46)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:.36});
const pale=()=>new T.MeshStandardMaterial({color:0xc9f2ff,emissive:0x245883,metalness:.04,roughness:.29,transparent:true,opacity:.86});
const ring=(r,z,w=.017)=>at(new T.TorusGeometry(r,w,7,27),0,0,z);
const disc=(x,y,z,r,l,n=20)=>at(cyl(r,l,n),x,y,z,TAU/4);
const block=(x,y,z,w,h,d)=>box(w,h,d,.013).translate(x,y,z);
const add=(root,m,...g)=>{const o=new T.Mesh(mg(g),m);root.add(o);return o;};
const spray=(f,n=8)=>{G.body.guest.shards(G.fx,f.hole(),n,1.72);G.hud.buzz(21);A.clink();};

export class Icicle extends Lip{
  constructor(){
    super('lip','进气口挂冰');
    this.pos=V(-4.387,-.415,1.98);this.load=1.12;this.ice=1;this.icy=true;
    this.steps.unshift({k:IW,m:'tap',n:3,h:'先把冰尖敲松'});
    this.aimSpec={r:.83,d:V(-.69,.15,1)};
  }
  on(){
    if(this.st)return;
    this.ice=Math.max(.05,this.ice-.266);spray(this);
  }
  left(i){
    if(i===0){this.label='夹掉冰柱';this.ice=.13;this.steps[1].h='向右拔掉冰柱';}
  }
  upd(dt){
    super.upd(dt);
    if(!this.done&&!this.st&&!this.touched&&this.ice<.38){
      this.steps[0].n=1;this.steps[0].h='冰松了，敲一下';
    }
  }
  gone(){super.gone();if(this.done)spray(this,16);}
}

// 探针扫过五个真实的小叶轮。缺叶的那一只摇摆，拆走以后原处只剩空轴座。
export class Cracked extends Fault{
  constructor(inner){
    const pos=bore(inner);
    super({label:'查哪只叶轮裂了',load:1.62,blind:true,id:'wheel',inner,pos,off:V(.63,.03,.06),
      steps:[{k:XR,m:'scan',h:'找到缺口，停住'},
        {k:GR,m:'pull',d:86,way:0,h:'向右夹出断叶轮'},
        {k:GR,m:'fit',h:'把新叶轮拖回空位'},
        {k:IW,m:'turn',dir:1,n:1.56,h:'顺时针拧紧轴座'}]});
    this.aimSpec={r:.82,d:V(-.04,.11,1)};this.look=pos.clone();
    this.x=new Xray(this,{a:bore(0),b:bore(4),pos,view:'all',half:.478,keep:.428,near:.32,
      kind:'rail',ready:()=>!G.cur,hint:'探针扫下面五个窗。',hint2:'找那只缺了两片、转不动的叶轮。',
      beat:v=>A.nz(.057,1210+1600*v,1.81,.06+.44*v,912)});
  }
  camera(g){
    const B=g.hud.box.solid;
    const y=Math.min(g.h*.442,B[3].t-(g.h<320?82:101));
    return g.fit({l:g.w*.219,r:g.w*.761,t:y-64,b:y+64},bore(2),3.71,.65,V(0,.065,1));
  }
  a(){return this.st===2?this.jaw||this.hole().add(this.off):this.hole();}
  put(p){
    const b=G.body;
    if(this.st===1){if(p)b.broken.position.copy(p);else b.broken.position.copy(this.pos);}
    if(this.st===2){b.carrier.position.copy(p||this.a());b.carrier.visible=true;}
  }
  upd(dt){
    if(this.x.upd(dt)){
      this.blind=false;this.label='夹出断叶轮';G.hud.cancel();this.next(qt(this.x.tw,[6,11,17]));
      G.aim(this);G.used++;G.miss+=this.x.miss;A.clang(.7);
    }
    if(this.done){this.dead=this.x.o<=0;return;}
    super.upd(dt);
    if(this.st===2&&!this.hd)this.put(null);
    if(this.st===3)G.body.carrier.rotation.z=-this.p*TAU;
  }
  left(i){
    if(i===1){G.body.pulled=true;this.label='换上新叶轮';A.clang(.8);}
    if(i===2){G.body.carrier.position.copy(this.pos);this.label='拧紧轴座';A.clink();}
  }
  gone(){this.x.shut=1;G.body.release();}
}

// 末段把挡风片真的转向进气口。压合以后才能一路把热量送到结冰的地方。
export class Diverter extends Fault{
  constructor(r){
    super({id:'deflector',r,label:'把热风引向冰层',load:1.35,pos:V(-2.37,1.126,1.585),off:V(.682,.02,0),
      steps:[{k:GR,m:'fit',h:'向左拖，风口对准冰层'},{k:IW,m:'turn',dir:1,n:1.52,h:'顺时针拧紧，别让风跑掉'}]});
  }
  born(){
    this.arm=grp();this.mount=grp();G.works.add(this.mount);this.mount.position.copy(this.pos);this.mount.add(this.arm);
    const dark=metal(0x243844),edge=metal(0x93b6bc,.73),gold=metal(0xd57830);
    add(this.mount,dark,block(.18,0,-.198,1.47,.51,.17),disc(0,0,-.071,.19,.092));
    add(this.mount,edge,...[-1,1].map(k=>block(.231,k*.228,-.112,1.48,.038,.055)));
    for(const d of [-1,1])add(this.mount,gold,disc(.741,d*.174,-.083,.043,.089,6));
    add(this.arm,gold,disc(0,0,-.033,.19,.115),ring(.202,.014),block(-.226,0,-.068,.419,.099,.097));
    add(this.arm,edge,disc(0,0,.068,.09,.1,6),block(-.375,0,-.082,.091,.332,.086));
    this.put(null);
  }
  a(){return this.st?this.hole():this.jaw||this.hole().add(this.off);}
  put(p){
    if(this.st)return;
    const k=p?clamp(1-(p.x-this.pos.x)/this.off.x):0;
    this.arm.position.x=this.off.x*(1-k);this.arm.rotation.z=(1-k)*.86;
    this.r.opening=k*.22;
  }
  left(i){if(!i){this.arm.position.x=0;this.arm.rotation.z=0;this.label='固定热风口';this.r.opening=.23;}}
  on(){if(this.st)this.r.opening=.23+.77*this.p;}
  gone(){if(this.done){this.r.opening=1;A.rise();}}
}
export class Shatter extends Crust{
  constructor(){
    super();this.ice=0;this.icy=true;
    this.steps=[{k:LN,m:'paint',v:.57,h:'减速，喷凉裂口'},{k:IW,m:'tap',n:4,h:'沿裂纹连敲四下',t:[2.4,4.3,7]}];
    this.label='把裂口冻脆';
    this.aimSpec={r:1.03,d:V(-.64,.22,1)};
    this.pos=V(-4.351,.155,2.055);
  }
  hint(){const r=G.rule;return !this.st?[LN,r.crack<1?'先加速，把裂纹烧出来':!G.sim.ease?'先点减速，别让热风吹走霜':'沿裂口来回喷']:super.hint();}
  upd(dt){
    Fault.prototype.upd.call(this,dt);
    this.label=this.st?'敲碎整圈冰':G.rule.crack>=1?'把裂口冻脆':'等热风吹开裂纹';
  }
  on(){if(this.st)super.on();}
  left(i){if(!i){A.clang(.78);spray(this,6);}}
}

// 油管外皮、箍住管身的两圈压环和应急气封。
export function gasket({root,moving,block,axis,steel,seal,gold,oxide}){
  block(root,steel,axis(0,0,-.178,.307,.116,28),ring(.29,-.123,.024));
  block(root,seal,axis(0,0,-.117,.204,.043,21));
  block(moving,oxide,ring(.207,-.037,.032),axis(0,0,-.053,.145,.072,10));
  block(moving,gold,...Array.from({length:6},(_,j)=>axis(.209*Math.cos(j*TAU/6),.209*Math.sin(j*TAU/6),.003,.031,.036,6)));
}
export function fracture({root,moving,block,axis,steel,seal,gold,oxide}){
  const paths=[[-.44,-.119],[.365,.124]];
  block(root,steel,...paths.map(([x,y])=>axis(x,y,-.157,.048,.093,8)),blockPlate());
  block(moving,oxide,at(cyl(.123,.834,23),0,0,-.112,0,0,-TAU/4));
  block(moving,gold,...[-1,1].map(i=>at(cyl(.145,.056,18),i*.286,0,-.114,0,0,TAU/4)));
  block(moving,seal,tube([[-.207,.023,.011],[-.146,-.046,.013],[-.021,.042,.019],[.083,.013,.022],[.171,.057,.015]],.013,11,6));
}
function blockPlate(){return block(0,0,-.226,.94,.33,.064);}

// 新叶轮带着配重从风扇口装进去。黄叶转到检修窗时，才有地方落锤。
export class Balance extends Fault{
  constructor(inner){
    const pos=slot(inner);
    super({inner,pos,id:'balance',axial:true,label:'装平衡块',drag:.22,warmth:.019,load:1.26,
      off:V(-.028,.12,.53),steps:[
        {k:GR,m:'fit',h:'把配重拖进金圈'},
        {k:IW,m:'tap',n:3,h:'圈合上时敲，敲准三次'},
        {k:IW,m:'turn',n:1.51,dir:1,h:'顺时针拧紧配重'}]});
    this.look=pos.clone();this.err=0;this.n=0;this.last=-20;this.misses=0;
  }
  born(){
    G.sim.index=true;G.slot=this.inner;G.body.weight.visible=true;
    this.put(null);G.go(.52);
  }
  a(){return this.st?this.hole():this.jaw||this.hole().add(this.off);}
  put(p){G.body.weight.position.copy(p||this.a());}
  get beat(){return this.st===1;}
  get ph(){return mod(G.turn+phase(this.inner),1);}
  get offset(){return (this.ph>.5?this.ph-1:this.ph)/G.pace();}
  get window(){return G.hard?.155:.22;}
  get fast(){return !G.sim.ease||G.sim.rpm>.74;}
  hint(){return this.beat&&this.fast?[IW,G.sim.ease?'风扇在减速':'先点减速，等黄叶过圈']:super.hint();}
  down(x,y){
    if(!this.beat)return super.down(x,y);
    this.touched=1;this.idle=0;
    const lap=Math.round(G.turn+phase(this.inner)),d=this.offset,ms=Math.abs(d);
    if(ms>this.window||lap===this.last){
      // 点中铜圈只是让扳手咬住。跟随共用的黄叶规则，咬住那一瞬不算敲偏。
      if(this.bt===G.now)return false;
      if((this.nextTry||0)<=G.now){
        this.bad=Math.min(2,this.bad+.48);G.miss++;this.misses++;
        G.note(lap===this.last?'等下一圈':d<0?'早了':'晚了',this.pos,1);
        G.slip();this.nextTry=G.now+.26;
      }
      return false;
    }
    this.last=lap;this.err+=ms;this.n++;this.p=this.n/this.s.n;
    G.knock(this);A.clang(.78);G.body.guest.shards(G.fx,this.pos,7,1.7);
    if(this.n===this.s.n)this.next(this.err<.29?4:this.err<.46?3:2);
    return false;
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    if(!this.st&&!this.hd)this.put(null);
    if(this.beat){
      const hot=Math.abs(this.offset)<=this.window&&!this.fast;
      if(hot&&!this.was)A.clink();
      this.was=hot;
      G.body.weight.material.emissive.setRGB(hot?.4:.11,hot?1.25:.061,hot?.21:.01);
    }
  }
  left(i){
    if(!i){this.label='黄叶过圈时敲';G.body.weight.position.copy(this.pos);
      G.yell('风扇太快了。减速，看黄叶！','alert',()=>this.beat&&!G.sim.ease);}
    if(i===1)this.label='锁紧平衡块';
  }
  draw(o){
    if(!this.beat){super.draw(o);return;}
    const a=o.at(this),r=clamp(o.R(a,this),18,33);
    o.p.mark(a.x,a.y,r,true,o.was(this));
    const done=Math.abs(this.offset)<=this.window;
    o.p.beat(a.x,a.y,r,done&&this.ph<.5?0:1-this.ph,this.n,3,done&&!this.fast);
  }
  gone(){
    G.sim.index=false;G.body.weight.visible=false;G.body.tag.visible=false;
    if(this.done)A.clang(.82);
  }
}

// 空速管里的冰卡着指针。冰化开以后，抽走多少水，指针就回升多少。
export function dial({root,moving,block,axis,steel,seal,gold,oxide}){
  block(root,steel,axis(0,0,-.185,.356,.21,35),ring(.342,-.08,.03));
  block(root,seal,axis(0,0,-.074,.294,.044,35));
  const ticks=[];
  for(let j=0;j<17;j++)ticks.push(at(box(.011,j%4?.038:.068,.021,.002),0,.247,-.039).rotateZ((j-8)*.26));
  block(root,gold,...ticks);
  block(moving,oxide,axis(0,0,-.016,.061,.052,12),box(.034,.246,.039,.004).translate(0,.104,-.01));
  const glass=pale();glass.opacity=.72;
  block(root,glass,axis(0,0,.028,.276,.011,31));
  this.scuff=()=>{
    const v=this.st?this.p:0;
    moving.rotation.z=2.04-v*3.54;
    glass.opacity=this.st?.31*(1-v):.71-.40*this.p;
  };
}
