// 矿区的起吊横梁。四个挂点、绞盘锁舌和被压住的锁销都在原位操作。
import { THREE as T, V, TAU, at, cyl, box, tube, mg, grp, clamp, damp } from '../kit.js';
import { Fault, qt } from '../chain.js';
import { Xray, inner, shell } from '../xray.js';
import { IW, GR, XR } from './tools.js';
import { Pin } from './faults.js';
import { S as A } from './audio.js';
import { G } from './game.js';
const metal=(color,m=.46)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.412});
const glow=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const pad=(x,y,z,w,h,d)=>box(w,h,d,.014).translate(x,y,z);
const hub=(x,y,z,r,l,n=16)=>at(cyl(r,l,n),x,y,z,TAU/4);
const rim=(x,y,z,r,w)=>at(new T.TorusGeometry(r,w,6,28),x,y,z);
function add(root,m,...pieces){
  const node=new T.Mesh(mg(pieces),m);root.add(node);return node;
}
export const gantry=()=>G.mech.body.localToWorld(V(-2.51,3.16,1.30));
export const footboard=()=>G.rig.anchor(0,-.468,.914);
const abscissa=i=>(i-1.5)*.49;
const wireAxis=V(0,1,0);

export class Gantry{
  constructor(E){
    this.e=E;
    const base=this.o=grp(),winch=this.reel=grp();G.root.add(base,winch);
    const dark=metal(0x1c2e37),gold=metal(0xc5882d),steel=metal(0x939fa2,.68);
    const support=this.support=grp();G.root.add(support);support.visible=false;
    add(support,dark,pad(.194,0,-.286,.926,.45,.18),hub(0,0,-.182,.202,.25));
    add(support,steel,...[-1,1].map(i=>tube([[.792,.125*i,-.278],[.399,.186*i,-.29],[.034,.188*i,-.19]],.047,10,7)));
    add(support,gold,hub(0,0,-.054,.126,.076,8));
    const shoe=this.chock=add(G.root,gold,at(box(.462,.247,.347),0,0,0,0,0,-.26));
    shoe.visible=false;
    const covers=[],bolts=[],axles=[];
    add(base,dark,pad(0,0,-.188,2.052,.606,.135));
    add(base,steel,...[-1,1].map(i=>pad(0,.268*i,-.062,2.095,.076,.17)));
    this.lights=[];this.bolts=[];
    const index=E.broken;
    for(let i=0;i<4;i++){
      const x=abscissa(i);
      covers.push(pad(x,0,.078,.464,.484,.054));
      bolts.push(...[-1,1].map(k=>hub(x+k*.175,.173,.113,.03,.038,6)));
      const bolt=add(base,shell(metal(0xd6932f)),hub(x,0,.116,.121,.076,6),rim(x,0,.145,.126,.012));
      this.bolts.push(bolt);
      const light=glow(.4,.11,.024);this.lights.push(light);
      add(base,shell(light),pad(x,-.168,.126,.154,.044,.033));
      for(const k of [-1,1])axles.push(at(cyl(.081,.09,14),x,.18*k,-.037));
      if(i!==index)axles.push(at(cyl(.051,.31,12),x,0,-.033));
      else{
        axles.push(at(cyl(.051,.141,12),x,-.087,-.033),at(cyl(.052,.124,12),x+.048,.093,-.033,0,0,-.31));
        this.fracture=inner(metal(0xee4a1b),[2.14,.29,.014]);
        add(base,this.fracture,tube([[x-.079,.01,.027],[x-.016,-.02,.039],[x+.014,.031,.029],[x+.095,.002,.032]],.013,9,5));
      }
    }
    add(base,shell(metal(0x455360)),...covers);
    add(base,shell(metal(0xc9cdca)),...bolts);
    add(base,inner(metal(0xbbcccb)),...axles);
    // 绞盘底座上两只相向的卡爪。拉绳、敲扣和拧紧时分别动。
    add(winch,dark,pad(0,0,-.261,.866,.653,.18),
      ...[-1,1].map(i=>hub(.354*i,-.233,-.11,.055,.174,6)));
    const reel=this.drum=grp();winch.add(reel);
    add(reel,steel,hub(0,0,-.118,.231,.096,28),rim(0,0,-.047,.222,.029));
    add(reel,gold,hub(0,0,-.046,.109,.137,6),...Array.from({length:6},(_,i)=>at(box(.074,.136,.038,.012),0,.129,-.042).rotateZ(i*TAU/6)));
    add(reel,dark,pad(0,0,.031,.127,.035,.031));
    this.jaws=[-1,1].map(k=>add(winch,metal(0xc44d1d),pad(.274*k,.018,-.011,.109,.41,.108),pad(.221*k,.168,-.007,.125,.109,.114)));
    this.stays=[];
    for(const k of [-1,1]){
      const rope=add(G.root,metal(0xb5afa1,.82),cyl(.021,1,8).translate(0,.5,0));
      this.stays.push({rope,k});
    }
    this.belt=0;this.clamp=0;this.drumAngle=0;
    base.visible=winch.visible=false;
  }
  frame(dt){
    const e=this.e,live=G.state==='play'&&e.active;
    this.o.visible=!!(live&&e.reveal);this.reel.visible=!!(live&&e.reeling&&!e.depart);
    this.o.position.copy(footboard());this.reel.position.copy(gantry());
    this.support.visible=!!(live&&!e.depart);this.support.position.copy(this.reel.position);
    this.chock.visible=!!(live&&e.bracedWheel&&!e.depart);
    if(this.chock.visible)this.chock.position.copy(G.rig.truck(-1.45,.439,-1.072));
    const awake=e.cross&&!e.cross.done;
    for(let i=0;i<4;i++){
      const k=awake&&e.cross.which===i?1:0;
      this.lights[i].color.setRGB(...(e.clicked[i]?[.06,2.64,.72]:k?[4.43,1.53,.12]:[.88,.21,.017]));
      this.bolts[i].position.z=damp(this.bolts[i].position.z,e.clicked[i]?-.035:k?.041:0,9,dt);
    }
    this.drum.rotation.z=this.drumAngle;
    this.jaws[0].position.x=-.131*(1-this.clamp);this.jaws[1].position.x=.131*(1-this.clamp);
    for(const {rope,k} of this.stays){
      rope.visible=this.reel.visible&&this.belt>.022;
      if(!rope.visible)continue;
      const a=this.reel.position.clone().add(V(-.13,.12*k,.062));
      const b=G.rig.anchor(.63*k,-.54,.884);
      const end=b.lerp(a,1-this.belt);
      end.y-=(1-this.clamp)*.13;
      const span=end.sub(a);
      rope.position.copy(a);rope.scale.y=span.length();rope.quaternion.setFromUnitVectors(wireAxis,span.normalize());
    }
  }
}

