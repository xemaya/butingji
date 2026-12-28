import { THREE, V, TAU, clamp, damp, mod, at, mg, mesh, grp, cvTex } from '../kit.js';
import { Cutaway } from './cutaway.js';
import { Ground } from './ground.js';
import { aim } from '../light.js';
import { Seams } from '../chain.js';
import { Props, clip } from './props.js';
import { shell, inner, plate } from '../xray.js';
import { L, rail } from './layout.js';
import { Y,G,B,C,D,W,A,R,T,E,pi,h,cube,along,face,ring,arc,paint,SetOf,auger,cutter,tunnel,refuge } from './iron.js';

export function lighting(scene,lamps){
  scene.background=new THREE.Color(0x111516);
  scene.environmentIntensity=.68;
  scene.fog=new THREE.FogExp2(0x131e21,.038);
  lamps.key.color.set(0xffebcc);lamps.key.intensity=2.75;
  aim(lamps,V(),6,V(.38,.82,.99).normalize());
  lamps.rim.color.set(0x77dbe9);lamps.rim.intensity=2.21;
}
function stamp(){
  const c=document.createElement('canvas');c.width=384;c.height=112;
  const g=c.getContext('2d');g.fillStyle='#141a1c';g.font='900 93px sans-serif';g.fillText('04',5,90);
  for(let i=0;i<6;i++){g.beginPath();g.moveTo(141+i*42,103);g.lineTo(179+i*42,11);g.lineTo(198+i*42,11);g.lineTo(160+i*42,103);g.fill();}
  const m=new THREE.MeshBasicMaterial({map:cvTex(c,1,true),transparent:true,depthWrite:false});
  const o=mesh(new THREE.PlaneGeometry(1.71,.46),m,false);
  o.position.set(-4.76,1.43,1.704);return o;
}

