// 终章的短片与选关共用同一台剖面发动机。所有镜头都是实时三维。
// 舱外相机按发射轴 -X 为上取景。进入舱内，改按泵的上下关系取景。
import { THREE, V, clamp, lerp, sm, rnd, damp, TAU } from '../kit.js';
import { Cinema, ease, path } from '../cinema.js';
import L from './layout.js';
import { U } from './glsl.js';
import { skin } from './wall.js';
import { F0 } from './sim.js';
import { S as A } from './audio.js';
import { Ascent } from './ascent.js';

const [SX,SY]=L.seams[1];
const ZIG=[[-.29,.045],[-.17,-.035],[-.05,.05],[.08,-.03],[.18,.04],[.29,-.02]].map(
  ([a,b])=>skin(SX+a,SY+b,.012)
);
const at=k=>path(ZIG,k),tip=V();
const flick=(t,a)=>t<a?0:t<a+.36?Math.sin(t*71+a*9)>-.1?1:.19:1;
const slide=(k,from,to)=>path(from,ease(k,to||1.42));
const wide=(s,p,c,fov,roll=0)=>{s.pos=p;s.look=c;s.fov=fov;s.roll=roll;};
const REEL=[
  {
    name:'塔下',d:4.2,
    f(k,s,t){
      wide(s,slide(k,[[8.6,-3.4,57.6],[7.8,-5.3,46.4],[7.1,-5.8,27.5]]),
        slide(k,[[-11.94,.22,0],[-10.29,.08,0],[-4.25,0,.2]]),36,1.52-.086*k);
      s.pad=s.closed=true;s.shade=0;s.air=1;s.smoke=.19;s.sunPos=[.772,.295];s.retract=.1*k;
      s.lamp=.17;s.sun=.5;s.ex=.93;s.bloom=.66;s.fade=.84*(1-sm(0,.86,t));
      s.sweep=lerp(-9.,1.,k);s.fuel=.84;s.x=.49;s.y=.51;
    },
  },
  {
    name:'结霜',d:4.3,tags:[[.55,3.62,'上阀',[-2.595,.87,.424],1]],
    f(k,s,t,S){
      wide(s,slide(k,[[-4.21,1.11,1.95],[-3.25,1.047,1.64],[-2.23,.892,1.723]]),
        slide(k,[[-3.138,.86,.18],[-2.57,.852,.208],[-2.357,.827,.233]]),34,-.074+.05*k);
      s.ice=[lerp(.14,.724,k),.12,.06];s.sun=.18+.16*k;s.lamp=.152+.14*k;
      s.focus=lerp(-.023,-.16,sm(.2,.7,k));s.ap=.85;
      s.torch=V(lerp(-3.66,-2.1,sm(.1,3.8,t)),1.15,1.07);s.hi=.255+.12*k;s.fuel=.84;
      s.sweep=lerp(-4.22,-1.76,k);s.cool=1;
      if(S.hit('cold',t>.33))A.creak(1);
      if(S.hit('ice',t>1.72)){A.creak(1);A.crackle();}
      if(S.hit('ice2',t>3.4))A.ice();
    },
  },
  {
    name:'充填',d:4.55,tags:[[.33,2.57,'燃料箱',[-6.37,.531,-.04],-1]],
    f(k,s,t,S){
      wide(s,slide(k,[[-8.96,1.24,4.36],[-6.225,1.021,4.39],[-3.94,.205,3.74]]),
        slide(k,[[-6.41,.11,-.161],[-5.63,.138,-.06],[-3.327,.103,.08]]),36,.021);
      s.sun=lerp(.28,.62,k);s.lamp=.18+.57*flick(t,.62);
      s.ice=[.68,.3,.19];s.fuel=.84-.12*sm(.76,4.45,t);s.slosh=.13+sm(0,1.6,t)*.66;
      s.sweep=lerp(-6.66,-2.74,k);s.ap=.41;s.cool=.72;
      if(S.hit('light',t>.62)){A.click(1);A.nz(.3,7200,2,.12);}
      if(S.hit('flow',t>1.27))A.valve(true);
      if(S.hit('prime',t>2.46))A.prime();
    },
  },
  {
    name:'上泵',d:4.9,tags:[[.51,3.42,'涡轮泵',[-1.35,.86,.244],1]],
    f(k,s,t,S){
      wide(s,slide(k,[[-2.45,.98,1.886],[-1.827,1.16,1.628],[-1.066,.981,1.832],[-.76,.293,4.849]]),
        slide(k,[[-1.542,.832,.218],[-1.375,.857,.213],[-1.268,.814,.237],[-1.167,-.01,.105]]),34,-.106+.157*k);
      s.ice=[.51,.214,.11];s.spd=[Math.pow(sm(.49,3.91,t),1.72),sm(2.07,4.46,t)];
      s.sun=.66;s.lamp=.56;s.ap=.898-.41*sm(2.61,4.58,t);
      s.focus=lerp(-.21,.013,sm(.31,1.77,t));s.sweep=-1.35-.81*Math.cos(t*1.17);
      if(S.hit('pump',t>.38)){A.clang(.4);A.spin(3.21);}
    },
  },
  {
    name:'点火',d:4.54,tags:[[.14,1.85,'喷注盘',[-.187,.125,.073],1]],
    f(k,s,t,S){
      const f=sm(1.79,2.14,t);
      wide(s,slide(k,[[1.327,1.132,1.91],[1.177,.962,1.753],[.921,.76,2.436]]),
        slide(k,[[.018,.139,.039],[.124,.102,.08],[.683,.047,.11]]),35,-.062+.077*k);
      s.spd=[1,1];s.ice=[.42,.207,.12];s.flame=f;
      s.lamp=.47-.17*f;s.sun=.52-.19*f;s.front=lerp(-.35,17.,sm(1.76,3.63,t));
      s.T=[.14+.283*f,.11+.38*f,.12+.172*f];s.flash=.31*Math.exp(-Math.abs(t-1.858)*9.);
      s.warm=.86*f;s.ap=.74;s.focus=lerp(-.08,.037,k);
      s.shake=f*(5.31*Math.exp(-Math.max(0,t-1.821)*2.4)+.56);s.slosh=s.flash*2.;
      if(t>1.13&&t<1.81&&Math.random()<.27){S.G.fx.spark(V(-.118,.127,.244),3,1.57,[6,6,8]);A.zap();}
      if(S.hit('spark',t>1.2))A.nz(.7,500,.8,.35,3200);
      if(S.hit('ignite',t>1.827))A.ignite();
    },
  },
  {
    name:'喷流',d:3.36,tags:[[.37,2.32,'喷管',[2.73,-.274,.762],-1]],
    f(k,s,t){
      wide(s,slide(k,[[.921,.76,2.436],[2.58,.692,3.87],[6.713,.89,5.718]]),
        slide(k,[[.683,.047,.11],[2.114,.09,.26],[2.473,.042,.41]]),35+2*k,.015+.283*k);
      s.x=.5-.04*k;s.flame=1;s.T=[.474,.607,.42];s.warm=.77;s.ice=[.37,.18,.14];
      s.shake=.68;s.air=.96;s.sunPos=[1.24,.16];s.ap=.47;s.shade=1-sm(0,.65,t);
    },
  },
  {
    name:'离架',d:5.07,
    f(k,s,t){
      wide(s,slide(k,[[5.4,1.61,10.71],[6.71,-3.75,18.87],[1.97,-6.85,34.97],[-4.16,-5.12,54.71]]),
        slide(k,[[-.634,.023,0],[-2.527,.22,0],[-7.721,.3,0],[-12.19,.11,0]]),39,1.451-.32*k);
      s.pad=s.closed=true;s.flame=1;s.retract=sm(0,.91,t);s.lift=2.38*Math.pow(Math.max(0,t-.48),2.04);
      s.y=.468;s.x=.525;s.smoke=.86*sm(.0,.61,t);s.shake=1.251-.93*k;
      s.T=[.47,.65,.42];s.air=1-.61*sm(.38,1,k);s.crossing=.42*sm(.61,1,k);s.elev=sm(.05,.93,k);s.sunPos=[.814-.13*k,.37-.44*k];
      s.warm=.58;s.ex=.916;s.bloom=.671;s.shade=0;s.sweep=-8.8*k;s.ap=.18;
    },
  },
  {
    name:'云上',d:3.72,
    f(k,s,t){
      wide(s,slide(k,[[-4.16,-5.12,54.71],[8.744,-2.11,47.264],[19.69,.938,32.33],[13.329,4.15,16.644]]),
        slide(k,[[-12.19,.11,0],[-9.51,-.03,.12],[-2.12,0,.25]]),39-k,1.131-.76*sm(0,1,k));
      s.x=.525-.042*k;s.y=.468-.012*k;s.closed=true;s.flame=1;s.shade=0;s.air=.39*(1.-k);
      s.sunPos=[.185,.228-.38*Math.pow(1-k,2)];s.elev=1;s.crossing=.42+.58*sm(0,.7,k);s.horizon=1.26-.49*sm(.08,.84,k);s.earthX=.196;s.day=.271+.28*k;
      s.T=[.51,.614,.52];s.warm=.586;s.sweep=lerp(-14.,0.,k);s.ex=.91;
    },
  },
  {
    name:'冰堵',d:4.25,tags:[[.7,3.94,'冷却阀',[.114,.86,.419],1]],
    f(k,s,t,S){
      wide(s,slide(k,[[-.42,1.34,2.393],[.204,1.131,2.043],[.691,.958,1.644]]),
        slide(k,[[-.134,.766,.292],[.094,.823,.181],[.193,.844,.286]]),34,.054-.143*k);
      s.ice=[.19,.22,lerp(.17,1,sm(.08,3.69,t))];s.flame=1-.17*k;
      s.T=[.47,.609+.13*k,.448+.1*k];s.spd=[1,1];s.cool=.72;s.ap=.861;s.focus=-.14;
      s.sun=.464-.23*k;s.lamp=.47-.232*k;s.sweep=.781-1.33*k;
      if(S.hit('jam',t>3.025)){A.choke();S.G.shake=4;}
    },
  },
  {
    name:'裂开',d:3.85,tags:[[.21,2.03,'喷喉',[1.427,-.098,.301],-1,1]],
    f(k,s,t,S){
      wide(s,slide(k,[[.61,.68,2.925],[1.229,.34,1.851],[1.687,.151,1.661]]),
        slide(k,[[1.258,.113,.29],[1.42,.0,.346],[1.493,-.044,.302]]),34,.079-.12*k);
      const h=sm(0,2.226,t),r=t-2.15;
      s.T=[.52,.651+.195*h,.602];s.sun=.335;s.lamp=.251;s.ice=[.147,.12,1.];
      s.flame=.84-.31*sm(2.14,2.681,t);s.warm=.61;s.bloom=.34;s.ex=.786;s.shake=.82;
      s.leak=r>0?.46:0;s.ap=.587;s.focus=-.014;
      if(S.hit('crack',r>0)){
        S.crack();A.burst();A.buckle(.8);S.G.fx.spark(at(.5),32,2.21);
      }
      if(S.hit('alarm',r>.5))A.alarm();
      if(r>0){s.flash=.25*Math.exp(-r*9.8);s.shake+=6.*Math.exp(-r*3.24);}
    },
  },
  {
    name:'融冰',d:3.75,tags:[[.38,2.59,'焊割枪',()=>tip,1]],
    f(k,s,t){
      wide(s,slide(k,[[-.72,1.172,2.624],[-.152,1.21,2.273],[.322,1.06,2.331]]),
        slide(k,[[.131,.826,.284],[.082,.838,.307],[.046,.815,.294]]),36,.018);
      s.x=.426;s.flame=.52;s.T=[.52,.77,.591];s.ap=.686;s.focus=-.158;
      s.ice=[.147,.12,1.-sm(.41,3.17,t)];s.sun=.341;s.lamp=.32;s.leak=.28;
      s.hot=sm(.175,.585,t)*(1.-sm(3.05,3.57,t));s.cool=.42;s.warm=.44*k;
    },
  },
  {
    name:'补缝',d:5.58,
    f(k,s,t,S){
      wide(s,slide(k,[[1.06,.331,1.779],[1.376,.198,1.473],[1.78,.197,1.724]]),
        slide(k,[[1.299,-.018,.302],[1.47,-.02,.319],[1.577,-.046,.30]]),35,-.043+.072*k);
      const w=clamp((t-.58)/4.02),cool=sm(.64,5.22,t);
      s.weld=t>.55&&t<4.633?w:null;s.T=[.445,.696-.326*cool,.583-.226*cool];
      s.flame=.432+.18*cool;s.sun=.461;s.lamp=.302;s.ice=[.11,.12,.02];s.leak=.37*(1-w);
      s.ap=.727;s.focus=.008;s.shake=.38*(1-w);s.warm=.34;s.ex=.83;s.bloom=.337;
      if(S.hit('seal',t>=4.633)){S.seal();A.seat();A.toolDone(2,4);}
    },
  },
  {
    name:'复燃',d:4.41,
    f(k,s,t,S){
      wide(s,slide(k,[[.336,.216,4.836],[-.067,.381,8.71],[3.215,1.069,11.812],[7.402,2.338,13.226]]),
        slide(k,[[.846,.016,.171],[-.26,.0,.177],[-.596,.0,.155],[-1.481,.064,.046]]),36,.047+.117*k);
      s.flame=.613+.387*sm(0,1.073,t);s.shade=1-sm(0,1.25,t);s.horizon=.819-.184*k;
      s.earthX=.581;s.sunPos=[-1.,.55];s.day=.572;s.warm=.645;s.T=[.323,.619,.416];
      s.sweep=lerp(-2.43,2.26,k);s.fuel=.49;s.ap=.258;s.x=.461;s.y=.449;
      if(S.hit('win',t>1.68))A.win();
    },
  },
  {
    name:'入轨',d:6.81,
    f(k,s,t,S){
      wide(s,slide(k,[[16.89,5.87,17.639],[23.534,7.81,19.756],[25.76,8.017,29.072],[28.33,7.24,33.8]]),
        slide(k,[[-3.24,-.185,.18],[-6.431,-.157,.211],[-9.624,-.299,.12],[-10.287,-.428,.094]]),
        35,.233-.153*k);
      s.closed=true;s.shade=0;s.x=.46+.039*k;s.y=.425-.076*k;s.flame=1-sm(4.68,5.614,t);
      s.spd=[1-sm(4.812,6.91,t),1-sm(4.931,7.39,t)];s.day=.29+.56*k;
      s.horizon=.612-.085*k;s.earthX=.334+.22*k;s.sunPos=[.737-.042*k,.083+.468*sm(.45,1.,k)];
      s.warm=.77;s.T=[.284,.523-.334*k,.26];s.ex=.977;s.sweep=-1.93-8.*k;
      s.fade=sm(6.32,6.86,t)*.856;
      if(S.hit('cut',t>4.76))A.cut();
    },
  },
];

