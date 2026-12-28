// 同一架小邮机，入谷时看狂风把机头往上掀，出谷时从侧后方看尾翼掠过石梁。
import {THREE as T,V,clamp,sm,TAU} from './kit.js';
import {Cut,clean} from './engine-notice.js';
import {airframe} from './engine-runway.js';
import {makeLens} from './engine-grade.js';
import {A} from './engine-audio.js';

const field=`
float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1167,.0992));q+=dot(q,q.yzx+31.24);return fract((q.x+q.y)*q.z);}
float n(vec2 p){
  vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(a),hash(a+vec2(1.,0.)),u.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),u.x),u.y);
}`;
const vertex=`varying vec3 q;varying vec3 nor;
void main(){q=position;nor=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const rock=`varying vec3 q;varying vec3 nor;uniform float sun;
`+field+`
void main(){
  vec2 p=vec2(q.x+q.z*.84,q.y+.27*q.z);
  float slate=n(p*vec2(1.15,4.6))*.36+n(p*.53)*.29+n(p*13.)*.15+n(p*2.21)*.2;
  float seam=.5+.5*cos(19.*p.y+2.45*slate+q.z*.5);
  float glint=smoothstep(.67,.92,slate+.24*seam);
  vec3 c=mix(vec3(.075,.109,.112),vec3(.33,.34,.28),slate);
  float light=.44+.57*max(0.,dot(normalize(nor),normalize(vec3(.73,.56,.37))));
  c=c*(light+.14*sun)+glint*vec3(.045,.065,.064);
  float d=gl_FragCoord.z/gl_FragCoord.w;
  gl_FragColor=vec4(mix(c,vec3(.68,.775,.78),smoothstep(9.,69.,d)),1.);
}`;
function bank(d){
  const g=new T.PlaneGeometry(118,29,189,35),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const z=p.getX(i)-33,y=p.getY(i)+11;
    const dx=1.43*Math.sin(y*.87+z*.28)+.62*Math.sin(3*y+z*.93)+.28*Math.cos(z*5-y);
    p.setXYZ(i,d*((d===1?20.5:10.56)+dx+Math.sin(.43*z)*1.73+Math.max(0,y-6)*.38),y,z);
  }
  g.computeVertexNormals();return g;
}
function stone(){
  const g=new T.BoxGeometry(35,8,5.8,57,11,16),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),edge=Math.abs(x/11);
    const k=.22*Math.sin(x*1.7+z)+.16*Math.sin(y*7+x*4.22-z*.36)+.08*Math.sin(z*5.4+x);
    const arch=y+9.46+k-.78*edge**2.48*(1-y/4)+sm(6,13,x)*6;
    p.setXYZ(i,x,arch,z+.35*Math.sin(x*.49+y)+.39*k);
  }
  g.computeVertexNormals();return g;
}

function stream(scene){
  const uniforms={time:{value:0},reflected:{value:null},dim:{value:new T.Vector2()}};
  const water=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:`
  varying vec3 q;uniform float time;uniform vec2 dim;uniform sampler2D reflected;
  `+field+`
  void main(){
    vec2 uv=gl_FragCoord.xy/dim,p=vec2(q.x*1.36,(q.z-time*10.)*.75);
    float k=n(p*1.1),grain=n(p*vec2(2.7,6.9)+k*2.);
    float eddy=n(p*vec2(.45,.81)+grain*.36);
    float foam=smoothstep(.577,.79,.44*grain+.39*k+.30*eddy+.26*smoothstep(5.,10.,abs(q.x)));
    vec2 ripple=vec2(k-.49,grain-.5)*.063;
    vec3 c=texture2D(reflected,vec2(1.-uv.x,uv.y)+ripple).rgb;
    c=mix(vec3(.04,.23,.27)+eddy*vec3(.08,.17,.18),c,.29);
    c=mix(c,vec3(.90,.96,.94),foam*.80+.08*n(p*16.));
    float d=gl_FragCoord.z/gl_FragCoord.w;
    gl_FragColor=vec4(mix(c,vec3(.71,.78,.79),smoothstep(9.,57.,d)),1.);
  }`});
  const floor=new T.Mesh(new T.PlaneGeometry(38,138).rotateX(-TAU/4),water);
  floor.position.z=-32;scene.add(floor);return {floor,uniforms};
}
function build(exit,margin){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(exit?37:39,1,.1,175);
  scene.background=new T.Color(.67,.78,.83);
  const sun=new T.DirectionalLight(0xffe4b1,2.4),rim=new T.DirectionalLight(0xacdcff,2.7);
  sun.position.set(5,8,1);rim.position.set(-3,1,-7);
  scene.add(sun,rim,new T.HemisphereLight(0xe1edff,0x668386,1.61));
  const plane=airframe(scene),water=stream(scene);
  const uniforms={sun:{value:1}};
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:vertex,fragmentShader:rock});
  const arch=new T.Mesh(stone(),mat);
  const walls=[-1,1].map(d=>new T.Mesh(bank(d),mat));scene.add(arch,...walls);
  const lens=makeLens(scene,cam,water);
  return {
    render(renderer,w,h,t){
      const z=exit?-3.6+7.6*t:-15+7.25*t;
      arch.position.z=z;walls.forEach(m=>m.position.z=t*8);
      const shade=sm(-9,-2,z)*(1-sm(2,10,z));
      sun.intensity=2.83-2.48*shade;uniforms.sun.value=1-shade;
      const pitch=exit?-.078+.12*sm(1.1,2.25,t):.13*Math.sin(2.59*t+.3)-.071*sm(1.6,2.38,t);
      const alt=exit?1.61-clamp(margin/64)*.31+.33*sm(1.64,2.52,t):
        1.12+.70*sm(.08,.85,t)-.96*sm(.86,1.78,t)+.23*sm(2.12,3.2,t);
      plane({visible:true,x:0,alt,pitch,yaw:.013*Math.sin(3.5*t),roll:exit?-.048:.19*Math.sin(t*3.57+.3),compress:0,wheel:0,prop:36*t,spin:1,t,glow:.28},.6);
      water.uniforms.time.value=t;
      cam.aspect=w/h;
      const wide=Math.max(1,1.91/cam.aspect);
      if(exit){
        cam.position.set((8.62+1.89*t)*wide,2.47+.33*t,(4.22+.64*t)*wide);
        cam.lookAt(0,3.14,1.21-.46*t);
      }else{
        cam.position.set((4.48+2.27*t)*wide,4.14-.37*t,(12.58-.96*t)*wide);
        cam.lookAt(.05,2.49+.17*Math.cos(2*t),-.49);
      }
      cam.updateProjectionMatrix();cam.updateMatrixWorld();lens.render(renderer,t);
    },
    dispose(){lens.dispose();clean(scene,{});},
  };
}
export function passage(exit=false,margin=0){
  return new Cut({make:()=>build(exit,margin),dur:exit?2.32:3.75,cancel(){},
    lines:exit?[]:[[.16,'阿岚','压低点！这道缝，咱们钻得过！']],
    cues:exit?[[.32,()=>A.whoosh()],[1.71,()=>A.clink()]]:[[.71,()=>A.gust(true)],[1.82,()=>A.whoosh()]]});
}