function shellHalf(p){
  const a=new SetOf(p),b=.78;
  a.add(B,arc(1.91,2.06,8.32,pi-b,TAU+b),-1.74);
  for(let j=0;j<7;j++){
    const x=-5.34+j*1.204;
    a.add(j%2?0xd29b35:Y,arc(2.056,2.10,1.178,pi-b,TAU+b),x);
    a.add(C,arc(1.82,1.94,.095,pi-b,TAU+b),x-.57);
  }
  for(let i=0;i<=15;i++){
    const x=-5.68+i*.516;
    a.add(A,face(.029,.048,6),x,1.73,1.28,'s');
    a.add(B,cube(.19,.26,.068),x,-1.47,1.644,'p',0,0,-.43);
  }
  for(const y of [-1,1]){
    a.add(B,cube(8.42,.17,.3),-1.72,y*1.28,1.39);
    a.add(Y,cube(8.4,.37,.37),-1.72,y*1.50,1.441);
    a.add(C,cube(8.51,.075,.38),-1.72,y*1.691,1.37,'s');
    a.add(Y,cube(.4,3.14,.28),y>0?2.255:-5.71,0,1.375);
    a.add(B,arc(1.77,2.15,.31,0,TAU-.001),y>0?2.34:-6.05);
    a.add(Y,arc(1.96,2.136,.125,0,TAU-.001),y>0?2.32:-6.08);
    // 头顶检修灯、尾部警戒线。
    for(let j=0;j<3;j++){
      a.add(D,cube(1.37,.128,.155),j*2.93-4.84,y*1.2,1.365);
      a.add(E,cube(1.22,.043,.07),j*2.93-4.84,y*1.17,1.457,'e');
    }
  }
  // 主轴承、低速大齿圈和泥仓。
  for(const [x,r,l,c] of [[1.83,1.91,.8,C],[1.08,1.69,.94,B],[.34,1.36,.92,0x555f5b],[-.58,1.17,.96,C],[-1.81,.81,1.44,B]]){
    a.add(c,along(r,l,48),x);
    a.add(A,ring(r,.055),x-l*.45,0,0,'s');
    a.add(C,ring(r,.06),x+l*.45);
  }
  a.add(Y,along(1.83,.28),1.01);
  a.add(B,along(2.055,.52),2.65);
  a.add(0xffbc36,arc(1.98,2.11,.2),2.69);
  a.add(A,ring(2.035,.034),2.77,0,0,'s');
  a.add(B,cube(2.02,2.38,.32),1.22,0,1.47);
  a.add(0x746d5c,cube(.97,1.88,.16),1.28,0,1.68);
  a.add(C,cube(1.48,1.03,.16),1.26,-.49,1.78);
  for(let i=0;i<5;i++){
    a.add(A,cube(.066,1.013,.024),.748+i*.266,-.49,1.88,'s');
    a.add(W,face(.041,.07,6),.748+i*.266,-.90,1.918,'s');
  }
  a.add(0x969c97,cube(.66,.95,.21),-.66,.43,1.028);
  a.add(B,cube(.804,.248,.15),-.66,.52,1.164);
  a.add(0x929e9a,cube(.748,.059,.032),-.66,.53,1.251);
  a.add(0xfac33c,cube(.786,.265,.16),-.66,.272,1.146);
  a.add(Y,cube(.284,2.17,.2),2.087,0,1.863);
  a.add(C,face(.55,.22,36),1.79,.28,1.855);
  a.add(0xe8a323,face(.49,.18,32),1.79,.28,1.96);
  for(let j=0;j<8;j++){
    const t=j*TAU/8;
    a.add(A,face(.037,.06,6),1.79+.378*Math.cos(t),.28+.378*Math.sin(t),2.06,'s');
  }
  // 左侧盾尾与管片推座，给机架留下暗腔。
  a.add(C,cube(.84,2.27,.43),-5.52,0,1.45);
  a.add(B,cube(.54,.65,.07),-5.89,.48,1.841);
  a.add(0x767e7e,cube(.442,.54,.079),-5.89,.48,1.862);
  a.add(A,cube(.46,2.01,.245),-5.9,0,1.705,'s');
  a.add(0xe7a623,cube(1.81,.51,.17),-4.75,1.43,1.596);
  a.add(B,cube(.92,.97,.31),-5.262,-.58,1.601);
  a.add(G,cube(.785,.73,.18),-5.262,-.58,1.739);
  a.add(C,cube(1.13,.29,.52),-5.37,-1.03,1.426);
  // 四只推进油缸，活塞顶在上一圈管片。
  for(let i=0;i<4;i++){
    const t=(i-1)*.6,y=.5+Math.sin(t)*.72,z=.58+Math.cos(t)*.59;

    a.add(B,along(.304,3.87),-3.44,y,z);
    a.add(i%2?Y:0xd6941a,along(.32,1.75),-2.83,y,z);
    a.add(W,along(.21,1.49),-4.38,y,z,'s');
    for(const x of [-1.99,-2.15,-3.69,-4.98])a.add(C,along(.355,.098),x,y,z);
    if(i===1){
      a.add(Y,cube(.38,.69,.3),-3.45,.545,1.57);
      a.add(B,face(.255,.21,8),-3.43,.56,1.715);
    }
  }
  for(let i=0;i<4;i++){
    a.pipe(i===2?T:B,[[-5.97,.94-i*.093,1.57],[-5.26,.96-i*.067,1.57],[-4.77,.215-i*.107,1.46],
      [-3.58,.123-i*.048,1.39],[-2.24,.175-i*.1,1.48],[-1.79,.41-i*.067,1.52]],.045);
  }
  for(let i=0;i<3;i++){
    const y=.96-i*.174;
    a.pipe([R,B,A][i],[[-3.28,y,1.51],[-2.43,y-.04,1.324],[-1.72,y,1.48],[-.38,y,.99],[-.05,y-.06,1.21],[.45,.83,1.695]],.072);
  }
  a.add(B,cube(.87,.99,.39),-1.42,.35,1.39);
  a.add(T,cube(.728,.872,.22),-1.42,.35,1.635);
  a.add(A,cube(.89,.29,.3),.43,.78,1.568,'s');
  a.add(0xf6b12b,cube(4.68,.35,.16),-1.87,1.45,1.61);
  for(let i=0;i<4;i++)a.add(C,cube(.038,.32,.03),-3.53+i*1.10,1.46,1.7);
  for(const x of [-5.48,-4.6,-3.78,-.14,.86,1.48])a.add(A,face(.04,.05,6),x,1.48,1.686,'s');
  // 输送槽剖开，可以直接看到泥块在叶片之间退走。
  a.add(D,cube(5.28,.89,.12),-2.21,-.7,1.075);
  a.add(C,cube(5.34,.145,.79),-2.21,-1.072,1.433);
  a.add(0xb07e37,cube(5.29,.098,.74),-2.21,-.29,1.419);
  a.add(Y,cube(.699,.803,.36),-.06,-.7,1.635);
  a.add(C,face(.305,.20,24),-.06,-.7,1.769);
  for(let i=0;i<6;i++){
    const t=TAU*i/6;
    a.add(A,face(.024,.053,6),-.06+.256*Math.cos(t),-.7+.256*Math.sin(t),1.883,'s');
  }
  for(let i=0;i<5;i++)a.add(B,cube(.094,.158,.024),-.335+.113*i,-1.022,1.838,'p',0,0,-.35);
  a.pipe(B,[[-3.5,-.26,1.79],[-2.28,-.21,1.732],[-1.26,-.205,1.747],[.16,-.205,1.69]],.047);
  return a.finish();
}

