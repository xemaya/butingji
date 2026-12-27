// 领航灯的最后一个镜头。三艘船、灯塔、礁石与尾流使用同一套世界坐标。
// 摄影机、船的起伏和水面都由结算时钟驱动，渲染卡顿不会让编队分离。
import {THREE as T,V,TAU,cyl,grp,mesh,mg,at,sm,lerp,clamp} from '../kit.js';
import {makeLens} from '../engine-grade.js';

export const RUN_IN=7.3;
const dark=0x17242b, steel=0x445362, ivory=0xe1d9c7, copper=0xb57439;
const sides=[-1,1];
let image, panels, shale;
const waiting=new Set(),glazing=new Set();
export function dawn(){
  if(!image){
    image=new T.TextureLoader().load('assets/clock/afterglow.webp',()=>{
      for(const view of waiting)view.needsUpdate=true;
      waiting.clear();
    });
    image.anisotropy=2;
    panels=new T.TextureLoader().load('assets/clock/wheelhouse.webp',()=>{
      for(const view of glazing)view.needsUpdate=true;
      glazing.clear();
    });
    shale=new T.TextureLoader().load('assets/tbm/shale.webp');
    shale.wrapS=shale.wrapT=T.MirroredRepeatWrapping;
    panels.anisotropy=shale.anisotropy=2;
  }
  return image;
}
export function bridgeView(){
  const dawnSky=dawn(),view=dawnSky.clone();
  if(!dawnSky.image)waiting.add(view);
  return view;
}
const panel=(w,h,d)=>new T.BoxGeometry(w,h,d);
function strut(start,end,r,n=6){
  const p=V(...start),v=V(...end).sub(p);
  const geo=cyl(r,v.length(),n);
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
  return geo.translate(...p.lerp(V(...end),.5).toArray());
}
function deckMaterial(){
  dawn();
  const m=new T.MeshPhongMaterial({vertexColors:true,shininess:27,specular:0x3d4753,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
    s.uniforms.finishMap={value:panels};
    s.uniforms.exposed={value:shale};
    s.vertexShader='varying vec3 steel;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsteel=position;');
    s.fragmentShader='uniform sampler2D finishMap;uniform sampler2D exposed;varying vec3 steel;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=vec2(steel.z*.53+steel.x*.48,steel.y*.64+.027*steel.z);
      vec3 albedo=diffuseColor.rgb;
      float rust=exp(-11.*abs(steel.y-.16));
      vec2 patchUV=.015+.465*fract(q);
      vec3 paint=texture2D(finishMap,patchUV+vec2(.0,.5)).rgb;
      vec3 cream=texture2D(finishMap,patchUV+vec2(.50,.5)).rgb;
      float wall=smoothstep(.28,.5,albedo.g);
      float surface=mix((paint.g+.053)*3.27,.12+1.01*cream.g,wall);
      float salt=clamp(max(0.,paint.r-1.18*paint.g),0.,1.);
      float waterline=.68+.32*smoothstep(.04,.82,steel.y);
      float awning=1.-.24*exp(-17.*abs(steel.y-1.99))-.19*exp(-20.*abs(steel.y-2.81));
      float porthole=1.-.18*exp(-19.*abs(steel.y-1.62));
      diffuseColor.rgb=(albedo*clamp(surface,.22,1.56)*waterline+vec3(.11,.036,.008)*salt)*awning*porthole*(1.-.5*rust);
      if(albedo.b>albedo.r&&albedo.g<.08&&abs(steel.x)+abs(steel.z)>5.43&&steel.y<3.36){
        vec3 rock=texture2D(exposed,vec2(steel.x+steel.z*.53,steel.y-.17*steel.z)*.211).rgb;
        diffuseColor.rgb=vec3(.012,.019,.026)*(.3+3.51*rock);
      }
    `).replace('#include <opaque_fragment>',`
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=vec3(.058,.051,.043)*pow(max(0.,rim),3.);
      if(steel.y<3.36 && abs(steel.z)+abs(steel.x)>5.43)
        outgoingLight*=mix(.4,1.,smoothstep(.03,1.93,steel.y));
      #include <opaque_fragment>
    `);
  };
  return m;
}
// 金属架、窗灯、钢缆按材质合批。每艘船两次绘制，包括栏杆和天线。
class Yard {
  constructor(materials){this.mat=materials;this.set=materials.map(()=>[]);}
  add(c,g,x=0,y=0,z=0,lit=0,rx=0,ry=0,rz=0){
    this.set[lit].push([new T.Color(c),at(g,x,y,z,rx,ry,rz)]);
  }
  glass(x,y,z,width,height,side,pane){
    const plane=new T.PlaneGeometry(width,height);
    const uv=plane.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setXY(i,.009+(pane+uv.getX(i)*.94)*.124,.124+uv.getY(i)*.302);
    this.add(0xffffff,plane,x,y,z,2,0,side*Math.PI/2);
  }
  rail(c,a,b,r,n){this.add(c,strut(a,b,r,n));}
  box(c,x,y,z,w,h,d,lit=0){this.add(c,panel(w,h,d),x,y,z,lit);}
  finish(){
    const o=grp();
    this.set.forEach((rows,index)=>{
      if(!rows.length)return;
      const geo=mg(rows.map(r=>r[1]));
      const colors=new Float32Array(geo.attributes.position.count*3);
      let i=0;
      for(const [color,g] of rows){
        const n=g.index?g.index.count:g.attributes.position.count;
        for(let j=0;j<n;j++)color.toArray(colors,3*i++);
        g.dispose();
      }
      geo.setAttribute('color',new T.BufferAttribute(colors,3));
      o.add(mesh(geo,this.mat[index],false));
    });
    return o;
  }
}
function glow(o,pos,width,height,tint){
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{col:{value:new T.Color(tint)},power:{value:1}},
    vertexShader:`varying vec2 v;
      void main(){v=uv*2.-1.;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(center+vec4(position.xy,0.,0.));}`,
    fragmentShader:`varying vec2 v; uniform vec3 col; uniform float power;
      void main(){float r=length(v);
      float k=.82*exp(-5.9*r)+.29*exp(-1.54*abs(v.x)-48.*abs(v.y));
      gl_FragColor=vec4(col,k*power*(1.-smoothstep(.68,1.,r)));}`
  });
  const x=mesh(new T.PlaneGeometry(width,height),m,false);
  x.position.set(...pos);x.renderOrder=2;o.add(x);
  return m.uniforms.power;
}
// 以水线截面放样。纵轴 -Z 是船头，下面压舱，舷缘外张，艏柱略向前伸。
const hull=[
  [-5.16,.022,1.75],[-4.96,.426,1.62],[-4.58,.818,1.462],[-3.76,1.211,1.274],
  [-2.72,1.404,1.123],[-1.62,1.49,1.06],[2.52,1.486,1.02],[3.551,1.399,1.04],
  [4.2,1.245,1.08],[4.43,1.096,1.12]
];
function shell(a,paint){
  const rows=[[-.88,.38],[-.03,.863],[.19,.92],[.77,1.0],[.85,1.0],[1,1.015]];
  const tint=[0x7a3024,0x90362b,paint,0xe9d6b0,paint];
  // 每条侧板按三角形缝合，艉部与甲板封闭。铜合金护舷条顺着线型弯曲。
  const point=(i,j,d)=>{
    const [z,x,y]=hull[i],[h,w]=rows[j];
    return [x*w*d,h*y,z+(i<3?(1.-h)*(3-i)*.15:0)];
  };
  const patches=new Map();
  function join(c,a,b,x,y){
    const p=patches.get(c)||[];
    p.push(...a,...b,...x,...a,...x,...y);patches.set(c,p);
  }
  for(let j=1;j<rows.length;j++){
    for(const d of sides){
      for(let i=1;i<hull.length;i++)
        join(tint[j-1],point(i-1,j-1,d),point(i,j-1,d),point(i,j,d),point(i-1,j,d));
    }
    const last=hull.length-1;
    join(tint[j-1],point(last,j-1,-1),point(last,j-1,1),point(last,j,1),point(last,j,-1));
  }
  for(let i=1;i<hull.length;i++){
    join(0x554d46,point(i-1,5,-1),point(i-1,5,1),point(i,5,1),point(i,5,-1));
    for(const d of sides){
      const p=point(i-1,5,d),q=point(i,5,d);
      a.rail(dark,p,q,.064,8);
      for(let j=0;j<3;j++){
        const k=j/3,v=[lerp(p[0],q[0],k),lerp(p[1],q[1],k),lerp(p[2],q[2],k)];
        const top=[v[0],v[1]+.485,v[2]];
        a.rail(ivory,v,top,.017,5);
      }
      for(const h of [.19,.49])a.rail(ivory,[p[0],p[1]+h,p[2]],[q[0],q[1]+h,q[2]],.018,5);
    }
  }
  for(const [c,p] of patches){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(p.length/3*2),2));
    g.computeVertexNormals();a.add(c,g);
  }
}
function launch(mat,i){
  const y=new Yard(mat),paint=[0x185157,0x9d3834,0x2a4155][i];
  shell(y,paint);
  const mast=i===1?.23:-.14;
  y.box(0x161e24,0,1.14,-.215,2.74,.22,5.23);
  y.box(ivory,0,1.65,-.2,2.44,.97,4.57);
  y.box(paint,0,2.137,-.22,2.59,.116,4.83);
  y.box(0xfff0c9,0,2.489,-1.02,2.288,.75,2.64);
  y.box(dark,0,2.928,-1.01,2.594,.127,2.981);
  y.box(ivory,0,3.004,-1.01,2.557,.062,2.943);
  // 舵室挡风玻璃、橡胶窗框、信号灯和救生圈。
  for(const d of sides){
    for(let j=0;j<4;j++){
      y.box(dark,d*1.152,2.589,-2+j*.604,.048,.441,.549);
      y.glass(d*1.182,2.589,-2+j*.604,.49,.382,d,(2+j+i)%4);
    }
    for(let j=0;j<6;j++){
      y.box(dark,d*1.225,1.791,-2.04+j*.689,.044,.349,.472);
      y.glass(d*1.257,1.787,-2.04+j*.689,.403,.306,d,(j+i)%4);
    }
    for(const z of [-1.89,.26,1.64]){
      y.add(0x14222b,new T.TorusGeometry(.244,.082,7,21).rotateY(TAU*.25),d*1.529,.722,z);
      y.rail(dark,[d*1.514,1.274,z],[d*1.536,.91,z],.026);
    }
    y.add(0xfc5424,new T.TorusGeometry(.226,.068,8,24).rotateY(TAU*.25),d*1.27,1.47,.002);
    y.add(0xe8e2c9,cyl(.087,.155,8),d*1.27,1.67,0);
    y.add(d>0?0x80ffcd:0xff3f26,cyl(.072,.102,10),1.214*d,3.101,-1.442,1);
    // 后舱的绞盘和艇架，红色滑轮与钢索。
    y.box(0x804124,.46*d,1.411,3.44,.076,.712,.66);
    y.rail(0xacb4b2,[.94*d,1.05,2.88],[.94*d,3.35,3.804],.043);
    y.rail(steel,[.94*d,3.35,3.804],[.94*d,1.05,4.166],.043);
    y.rail(dark,[.94*d,3.35,3.804],[0,4.862,mast-.44],.011);
    y.rail(dark,[.91*d,2.868,-2.31],[0,4.572,mast-.44],.012);
  }
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.535;
    y.box(dark,x,2.56,-2.353,.494,.479,.086);
    y.glass(x,2.56,-2.409,.429,.413,2,(j+1)%4);
  }
  y.add(steel,cyl(.231,.998,16).rotateZ(TAU*.25),0,1.45,3.44);
  y.box(0xaaa185,0,3.334,3.802,2.34,.089,.079);
  y.box(paint,0,3.326,3.80,1.92,.147,.185);
  y.add(0x232628,cyl(.269,1.414,22),0,2.83,.925);
  y.add(0xd66b35,cyl(.278,.41,22),0,3.283,.925);
  y.add(0x141c21,cyl(.311,.125,22),0,3.575,.925);
  y.add(0x1d2d35,cyl(.059,2.553,12),0,4.217,mast-.44);
  y.box(steel,0,4.176,mast-.44,2.077,.067,.11);
  y.add(ivory,cyl(.214,.14,12),0,3.665,mast-.44);
  y.add(0xffefb7,cyl(.063,.18,10),0,5.463,mast-.44,1);
  y.add(0xf5e8c8,cyl(.272,.156,19).rotateX(TAU/4),0,3.208,-1.922);
  y.add(0xffefbb,cyl(.178,.123,16).rotateX(TAU/4),0,3.208,-2.018,1);
  // 艉部起重臂、前甲板的缆桩、舷梯与舵室防雨檐。
  y.box(steel,0,2.84,-1.026,2.705,.058,3.076);
  y.box(dark,0,1.249,-3.38,1.73,.165,.88);
  for(const d of sides){
    for(let j=0;j<6;j++)y.box(ivory,d*1.236,1.213+j*.255,-2.259,.116,.034,.31);
    for(const z of [-3.82,-3.22]){
      y.add(dark,cyl(.075,.296,11),d*.553,1.469,z);
      y.add(steel,cyl(.116,.053,11),d*.553,1.61,z);
    }
    y.rail(dark,[1.055*d,1.079,-2.119],[1.061*d,2.061,-2.632],.046);
    y.rail(steel,[1.061*d,2.061,-2.632],[1.026*d,2.891,-2.367],.028);
    y.rail(steel,[1.392*d,1.41,-2.756],[1.443*d,1.69,-1.965],.022);
    y.box(0x9c3c1b,d*1.346,1.351,.908,.093,.359,.285);
    y.add(steel,cyl(.086,.206,14),d*1.345,1.567,.91);
    y.box(dark,1.25*d,2.049,1.079,.17,.087,.731);
    y.box(0x455362,1.23*d,1.576,-1.39,.16,.713,.373);
    y.box(0x78949a,1.326*d,1.74,-1.39,.012,.179,.212);
    y.box(0x191d1e,1.275*d,1.528,.85,.103,.735,.081);
  }
  if(i===0){
    y.rail(0xcaa244,[.68,1.115,2.45],[.642,3.22,2.95],.071);
    y.rail(0xcaa244,[.642,3.22,2.95],[.417,4.01,5.365],.092);
    y.rail(steel,[.417,4.01,5.365],[.417,2.313,5.365],.017);
    y.add(steel,new T.TorusGeometry(.127,.044,6,13).rotateY(TAU*.25),.417,2.19,5.365);
    y.add(dark,cyl(.112,.932,14),-.786,3.511,-1.36);
    y.add(ivory,cyl(.371,.124,21),-.786,3.984,-1.36);
    y.rail(copper,[0,4.532,-.58],[0,4.893,-1.387],.074);
    y.rail(steel,[0,4.902,-1.387],[0,1.502,-4.191],.009);
    for(let j=0;j<4;j++)y.rail(copper,[.95,3.04,-.4-.25*j],[.95,3.38,-.4-.25*j],.039);
  }else if(i===1){
    for(const d of sides){
      y.add(0xd68536,new T.SphereGeometry(1,18,11).scale(.36,.29,1.38),.692*d,2.056,2.341);
      y.rail(ivory,[.96*d,1.531,3.015],[.92*d,2.639,3.21],.041);
    }
  }else{
    y.box(0x5f6458,0,1.83,3.,2.31,1.602,1.88);
    y.box(dark,0,2.64,3.,2.476,.149,1.956);
    y.add(steel,cyl(.089,3.087,12),0,3.573,2.68);
  }
  const boat=y.finish();
  glow(boat,[0,3.21,-2.186],2.42,1.62,0xffb969).value=1.45;
  glow(boat,[0,5.491,mast-.44],1.18,.72,0xffbc67);
  return boat;
}

const towerAt=[16.9,0,-21.6];
function cape(mat,scene){
  const a=new Yard(mat);
  let seed=821;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function outcrop(x,y,z,w,h,d,n){
    // 对断面做分形位移，阴影面和朝阳面共用一块岩体。
    const stone=new T.IcosahedronGeometry(1,n+2);
    const q=stone.getAttribute('position');
    for(let i=0;i<q.count;i++){
      const px=q.getX(i),py=q.getY(i),pz=q.getZ(i);
      const k=.89+.137*Math.sin(px*3.791+py*7.35)*Math.cos(pz*6.4)+.112*Math.sin(px*5.433-pz*8.121);
      q.setXYZ(i,w*(px+.24*py)*k,h*py*k,d*pz*k);
    }
    stone.computeVertexNormals();
    const uv=stone.getAttribute('uv'),phase=random();
    const normal=stone.getAttribute('normal');
    for(let j=0;j<q.count;j++){
      const nx=q.getX(j),ny=q.getY(j),nz=q.getZ(j);
      const soft=V(nx/w,ny/h,nz/d).normalize().multiplyScalar(.58)
        .addScaledVector(V(normal.getX(j),normal.getY(j),normal.getZ(j)),.42).normalize();
      normal.setXYZ(j,...soft.toArray());
      uv.setXY(j,nx*.29+nz*.25+phase,ny*.38+nz*.15+phase);
    }
    a.add(0xffffff,stone,x,y,z,3);
  }
  for(let i=0;i<95;i++){
    const x=random()*25-5.2;
    outcrop(x,.12+random()*.46,-4.23+random()*7.21,1.18+random()*1.57,.63+random()*1.67,1.134+random()*.97,1);
  }
  outcrop(1,.16,0,6.14,3.08,4.334,2);
  for(let i=0;i<20;i++)outcrop(random()*10-7.1,0,1+random()*3.49,.343+random()*1.2,.38+random()*.94,.88+random()*.7,1);
  const base=(c,q,y,t,hi=q,lit=0)=>a.add(c,cyl(q,t,40,hi),0,y,0,lit);
  base(steel,2.25,2.22,2.63);base(0xab9883,2.35,3.575,.19);
  base(0x6d5a46,1.631,4.08,.85,1.556);
  base(ivory,1.54,5.741,2.676,1.346);
  base(0xb0391d,1.346,8.04,1.928,1.212);
  base(ivory,1.212,9.981,1.993,1.091);
  base(steel,1.17,11.05,.239,1.302);base(dark,1.69,11.23,.162);
  for(let j=0;j<3;j++){
    const ang=.21+j*.95,r=1.53-j*.19;
    a.add(dark,panel(.38,.741,.205),r*Math.sin(ang),5.29+j*2.08,r*Math.cos(ang),0,0,ang);
    a.add(0xf5ad53,panel(.219,.437,.221),r*Math.sin(ang),5.29+j*2.08,r*Math.cos(ang),1,0,ang);
  }
  const radial=(r,y,j,n=20)=>[r*Math.sin(TAU*j/n),y,r*Math.cos(TAU*j/n)];
  for(let i=0;i<20;i++){
    a.rail(dark,radial(1.589,11.29,i),radial(1.589,12.135,i),.031);
    for(const h of [11.749,12.133])a.rail(dark,radial(1.589,h,i),radial(1.589,h,i+1),.029);
    if(i%2===0){
      a.rail(dark,radial(.993,11.621,i),radial(.993,13.397,i),.058);
      a.rail(steel,radial(.958,10.575,i),radial(1.566,11.159,i),.075);
    }
  }
  base(0x7c3528,1.13,11.655,.81,1.047);base(0xfac069,.766,12.606,1.116,.766,1);
  base(steel,1.147,13.272,.17);base(0xa9341e,1.236,13.69,.692,.33);
  base(dark,.075,14.59,1.267);
  for(let j=0;j<3;j++){
    const x=4.7+j*3.87;
    const dH=[0,.42,.05][j];
    a.box(steel,x,1.23,-.51,3.54,1.697,3.115);
    a.box(j%2?0x7b6551:0xc8b8a2,x,2.41+dH,-.51,3.39,2.22+dH,2.96);
    a.box(0x543128,x+1.12,3.687,-.34,.413,1.62,.531);
    for(const d of sides){
      a.add(0x5f3328,panel(3.98,.18,1.987),x,3.876+dH*1.5,-.51+d*.858,0,d*.46);
      for(let i=0;i<2;i++)a.box(0xf4ab54,x+1.126*d,2.691+i*.38,.993,.51,.256,.083,1);
    }
  }
  const o=a.finish();o.position.set(...towerAt);o.scale.set(1,.835,1);scene.add(o);
  const optic=glow(o,[0,12.64,1.12],12,11,0xffad5c);
  const sweep=glow(o,[0,12.6,1.134],29,2.41,0xffd48b);
  // 窄光束随真实塔灯方向扫过水雾。双闪后空一拍。
  const cone=mesh(new T.ConeGeometry(2.16,36,22,1,true).rotateX(-Math.PI*.5).translate(0,0,18),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
    uniforms:{level:{value:1}},
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;uniform float level;void main(){gl_FragColor=vec4(1.,.83,.55,level*(.014+.088*q.y)*smoothstep(0.,.4,q.y));}'
  }),false);
  o.add(cone);cone.position.y=12.6;cone.rotation.order='YXZ';cone.rotation.x=.226;
  return t=>{
    const phase=(t+.57)%2.4;
    const flash=Math.exp(-Math.pow((phase-.81)*9,2))+Math.exp(-Math.pow((phase-1.49)*9,2));
    optic.value=.81+.66*flash;sweep.value=.34+flash*.62;
    cone.rotation.y=-1.47+t*.179;
    cone.material.uniforms.level.value=.21+flash*.79;
    return flash;
  };
}
function seascape(scene,u){
  const sky=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,side:T.BackSide,uniforms:{sky:{value:dawn()}},
    vertexShader:`varying vec3 ray;
    void main(){ray=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`varying vec3 ray;uniform sampler2D sky;
    void main(){
      vec3 d=normalize(ray);
      float x=.656+(atan(d.x,-d.z)-.521)*.465,y=.225+asin(d.y)*1.52;
      vec3 c=texture2D(sky,vec2(clamp(x,.0,1.),clamp(y,.006,.997))).rgb;
      c=mix(c,vec3(.358,.428,.47),1.-smoothstep(.032,.206,y));
      gl_FragColor=vec4(c,1.);
    }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-50;scene.add(sky);
  const material=new T.ShaderMaterial({
    transparent:true,uniforms:u,
    vertexShader:`uniform float t;varying vec3 world;
    void main(){
     world=position;
     world.y=.068*sin(.62*world.x+.96*world.z+1.7*t)+.071*sin(.29*world.z-.35*world.x+1.04*t);
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader:`
      uniform float t,blink;
      uniform vec3 boats[3];
      uniform sampler2D reflected;
      uniform vec2 dim;
      varying vec3 world;
      float h(vec2 p){
       vec3 q=fract(vec3(p.xyx)*vec3(.125,.236,.191));q+=dot(q,q.zxy+19.63);
       return fract((q.y+q.z)*q.x);
      }
      float n(vec2 p) {
       vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);
      }
      float chop(vec2 p){
       float a=n(p);p=mat2(1.97,-.97,.97,1.97)*p;
       a+=.54*n(p+vec2(.7*t,0.));p=mat2(.69,.58,-.58,.69)*p*2.53;
       return (a+.255*n(p))*.556;
      }
      void main(){
        vec2 p=world.xz;
        vec3 dir=normalize(world-cameraPosition);
        float far=length(cameraPosition-world);
        float grit=chop(p*vec2(1.5,5.)+t*vec2(-.81,.531));
        float wind=chop(p*vec2(.63,2.42)+vec2(-.57*t,.28*t));
        float crest=chop(p*vec2(5.,16.)-vec2(t*1.26,.32*t));
        float noise=grit*.51+wind*.3+crest*.19;
        float amplitude=.022+.021*min(far*.018,1.);
        vec2 uv=gl_FragCoord.xy/dim;
        vec2 wave=vec2((wind-.5)*.66+.21*(crest-.5),2.76*(noise-.5)+world.y);
        vec2 at=vec2(1.-uv.x,uv.y)+wave*amplitude*1.75;
        at=clamp(at,.003,.997);
        vec2 blur=vec2(.0012,.0032);
        vec3 reflectColor=texture2D(reflected,at).rgb*.5;
        reflectColor+=.125*(texture2D(reflected,at+blur).rgb+texture2D(reflected,at-blur).rgb+
         texture2D(reflected,at+vec2(blur.x,-blur.y)).rgb+texture2D(reflected,at+vec2(-blur.x,blur.y)).rgb);
        vec3 c=mix(vec3(.014,.073,.113),vec3(.303,.429,.474),noise*noise*2.);
        c*=.71+.53*crest;
        float sheen=1.-smoothstep(.02,.45,-dir.y);
        c=mix(c,reflectColor,.27+.403*sheen);
        float sun=abs(atan(dir.x,-dir.z)-.521+.188*(wind-.5));
        vec3 gold=vec3(1.,.573,.225);
        c+=gold*(.23+.49*sheen)*exp(-sun*7.)*(.31+2.5*pow(max(0.,noise),4.));
        float reflectedSun=exp(-sun*39.)*smoothstep(.501,.645,noise);
        c+=vec3(1.,.763,.477)*2.41*reflectedSun;
        float foam=0.;
        for(int i=0;i<3;i++){
          vec2 a=(p-boats[i].xz)/boats[i].y;
          vec2 q=mat2(.971,-.239,.239,.971)*a;
          float side=abs(q.y);
          float hull=smoothstep(-5.6,-2.05,q.x)*(1.-smoothstep(2.67,5.14,q.x));
          c*=1.-.608*hull*(1.-smoothstep(.75,2.21,side));
          float along=clamp(4.94-q.x,0.,32.);
          float rail=abs(side-(.24+.19*along+.38*wind));
          float bow=exp(-rail*rail*5.81)*(1.-smoothstep(4.56,5.37,q.x))*exp(-along*.087);
          float prop=exp(-side*side*.22)*exp(-abs(q.x+6.)*.139)*(1.-smoothstep(-4.74,-3.8,q.x));
          float ripples=.48+.69*abs(sin(4.9*rail-2.12*t));
          foam+=1.39*bow*mix(.25,1.58,grit)+1.25*prop*(crest+.25)*ripples;
          c+=gold*.19*exp(-side*.48)*hull*crest;
        }
        float surf=length((p-vec2(16.9,-21.6))*vec2(.73,1.16));
        foam+=.79*exp(-1.16*abs(surf-4.58-wind*1.3));
        c=mix(c,vec3(.784,.835,.825)*(.77+.49*crest),clamp(foam,0.,.99));
        float image=abs(dir.x-0.392+wave.x*.36);
        c+=gold*blink*exp(-image*38.)*sheen*crest*.97;
        c=mix(c,vec3(.382,.419,.475),smoothstep(63.,251.,far));
        float horizon=smoothstep(88.,190.,far);gl_FragColor=vec4(c,1.-horizon);
      }`
  });
  const floor=mesh(new T.PlaneGeometry(315,267,142,126).rotateX(-Math.PI*.5).translate(0,0,-102),material,false);
  floor.renderOrder=-10;scene.add(floor);
  return floor;
}

// 深潜器破水时的记者船与救援船。与引航船共享放样及材质程序，场景释放时只回收自己的几何与材质。
export function surveyVessel(index){
  const skin=deckMaterial(),glass=panels.clone();
  if(!panels.image){
    const map=glass;
    // 纹理源共享，缩图上传状态不共享。首访仍在下载时由加载器唤醒。
    glazing.add(map);
    map.addEventListener('dispose',()=>glazing.delete(map));
  }
  const cabin=new T.MeshBasicMaterial({map:glass,color:0x9b8b7d,side:T.DoubleSide,toneMapped:false});
  const boat=launch([skin,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),cabin],index);
  boat.scale.setScalar(.449);boat.rotation.y=-1.32;
  return boat;
}
export function makeHarbour(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,2,.185,500);
  const mat=[deckMaterial(),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),new T.MeshBasicMaterial({map:panels,color:0xc8a677,side:T.DoubleSide,toneMapped:false})];
  const stone=new T.MeshPhongMaterial({map:shale,color:0x59646b,bumpMap:shale,bumpScale:.13,shininess:6,side:T.DoubleSide,specular:0x18161b});
  mat.push(stone);
  const u={
    t:{value:0},blink:{value:0},dim:{value:new T.Vector2()},reflected:{value:null},
    boats:{value:[V(),V(),V()]}
  };
  const base=seascape(scene,u), light=cape(mat,scene);
  const key=new T.DirectionalLight(0xffba71,3.47),fill=new T.DirectionalLight(0x9fc6ee,1.267);
  key.position.set(16,6,-19);fill.position.set(-1,4,5);
  scene.fog=new T.FogExp2(0xb2a497,.0094);
  scene.add(key,fill,new T.HemisphereLight(0xb8ccdc,0x665849,1.61));
  const boats=[0,1,2].map(i=>launch(mat,i));scene.add(...boats);
  const lens=makeLens(scene,cam,{floor:base,uniforms:u});
  function render(r,w,h,age){
    const t=clamp(age,0,RUN_IN), k=sm(0,RUN_IN,t), depart=t/RUN_IN;
    u.t.value=t;u.blink.value=light(t);
    for(const [i,boat] of boats.entries()){
      const x=-1.68-i*10.15+t*1.878;
      const z=2.9-i*7.78+t*.463;
      const roll=t*1.683+i*4.73;
      const height=.068*Math.sin(.62*x+.96*z+1.7*t)+.071*Math.sin(.29*z-.35*x+1.04*t);
      boat.scale.setScalar([1,.914,.881][i]);boat.position.set(x,height-.145,z);
      boat.rotation.set(.019*Math.cos(roll),-Math.PI/2-.241,.038*Math.sin(roll),'YXZ');
      u.boats.value[i].set(x,boat.scale.x,z);
    }
    cam.position.set(1.28+1.95*depart,3.79+k*3.1,19.42+k*6.45);
    cam.up.set(0,1,0);
    cam.lookAt(1.58+6.31*depart,2.56+.18*k,-1.95-k*2.73);
    cam.aspect=w/h;cam.fov=lerp(37.55,37.1,k)+6.5*sm(2.03,1.57,cam.aspect);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    lens.render(r,t);
  }
  function dispose(){
    const set=new Set(mat);
    scene.traverse(o=>{if(o.geometry)set.add(o.geometry);if(o.material)set.add(o.material);});
    set.forEach(o=>o.dispose());scene.clear();lens.dispose();
  }
  return {render,dispose};
}
