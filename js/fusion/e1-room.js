// 这间手术室嵌在医院朝向聚变环的窗里。灯盘、托臂、手术台和监视器始终在同一机位。
import { THREE as T, V, TAU, grp, mg, at, cyl, tube, cvTex, sm } from '../kit.js';
import { HOSPITAL } from './city.js';
export const OR=HOSPITAL.clone().add(V(0,5.92,1.525));
const metal=(c,k=.3)=>new T.MeshStandardMaterial({color:c,metalness:k,roughness:.41});
const lit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const add=(o,m,...parts)=>{
  const a=new T.Mesh(parts.length===1?parts[0]:mg(parts),m);o.add(a);return a;
};
const bar=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
const ring=(x,y,z,r,t)=>new T.TorusGeometry(r,t,7,40).translate(x,y,z);
const disc=(x,y,z,r,d)=>at(cyl(r,d,26),x,y,z,TAU/4);
const stick=(a,b,w=.03)=>{
  const p=V(...a),q=V(...b),k=q.clone().sub(p);
  return cyl(w,k.length(),10).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),k.normalize()))
    .translate(...p.lerp(q,.5).toArray());
};
// 晕光由近到远消退，机身上的金属保留自己的反光。
function shaft(root){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,uniforms:{power:{value:0}},
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;uniform float power;void main(){float w=smoothstep(.5,0.,abs(q.x-.5));gl_FragColor=vec4(vec3(.55,.91,.91),power*w*w*(.3+.7*q.y));}'});
  const p=add(root,mat,new T.PlaneGeometry(2.25,1.08));
  p.position.set(-.146,-.16,.964);p.rotation.z=-.12;return mat.uniforms.power;
}
function lamp(root){
  const bulb=lit(1,1,1),lens=lit(.24,.62,.55),silver=metal(0xe4ebdf),black=metal(0x102f37),o=grp();
  root.add(o);o.position.set(-.026,.517,.824);o.scale.setScalar(.86);
  add(root,silver,stick([-.92,1.35,.29],[-.92,1.02,.29],.075),
    stick([-.92,1.02,.29],[-.21,.99,.78],.056),stick([-.21,1.0,.78],[-.03,.62,.78],.057),
    disc(-.92,1.02,.29,.095,.156),disc(-.20,.99,.777,.094,.142));
  add(root,black,disc(-.92,1.02,.38,.059,.045),disc(-.20,.99,.86,.052,.035));
  add(o,silver,disc(0,0,0,.414,.128),ring(0,0,.070,.411,.026),
    ...[-1,1].map(d=>tube([[d*.38,.22,0],[d*.5,.14,.04],[d*.504,-.137,.04],[d*.366,-.209,0]],.026,12,6)));
  const rims=[],spots=[],pins=[];
  for(let i=0;i<7;i++){
    const x=.251*Math.cos(i*TAU/7),y=.251*Math.sin(i*TAU/7);
    rims.push(ring(x,y,.091,.094,.011));
    spots.push(disc(x,y,.098,.084,.018));
    pins.push(...[-1,1].map(j=>disc(x+.039*j,y+.012,.118,.011,.019)));
  }
  add(o,black,disc(0,0,.065,.385,.035),disc(0,0,.158,.056,.22));
  add(o,lens,...rims,...pins,ring(0,0,.105,.109,.012));
  add(o,bulb,...spots,ring(0,0,.268,.048,.012));
  return {o,bulb,lens};
}
function monitor(root){
  const line=lit(.05,1.4,.65),live=lit(.12,2,.88);
  const base=grp();base.position.set(1.44,.046,.55);base.rotation.y=-.196;
  root.add(base);
  add(base,metal(0x97b2ad),bar(0,0,0,.794,.522,.135),bar(0,-.76,-.046,.048,1.17,.076));
  add(base,lit(.001,.021,.021),bar(0,.012,.071,.734,.424,.021));
  const points=[[-.31,0],[-.22,0],[-.18,.035],[-.15,0],[-.11,0],[-.074,-.052],[-.046,.124],[-.011,-.093],[.03,.002],[.086,.002],[.116,.054],[.157,.011],[.198,.002],[.27,.002],[.301,.03]];
  const d=points.map(([x,y])=>[x,y+.055,.092]);
  add(base,line,...d.slice(1).map((v,i)=>stick(d[i],v,.008)));
  add(base,lit(.12,.52,.77),tube(Array.from({length:20},(_,i)=>[i*.033-.31,-.094+.021*Math.sin(i*.73),.089]),.008,32,5));
  const dot=add(base,live,new T.SphereGeometry(.022,8,6));return t=>{
    const x=(t*.59%1)*.61-.31,k=Math.max(1,d.findIndex(v=>v[0]>x)),a=d[k-1],b=d[k];
    dot.position.set(x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]),.115);
  };
}
const oval=(x,y,z,w,h,d)=>new T.SphereGeometry(1,18,11).scale(w,h,d).translate(x,y,z);
// 镜头留在窗外。断电时两位医护停在台边，灯稳了才低头靠拢。
function team(root,d){
  const coat=metal(d>0?0x518d99:0x287787,.08),cap=metal(d>0?0xa1cdca:0x5bafb6,.07);
  const skin=metal(d>0?0xc28d6f:0xd9aa87,.03),mask=metal(0xc1e5df,.06),dark=metal(0x172c38,.07);
  const figure=grp(),head=grp();
  root.add(figure);figure.position.set(-.074+.852*d,-.686,.276);
  const height=d>0?.935:1.05;
  const torso=grp();figure.add(torso);torso.add(head);
  add(torso,coat,at(cyl(.23,.83,20,.264),0,.153,0),oval(0,.601,0,.287,.144,.199),
    at(cyl(.209,.273,14,.231),0,-.211,0));
  add(figure,dark,...[-1,1].flatMap(j=>[
    at(cyl(.089,.43,14,.102),.113*j,-.436,0),oval(.11*j,-.609,.075,.088,.055,.16)]));
  add(torso,skin,cyl(.076,.271,16).translate(0,.732,0));
  head.position.set(-d*.052,.885,.028);
  add(head,skin,oval(0,0,0,.165,.21,.174),oval(0,-.002,.15,.036,.054,.049),
    ...[-1,1].map(j=>oval(.15*j,-.012,-.008,.024,.042,.031)));
  add(head,cap,oval(0,.13,-.025,.189,.136,.193),at(cyl(.176,.045,22),0,.096,-.004));
  add(head,dark,...[-1,1].map(j=>oval(.057*j,.032,.157,.024,.010,.009)));
  add(head,mask,oval(0,-.076,.118,.143,.115,.079),
    ...[-1,1].map(j=>tube([[j*.102,-.035,.152],[j*.166,-.019,.043],[j*.151,.012,-.017]],.008,8,5)));
  // 两条袖子跟随肩、肘、腕三个支点。手在布单上方收拢，手臂始终连着肩。
  const arms=[],up=V(0,1,0);
  const segment=(from,to,part)=>{
    const v=to.clone().sub(from);part.scale.y=v.length();
    part.quaternion.setFromUnitVectors(up,v.normalize());
    part.position.copy(from).lerp(to,.5);
  };
  for(const j of [-1,1]){
    const upper=add(figure,coat,cyl(.074,1,14,.102)),forearm=add(figure,coat,cyl(.051,1,14,.073));
    const shoulder=add(figure,coat,oval(0,0,0,.108,.109,.104));
    const elbow=add(figure,coat,oval(0,0,0,.076,.078,.076));
    const cuff=add(figure,mask,cyl(.048,1,14,.056));
    const hand=grp();figure.add(hand);
    add(hand,mask,oval(0,0,0,.061,.046,.051),oval(-.01*d,.027,.033*j,.036,.023,.026),
      ...[-1,0,1].map(k=>oval(-.049*d,-.009,k*.024,.048,.016,.013)));
    arms.push((a,t)=>{
      const start=V(.045*d,.575*height,.138*j).applyQuaternion(torso.quaternion);
      const hinge=V(-d*(.159+.051*a),.32+.018*j,.178+j*.147);
      const stop=V(-d*(.555+.062*a-.086*j),.475-.135*a+.017*Math.sin(t*3.65+1.86*j+d),.428+j*.101);
      const wrist=hinge.clone().lerp(stop,.84);
      shoulder.position.copy(start);elbow.position.copy(hinge);hand.position.copy(stop);
      hand.rotation.z=d*(.31+.05*Math.sin(t*2.3));
      segment(start,hinge,upper);segment(hinge,wrist,forearm);segment(wrist,stop,cuff);
    });
  }
  torso.scale.y=height;
  return (t,resumed)=>{
    const a=sm(.04,.95,resumed),breath=.014*Math.sin(t*2.17+4*d);
    torso.rotation.z=d*(.048+.147*a+breath);
    head.rotation.set(.18+.432*a+breath,-d*(.724+.061*a),.068*d);
    for(const pose of arms)pose(a,t);
  };
}
function doctor(){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=160;
  const g=cv.getContext('2d');g.font='800 76px "Noto Sans SC","PingFang SC",sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.strokeStyle='#041621';g.lineWidth=16;
  const script='医生　“好，接着缝。”';g.strokeText(script,512,80);g.fillStyle='#fff4d5';g.fillText(script,512,80);
  const m=new T.MeshBasicMaterial({map:cvTex(cv,1,true),transparent:true,depthWrite:false,depthTest:false});
  const o=new T.Mesh(new T.PlaneGeometry(1.18,.184),m);o.renderOrder=1100;o.frustumCulled=false;
  return o;
}
export class Room{
  constructor(e){
    const root=this.root=grp();e.root.add(root);root.position.copy(OR);
    const chrome=metal(0xc7d4cf,.52),dark=metal(0x172a34,.14),shell=metal(0xa5c8c9,.16);
    this.tile=metal(0x60999d,.16);
    add(root,lit(.014,.037,.053),bar(0,0,.025,4.88,2.93,.044));
    add(root,dark,
      ...[-1,1].flatMap(d=>[bar(0,d*1.397,.716,4.98,.138,1.412),bar(d*2.37,0,.72,.13,2.81,1.408)]));
    const tiling=[];
    for(let i=0;i<10;i++)for(let j=0;j<7;j++)tiling.push(bar((i-4.5)*.468,(j-3)*.386,.061,.451,.369,.022));
    add(root,this.tile,...tiling);
    add(root,shell,...[-1,1].flatMap(d=>[bar(d*2.219,0,1.39,.085,2.73,.085),bar(0,d*1.34,1.37,4.6,.066,.116)]),
      bar(1.96,-.42,.21,.72,1.68,.265),bar(-1.94,-.68,.25,.73,1.17,.42));
    add(root,chrome,...[-1,1].map(d=>bar(d*2.32,0,.81,.06,2.74,1.23)),
      ...[-.94,-.68,-.42,-.16].map(y=>bar(-1.94,y,.48,.34,.025,.032)));
    const lines=[];
    for(let i=0;i<4;i++)lines.push(bar(1.97,.2-i*.342,.361,.472,.023,.025));
    add(root,dark,...lines,bar(.048,-1.012,.658,.264,.822,.226),bar(-.145,-1.21,.71,1.457,.121,.44));
    this.cloth=metal(0x2a9b98,.08);
    const cover=new T.SphereGeometry(1,44,22).scale(1.076,.175,.349);
    add(root,this.cloth,cover.translate(-.094,-.548,.666),bar(-.094,-.622,.70,2.19,.114,.702));
    add(root,chrome,bar(-.086,-.735,.68,2.28,.093,.728),
      ...[-1,1].map(d=>bar(-.093,-.64,.68+.376*d,2.23,.041,.036)),
      ...[-1,1].map(d=>bar(-.168+d*.74,-.824,.988,.052,.157,.037)));
    // 输液架及两条管线。远景保留强轮廓，避免和监视屏混成一片。
    add(root,chrome,stick([-1.37,-1.31,.51],[-1.37,.86,.51],.021),stick([-1.61,.82,.51],[-1.14,.82,.51],.018));
    add(root,metal(0x96cfe4,.17),...[-1.53,-1.194].map(x=>bar(x,.537,.51,.176,.36,.079)));
    add(root,chrome,...[-1.53,-1.194].map(x=>tube([[x,.37,.51],[x-.045,.084,.61],[-1.31,-.51,.784],[-.99,-.584,.841]],.008,17,5)));
    this.staff=[team(root,-1),team(root,1)];
    this.lamp=lamp(root);this.fog=shaft(root);this.monitor=monitor(root);
    this.ceiling=lit(.2,.25,.27);
    add(root,this.ceiling,...[-1,1].map(d=>bar(d*1.365,1.186,.36,1.118,.035,.048)));
    const alarm=this.alarm=lit(1,.05,.03);
    add(root,alarm,bar(1.399,.873,.121,.073,.339,.039),bar(1.399,.873,.122,.319,.073,.04));
    this.light=new T.PointLight(0xacf6ef,0,2.74,1.38);
    this.light.position.set(-.23,.08,1.27);root.add(this.light);
    this.caption=doctor();e.root.add(this.caption);this.caption.visible=false;
    this.root.visible=false;
  }
  step(e){
    const G=e.G,s=G.sim,t=G.now,end=G.state==='win';
    this.root.visible=!!(G.hud.calling||end);
    if(!this.root.visible){this.caption.visible=false;return;}
    const on=end?sm(4.78,5.18,G.ot):0;
    const flash=.12+.55*sm(.25,.7,Math.sin(t*5.53))+.08*Math.cos(2.4*t);
    const k=s.dead?0:flash*(1-on)+1.0*on;
    this.lamp.o.rotation.set(.96-.14*on,.26,-.15);
    this.lamp.bulb.color.setRGB(6.2*k,6.6*k,5.15*k);
    this.lamp.lens.color.setRGB(1.25*k,1.72*k,1.79*k);
    this.ceiling.color.setRGB(.064+.86*on,.12+1.5*on,.19+1.28*on);
    this.tile.emissive.setRGB(.012+.079*k,.039+.183*k,.071+.173*k);
    this.cloth.emissive.setRGB(.021,.061+.31*k,.071+.22*k);
    this.alarm.color.setRGB(1.5+1.87*k,.07,.044);
    this.fog.value=.26*k;
    this.light.intensity=.22+1.51*k;
    this.monitor(t);
    for(const crew of this.staff)crew(t,end?sm(5.41,7.13,G.ot):0);
    this.caption.visible=end&&G.ot>=5.56;
    if(this.caption.visible){
      this.caption.material.opacity=sm(5.56,5.88,G.ot);
      this.caption.position.copy(V(0,-.51,-2).applyQuaternion(G.cam.quaternion)).add(G.cam.position);
      this.caption.quaternion.copy(G.cam.quaternion);
    }
  }
  dispose(){this.caption.material.map.dispose();}
}