export class Search extends Fault{
  constructor(e){
    const center=footboard(),site=i=>center.clone().add(V(abscissa(i),0,.014));
    super({pos:site(e.broken),center,load:.085,blind:true,label:'找裂开的挂点',steps:[{k:XR,m:'scan',h:'找到断口后停住'}]});
    this.x=new Xray(this,{a:site(0),b:site(3),pos:this.pos,near:.21,half:.28,kind:'pipe',hold:.52,
      hint:'拿探针，扫过舱底四个挂点。',hint2:'中间有一道裂口，停在那里。',beat:v=>A.tn(360+620*v,.083,.054+.068*v,'sine')});
  }
  upd(dt){
    if(this.done){this.dead=true;return;}
    this.t+=dt;
    if(this.x.upd(dt)){
      this.blind=false;this.next(qt(this.x.tw,[6,11,17]));A.clang(.7);G.go(.42);return;
    }
    const view=G.tool===XR&&!G.cur;
    if(view!==!!this.focused){this.focused=view;G.go(.39);}
  }
  gone(){this.x.shut=true;G.episode.channel=null;}
}

export class Dogs extends Fault{
  constructor(e){
    super({e,pos:footboard(),label:'扣牢四个挂点',load:.136,w:1.51,steps:[0,1,2,3].map(i=>({k:IW,m:'tap',n:1,h:'敲下亮着的铜扣 '+(i+1)+'/4'}))});
    this.look=this.pos.clone();this.aimSpec={r:1.21,d:V(0,.06,1)};
    this.order=[e.broken,(e.broken+2)%4,(e.broken+1)%4,(e.broken+3)%4];
  }
  get which(){return this.order[Math.min(3,this.st)];}
  hole(){return this.pos.clone().add(V(abscissa(this.which),0,.154));}
  left(){
    this.e.clicked[this.which]=true;G.fx.spark(this.hole(),7,1.9,[2.3,1.36,.42]);A.clang(.68);
  }
}

