// 诱敌成功后切到驾驶舱视角。营地围绕救援帐篷和航道灯布置，只占原有结算镜头的时长。
import {convoy} from './e4-descent.js';
import {THREE as T,at,cyl,mg,mesh,tube,V,sm} from '../kit.js';
let horizon;
export function loadHorizon(){
  if(!horizon){
    horizon=new T.TextureLoader().load('assets/alpine/basin.webp');
    horizon.anisotropy=2;
  }
  return horizon;
}
function snowline(){
  const sky=new T.Mesh(new T.SphereGeometry(1,42,21),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{basin:{value:loadHorizon()}},
    vertexShader:`varying vec3 look;
      void main(){ look=position;vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=q.xyww; }`,
    fragmentShader:`varying vec3 look;uniform sampler2D basin;
      void main(){
        vec3 d=normalize(look);
        float az=atan(-d.x,-d.z);
        vec2 uv=vec2(.656+.322*sin(az*2.),.196+asin(clamp(d.y,-1.,1.))*2.24);
        vec3 peak=texture2D(basin,clamp(uv,.005,.995)).rgb;
        float haze=1.-smoothstep(.005,.14,d.y);
        peak=mix(peak,vec3(.081,.183,.341),smoothstep(.9,1.38,uv.y));
        gl_FragColor=vec4(mix(peak*vec3(.91,1.,1.13),vec3(.29,.383,.51),haze),1.);
      }`
  }));
  sky.renderOrder=-20;sky.frustumCulled=false;return sky;
}
import {makeLens} from '../engine-grade.js';

const vertex=`
varying vec3 v;
void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`;
const fragment=`
varying vec3 v;
uniform sampler2D reflected;
uniform vec2 dim;
uniform float lights;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43191.321);}
float n(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
}
void main(){
  vec2 p=v.xz,uv=gl_FragCoord.xy/dim;
  float x=abs(p.x),z=p.y;
  float grains=n(p*15.86),paving=n(p*1.48),ice=n(p*vec2(3.01,.21));
  vec3 reflection=texture2D(reflected,vec2(1.-uv.x,uv.y)+vec2((paving-.5)*.015,(ice-.5)*.075)).rgb;
  float stripe=1.-smoothstep(.032,.075,abs(x-6.98));
  float line=(1.-smoothstep(.095,.118,x))*step(6.,mod(z,10.));
  float landing=step(.26,fract(x*.98))*step(.51,x)*step(x,5.76)*step(6.,z)*step(z,9.5);
  vec3 road=mix(vec3(.089,.122,.182),reflection,.14+.37*ice*ice)+grains*.036;
  road+=vec3(.64,.648,.599)*(stripe+line+landing)*(.52+.46*paving);
  vec3 snow=vec3(.47,.54,.63)*(.84+.18*paving+.065*grains);
  vec3 c=mix(road,snow,smoothstep(7.09,7.86,x+(paving-.5)*.34));
  float blink=smoothstep(-.22,.12,lights+z*.0142);
  c+=vec3(.56,.264,.084)*blink*exp(-.88*length(vec2(x-7.91,abs(mod(z+4.,8.)-4.)*.71)));
  float d=length(v-cameraPosition);
  gl_FragColor=vec4(mix(c,vec3(.246,.319,.391),smoothstep(38.,195.,d)),1.);
}`;