// 选关页有一条斜边和右下角的选关键。用箭体几个截面的投影定相机距离，
// 不随便裁掉头锥或喷嘴。斜边和动手页面的手势完全独立。
const outline=[[-29,.10],[-26.2,.87],[-22.1,1.47],[-18,1.68],[-9.4,1.68],
  [-3.1,1.68],[1.82,1.7],[2.64,1.67],[3.17,1.08]].flatMap(([x,r])=>
  Array.from({length:20},(_,i)=>V(x,Math.cos(i*TAU/20)*r,Math.sin(i*TAU/20)*r)));
const lookMatrix=new THREE.Matrix4(),posterQ=new THREE.Quaternion(),up=V(0,1,0);
function poster(G,cam,t){
  const n=V(1.96+.22*Math.cos(t*.247),.542+.093*Math.sin(.271*t),1).normalize();
  const right=V().crossVectors(up,n).normalize(),top=V().crossVectors(n,right);
  const {w,h}=G,F=h*.5/Math.tan(Math.PI/10);
  const left=w*.518+Math.max(11,w*.012),edge=w*.979;
  const y0=h*.073,y1=h-(h<480?58:101);
  const buttons=w-(h<480?197:315),topInset=Math.max(0,(h<480?64:109)-y0);
  let lo=6,hi=27,vx,vy,d;
  for(let j=0;j<16;j++){
    d=(lo+hi)*.5;
    let l=Infinity,r=-Infinity,a=Infinity,b=-Infinity;
    for(const p of outline){
      const k=F/(d-p.dot(n)),x=k*p.dot(right),y=-k*p.dot(top);
      l=Math.min(l,x+.124*y);r=Math.max(r,x);
      // 左边的头锥可以高于按钮，右上角的机身要让出主界面与音量键。
      const reserve=topInset*sm(buttons-44,buttons-6,w*.764+x);
      a=Math.min(a,y-reserve);b=Math.max(b,y);
    }
    vy=(y0+y1-a-b)*.5;
    const min=left-l-.124*vy,max=edge-r;
    vx=(min+max)*.5;
    if(min>max||b-a>y1-y0)lo=d;else hi=d;
  }
  const blend=sm(.48,1,G.ct),at=V();
  const pos=n.multiplyScalar(d);
  cam.position.lerp(pos,blend);
  posterQ.setFromRotationMatrix(lookMatrix.lookAt(pos,at,up));
  cam.quaternion.slerp(posterQ,blend);G.quat.copy(cam.quaternion);
  // 记录真实取景，点开始时让原游戏镜头从这个位置推入。
  G.vx=lerp(G.vx,vx,blend);G.vy=lerp(G.vy,vy,blend);G.dist=lerp(G.dist,d,blend);
  cam.setViewOffset(w,h,w*.5-G.vx,h*.5-G.vy,w,h);cam.updateMatrixWorld();
}