function bolt(mat,x,y,z,r=.161,n=6,clip=false){
  const g=mg([at(face(r*1.17,.064,22),0,0,-.12),at(face(r,.157,n),0,0,-.036)]);
  const m=mat.clone();
  m.map=null;m.bumpScale=.016;m.roughness=.58;m.envMapIntensity=1.06;
  const o=mesh(g,m);o.position.set(x,y,z);
  const socket=mesh(face(.44*r,.025,6),new THREE.MeshStandardMaterial({color:0x272622,metalness:.21,roughness:.62}));
  socket.position.z=.044;o.add(socket);
  const washer=mesh(new THREE.TorusGeometry(.534*r,.0087,6,22),new THREE.MeshStandardMaterial({color:0xc4c3af,metalness:.72,roughness:.4}));
  washer.position.z=.044;o.add(washer);
  if(clip){
    const jaw=mesh(mg([cube(.49,.095,.072),at(cube(.087,.241,.078),-.216,.072,0),at(cube(.087,.241,.078),.216,.072,0)]),m);
    jaw.position.set(0,-.092,-.015);o.add(jaw);
  }
  return o;
}

export class Body{
  constructor(m){
    let seed=43873;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const p=paint(m),g=this.root=grp(),hull=this.hull=grp();
    this.ground=new Ground(p);
    this.tunnel=tunnel(p,random);
    g.add(this.tunnel,hull,this.ground.root);
    this.head=cutter(p);this.head.position.x=3.08;this.head.rotation.x=.17;
    this.screw=auger(p,4.78);this.screw.position.set(-4.79,-.7,1.485);
    this.housing=shellHalf(p);
    this.shelter=refuge(p);g.add(this.shelter.bay);
    hull.add(this.housing,stamp(),this.head,this.screw);
    const a=new SetOf(p);
    a.add(A,along(1.346,.358),0,0,0,'s');
    for(let i=0;i<34;i++)a.spoke(0xb98434,cube(.31,.153,.11),0,1.375,0,i*TAU/34);
    this.drive=a.finish();this.drive.position.x=-.618;hull.add(this.drive);
    this.push=[];
    for(let i=0;i<2;i++){
      const q=new SetOf(p);
      q.add(Y,along(.255,.28),0);q.add(A,along(.27,.054),-.14,0,0,'s');
      q.add(B,along(.274,.045),.11);
      const c=q.finish();c.position.set(-4.4,.5+Math.sin(.6*i)*.72,.58+Math.cos(.6*i)*.59);this.push.push(c);hull.add(c);
    }
    for(const [key,mat,r,n] of [['Ram',m.steel],['Plate',m.brass,.142,6],['Gate',m.cast,.233,8],['Joint',m.brass,.194],['Oil',m.steel,.148],['Head',m.alu,.243,8],['Aid',m.enamel,.144],['Clay',m.alu,.163,12]]){
      const o=this[key]=bolt(mat,...L[key],r,n,key==='Plate');
      if(key==='Aid'){o.rotation.y=h;o.material.color.set(0x438582);}
      hull.add(o);
    }
    this.props=new Props(hull,p,m,bolt,this.shelter);
    this.seams=new Seams(hull,{r:.032,max:192});
    this.chips=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94}),65);
    this.chips.frustumCulled=false;
    this.q=new THREE.Object3D();
    for(let j=0;j<65;j++)this.chips.setColorAt(j,new THREE.Color([0x45382e,0x796147,0x86664f,0x66472d,0x4d3a2e][j%5]));
    hull.add(this.chips);
    this.drift=0;this.load=0;this.ph=0;this.m=p;
    this.fall=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0x6c5141,roughness:.96}),33);
    this.fall.frustumCulled=false;hull.add(this.fall);
    this.hood=new THREE.PointLight(0x63c4dd,3.06,7.2,1.56);
    this.hood.position.set(-8.2,.9,1.7);hull.add(this.hood);
    this.lamp=new THREE.PointLight(0x89edff,2.1,4.6,1.8);this.lamp.position.set(-3.13,1.13,2.12);hull.add(this.lamp);
    this.crown=new THREE.PointLight(0xffbe67,3.1,5.17,1.7);this.crown.position.set(4.0,1.64,2.32);hull.add(this.crown);
    this.hub=V(3.75,0,0);this.tag=V();
    this.install(m);this.reset(0);
  }
  install(m){
    this.flare=new THREE.PointLight(0xffffff,0,5.8,1.66);
    this.flare.position.set(4.9,.76,.32);this.hull.add(this.flare);
    const hull=this.hull;
    // 探针裁去工位外壳。
    const seen=new Set();
    hull.traverse(o=>{if(o.isMesh&&!seen.has(o.material)){seen.add(o.material);shell(o.material);}});
    this.room=grp();
    const back=plate(5.9,1.52);back.position.z=-.45;this.room.add(back);
    const section=this.section=new Cutaway(this.m,m);
    this.snag=section.nail;this.cable=section.wire;this.coin=clip(this.m);
    this.room.add(section.root,this.coin);
    this.room.traverse(o=>{if(o.isMesh&&o!==back)o.material=inner(o.material.clone(),[.035,.038,.039]);});
    this.room.visible=false;
    hull.add(this.room);
    const clay=m.enamel.clone();clay.color.set(0x684632);
    this.mud=mesh(new THREE.DodecahedronGeometry(.29,1),clay);this.mud.position.set(...L.Clay);
    this.plug=mesh(new THREE.IcosahedronGeometry(.266,1),clay.clone());this.plug.position.set(...L.Gate);
    this.mud.visible=this.plug.visible=false;
    this.glass=mesh(cube(.087,.56,.08),m.black.clone(),false);this.glass.position.set(-1.675,.34,1.785);
    this.level=mesh(cube(.054,.526,.049),new THREE.MeshBasicMaterial({color:0xffbb36}),false);
    hull.add(this.mud,this.plug,this.level,this.glass);
  }
  oil(fill,dirty=false){
    this.level.material.color.set(dirty?0x773310:0xffb438);
    this.level.position.set(-1.675,.077+.263*fill,1.822);
    this.level.scale.y=Math.max(.001,fill);
  }
  gatePlug(k){this.plug.visible=k>.01;this.plug.scale.setScalar(k);}
  inside(f){
    // 以探针扫过的那条线为原点，阀盘、刀梁和夹取位置共用同一坐标。
    const a=V(...rail(f.low,1.5));
    this.room.position.set(0,a.y,a.z);
    this.room.children[0].position.x=a.x;
    this.section.select(f);this.coin.visible=f.inside==='beam'||f.inside==='clip';
    this.coin.position.set(f.pos.x,0,.05);
  }
  moveInside(o,p){o.position.copy(p).sub(this.room.position);}
  window(on){this.room.visible=on;}
  reset(ep=0){
    this.sign=0;this.props.reset(ep);
    this.kick=0;this.restart=0;this.exit=0;this.crack=0;this.jammed=false;this.buried=0;this.room.visible=this.mud.visible=this.plug.visible=false;
    this.mud.material.emissive.setRGB(0,0,0);this.plug.material.emissive.setRGB(0,0,0);
    this.oil(1);this.seams.clear();
    for(const k of ['Ram','Gate','Oil','Clay','Plate','Head','Joint']){
      this[k].visible=true;this[k].position.set(...L[k]);this[k].material.emissive.setRGB(0,0,0);
    }
  }
  frame(game,dt){
    const s=game.sim,t=game.now,v=game.state==='lost'?0:s.rpm,stop=s.jam||s.halted;
    // 灯色、落土、地面都跟真土压走。表骗人时，机器和地面不骗人
    const p=s.real??s.pressure;
    if(this.room.visible)this.section.step(t);
    this.kick=Math.max(0,this.kick-dt*4.88);
    this.Head.position.z=L.Head[2]-.07*this.kick;
    this.drift+=dt*(s.vent?1.86:.53)*v;this.ph+=dt*v;
    // 每次刀梁越过敲击座，低音和节拍圈同时到位。钢索卡住时只剩电机回弹。
    const theta=(game.turn??this.ph)*TAU/6+.12;
    if(stop){
      if(!this.jammed){this.anchor=this.head.rotation.x;this.jammed=true;}
      this.head.rotation.x=this.anchor+s.opening*.86+.027*Math.sin(t*12);
    }else{
      if(this.jammed){this.restart=this.head.rotation.x-theta;this.jammed=false;}
      this.head.rotation.x=theta+this.restart;
    }
    if(s.hold)this.crack=Math.max(this.crack,s.hold.held/s.hold.need);
    this.head.position.x=3.08+.063*this.kick+.017*Math.sin(this.ph*7)*p+.13*this.crack;
    this.drive.rotation.x-=dt*v*2.33;
    this.screw.rotation.x=this.drift*.21*9*TAU;
    this.push.forEach((o,i)=>o.position.x=-4.35+.448*Math.sin(this.ph*2.65+i*2.8));
    const danger=clamp(Math.max((Math.abs(p-.5)-.16)*4.12,s.strain||0));
    const pulse=.6+.4*Math.cos(TAU*(game.turn||this.ph));
    const lost=game.state==='lost';
    this.buried=clamp(this.buried+dt*(lost?.97:-3));
    this.ground.step(game,this.buried);
    this.exit=clamp(this.exit+dt*(s.progress>=1&&!lost?1.39:-2.68));
    this.lamp.color.setRGB(.28+.72*danger,.84-.69*danger,.96-.9*danger);
    this.lamp.intensity=(2.05+.18*Math.sin(t*5)+danger*4.77*pulse)*(1-.89*this.buried)+this.exit*3.8;
    this.flare.color.setRGB(1,1-.94*danger,.78-.76*danger);
    this.flare.intensity=2.1*danger*pulse+this.exit*12+2.45*(s.flash||0);
    const {bay,walls,interior,exit}=this.shelter;
    const outside=this.props.ep===4;
    interior.visible=!outside;
    const reveal=outside&&!lost&&(s.hold||this.crack>0||this.exit>0);
    bay.visible=!!reveal;
    exit.visible=!!reveal;
    if(reveal){
      const z=this.exit*this.exit;
      const k=.09+.91*this.crack;
      for(let j=0;j<2;j++){
        const rattle=s.hold&&!s.halted?.017*Math.sin(24*t+j):0;
        walls[j].position.set((j?1:-1)*(.293+.397*k+z*1.14)+rattle,-.103*k-.57*z,.75+.285*z);
        walls[j].rotation.z=(j?.35:-.26)*(z+.35*k);
      }
      this.flare.intensity+=this.crack*4.6;
    }
    this.crown.intensity=(3.4+.73*pulse+p)*(1-this.buried);
    this.crown.color.setHex(s.light>0?0x62b8ff:s.light<0?0xff5a26:0xffbe67);
    const fall=this.fall;
    const shed=s.legs?0:Math.max(0,-this.sign);
    fall.visible=shed>.05||this.buried>0;
    if(fall.visible){
      const q=this.q;
      for(let i=0;i<fall.count;i++){
        const u=mod(i*.732+t*(.67+.16*(i%3)),1);
        const k=(.022+.064*mod(i*.39,1))*Math.max(shed*1.25,this.buried*3);
        q.position.set(-6.9+mod(i*.312,1)*10.82,2.74-u*u*5.31,2.34+.307*Math.cos(i));
        q.rotation.set(i+4*t,i*3-u*8,0);q.scale.set(1.56*k,k,k);q.updateMatrix();fall.setMatrixAt(i,q.matrix);
      }
      fall.instanceMatrix.needsUpdate=true;
    }
    const chips=this.chips,q=this.q;
    for(let i=0;i<65;i++){
      let x,y,z,k=.058+.047*mod(i*.73,1);
      const u=mod(i*.571+this.drift*.21,1),a=i*13.37+t*4;
      if(i<28){
        x=-.16-u*5.09;y=-.78+.125*Math.sin(a);z=1.691+.048*Math.cos(a);k*=1.02*(s.soil??1);
      }else if(i<42){
        x=-5.294-u*.43;y=-.94-u*u*1.94;z=1.88+.25*Math.cos(i);k*=s.vent?1:.62*(s.flow??.7);
      }else{
        const w=mod(i*.736+this.ph*.75,1);
        x=3.28+w*.72;y=1.81-w*w*4.54;z=-1.35+Math.sin(i)*.62-w*.6;k*=stop?0:s.light>0?.12:s.light<0?1.5:.94*v;
        if(this.exit>0){x+=this.exit*1.47;y-=this.exit*.42;k*=1.88-1.83*this.exit;}
      }
      q.position.set(x,y,z);q.rotation.set(a,a*1.8,0);q.scale.set(1.34*k,k,.89*k);q.updateMatrix();chips.setMatrixAt(i,q.matrix);
    }
    chips.instanceMatrix.needsUpdate=true;this.seams.step(dt);this.props.frame(game,dt);
  }
  // 土压偏了，地面自己会说：偏高脚下冒泥、地面抖，偏低头顶掉土、刀盘空转。sign 是正高负低，0 到 1
  show(game,dt){
    const s=game.sim,d=s.ep===4?s.real-.5:0,k=clamp((Math.abs(d)-.12)/.13)*Math.sign(d);
    this.sign=damp(this.sign,k,7,dt);
    if(this.sign<.15||Math.random()>dt*26*this.sign)return;
    const q=this.jet||=V(),up=this.up||=V(.1,1.5,.25);
    q.set(-4.4+Math.random()*8.2,-1.95,2.3+Math.random()*.3);
    game.fx.oil(q,3,up,2.1);game.fx.smoke(q,1,.15,{vy:1.5,life:.8,s1:.7,a:.42});
  }
}
