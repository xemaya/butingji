// 高速云墙、穿云后的云海与雨丝。所有位移按游戏内经过的距离推进。
import { THREE as T, clamp, sm } from '../kit.js';

const vert=`varying vec2 coord;
void main(){coord=uv;gl_Position=vec4(position.xy,.99999,1.);}`;
const frag=`varying vec2 coord;
uniform float dist, danger, flash, clear, tilt, film, sunX;
float hash(vec2 p){
  vec3 s=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  s+=dot(s,s.yzx+33.33);
  return fract((s.x+s.y)*s.z);
}
float n(vec2 v) {
  vec2 a=floor(v),f=fract(v);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+vec2(1.)),f.x),f.y);
}
float cloud(vec2 p){
  mat2 o=mat2(1.51,-1.35,1.35,1.51);
  return n(p)*.54+n(o*p)*.29+n(o*o*p)*.12+n(o*o*o*p)*.05;
}
void main(){
  vec2 uv=coord-.5;uv.y+=tilt*uv.x;float edge=1.-.86*dot(uv,uv);
  float y=uv.y+.2;
  float c=cloud(uv*vec2(4.,6.)-vec2(.027*dist,1.2));
  float belt=cloud(uv*vec2(5.,14.)-vec2(.11*dist,-3.6));
  float w=smoothstep(.16,.96,c*.85+belt*.35);
  vec3 night=mix(vec3(.015,.065,.12),vec3(.24,.43,.57),w);
  night*=.55+.45*exp(-abs(uv.y-.08)*3.);
  night+=flash*pow(w,.95)*vec3(.46,.69,.93);
  if(flash>.015){
    float Y=.5-uv.y;
    float X=uv.x-.337+.086*Y-.021*sin(Y*24.)-.008*sin(Y*58.);
    X+=.05*(n(vec2(113.,38.*Y))-.5);
    float branch=X-.37*max(0.,Y-.31)-.005*sin(Y*62.);
    float e=min(abs(X),abs(branch)*2.+.0002);
    float arc=(.38*exp(-90.*e)+.95*exp(-530.*e))*smoothstep(.06,.31,Y)*(1.-smoothstep(.44,.79,Y));
    night+=vec3(.61,.81,1.)*flash*arc;
  }
  vec3 dawn=mix(vec3(1.,.68,.34),vec3(.09,.51,.84),smoothstep(-.12,.52,y));
  float ridge=.1+cloud(vec2(uv.x*7.-dist*.031,5.16))*.18;
  vec3 peaks=mix(vec3(.18,.28,.39),vec3(.37,.48,.59),w);
  dawn=mix(dawn,peaks,.71*(1.-smoothstep(ridge-.005,ridge+.001,y)));
  float fog=smoothstep(-.22,.04,belt*.41-y-.062);
  dawn=mix(dawn,vec3(.62,.76,.85)*(.68+1.18*w),fog);
  // 观摩走 HDR 路径，补上云底的逆光和远处的低日。操作时保留原有亮度与颜色。
  if(film>.5){
    float vapour=cloud(uv*vec2(9.,26.)-vec2(.15*dist,1.13));
    float ledge=.043+.035*c+.106*belt-.36*y;
    night*=vec3(.21,.34,.49);
    night+=vec3(.035,.073,.127)*vapour*smoothstep(.0,.135,ledge);
    night+=flash*vec3(.26,.57,.91)*w;
    vec2 sunlight=vec2((uv.x-sunX)*1.85,y-.134);
    float radius=length(sunlight);
    vec3 pink=mix(vec3(.116,.216,.337),vec3(1.58,.696,.197),exp(-abs(y-.14)*10.));
    float ray=exp(-radius*7.5);
    float bank=smoothstep(.053,.118,ledge+.048*vapour);
    vec3 clouds=mix(vec3(.093,.183,.267),vec3(.85,.489,.265),pow(belt,2.1));
    clouds+=vec3(.222,.227,.244)*vapour;
    dawn=mix(pink+ray*vec3(4.,2.,.81),clouds,bank);
    dawn+=vec3(4.9,3.61,1.89)*(1.-smoothstep(.035,.046,radius))*(1.-bank);
    dawn+=.47*vec3(1.,.573,.23)*exp(-abs(ledge+.048*vapour-.084)*77.)*(.38+ray);
  }
  vec3 col=mix(night,dawn,smoothstep(.0,.99,clear));
  col=mix(col,vec3(.24,.038,.01),danger*(1.-edge)*.62);
  gl_FragColor=vec4(col*edge,1.);
}`;
const streakVert=`
attribute vec3 seed;uniform float flow, dir, leave;
varying float opacity;
void main(){
  float z=fract(seed.z+flow*(.09+seed.y*.04));
  float x=-1.4+fract(seed.x+flow*(.36+seed.z*.63))*2.8;
  float y=seed.y*2.5-1.24-.15*x+dir*.09*x;
  float u=position.x;
  gl_Position=vec4(x-u*(.09+seed.z*.085),y+u*.016,z>.74?.96:.06,1.);
  opacity=(1.-leave)*(.016+.14*seed.z)*smoothstep(.19,.46,abs(y)+.16*abs(x));
}`;
const streakFrag=`varying float opacity;
void main(){gl_FragColor=vec4(.68,.89,1.,opacity);}`;
export class Storm {
  constructor(g){
    this.u={film:{value:0},sunX:{value:0},dist:{value:0},danger:{value:0},clear:{value:0},tilt:{value:0},flash:{value:0}};
    const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,uniforms:this.u,vertexShader:vert,fragmentShader:frag}));
    bg.frustumCulled=false;bg.renderOrder=-77;g.add(bg);
    let k=7371;const rand=()=> (k=k*16807%2147483647)/2147483647;
    const p=[],s=[];
    for(let j=0;j<126;j++){const q=[rand(),rand(),rand()];s.push(...q,...q);p.push(0,0,0,1,0,0);}
    const m=new T.BufferGeometry();
    m.setAttribute('position',new T.Float32BufferAttribute(p,3));m.setAttribute('seed',new T.Float32BufferAttribute(s,3));
    this.flow={value:0};
    const rain=this.rain=new T.LineSegments(m,new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      uniforms:{flow:this.flow,dir:this.u.tilt,leave:this.u.clear},vertexShader:streakVert,fragmentShader:streakFrag,
    }));
    rain.frustumCulled=false;rain.renderOrder=1;g.add(rain);
    this.light=new T.DirectionalLight(0x8bd6ff,1);this.light.position.set(-2.5,1.8,-2.8);g.add(this.light);
  }
  step(G) {
    const s=G.sim,u=this.u,t=G.now;
    const clear=G.state==='win'?clamp((G.finishTime||0)*.74):sm(.91,1,s.progress||0)*.65;
    const a=(t+2.1)%9.33,blitz=(Math.exp(-a*14)+.68*Math.exp(-Math.abs(a-.277)*23))*(1-clear);
    u.dist.value=t;u.flash.value=blitz;u.danger.value=clamp(1-(s.v||0)/40);
    u.clear.value=clear;u.tilt.value=.062*Math.sin(t*.8)+.112*(1-clear);
    this.light.intensity=.84+blitz*3.0+clear;
    this.flow.value=(G.turn||0)*.49;
    this.rain.visible=!G.cur&&!G.reveal&&!G.scanning;
  }
}