const empty=()=>({
  sun:.65,lamp:.64,flame:0,spd:[0,0],T:[.121,.139,.112],ice:[0,0,0],fuel:.716,slosh:0,
  torch:null,hi:0,hot:0,weld:null,leak:0,flash:0,shake:0,shade:1,fade:0,
  ap:.465,focus:0,ex:.936,bloom:.49,sweep:-.46,cool:0,warm:0,x:.5,y:.50,
});

export class Show {
  constructor(o){
    Object.assign(this,o);
    this.active=false;this.t=0;this.onend=null;
    this.shots=REEL;this.dur=REEL.reduce((sum,q)=>sum+q.d,0);
    this.stage=new Ascent(this.G);this.film=new Cinema(this.G);
    this.mobile=this.post.lite;
    const u=this.post.u;
    this.defaults={
      key:this.K.key.color.clone(),rim:this.K.rim.color.clone(),
      bloom:{...this.post.b},gain:u.gain.value.clone(),lift:u.lift.value.clone(),
      params:Object.fromEntries(['ex','sat','vg','gr'].map(k=>[k,u[k].value])),
    };
  }
  start(){
    const {G}=this;
    if(this.active||G.state!=='menu')return;
    A.start();G.menu();this.active=true;this.t=0;this.i=-1;this.did={};
    this.film.start();this.lb=0;this.shade=0;G.fx.a.length=0;G.body.reset();
    G.m.flame=0;G.sim.spd=[0,0];G.ui.app.dataset.show='1';
  }
  stop(){
    if(!this.active)return;
    const {G}=this;
    this.active=false;this.film.stop();this.tool.visible=false;
    this.s=null;this.lb=0;G.shake=G.flash=0;G.fx.a.length=0;G.lamp=null;
    delete G.ui.app.dataset.show;
    A.quiet();G.body.reset();
    this.cam.up.set(0,1,0);this.cam.clearViewOffset();
    this.leave();G.menu();this.onend?.();
  }
  // 清理预览的镜头、外景、材质与虚化。进入正式操作时不会继承演出的灯光。
  leave(){
    if(!this.entered)return;
    this.entered=this.solo=false;this.now='';this.s=null;
    const {G,post:p,defaults:d}=this;
    this.stage.hide(G);G.model.dec.visible=true;
    U.uFilm.value.set(0,0,0);U.uKy.value=1;U.uAr.value.w=0;U.uAc.value.setRGB(.62,.86,1);
    G.lamp=null;G.body.ln=1;
    Object.assign(p.b,d.bloom);p.lite=this.mobile;p.focus(G.dist,0);
    p.u.gain.value.copy(d.gain);p.u.lift.value.copy(d.lift);
    for(const k in d.params)p.u[k].value=d.params[k];
    p.u.lb.value=p.u.bl.value=0;
    this.K.key.color.copy(d.key);this.K.rim.color.copy(d.rim);
    this.K.arc.intensity=0;
  }
  // 选关不改剧情、分数和相机控件。只在标题退场完成后绕一小段尾舱。
  title(){
    const {G,cam}=this,t=G.tt;
    poster(G,cam,t);
    G.lamp=.59;
    U.uKy.value=.68+.057*Math.sin(t*.7);
    U.uFilm.value.set(1,-.8+3.27*Math.sin(t*.475),.34);
  }
  grade(){
    const {G,post:p,K}=this,u=p.u,s=this.active||this.solo?this.s:null;
    this.entered=true;
    this.stage.frame(G,s);
    if(!s)U.uT.value.set(.307,.663+.035*Math.sin(G.now*.77),.422);
    G.model.dec.visible=!s||this.i===2;
    const cool=s?.cool||0,warm=s?.warm||0;
    p.b.strength=s?.bloom??.47;p.b.threshold=1.16;
    u.bl.value=0;u.lb.value=0;u.ex.value=s?.ex??.94;u.sat.value=1.204;
    u.vg.value=s?.closed?.485:.405;u.gr.value=.013;
    u.gain.value.set(1.025-.067*cool,1.007-.033*warm,1.082+.061*cool-.106*warm);
    u.lift.value.set(.00043,.00108,.00249);
    u.ao.value=this.mob?0:.72;
    // 半分辨率的景深只在特写时启用，零件标注在合成结束后绘制。
    const aperture=s?.closed?0:(s?.ap??0);
    p.lite=this.mobile&&aperture<.36;
    p.focus(Math.max(.22,G.dist+(s?.focus||0)),aperture);
    K.key.color.set(0xffe9ce);K.rim.color.set(0x82bfea);
    K.key.intensity=s?.pad?2.09:2.46;K.rim.intensity=2.51;
    if(s?.closed)K.fire.intensity=G.m.flame*3.32;
    if(this.tool.visible){
      const a=U.uAr.value;
      K.arc.position.set(a.x,a.y,a.z);K.arc.color.copy(U.uAc.value);K.arc.intensity=1.18*a.w;
    }
    if(s&&s.flame>.17){
      const q=G.scr(V(3.55,.11,.163));
      u.hz.value[0].set(q.x/G.w,1.-q.y/G.h,q.k*.75/G.h,.18*s.flame);
    }
  }
  motion(body){
    const {t,s}=this,n=body.n;
    n.valve0.rotation.z=-1.18*sm(9.45,12.42,t);
    n.valve1.rotation.z=.99*sm(10.57,13.19,t);
    n.valve2.rotation.z=-.69*sm(16.6,19.,t)+.65*sm(34.,37.,t)-.927*sm(42.77,44.72,t);
    n.needle.rotation.z=1.62-2.54*sm(9.81,14.73,t)+.053*Math.sin(t*13.)*s.flame;
  }
  // 正在玩的一场借一个外景镜头：不进演示，只摆镜头、外景和火。q 是 { name, t }，t 是这个镜头演到第几秒
  shot(q,dt){
    const R=REEL.find(r=>r.name===q.name),{G}=this,m=G.m,cut=this.now!==q.name;
    const s=this.s=empty(),t=Math.min(q.t,R.d);
    this.solo=true;this.now=q.name;this.i=-1;this.t=q.t;this.lt=t;this.shade=0;
    R.f(t/R.d,s,t,{hit:()=>false,G});
    m.flame=cut?s.flame:damp(m.flame,s.flame,s.flame>m.flame?17.1:7.6,dt);
    G.lamp=s.lamp;U.uKy.value=s.sun;U.uFilm.value.set(1,s.sweep,s.warm);
    this.expose(s,dt);
  }
  labels(){
    if(!this.active)return;
    const s=this.s;
    this.film.paint({time:this.lt,tags:REEL[this.i].tags,bars:this.lb,
      fade:s.fade,flash:s.flash,vignette:.241,tint:s.cool>.37?'#8cddff':'#ffcd8c'});
  }
  hit(name,on){if(!on||this.did[name])return false;this.did[name]=true;return true;}
  crack(){this.G.body.crack(Array.from({length:7},(_,i)=>at(i/6)));this.bi=0;}
  seal(){this.G.body.cr.forEach(o=>o.visible=false);}
  expose(s,dt){
    const {G,cam}=this,t=this.t;
    const aspect=G.w/G.h;
    const at=s.look;
    const backed=Math.max(1,1.61/aspect);
    const eye=s.pos.clone().sub(at).multiplyScalar(backed).add(at);
    const d=eye.distanceTo(at),a=(s.shake+G.shake)*d*.00089;
    eye.x+=d*.00131*Math.sin(.873*t)+a*(Math.sin(43.5*t)+.31*Math.sin(97.4*t));
    eye.y+=d*.00109*Math.sin(1.024*t)+a*(Math.cos(37.1*t)+.26*Math.cos(121.9*t));
    G.shake=Math.max(0,G.shake-dt*14);
    cam.position.copy(eye);cam.up.set(0,1,0);cam.lookAt(at);cam.rotateZ(s.roll);
    cam.fov=s.fov;cam.aspect=aspect;
    cam.setViewOffset(G.w,G.h,G.w*(.5-s.x),G.h*(.5-s.y),G.w,G.h);cam.updateMatrixWorld();
    G.dist=d;
  }
  work(s,dt){
    const {G,cam,tool}=this,a=U.uAr.value,c=U.uAc.value;
    tool.visible=false;
    if(s.weld!=null||s.hot>0){
      const weld=s.weld!=null;
      const w=weld?at(s.weld):V(.152+.091*Math.sin(this.lt*3.06),.927+.068*Math.cos(this.lt*3.7),.559);
      const e=this.lt;
      const approach=weld?sm(.539,.762,e)*(1.-sm(4.41,4.643,e)):s.hot;
      a.set(w.x+.042,w.y+.066,w.z+.183,weld?.231+.082*Math.sin(this.t*41.7):.178*s.hot);
      if(weld){
        c.setRGB(.41,.73,1.);
        if(Math.random()<dt*31)G.fx.spark(w,2,1.99,[5,2.75,1.15]);
        const n=Math.floor(s.weld*46);
        while(this.bi<=n)G.body.bead(at(this.bi++/46),false,'show');
      }else{
        c.setRGB(1,.47,.108);
        if(Math.random()<dt*51)G.fx.fire(w,2,.51*s.hot);
        if(Math.random()<dt*46)G.fx.steam(w,1,{s0:.048,s1:rnd(.171,.398),a:.22,vy:rnd(.25,.694),vx:rnd(-.35,.26)});
        if(Math.random()<dt*16)G.fx.spark(w,1,.97,[1.21,1.64,2.14]);
      }
      tool.visible=true;
      tool.position.copy(w).add(V((1.-approach)*1.15,(1.-approach)*.56,.038+(1.-approach)*.56).applyQuaternion(cam.quaternion));
      tool.quaternion.copy(cam.quaternion)
        .multiply(this.q0.setFromEuler(this.e0.set(0,0,.574)))
        .multiply(this.q0.setFromEuler(this.e0.set(-.26,-.416,0)));
      tool.scale.setScalar(weld?.265:.334);
      tip.copy(tool.position);
    }else if(s.torch){
      a.set(s.torch.x,s.torch.y,s.torch.z,s.hi);c.setRGB(.56,.83,.97);
    }else a.w*=Math.exp(-dt*19.1);
    if(s.leak&&Math.random()<dt*34*s.leak)G.fx.fire(at(rnd()),1,.29);
    for(let j=0;j<3;j++)if(s.ice[j]>.29&&Math.random()<dt*8*s.ice[j]){
      const [x,y,z]=L.valves[j];
      G.fx.smoke(V(x+rnd(-.21,.21),y-.21,z+.141),1,.61,
        {a:.107,vx:rnd(-.109,.11),vy:rnd(-.61,-.211),vz:.125,w:.26,s0:.128,s1:rnd(.264,.531)});
    }
  }
  step(dt){
    this.t+=dt;
    let i=0,t=this.t;
    while(i<REEL.length&&t>=REEL[i].d)t-=REEL[i++].d;
    if(i===REEL.length){this.stop();return;}
    const {G}=this,R=REEL[i],cut=i!==this.i;
    const s=this.s=empty();
    this.i=i;this.lt=t;G.now+=dt;
    if(cut){G.fx.a.length=0;U.uAr.value.w=0;}
    if(i>3)s.spd=[1,1];
    R.f(t/R.d,s,t,this);
    // 镜头交接时只收一小挡光，保持火锋、泵和裂缝在连续运动中。
    const follow=i===5||i===7,carry=i===4||i===6;
    const inLight=follow||!i?0:1-sm(0,.177,t);
    const outLight=carry?0:sm(R.d-.16,R.d,t);
    s.fade=Math.max(s.fade,.095*(inLight+outLight));
    const q=G.sim,m=G.m;
    q.T=s.T;q.ice=s.ice;q.spd=s.spd;q.fuel=F0*s.fuel;q.thrust=m.flame;q.v=.2+.8*this.t/this.dur;
    m.flame=cut?s.flame:damp(m.flame,s.flame,s.flame>m.flame?17.1:7.6,dt);
    G.slow=1;G.flash=0;G.lamp=s.lamp;this.shade=s.shade;
    if(s.slosh)G.body.hull.sl.v+=Math.sin(G.now*2.7)*s.slosh*dt*.149;
    U.uKy.value=cut?s.sun:damp(U.uKy.value,s.sun,6,dt);
    U.uFilm.value.set(1,s.sweep,s.warm);
    G.fx.step(dt);this.expose(s,dt);this.work(s,dt);
    this.lb=damp(this.lb,clamp(.50-G.w/(4.7*G.h),0,.102),5,dt);
    A.roar(m.flame*(i===13?.9:1),s.shake>4&&i===9?1:0,0,i===8||i===9?s.ice[2]**2*.8:0,clamp((s.T[1]-.6)*2.5));
    A.pumps(s.spd,[],s.ice,[-.3,.1],1+.7*(1-clamp(m.flame)));
    A.loop('slosh',i===2?.55+.35*Math.sin(this.t*2.1)*Math.sin(this.t*1.3):i===13?.1:0,340+130*Math.sin(this.t*1.7));
    A.leak(s.leak*.7,.2);A.loop('weld',s.weld!=null?1:0);A.loop('blow',s.hot);A.loop('sizzle',clamp((s.T[1]-.7)*2.5));
    A.loop('frost',i===1?.5:i===8?s.ice[2]:0);
  }
}
