// 收带是真实绞盘。第三次是两条带同时吃力，要在舱摆到背梁中央时一把拉紧。
import { THREE as T, V, TAU, box, at, cyl, tube, mg, mesh, grp, clamp, sm } from '../kit.js';
import { Xray, inner, shell } from '../xray.js';
import { Fault, qt } from '../chain.js';
import { GR, IW, XR } from './tools.js';
import { S as A } from './audio.js';
import { G } from './game.js';

const metal=(color,roughness=.4,metalness=.56)=>new T.MeshStandardMaterial({color,metalness,roughness});
const slab=(x,y,z,w,h,d,a=0)=>at(box(w,h,d,.012),x,y,z,0,0,a);
const pin=(x,y,z,r,h,n=12)=>at(cyl(r,h,n),x,y,z,TAU/4);
const add=(root,m,...g)=>{const q=mesh(g.length>1?mg(g):g[0],m,false);root.add(q);return q;};
export const mount=(x,y,z)=>G.mech.body.localToWorld(V(x,y,z));
export const cabin=(x,y,z)=>G.rig.anchor(x,y,z);
export const center=()=>mount(.026,3.22,1.35);

// 四根托杆都在同一个钢罩内，反射镜只透出探针扫过的一小块。
export class Stay extends Fault{
  constructor(e){
    const c=mount(-.10,2.88,1.64),slot=i=>c.clone().add(V((i-1.5)*.448,0,.08));
    const index=Math.floor(Math.random()*4),pos=slot(index);
    super({blind:1,load:.12,label:'撑杆断在里面',pos,steps:[{k:XR,m:'scan',h:'横着扫四根撑杆'}]});
    this.index=index;this.center=c;
    const node=this.box=grp();node.position.copy(c);G.root.add(node);
    const dark=[],plate=[],ends=[],studs=[],bars=[];
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.448;
      dark.push(slab(x,0,-.114,.437,.675,.084));
      plate.push(slab(x,0,.160,.389,.622,.06));
      ends.push(slab(x,0,.201,.24,.052,.018));
      for(const y of [-.24,.24]){
        studs.push(pin(x-.124,y,.201,.027,.034,6),pin(x+.124,y,.201,.027,.034,6));
        bars.push(at(cyl(.094,.092,14),x,y,.027));
      }
      if(i!==index)bars.push(at(cyl(.048,.51,13),x,0,.032));
    }
    const x=(index-1.5)*.448;
    add(node,metal(0x19323a),...dark);
    add(node,shell(metal(0x48626e)),...plate);
    add(node,shell(metal(0xf6a34a)),...ends);
    add(node,shell(metal(0xc5c8bf)),...studs);
    add(node,inner(metal(0x93c7c6)),...bars);
    const m=this.crack=inner(metal(0xe86523),[2.36,.34,.072]);
    add(node,m,at(cyl(.053,.168,12),x,-.142,.031),
      at(cyl(.055,.18,12),x+.06,.125,.031,0,0,.42));
    this.x=new Xray(this,{a:slot(0),b:slot(3),pos,near:.192,half:.26,hold:.52,kind:'pipe',
      hint:'拿探针横着扫四根撑杆。',hint2:'哪根从中间断了？',
      beat:v=>A.tn(430+v*465,.08,.05+.12*v,'sine')});
    e.channel=this;
  }
  upd(dt){
    this.t+=dt;
    if(this.done){this.dead=true;return;}
    if(this.x.upd(dt)){
      this.blind=0;this.next(qt(this.x.tw,[6,11,18]));G.go(.42);A.clang(.6);return;
    }
    const near=G.tool===XR&&!G.cur;
    if(near!==!!this.focused){this.focused=near;G.go(.35);}
    this.crack.emissive.setRGB(.87+.78*Math.sin(this.t*8),.17,.035);
  }
  gone(){this.x.shut=1;this.box.visible=false;G.episode.channel=null;}
}

