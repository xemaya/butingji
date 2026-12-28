// 空档切到跟车镜头。两车、弯心和终点线取自同一局比赛。镜头不控制物理，也不触发任务。
import { THREE, V, TAU, clamp, lerp, sm } from '../kit.js';
import { Rival } from './rival.js';


const horizon=176;
const bendAt=(x,curve)=>curve*(Math.sqrt(1+x*x/10000)-1)*10000;
const yawAt=(x,curve)=>-Math.atan(curve*x/Math.sqrt(1+x*x/10000));
const vertex=`
varying vec3 track;
uniform float curve;
void main(){
  track=position;
  vec3 p=position;
  p.z+=curve*(sqrt(1.+p.x*p.x*.0001)-1.)*10000.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const surface=`
varying vec3 track;
uniform float rival,meters,curve,finish,dampness;
uniform vec2 cars;
float random2(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float stripe(float v,float halfWidth) {
  float w=clamp(.56*fwidth(v),.001,1.8);
  return 1.-smoothstep(halfWidth-w,halfWidth+w,abs(v));
}
float dash(float x,float span,float len) {
  float d=abs(fract(x/span+.5)-.5)*span;
  return stripe(d,len*.5);
}
vec3 beam(float x,float z,vec2 car){
  float delta=car.x-x;
  float tilt=sqrt(max(0.,delta));
  float dz=(z-car.y);
  float v=abs(dz)-.64;
  float spot=exp(-abs(v)*2.6/max(1.,tilt))*(1.-smoothstep(3.,16.,delta))*smoothstep(-.05,1.5,delta);
  float red=exp(-abs(v)*4.)*exp(-abs(delta+4.3)*.82)*smoothstep(4.,5.,-delta);
  return vec3(.58,.68,.74)*spot+vec3(.7,.034,.008)*red;
}
void main(){
  float x=track.x, z=track.z,y=track.y;
  float p=x-meters, w=abs(z);
  float ripple=random2(floor(vec2(p*26.,z*158.)));
  float lamps=fract(p/20.)-.5;
  float la=abs(lamps);
  float pool=exp(-la*la*21.);
  float mist=smoothstep(30.,142.,abs(x));
  vec3 cold=vec3(.20,.33,.45), warm=vec3(.95,.61,.32), white=vec3(.74,.82,.83);
  vec3 result;
  if(y<.004){
    vec3 c=vec3(.031,.04,.054)*(.93+.14*ripple);
    float lanes=abs(w-1.76);
    c*=1.-.31*stripe(lanes-.84,.23);
    c+=vec3(.028,.036,.04)*stripe(lanes,1.08);
    // 连续白边、路肩和赛道上真实的标线。
    c=mix(c,vec3(.43,.45,.46),stripe(w-4.19,.065));
    c=mix(c,vec3(.37,.42,.42),stripe(z,.054)*dash(p,6.,2.35));
    c=mix(c,mix(vec3(.58,.057,.013),white,dash(p,2.,1.))*(.7+.3*ripple),stripe(w-4.69,.38));
    float check=mod(floor((x+finish)/.36)+floor(z/.36),2.);
    c=mix(c,mix(vec3(.012),vec3(.9),check),stripe(x+finish,.53));
    float shine=exp(-abs(w-4.36)*1.35)*(.3+.7*pool)*(.14+.36*dampness);
    c*=.63+.35*pool;
    c+=(mix(cold,warm,step(0.,z))*(.06+.13*pool)+white*shine)*(.73+.27*ripple);
    result=c+(beam(x,z,vec2(0.,cars.x))+beam(x,z,vec2(cars.y,rival)))*(.21+.18*ripple+.31*dampness);
  }else if(w<7.){
    // 挡墙上三根钢缆的高光会随路灯掠过。
    vec3 c=mix(vec3(.04,.049,.07),vec3(.24,.29,.32),.45+.3*y);
    c*=.72+.24*pool;
    c=mix(c,vec3(.04,.07,.085),stripe(y-.51,.25));
    float mark=dash(p+.48*y,1.1,.36)*dash(p,8.,4.);
    c+=vec3(.89,.22,.024)*stripe(y-.51,.155)*mark;
    c+=white*(stripe(y-.22,.018)+stripe(y-.82,.023))*.53;
    float fence=clamp(stripe(fract(y*4.)-.5,.014)+dash(p,2.,.055),0.,1.);
    if(y>.98 && fence<.05)discard;
    result=y<.98?c:mix(vec3(.04),cold,.6*pool+.28)*fence;
  }else{
    vec2 v=vec2(p*.76,y*1.92);

    vec2 cell=floor(v);
    float h=random2(cell);
    float lit=h>.94?3.8:h>.78?.48:.021;
    float face=clamp(1.-abs(fract(v.y)-.61)*3.6,0.,1.);
    vec3 c=mix(vec3(.012,.018,.035),vec3(.042,.071,.105),clamp(y*.042,0.,1.));
    float stand=(y+.22*(fract(p*.115)-.5))*(.94+.08*random2(vec2(floor(p*.1),4.)));
    if(stand<9.){
      c+=mix(warm,cold,step(.44,random2(cell+34.)))*face*lit*.38;
      c+=mix(cold,warm,step(0.,z))*(stripe(y-7.9,.074)+stripe(y-2.5,.031))*1.2;
    }
    float pole=stripe(abs(lamps)-.01,.006);
    c+=vec3(.18)*pole*step(y,9.35);
    float dist=length(vec2(lamps*21.,y-9.35));
    c+=mix(cold,warm,.59)*(.59*exp(-dist*.65)+
        4.8*stripe(y-9.35,.19)*stripe(lamps,.067));
    result=c;
  }
  gl_FragColor=vec4(mix(result,vec3(.043,.064,.095),mist),1.);
}`;

// 车道、护栏和看台在同一条曲面上。路面按两车自己的里程滚动，不按渲染帧数累加。
function roadway(){
  const v=[],idx=[];
  function strip(z,y,z2,y2,n=152){
    let base=v.length/3;
    for(let i=0;i<=n;i++){
      const x=horizon*(i*2/n-1);
      v.push(x,y,z,x,y2,z2);
      const k=base+i*2;
      if(i)idx.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
  strip(-6,0,6,0);
  for(const side of [-1,1]){
    strip(side*5.3,0,side*5.44,3.5);
    strip(side*7.2,.05,side*12,9.6);
    strip(side*12,9.6,side*14,60);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  geo.setIndex(idx);
  const uniforms={rival:{value:-1.78},meters:{value:0},curve:{value:0},finish:{value:0},dampness:{value:0},cars:{value:new THREE.Vector2()}};
  return new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,vertexShader:vertex,fragmentShader:surface}));
}

function lights(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const g=canvas.getContext('2d'),rad=g.createRadialGradient(48,48,0,48,48,48);
  rad.addColorStop(0,'white');rad.addColorStop(.13,'#ffffff71');
  rad.addColorStop(.39,'#ffffff21');rad.addColorStop(1,'#ffffff00');
  g.fillStyle=rad;g.fillRect(0,0,96,96);
  return new THREE.CanvasTexture(canvas);
}

function prepare(scene,home,glow){
  const car=new Rival(home,true);
  scene.add(car.root);
  car.root.visible=true;
  car.root.traverse(o=>{o.frustumCulled=false;});
  car.m.roughness=.24;car.m.metalness=.55;
  car.m.envMapIntensity=1.1;
  car.light(1);
  const glowMaterial=new THREE.SpriteMaterial({map:glow,blending:THREE.AdditiveBlending,
    depthWrite:false,transparent:true,color:home?0xa3e1ff:0xffdfa6,opacity:.62});
  const tailMaterial=glowMaterial.clone();tailMaterial.color.setHex(0xff250f);
  for(const p of car.eyes){
    const light=new THREE.Sprite(glowMaterial),red=new THREE.Sprite(tailMaterial);
    light.position.copy(p);light.position.x-=.16;light.scale.setScalar(1.69);
    red.position.set(4.37,.585,p.z);red.scale.set(1.08,.595,1);
    car.root.add(light,red);
  }
  car.emit=tailMaterial;
  return car;
}

class Outside {
  constructor(env){
    const scene=this.scene=new THREE.Scene();
    scene.environment=env;
    scene.background=new THREE.Color(.043,.064,.095);
    const road=roadway();
    this.u=road.material.uniforms;
    scene.add(road);
    const glow=lights();
    this.home=prepare(scene,true,glow);
    this.other=prepare(scene,false,glow);
    this.camera=new THREE.PerspectiveCamera(32,2,.12,205);
    scene.add(new THREE.HemisphereLight(0xe2ecff,0x647786,1.08));
    const key=this.key=new THREE.DirectionalLight(0xffedd2,2.8);
    const rim=new THREE.DirectionalLight(0x9ac8ff,2.1);
    key.position.set(-3.3,6,3.5);
    rim.position.set(4,2,-4);
    scene.add(key,rim);
    this.target=V();
  }

  // roll：冲线后两车按过线那一刻的车速继续往前滑，间距不变
  position(G,angle,elapsed,roll=0){
    const {sim:s,w,h}=G, cam=this.camera;
    const c=s.road.corners.find(k=>s.s>k.a-140&&s.s<k.b+150);
    const curve=c?(c.left?1:-1)*.0068*sm(c.a-140,c.a+24,s.s)*(1-sm(c.b-25,c.b+150,s.s)):0;
    const side=(l,at)=>1.78*(l?1:-1)*(1-2*(1-sm(0,.8,s.t-at)));
    const lane=side(s.line,s.lineAt)+Math.sin(s.distance*.035)*.064, lane2=side(s.rline,s.rlineAt);
    this.u.curve.value=curve;
    this.u.meters.value=s.distance+roll;
    this.u.finish.value=s.remaining-roll;
    this.u.dampness.value=.14;
    this.u.cars.value.set(lane,s.d);this.u.rival.value=lane2;
    this.key.intensity=2.24+.96*Math.sin(s.distance*TAU/20);
    for(const car of [this.home,this.other]){
      const me=car===this.home, x=me?0:s.d;
      const a=x+2.15;
      car.root.visible=Math.abs(x)<160;
      car.root.position.set(x,.003*Math.sin(s.t*44+(me?0:2)),bendAt(x,curve)+(me?lane:lane2));
      car.root.rotation.set(.023*s.bend*(c?.left?1:-1),yawAt(a,curve),me&&s.slow?.006:0);
      car.rotate((me?s.distance:s.other)+roll);
      car.emit.opacity=me&&s.slow?.98:.5;
    }
    // 8 号车的保险杠是零点，17 号的坐标就是有符号的实际车距（米）。
    // 推轨只移摄影机。相遇时沿同一侧拉开画幅，绝不把两车拉到一起。
    const ease=sm(0,7,elapsed), back=angle<0;

    const span=sm(2,14,Math.abs(angle));
    const z=lerp(5.1,-2.1,span);
    const wid=Math.max(0,1.94-w/h)*2.0;
    const from=back?7.4+3.8*span+wid:-(3.1+3.6*span+wid);
    const ox=lerp(.42,1.4,ease)*(back?1:-1);
    cam.position.set(from+ox,1.13+ease*.72+1.57*(1-span),z+bendAt(from,curve));
    const aim=back?lerp(2.0,0,span):lerp(2.1,2.22,span);
    this.target.set(aim,.23+.35*span,lerp(.1,.21,span)+bendAt(aim,curve));
    cam.lookAt(this.target);
    cam.rotateZ(.013*(c?.left?-s.bend:s.bend));
    cam.aspect=w/h;
    cam.fov=33+4*(1-span)-2.1*ease;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
}

export class Duel {
  constructor(env){this.env=env;this.active=false;}
  prepare(r){
    this.view=new Outside(this.env);
    this.view.camera.position.set(-6,1.2,-2);
    this.view.camera.lookAt(2,1,0);
    r.compile(this.view.scene,this.view.camera);
  }
  eligible(G){
    const s=G.sim,h=G.hud;
    return !(!this.view || G.state!=='play' || !s || s.t<4 || s.stopped || s.cut>0 || s.finished || G.over ||
       G.cur || G.open_().some(f=>f.constructor.name==='Loose') || G.view!=='all' || G.dark || G.scan || G.air || G.got || G.grid>0 ||
       h.calling || h.les || h.one || h.grip.touch || h.log.reduced || h.giving);
  }
  // 只在超车、出弯给油、冲线三个时刻切出去，两三秒就回。手一碰屏幕马上回到发动机。
  step(G) {
    const s=G.sim;
    if(s!==this.sim){this.sim=s;this.active=false;this.until=0;this.last=-30;this.block=0;this.kind='';this.seen=0;}
    if(G.state==='win' || G.over){
      const e=G.state==='win'?G.wt:G.ot;
      // 松线和最后一次换线都由玩家完成。压线后再切外景，车距由终点那一刻决定。
      const won=G.state==='win';
      this.active=!!this.view && !G.hud.log.reduced && !s.broken && s.finished &&
        (won ? e<3.28 : this.kind==='sprint' && e<1.6);
      if(this.active){
        const t=this.kind==='sprint' ? s.t-this.since : 0;
        this.view.position(G,this.angle||s.d||1,t+e,s.speed*e*(won?.26:1));
      }
      return this.active;
    }
    if(!this.eligible(G)){
      if(this.active){this.active=false;this.last=s.t;}
      if(G.hud.grip.touch || G.cur){this.until=0;this.block=s.t+.9;}
      return false;
    }
    if(s.t<this.block)return false;
    const begin=(kind,sec)=>{this.active=true;this.kind=kind;this.since=s.t;this.until=s.t+sec;this.angle=s.d||1;};
    if(s.remaining<172 && !s.slow){ if(!this.active||this.kind!=='sprint')begin('sprint',60); }
    else if(!this.active && !G.open_().some(f=>!f.sound) && !G.pending?.length && s.t-this.last>6 && Math.abs(s.d)<158){
      if(s.lastPass && s.t-s.lastPass<1 && this.seen!==s.lastPass){this.seen=s.lastPass;begin('pass',2.6);}
      else if(G.cleanExit>0 && s.t-G.cleanExit<1 && s.t-this.last>12)begin('exit',2.3);
    }
    if(this.active && s.t>=this.until){this.active=false;this.last=s.t;}
    if(this.active)this.view.position(G,this.angle,s.t-this.since);
    return this.active;
  }
  draw(post){
    const {scene,cam}=post,ao=post.u.ao.value,ap=post.df.material.uniforms.ap.value;
    try{
      post.scene=this.view.scene;post.cam=this.view.camera;post.u.ao.value=0;post.df.material.uniforms.ap.value=0;
      for(const u of post.u.hz.value)u.w=0;
      post.c.render();
    }finally{
      post.scene=scene;post.cam=cam;post.u.ao.value=ao;post.df.material.uniforms.ap.value=ap;
    }
  }
}
