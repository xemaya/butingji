// 出洞。工友就是上场开门时那两人。洞里只看见灯，洞外能认出帽子、背带和沾满泥的靴子。
import {THREE as T,V,grp,at,mg,cyl,box,mesh,clamp,sm,TAU} from '../kit.js';
import {person} from './e3-shelter.js';

const mat=color=>new T.MeshStandardMaterial({color,roughness:.86,metalness:.08});
const flat=(color,opts={})=>new T.MeshBasicMaterial({color,toneMapped:false,...opts});
const draw=(root,m,...gs)=>{
  const part=mesh(gs.length===1?gs[0]:mg(gs),m,false);root.add(part);return part;
};
const disc=(x,z,w,d)=>at(new T.CircleGeometry(1,32).scale(w,d,1),x,.008,z,-TAU/4);
const Y=48;
function walker(stage,first){
  const {body,head,arm,suit,belt,bulb,glow,light}=person(first);
  const root=grp(body),side=first?1:-1;stage.add(root);
  body.rotation.y=Math.PI;
  glow.visible=false;light.visible=false;bulb.material.color.setHex(0xf8e99b);
  const tape=flat(first?0xffcb5c:0xe0eeca);
  draw(head,mat(first?0xecab24:0xeee6ce),new T.SphereGeometry(1,32,16,0,TAU,0,1.55).scale(.193,.161,.203).translate(0,.081,-.018));
  draw(head,belt,at(cyl(.201,.028),0,.10,-.013));
  draw(body,suit,at(box(.38,.245,.08,.035),0,-.505,-.219));
  draw(body,tape,at(box(.297,.021,.02,.007),0,-.482,-.256));
  draw(body,suit,at(box(.36,.41,.19,.06),0,-.17,-.148));
  draw(body,belt,at(box(.4,.105,.09),0,-.32,-.252),at(box(.28,.18,.06),0,-.15,-.244));
  draw(body,tape,at(box(.4,.045,.025),0,-.318,-.302),
    ...[-1,1].map(d=>at(box(.041,.418,.028),d*.115,-.131,-.277,0,0,-d*.16)));
  const other=grp();body.add(other);other.position.set(-side*.245,-.185,0);
  draw(other,suit,at(cyl(.085,.29,11),0,-.145,.004));
  draw(other,belt,at(box(.156,.18,.155,.061),0,-.33,.02));
  const legs=[];
  for(const sign of [-1,1]){
    const upper=grp(),shin=grp(),boot=grp();
    const dark=mat(0x1d303b),rubber=mat(0x231f18);
    draw(upper,dark,at(cyl(.119,.35,13,.103),0,-.15,0));
    draw(shin,suit,at(cyl(.101,.32,13,.085),0,-.154,0));
    draw(shin,tape,at(cyl(.102,.047,14),0,-.145,0));
    draw(boot,belt,at(box(.207,.192,.33,.055),0,.004,.041));
    draw(boot,rubber,at(box(.211,.056,.35,.016),0,-.08,.044));
    body.add(upper);upper.add(shin);shin.add(boot);
    upper.position.set(sign*.124,-.597,-.052);shin.position.y=-.30;boot.position.y=-.32;
    legs.push({upper,shin,boot,sign});
  }
  const dark=flat(0x161922,{transparent:true,opacity:.57,depthWrite:false});
  draw(root,dark,disc(0,0,.41,.23),disc(.14,.91,.19,1.12));
  root.scale.setScalar(first?1:.931);
  return t=>{
    const phase=TAU*(t*.843+(first?.2:.6)),q=.5+.5*Math.sin(phase*2);
    const pace=sm(0,.4,t)*(1-sm(4.7,5.8,t)),walk=clamp(t,0,5.2);
    root.position.set(side*(.375+.16*sm(0,4,t))+.022*Math.sin(phase)*pace,0,.45-walk*.81+(first?.08:-.08));
    body.position.y=1.245+.039*q*pace;
    // 摆动脚抬起，支撑脚落地。用脚踝相对髋关节的位置算膝角。
    for(const {upper,shin,boot,sign} of legs){
      const angle=phase+(sign===1?0:Math.PI),lift=Math.max(0,Math.cos(angle));
      const a=.178*Math.sin(angle)*pace,b=body.position.y-.597-.106-lift*.12*pace;
      const knee=Math.acos(clamp((a*a+b*b-.30**2-.32**2)/(.60*.32),-1,1));
      upper.rotation.x=-Math.atan2(a,b)-Math.atan2(.32*Math.sin(knee),.30+.32*Math.cos(knee));
      shin.rotation.x=knee;
      boot.rotation.x=-upper.rotation.x-knee+.08*lift*pace;
    }
    const wave=first?sm(2.6,3.6,t):sm(3.7,4.86,t)*.35;
    arm.rotation.z=side*(.13+wave*(1.9+.17*Math.sin(t*7)));
    arm.rotation.x=.32*Math.sin(phase)*side*pace-wave*.61;
    other.rotation.x=-.32*Math.sin(phase)*side*pace;
    head.rotation.y=side*.71*(sm(1.4,2.1,t)-sm(2.8,3.5,t));
    head.rotation.x=-.18*sm(.8,3,t);
  };
}
function outside(root){
  const stage=grp();stage.position.y=Y;root.add(stage);
  // 低太阳、施工吊车、远处的楼群，穿过洞口从阴影里走到日光下。
  const sky=new T.ShaderMaterial({uniforms:{},fog:false,
    vertexShader:'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;
    void main(){
      float d=length(p-vec2(-3.,2.7));
      vec3 c=mix(vec3(1.,.59,.27),vec3(.3,.64,.86),smoothstep(1.,9.,p.y));
      c+=vec3(1.,.61,.14)*exp(-.33*d)+3.*(1.-smoothstep(.98,1.06,d));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`});
  const backdrop=draw(stage,sky,new T.PlaneGeometry(56,24));backdrop.position.z=-19;
  const houses=[],glints=[];
  for(let i=0;i<36;i++){
    const x=i*.93-16.54,h=1.35+1.85*(.5+.5*Math.sin(i*17))*(Math.abs(x+2)<4?.26:1);
    houses.push(at(box(.91,h,.71,.01),x,h*.5,-15+Math.sin(i*7)));
    for(let j=0;j<3;j++)glints.push(at(box(.088,.10,.03,.01),x+.23*j-.21,h-.28,-14.6+Math.sin(i*7)));
  }
  draw(stage,flat(0xab8370),...houses);draw(stage,flat(0xffdd94),...glints);
  draw(stage,mat(0x5f574a),box(27,.12,27).translate(0,-.061,-3));
  for(let i=0;i<11;i++)draw(stage,flat(i%2?0xc69456:0xba8a58),at(box(17,.007,1.22,.001),0,.002,-2.6-i*1.23));
  const stripes=[],frames=[],barriers=[];
  for(const a of [-1,1]){
    frames.push(at(box(.09,.053,20),a*.85,.024,-4));
    stripes.push(at(box(.039,.064,20),a*.85,.024,-4));
    for(let i=0;i<24;i++)stripes.push(at(box(.042,.041,.36),a*1.02,.02,3-i*.6));
    for(let i=0;i<6;i++){
      barriers.push(at(box(.12,.81,.12),a*2.72,.39,-3-i));
      stripes.push(at(box(.12,.19,.48),a*2.72,.52,-3-i));
    }
    barriers.push(at(box(.145,.20,6),a*2.72,.48,-5.5));
    const poles=[];
    for(let i=0;i<5;i++){
      const y=1+i*.72;
      poles.push(at(box(.11,.98,.1),4.52*a,y,-10,0,0,(-1)**i*.72));
    }
    draw(stage,mat(0xa95021),...poles,at(box(.08,5,.1),4.2*a,2.5,-10),at(box(.08,5,.1),4.85*a,2.5,-10),at(box(5.8,.17,.25),4.3*a,4.12,-10));
    draw(stage,mat(0x454648),at(box(.024,2.2,.024),2.52*a,3,-10),at(box(.27,.21,.17),2.52*a,1.9,-10));
  }
  draw(stage,mat(0x484344),...frames,...barriers);draw(stage,flat(0xffdb73),...stripes);
  const blocks=[],seams=[];
  for(let i=0;i<18;i++){
    const a=i*Math.PI/17;
    blocks.push(at(box(.51,.65,7),2.51*Math.cos(a),.14+2.51*Math.sin(a),1.36,0,0,a));
    for(let j=0;j<3;j++)seams.push(at(box(.22,.49,.188),2.23*Math.cos(a),.14+2.23*Math.sin(a),-1.95+2.43*j,0,0,a));
  }
  draw(stage,mat(0x2d383c),...blocks);draw(stage,mat(0x54483a),...seams);
  const chips=[];
  for(let i=0;i<86;i++){
    const r=.026+.13*(.5+.5*Math.cos(i*2.1));
    chips.push(at(new T.DodecahedronGeometry(r).scale(1.32,.63,1.1),(i%2?1:-1)*(1.27+Math.abs(Math.sin(i*8.21))),r*.21,Math.cos(i*7.1)*4-1.2,0,i));
  }
  draw(stage,mat(0x554234),...chips);
  const halo=new T.PointLight(0xffda8d,13,9);stage.add(halo);halo.position.set(-1.2,2.27,-3);
  const crowd=[walker(stage,false),walker(stage,true)];
  return t=>crowd.forEach(move=>move(t));
}

export class Breach{
  constructor(root){
    this.root=root;this.flood=grp();root.add(this.flood);
    const water=flat(0x369abb,{transparent:true,opacity:.56,depthWrite:false});
    this.pool=draw(this.flood,water,box(16.7,1,1.68,.10));
    const ripples=[];
    for(let i=0;i<55;i++)ripples.push(at(box(.11+.27*(i%4),.016,.052,.007),-i*.26,.49+.015*Math.sin(i),Math.cos(i*4)*.76));
    this.foam=draw(this.flood,flat(0x9fdfed),...ripples);
  }
  frame(l,g){
    const h=.22+1.36*l.drain+.038*Math.sin(5*g.now);
    this.flood.visible=!l.drained||h>.28;
    this.flood.position.set(-5,-2.04,1.62);
    this.pool.scale.y=h;this.pool.position.set(-7.62,h*.5,0);
    this.foam.position.set(.61+.19*Math.cos(g.now*3),h-.47,0);
    if(this.move)this.move(Math.max(0,g.now-l.won-1.55));
  }
  eye(l,g){
    const t=g.now-l.won-1.55;
    if(t<0)return {at:V(2.33,.13,0),n:V(1.03,.15,1),d:Math.max(9.21,15.5*g.h/g.w),x:g.w*.5,y:g.h*.5};
    if(!this.move){this.move=outside(this.root);g.ct=1;}
    return {at:V(.08,Y+1.03,-Math.min(t,5.2)*.83),n:V(.07-.14*sm(.1,5,t),.016,1),d:3.56+sm(.4,5.4,t)*1.57,x:g.w*.5,y:g.h*.48};
  }
}