export class TwinReel extends Fault{
  constructor(e){
    super({load:.083,label:'收紧两条带',w:1.5,
      steps:[{k:GR,m:'pull',way:TAU*.23,d:83,h:'指针进绿格，往下拉'},
        {k:IW,m:'tap',n:3,h:'敲三下，打进锁舱销'}]});
    this.e=e;this.aimSpec={r:1.04,d:V(.08,.08,1)};
    this.pos=center();this.caught=false;this.turns=0;
  }
  hole(){return center();}
  get centered(){return Math.abs(this.e.sway)<(G.hard?.30:.395);}
  get safe(){return this.st||this.caught||this.centered;}
  hint(){return this.st?super.hint():[GR,this.safe?'现在往下拉！':'指针进绿格再往下拉'];}
  down(x,y){
    if(!this.st){
      if(!this.centered){
        if(!this.warn||this.t-this.warn>.9){
          this.warn=this.t;this.turns++;this.bad+=.18;
          G.hud.buzz(16);A.groan(.5);G.note('等它摆回来',this.hole(),1);
        }
        return false;
      }
      this.caught=true;this.e.catchAt=this.e.sway;A.bite();G.hud.buzz(22);
    }
    return super.down(x,y);
  }
  up(){super.up();if(!this.st)this.caught=false;}
  put(p){this.e.take=p?clamp(p.distanceTo(this.hole())/.48):0;}
  on(n){if(this.st){this.e.pin=n/3;A.clang(.63);}}
  left(i){
    if(i===0){
      this.e.taut=true;this.e.take=1;this.label='打进锁舱销';
      A.seat();G.hud.buzz(30);G.objective='插牢锁舱销';
    }
  }
  gone(){
    if(this.done){
      this.e.locked=true;this.e.pin=1;this.e.sway=0;this.e.take=1;
      G.sim.pod=G.sim.podV=0;A.clang(.94);G.hud.buzz([22,34,42]);
    }
  }
}

export function build(e){
  const root=e.root, brace=e.brace=grp(),pod=e.podSkin=grp(),handle=e.handle=grp();
  const warm=metal(0xe4b259),deep=metal(0x182322),bright=metal(0xbdccca),strap=metal(0xd56d24,.69,.18);
  const signal=e.green=new T.MeshBasicMaterial({color:0x28ff8e});
  root.add(brace,pod,handle);
  const hook=e.grab=grp();handle.add(hook);
  add(handle,deep,slab(0,0,-.192,.55,.34,.17),pin(0,0,-.084,.18,.081));
  add(handle,bright,...[-1,1].map(i=>pin(i*.217,0,-.083,.044,.105,6)),
    at(new T.TorusGeometry(.158,.032,7,27),0,0,-.016));
  add(hook,warm,at(new T.TorusGeometry(.108,.027,8,25),0,0,.055),slab(0,-.12,.05,.083,.17,.049));
  const bolt=e.bolt=add(handle,warm,pin(0,0,0,.064,.223,6));
  bolt.position.z=.133;
  add(handle,signal,...[-1,1].map(i=>slab(i*.184,.109,.002,.072,.033,.037)));
  add(handle,strap,...[-1,1].map(i=>slab(i*.40,.043,-.238,.56,.089,.034,i*.16)));
  // 末端导轮上三格刻痕：刻痕相对机身固定，指针随舱走。
  e.dial=grp();handle.add(e.dial);
  add(e.dial,deep,slab(0,.27,-.077,1.07,.15,.057));
  add(e.dial,signal,slab(0,.281,-.039,.37,.067,.022));
  add(e.dial,warm,...[-1,1].flatMap(i=>[.253,.33,.41].map(v=>slab(i*v,.281,-.044,.036,.049,.023))));
  e.cursor=add(e.dial,new T.MeshBasicMaterial({color:0xffffff}),slab(0,.279,.026,.044,.19,.039));
  const shade=new T.MeshBasicMaterial({color:0x41251a}),rim=new T.MeshBasicMaterial({color:0xf6ad57});
  // 窗内一只小手贴着雾玻璃，修好门窗才离开。旁边的水面跟着救生舱晃动。
  const hand=e.hand=grp();pod.add(hand);
  const finger=[];
  finger.push(slab(0,-.016,0,.061,.067,.014,-.095));
  for(const [i,l] of [.043,.062,.066,.053].entries())
    finger.push(slab(-.024+i*.016,.013+l*.44,0,.013,l,.013,.16-i*.12));
  finger.push(slab(-.036,-.008,.002,.016,.049,.014,.61),slab(.011,-.067,.002,.043,.072,.01,-.21));
  add(hand,shade,...finger);
  hand.position.set(-.60,.14,.792);hand.rotation.z=.14;
  const cup=e.cup=grp();pod.add(cup);cup.position.set(.73,.457,.783);
  add(cup,deep,slab(0,-.129,-.039,.411,.031,.152));
  add(cup,bright,slab(0,-.084,-.021,.219,.042,.094),slab(-.098,.016,0,.02,.186,.06),
    slab(.098,.016,0,.02,.186,.06),at(new T.TorusGeometry(.055,.012,7,18),.132,-.012,-.034));
  e.water=add(cup,new T.MeshBasicMaterial({color:0x75c9da}),slab(0,-.026,.005,.18,.098,.018));
  add(cup,rim,slab(0,.119,.005,.226,.017,.033));
  // 熔断的缆丝和断梁。真正的落点跟着桥板下沉，不固定在屏幕上。
  const dark=metal(0x242019),fire=e.hot=new T.MeshBasicMaterial({color:0xff7532});
  const crack=[[-.51,.04,-.92],[-.24,.048,-.56],[-.42,.045,-.32],[-.18,.05,-.06],
    [-.28,.051,.20],[.075,.041,.44],[.19,.044,.88]];
  add(brace,dark,tube(crack,.066,18,6));
  add(brace,fire,tube(crack.map(([x,y,z])=>[x,y+.049,z]),.024,18,6));
  const cable=e.cable=grp();root.add(cable);
  add(cable,deep,tube([[-1.96,.78,0],[-1.23,.92,.24],[-.55,.53,.38],[.04,0,.23]],.046));
  add(cable,warm,...Array.from({length:6},(_,i)=>tube([[.03,0,.22],[.086,-.04,.23],[.152+.077*Math.cos(i),-.17,.21+.079*Math.sin(i)]],.009,6,5)));
}

