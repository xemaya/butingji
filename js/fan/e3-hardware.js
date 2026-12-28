// 固定的导叶、点火口和布线贴着剖面。测速来自低压轴，扫描的五只叶轮直接使用整机原件。
import { THREE as T, V, TAU, clamp, at, mg, mesh, grp, tube } from '../kit.js';
import { B,Z,X,O,row,skin } from './metal.js';
import { Fault,qt } from '../chain.js';
import { Xray } from '../xray.js';
import { L,bore } from './layout.js';
import { Lip,Ignite } from './faults.js';
import { XR,TO,PU } from './tools.js';
import { G } from './game.js';
import { S as A } from './audio.js';
const metal=(color,m=.55,r=.35)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r});
const glow=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const put=(root,m,...geo)=>{
  const q=mesh(geo.length===1?geo[0]:mg(geo),m,false);root.add(q);return q;
};

export class Rime extends Lip{
  constructor(){
    super('lip','进气口的碎冰');
    this.steps[0]={...this.steps[0],h:'夹住冰块，往外拉'};
    this.steps.push({k:PU,m:'pump',dir:-1,oil:'air',h:'吹掉叶根的碎冰'});
    this.aimSpec={r:.92,d:V(-.41,.054,1)};
  }
  left(){
    this.part().visible=false;this.label='叶根还有冰';
    G.body.guest.shards(G.fx,this.hole(),19,2.25);A.burst();
  }
  on(){if(this.st)G.body.guest.shards(G.fx,this.hole(),2,1.9);}
  gone(){
    super.gone();
    if(this.done&&G.state==='play'&&!this.retired){G.rule.cleaned=true;A.clang(.49);}
  }
}
export class Spark extends Ignite{
  constructor(last){
    super();this.last=last;
    // 第一次让火连起来，第二次只打一下。两次都由玩家自己完成。
    this.steps=last?[{k:TO,m:'tap',n:1,fire:true,h:'点一下，接上火环'}]:
      [{k:TO,m:'hold',v:1.62,fire:true,h:'按住，点着第一圈'}];
    this.pos=last?V(1.41,-.275,1.39):V(1.31,-.266,1.37);
    this.label=last?'下半圈点火':'点火口';
    this.w=1.55;
  }
  hint(){
    const r=G.rule;
    if(!G.sim.ease)return [TO,r.ready?'点拉平，再点火':'等转速到白线'];
    return r.ready?[TO,this.s.h]:[TO,'再俯冲一次'];
  }
  down(x,y){
    if(!G.sim.ease||!G.rule.ready){
      if(this.bt!==G.now)G.rule.puff(this);
      return false;
    }
    return super.down(x,y);
  }
  hold(...args){
    if(!G.sim.ease){G.rule.puff(this);this.p=0;G.drop(.28);return;}
    super.hold(...args);
  }
  draw(o){
    super.draw(o);
    if(!G.rule.ready)return;
    const a=o.at(this),g=o.p.g;
    const v=clamp((G.rule.n1-G.rule.drop)/.28);
    g.save();g.lineWidth=3.2;g.strokeStyle=v<.3?'#ff9a4c':'#7df4c3';
    g.beginPath();g.arc(a.x,a.y,39,-TAU*.25,-TAU*.25+TAU*v);g.stroke();g.restore();
  }
}

// 观察真叶轮的转动差异。找到停住的那只之后保留世界坐标，后续人手切除异物。
export class RotorCheck extends Fault {
  constructor(){
    const i=Math.floor(Math.random()*5),pos=bore(i);
    super({id:'vaneCheck',label:'哪只叶轮卡住了',pos,blind:1,inner:i,load:.7,steps:[{k:XR,m:'scan',h:'沿下方五只叶轮扫过'}]});
    this.x=new Xray(this,{a:bore(0),b:bore(4),pos,half:.48,near:.41,kind:'rail',view:'all',
      hint:'拿探针扫底下一排。',hint2:'找没转的那一只。',beat:v=>A.nz(.043,1180+750*v,1,.10,870)});
  }
  camera(g){
    const B=g.hud.box.solid;
    return g.fit({l:g.w*.21,r:g.w*.79,t:B[1].b-14,b:B[3].t-34},bore(2),2.77,.71,V(.01,.12,1));
  }
  upd(dt){
    if(this.done){this.dead=true;return;}
    this.t+=dt;
    if(this.x.upd(dt)){
      this.blind=0;G.hud.cancel();this.next(qt(this.x.tw,[6,11,18]));G.used++;
      G.miss+=this.x.miss;G.go(.38);
    }
  }
  gone(){this.x.shut=1;G.body.release();}
}

