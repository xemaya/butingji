// 跟随承台的三楼房间。杯子随桌面倾角滑动，手电从窗里扫出来；结尾只闪两下。
import {THREE as T,V,clamp,grp,box,cyl,TAU,sm} from '../kit.js';

const enamel=color=>new T.MeshStandardMaterial({color,metalness:.32,roughness:.49});
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
function set(root,geo,mat,x,y,z){
  const o=new T.Mesh(geo,mat);o.position.set(x,y,z);root.add(o);return o;
}
export function room(g){
  const root=grp();root.visible=false;g.works.add(root);
  const wall=enamel(0x344551),iron=enamel(0x384344),frame=enamel(0xb8c5bd),warm=light(0xffca77),dark=light(0x1e2426);
  const bay=grp();root.add(bay);bay.position.set(-3.94,1.34,.32);
  set(root,box(2.15,2.17,.86,.018),wall,-4.52,1.40,-.26);
  set(root,box(2.35,.32,1.46,.018),enamel(0x878270),-4.65,.175,0);
  set(root,box(2.36,.038,.052,.009),warm,-4.65,.051,.766);
  for(let k=0;k<6;k++)set(root,box(.168,.25,.042,.01),k%2?dark:warm,-5.37+.31*k,.54,.225);
  const B=(m,w,h,d,x,y,z)=>set(bay,box(w,h,d,.009),m,x,y,z);
  B(wall,2.52,1.25,.23,0,0,-.041);
  B(light(0xba6b35),2.15,1,.034,0,0,.087);
  B(light(0xe6a563),2.11,.72,.018,0,.13,.119);
  for(const sign of [-1,1]){
    B(iron,2.45,.115,.31,0,sign*.55,.17);
    B(frame,2.55,.041,.31,0,sign*.588,.221);
    B(iron,.115,1.06,.25,sign*1.14,0,.155);
    B(frame,.034,1.04,.242,sign*1.071,0,.175);
    for(let j=0;j<3;j++)B(enamel(0x816147),.060,1,.07,.083*j*sign+sign*.737,0,.166+.015*(j%2));
  }
  B(warm,.084,.98,.046,-.437,0,.179);
  B(dark,1.249,.073,.193,.27,-.243,.32);
  for(const x of [-.201,.742])B(dark,.052,.224,.089,x,-.382,.32);
  const mug=grp();bay.add(mug);mug.position.set(.23,-.102,.39);
  set(mug,cyl(.097,.188,18),enamel(0x0a5068),0,0,0);
  set(mug,new T.TorusGeometry(.094,.011,6,22).rotateX(TAU/4),light(0xedf2dc),0,.092,0);
  set(mug,new T.TorusGeometry(.057,.018,6,18),enamel(0x205a65),.089,0,0);
  const lamp=grp();bay.add(lamp);lamp.position.set(-.557,.04,.281);
  set(lamp,cyl(.075,.19,12).rotateX(Math.PI/2),iron,0,0,0);
  const glow=set(lamp,new T.SphereGeometry(.086,12,8),light(0xfff3b0),0,0,.107);
  const beam=set(lamp,new T.ConeGeometry(.43,1,18,1,true).rotateX(-TAU/4).translate(0,0,.5),
    new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
      uniforms:{power:{value:1}},
      vertexShader:'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying float h;uniform float power;void main(){gl_FragColor=vec4(1.,.78,.33,power*.34*h*h);}' }),0,0,.12);
  const halo=set(bay,new T.PlaneGeometry(1.28,1.28),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{power:{value:1}},
    vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float power;void main(){float r=length(v);gl_FragColor=vec4(1.,.88,.42,power*(1.-smoothstep(.01,.50,r))/(1.+r*18.));}'
  }),-.557,.04,.48);
  const fan=grp();root.add(fan);
  const lights=[];
  for(const side of [-1,1]){
    const m=light(0x6affc1);
    lights.push(set(fan,box(.82,.094,.045,.012),m,side*2.65,-.032,.85));
    for(let k=0;k<3;k++)set(fan,box(.063,.071,.048,.005),iron,side*2.65+(k-1)*.23,-.03,.88);
  }
  return {root,lamp,glow,halo,beam,mug,lights};
}

export function animateRoom(r,g){
  const {root,lamp,glow,halo,beam,mug,lights}=r.room,s=g.sim,t=g.now,slab=g.body.props.slab;
  root.visible=g.state!=='menu';
  root.position.copy(slab.position);
  root.quaternion.copy(slab.quaternion);
  mug.position.x=.23+r.slide;
  mug.rotation.z=-s.tilt*.16;
  const win=g.state==='win',failed=g.state==='lost',since=t-r.won;
  const pulse=win?Number(since>.93&&since<1.28||since>1.67&&since<2.03):failed?0:.65+.35*Math.sin(t*9);
  lamp.position.y=.06+(win?0:Math.sin(t*5.3)*.09);
  lamp.rotation.set(win?.17:.68+.31*Math.sin(t*4.7),win?.25:.25+.66*Math.cos(t*4.15),0);
  glow.material.color.setHex(pulse>.08?0xfffac7:0x31362f);
  halo.position.y=lamp.position.y;
  halo.material.uniforms.power.value=2.76*pulse;
  beam.material.uniforms.power.value=pulse;
  beam.scale.z=win?1.24:2.4;
  lights.forEach((o,i)=>{
    const low=i===0?s.tilt<-.12:s.tilt>.12;
    const need=s.sick[i]||low;
    o.material.color.setHex(low?0xff5226:need?0xeab228:0x68f5be);
    o.scale.x=low?.65+.35*Math.sin(t*9):1;
  });
}
export function answerShot(g,r){
  const k=sm(.1,2.6,g.now-r.won);
  return g.fit({l:g.w*.10,r:g.w*.90,t:g.h*.09,b:g.h*.82},V(-5.54,4.57,1.93),2.47-.38*k,1.33-.22*k,V(.18,.035,1));
}