// 在机甲的收缆器上操作。舱的长行程只在松手、镜头退开以后走，免得按着零件镜头就跑。
export class Winch extends Fault{
  constructor(mode='up'){
    const draw={k:GR,m:'pull',d:97,way:0,h:'向右拉，收回吊索'};
    const dog={k:IW,m:'tap',n:2,h:'敲两下，扣进卡槽'};
    const turn={k:IW,m:'turn',dir:1,n:1.86,h:'顺时针拧紧吊索'};
    const lower={k:IW,m:'turn',dir:-1,n:1.63,h:'逆时针松绞盘，放回舱'};
    super({mode,pos:gantry(),load:.135,w:1.8,label:mode==='up'?'收紧吊索':mode==='lower'?'放回托架':'重新吊起',steps:mode==='lower'?[lower]:mode==='up'?[draw,dog,turn]:[draw,turn]});
  }
  hole(){return gantry();}
  part(){return G.episode.deck.drum;}
  move(x,y){
    if(this.s.m==='pull'){
      const a=G.scr(this.hole());
      this.p=clamp((x-a.x)/this.s.d);G.episode.deck.belt=this.p;
      if(this.p>=.997)this.next(qt(this.tw,[2.72,5,9]));
      return;
    }
    super.move(x,y);
  }
  on(){
    const d=G.episode.deck;
    if(this.s.m==='tap')d.clamp=this.p;
    if(this.s.m==='turn'){
      d.drumAngle=-TAU*this.s.dir*this.p*this.s.n;
      if(this.mode==='lower')d.clamp=1-this.p;
    }
  }
  left(i){
    const d=G.episode.deck;
    if(this.s.m==='pull'){d.belt=1;if(this.mode==='up')this.label='扣上吊钩';else d.clamp=1;}
    if(this.s.m==='tap'){d.clamp=1;this.label='拧死绞盘';}
    A.seat();G.hud.buzz(23);
  }
}

// 抬腿后销子才吃得动。卡簧每过一个齿才会锁住。这条腿落下也不会把已经拔开的部分推回去。
export class LoadedPin extends Pin{
  constructor(){
    super('knee');this.label='右膝锁销';this.load=.23;this.w=2.28;this.kept=0;this.weak=.74;
    this.steps=[{k:IW,m:'turn',dir:-1,n:1.73,h:'逆时针松开锁环'},
      {k:GR,m:'pull',d:119,way:0,h:'向右拉，拔出锁销'}];
  }
  get free(){return !!G.episode.onRack||G.sim.free;}
  get wait(){return G.episode.choice?'点撑住，或松绞盘放回舱':'点撑住，抬起右前腿';}
  down(x,y){
    if(!this.free){
      // 工具被压住时触摸层还会继续送 move；一次拖动只算一次硬拧。
      if(!this.denied){this.denied=true;G.note('顶住了',this.hole(),1);}
      return false;
    }
    if(!this.st)return super.down(x,y);
    this.touched=1;this.startX=x;this.target=this.base=this.p;this.hd=true;A.grab();
  }
  move(x,y){
    if(!this.free)return;
    if(!this.st){super.move(x,y);return;}
    this.target=clamp(this.base+(x-this.startX)/this.s.d,this.p,1);
  }
  hold(dt){
    if(!this.free||!this.st||!this.hd)return;
    this.p=Math.min(this.target,this.p+dt*(G.episode.onRack?2.65:1.1));
    const tooth=Math.floor(this.p*5);
    if(tooth>this.kept){this.kept=tooth;A.clang(.58);G.hud.buzz(13);}
    if(this.p>.992)this.next(qt(this.tw,[3.91,7,13]));
  }
  put(){if(this.st)this.part().position.z=.409*this.p;}
  up(){if(!this.st)return super.up();this.hd=false;this.target=this.p;this.put();}
  upd(dt){super.upd(dt);if(!G.hud.grip.touch||this.free)this.denied=false;if(!this.done&&this.st)this.put();}
  left(i){if(!i){this.label='拔掉锁销';A.snap();}}
}