export function build(r,g){
  const fit=r.fixture={};
  const amber=metal(0xcea965),char=metal(0x1b2834),nickel=metal(0xb2c7cd);
  const root=g.works;
  // 叶根上半圈有一道透明冰坝。堵塞量能直接数出来。
  const ice=metal(0xbceeff,.18,.19);
  ice.emissive.setRGB(.046,.075,.09);
  const flakes=fit.ice=grp();root.add(flakes);
  const shards=[];
  const N=r.thick?34:7;
  for(let i=0;i<N;i++){
    const a=-1.12+i*2.39/N,span=(r.thick?.63:.17)*(.81+.54*Math.cos(i*2.1));
    const x=-4.17+.115*Math.sin(i*8.4);
    const shard=new T.ConeGeometry(.087+(i%4)*.017,span,6);
    shards.push(at(shard,x,1.89-span*.34,0,Math.PI,.14,.27*Math.sin(i)).rotateX(a));
  }
  put(flakes,ice,...shards);
  const col=fit.wet=grp();root.add(col);
  col.position.set(1.222,.27,1.48);
  const glass=new T.MeshStandardMaterial({color:0xdd8543,roughness:.19,metalness:.2,transparent:true,opacity:.71,depthWrite:false});
  put(col,glass,...row(13,(a,i)=>new T.SphereGeometry(.066+(i%4)*.027,8,7).scale(.9,1.15,.48).translate(.45*Math.cos(a),.24*Math.sin(a),0)));
  const bell=fit.bell=grp();root.add(bell);bell.position.copy(V(...L.plug));
  const arc=fit.arc=glow(.26,.16,.025);
  put(bell,char,Z(0,0,.042,.195,.067,24));put(bell,nickel,O(0,0,.105,.167,.022));
  put(bell,amber,Z(0,0,.098,.091,.106,6),...row(5,a=>Z(.138*Math.cos(a),.138*Math.sin(a),.119,.019,.038,6)));
  put(bell,arc,O(0,0,.139,.099,.018));
  fit.glow=new T.PointLight(0x91ddff,0,2.4,1.72);fit.glow.position.set(.03,0,.41);bell.add(fit.glow);
  // 波纹管到点火头、高压引线、机匣下方的止动环。
  put(root,char,tube([[1.496,-.28,1.19],[1.92,-.32,1.29],[2.23,-.06,1.27],[2.92,.601,1.21],[3.38,.51,1.25],[4.16,.25,1.31]],.059,39,8));
  put(root,amber,tube([[1.51,-.31,1.124],[1.916,-.39,1.29],[2.35,-.04,1.17],[2.926,.544,1.185],[3.54,.44,1.19]],.021,31,6));
  const arcSet=fit.flashes=[];
  for(const side of [-1,1]){
    const emit=glow(.07,.047,.01);
    const strips=row(10,(a,i)=>{
      const t=(i+.5)*Math.PI/10;
      const c=Math.sin(t)*side, z=Math.cos(t);
      const unit=X(1.184,c*.784,z*.784,.05,.91,7);
      return unit;
    });
    const o=put(root,emit,...strips);o.visible=false;
    // 喷口沿周向分两条燃烧带。朝机尾看，未点着的半圈仍是冷的钢。
    const segments=[];
    for(let j=0;j<16;j++){
      const a=Math.PI*(j+.5)/16;
      const y=Math.sin(a)*side,z=Math.cos(a);
      segments.push(X(5.139,y*.818,z*.818,.044,.227,12),X(5.106,y*.697,z*.697,.021,.168,9));
    }
    const rail=at(new T.TorusGeometry(.81,.019,9,62,Math.PI),0,0,0,0,Math.PI/2);
    rail.rotateX(side>0?0:Math.PI);rail.translate(5.223,0,0);
    put(root,char,...row(16,(_,j)=>{
      const a=Math.PI*(j+.5)/16;
      return X(5.022,Math.sin(a)*side*.819,Math.cos(a)*.819,.079,.237,10);
    }));
    const jet=glow(.04,.04,.04);put(root,jet,...segments,rail);
    // 两股透光燃气沿真实喷流方向变细，前缘偏橙、外焰蓝白，纹理沿机轴运动。
    const u={power:{value:0},time:{value:0}};
    const fluid=new T.ShaderMaterial({uniforms:u,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`varying vec3 v;
        void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`,
      fragmentShader:`varying vec3 v;uniform float power,time;
        void main(){
          float t=(v.x-5.04)/1.86;
          float a=atan(v.y,v.z);
          float ripple=.36*sin(a*22.+3.4*t)+.12*cos(a*57.-8.*time);
          float tongue=.53+.47*cos(32.*a+ripple+2.*t);
          float aperture=pow(tongue,3.);
          float front=(.58+.29*aperture+.08*sin(13.*a+7.*time))*(1.-smoothstep(.15,.9,t));
          float flow=.75+.14*sin(31.*t-time*20.+ripple)+.12*sin(a*47.+time*4.);
          vec3 color=mix(vec3(4.,.98,.19),vec3(.28,1.14,3.4),smoothstep(.08,.56,t));
          float m=power*smoothstep(.02,.17,t)*flow*front*(.32+.68*tongue);
          gl_FragColor=vec4(color,clamp(m,0.,1.));}`});
    const start=side>0?-Math.PI/2:Math.PI/2;
    const plume=put(root,fluid,skin([[5.04,.84],[5.26,.789],[5.72,.749],[6.28,.701],[6.9,.657]],start,start+Math.PI,58));
    plume.renderOrder=5;
    arcSet.push({o,emit,side,jet,u,plume});
  }
}
export function animate(r,g,dt){
  const f=r.fixture;
  const v=r.clearing?.st?.22:1;
  f.ice.visible=!r.cleaned&&!r.shed&&!r.fire;
  f.ice.scale.set(1,v<1?.93:1,v<1?.93:1);
  f.wet.visible=!!r.fogged;
  f.wet.scale.setScalar(1-.8*(r.mist?.p||0));
  const k=r.ready?.82+.18*Math.sin(g.now*16):.06;
  f.arc.color.setRGB(.12+.45*k,.21+1.64*k,.16+2.84*k);
  f.glow.intensity=k*1.47;
  for(const {o,emit,side,jet,plume,u} of f.flashes){
    const yes=side>0?r.fire>0:r.fire===2;
    const bright=yes?r.s.flame*(.79+.11*Math.sin(g.now*20+side)+.10*Math.sin(g.now*9)):.014;
    u.time.value=g.now%500;u.power.value=bright*(r.hold?1.6:.83);plume.visible=yes;
    jet.color.setRGB(.026+bright*2.71,.044+bright*.57,.065+bright*.08);
    o.visible=yes&&r.flashT>0;
    if(!o.visible)continue;
    const a=clamp(r.flashT*.77)*(.8+.16*Math.cos(g.now*14+side));
    emit.color.setRGB(3.1*a,1.61*a,.46*a);
  }
  if(g.over||g.scene||!dt)return;
  if(r.fogged&&Math.random()<dt*28)g.fx.smoke(V(1.18,.33,1.47),2,.29,{c:[.86,.78,.61],a:.49,vx:.39,vy:.34,s1:.9,life:1.23});
  if(r.fire===1&&Math.random()<dt*7)g.fx.smoke(V(5.22,-.42,.7),1,.09,{vx:1.82,s1:.74,a:.39});
}