export function camp(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,2,.12,530);
  const u={px:{value:1},time:{value:0},lights:{value:0},
    reflected:{value:null},dim:{value:new T.Vector2(1,1)}};
  scene.add(snowline());
  const floor=mesh(new T.PlaneGeometry(394,278).rotateX(-Math.PI*.5).translate(0,0,-60),
    new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment}),false);
  scene.add(floor);
  const pieces=new Map(),signals=[];
  const crimson=0xb1361a,snow=0xcadddd,steel=0x172b3c;
  function add(color,geo){
    if(!pieces.has(color))pieces.set(color,[]);
    pieces.get(color).push(geo);
  }
  const block=(c,x,y,z,w,h,d,a=0)=>add(c,at(new T.BoxGeometry(w,h,d),x,y,z,0,0,a));
  scene.fog=new T.FogExp2(0x8596af,.014);
  const sun=new T.DirectionalLight(0xffd09e,1.87);sun.position.set(-7,4,-4);
  scene.add(sun,new T.HemisphereLight(0xbed9ff,0x424865,1.32));
  for(const d of [-1,1]){
    // 两列便携式跑道灯依次接通，先露出近处两盏，再向远方延伸。
    for(let j=0;j<21;j++){
      const x=d*7.91,z=8-j*8;
      add(steel,at(cyl(.27,.124,12),x,.074,z));
      add(steel,at(cyl(.079,.434,8),x,.288,z));
      add(crimson,at(cyl(.119,.234,10),x,.44,z));
      signals.push([x,.573,z,.39+j*.079]);
    }
    // 拱形充气医疗帐。分片加筋，门前放器材，候机方向一侧接入发电箱。
    for(let i=0;i<4;i++){
      const x=d*(14+((i+d)*5%3)),z=-4-i*11-d*2.3;
      const fabric=i===1?0x326177:0xe3651a;
      const ring=(r,y)=>Array.from({length:15},(_,j)=>[x+Math.cos(j*Math.PI/14)*r,.51+Math.sin(j*Math.PI/14)*r,y]);
      const width=6.3;
      const skin=new T.CylinderGeometry(2.63,2.63,width,28,1,false,0,Math.PI);
      skin.rotateX(-Math.PI/2).rotateZ(Math.PI/2).translate(x,.51,z);
      add(fabric,skin);
      for(let j=0;j<6;j++)add(j%2?snow:steel,tube(ring(2.656,z-width/2+j*width/5),.056,26,6));
      block(fabric,x,.28,z,5.29,.56,width);
      block(steel,x,1.027,z+3.22,1.358,2.04,.079);
      block(0xffd079,x,1.018,z+3.28,1.166,1.91,.047);
      block(steel,x,1.02,z+3.317,.064,1.956,.024);
      for(const n of [-1,1]){
        for(let k=0;k<3;k++){
          block(steel,x+n*2.568,1.24,z-1.95+k*1.94,.063,.72,1.018);
          block(0xffd079,x+n*2.61,1.245,z-1.95+k*1.94,.029,.61,.921);
        }
        add(steel,tube([[x+n*1.9,2.38,z+2],[x+n*3.68,.08,z+2.33]],.017,2,5));
      }
      block(snow,x+1.45,1.528,z+3.22,.87,.22,.078);
      block(snow,x+1.45,1.528,z+3.22,.22,.87,.078);
      block(steel,x-1.45,.525,z+3.61,1.02,1.057,.77);
      for(let j=0;j<6;j++)block(0x59626b,x-1.45,.32+.087*j,z+4.01,.74,.036,.053);
      for(let j=0;j<3;j++)signals.push([x-1.69+.151*j,.90,z+4.047,.82]);
    }
    // 两台装在三脚架上的移动引导灯。
    const x=d*9.76,z=4.94;
    for(let j=0;j<3;j++){
      const a=j*2.094;
      add(steel,tube([[x,.99,z],[x+.57*Math.cos(a),.03,z+.57*Math.sin(a)]],.045,2,6));
    }
    add(steel,at(cyl(.058,1.972,10),x,1.45,z));
    block(steel,x,2.53,z,1.012,.366,.25);
    for(const k of [-1,0,1])signals.push([x+.31*k,2.53,z+.158,.22+.047*k]);
    // 风向袋沿着进近方向摆动。
    const mast=d*11.86;
    add(steel,at(cyl(.048,5.2,8),mast,2.63,.84));
    for(let k=0;k<5;k++)add(k%2?snow:crimson,at(cyl(.288-.033*k,.56,16,.255-.033*k),mast,5.08-k*.078,.61-k*.52,-1.719));
    // 医疗箱分摞放在灯架后面。
    for(let j=0;j<3;j++){
      const x=d*(11.63+(j===2?-.76:.34)),z=5.1+d*.45,y=.397+(j===1?.794:0);
      block(crimson,x,y,z,1.054,.782,.862);
      block(steel,x,y+.291,z,1.091,.062,.915);
      for(const k of [-1,1])block(steel,x+k*.412,y,z,.038,.8,.903);
      block(snow,x,y,z+.443,.32,.076,.016);
      block(snow,x,y,z+.445,.076,.32,.017);
    }
  }
  for(const [c,geos] of pieces){
    scene.add(mesh(mg(geos),c===0xffd079?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c}),false));
    for(const g of geos)g.dispose();
  }
  const dots=new T.BufferGeometry();
  dots.setAttribute('position',new T.Float32BufferAttribute(signals.flatMap(q=>q.slice(0,3)),3));
  dots.setAttribute('start',new T.Float32BufferAttribute(signals.map(q=>q[3]),1));
  const beacons=new T.Points(dots,new T.ShaderMaterial({
    uniforms:{age:u.time,H:u.px},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float start;uniform float age,H;varying float k;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;gl_PointSize=clamp(H*1.92/-p.z,6.,94.);
        k=smoothstep(start,start+.13,age)*(.87+.13*cos(12.*age+start));
      }`,
    fragmentShader:`
      varying float k;void main(){float d=length(gl_PointCoord-.5);
        float a=exp(-d*9.)+1.-smoothstep(.056,.10,d);
        gl_FragColor=vec4(1.,.51+.44*exp(-d*20.),.16,k*a);
      }`
  }));
  scene.add(beacons);
  const traffic=convoy(scene);
  const lens=makeLens(scene,cam,{floor,uniforms:u}),target=V();
  const render=(r,G)=>{
    const t=G.state==='win'?G.finishTime:G.rule.drop?.timer||0,k=sm(.13,2.9,t);
    u.time.value=t;
    u.lights.value=(t-.71)*.88;
    u.px.value=r.domElement.height;
    cam.aspect=G.w/G.h;
    cam.position.set(1.38-2.37*k,5.98-3.23*k,31.5-16.7*k);
    cam.lookAt(target.set(-.1,.36,-12));
    traffic(G,cam);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    lens.render(r,t);
  };
  render.dispose=()=>{
    lens.dispose();const mats=new Set();
    scene.traverse(o=>{o.geometry?.dispose();if(o.material)mats.add(o.material);});
    for(const m of mats)m.dispose();
    scene.clear();
  };
  return render;
}