export function model(e,G,dt){
  const s=G.sim,rail=s.pod||0;
  const deck=G.body.world;
  e.brace.visible=e.cracked&&s.steps<2;
  e.brace.position.set(e.under-s.travel,deck.height(e.under)+.039,1.51);
  e.hot.color.setRGB(1.33+.6*Math.sin(G.now*8),.135,.018);
  e.cable.visible=G.state==='play'&&!!G.scene&&!e.snag?.done&&s.steps<2;
  e.cable.position.set(-1.63,3.54,.65);
  e.cable.rotation.z=-.36+.31*Math.cos(G.now*3.6);
  e.podSkin.position.copy(cabin(0,0,0));G.mech.pod.getWorldQuaternion(e.podSkin.quaternion);
  e.hand.visible=!!(e.people&&e.safeT<1.78);
  e.hand.position.y=.14+.013*Math.cos(G.now*9)-.15*sm(.28,1.65,e.safeT);
  e.hand.rotation.z=.15+.11*Math.sin(G.now*5);
  e.water.rotation.z=clamp(-.18*rail-.28*e.sway-.07*Math.sin(G.now*5)*s.over,-.55,.55);
  e.water.position.y=-.026+.012*Math.sin(G.now*9)*clamp(Math.abs(e.sway)+Math.abs(rail));
  const cup=e.cup;cup.visible=!!(e.people||e.final);
  const b=e.handle;b.visible=!!e.final;
  b.position.copy(center());G.mech.body.getWorldQuaternion(b.quaternion);
  e.dial.visible=G.cur!==e.reel&&!e.taut;
  e.cursor.position.x=.468*e.sway;
  e.green.color.setRGB(e.locked?.25:.10,2.05,.66);
  e.bolt.position.z=.157-.124*e.pin;
  e.grab.position.y=-.13*e.take;
  if(e.final&&!e.locked){
    // 活动舱在两边扣带之间摆。锁住后恢复公共模型的数据。
    G.mech.cargo(e.sway*1.58,s.strap,G.now);
    e.podSkin.position.copy(cabin(0,0,0));G.mech.pod.getWorldQuaternion(e.podSkin.quaternion);
  }
}