// 每个附加件仍然靠近实际零件。细节随工序变化，不共用一块橙色方盒。
export function style(f,what){
  if(!what)return f;
  const m=f.moving,n=f.node,deep=metal(0x1b2833),copper=metal(0xd67e36),steel=metal(0x9ca9aa);
  if(what==='pin'||what==='igniter'){
    for(const a of m.children)a.visible=false;
    put(n,deep,O(0,0,-.054,.247,.039),Z(0,0,-.115,.243,.099));
    put(n,steel,...row(8,a=>Z(.242*Math.cos(a),.242*Math.sin(a),-.004,.023,.055,6)));
    put(m,what==='igniter'?metal(0xf0dbc0):steel,Z(0,0,-.044,.082,.29,20),...[-.132,-.069,-.011].map(z=>O(0,0,z,.081,.019)));
    put(m,copper,Z(0,0,.059,.098,.055,6),Z(0,0,.118,.029,.083));
    if(what==='igniter')f.scuff=()=>{m.rotation.x=f.st===0?-.154:0;};
  }else if(what==='wheel'){
    for(const a of m.children)a.visible=false;
    put(n,deep,Z(0,0,-.104,.291,.11),O(0,0,-.039,.29,.023));
    put(m,steel,...row(9,a=>B(.145,.03,-.013,.199,.064,.044,.008).rotateZ(a)));
    put(m,copper,Z(0,0,.024,.084,.086,6));
  }else if(what==='cut'){
    put(m,steel,...[-1,0,1].map(j=>B(0,j*.09,.002,.42,.066,.037,.009).rotateZ(.22)));
  }else if(what==='battery'){
    put(n,deep,B(0,.03,-.17,.81,.45,.18,.025));
    put(n,copper,...[-1,1].map(j=>B(j*.309,.024,-.056,.069,.166,.143,.007)));
    put(n,steel,...[-1,1].map(j=>tube([[j*.281,.057,-.1],[j*.43,.101,-.127],[j*.55,.13,-.226]],.021,13,6)));
  }else if(what==='valve'){
    put(n,copper,X(0,0,-.19,.156,.74,18),...[-1,1].map(j=>X(j*.289,0,-.181,.172,.079,12)));
    put(n,steel,O(0,0,-.11,.208,.024));
  }
  return f;
}
