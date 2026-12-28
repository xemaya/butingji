// 山谷调度站。远山取自一张全景纹理，林带、屋舍、灯柱和跑道随飞机通过各自的世界坐标。
// 三张图在本场开头预载。同一架飞机复飞或重试时复用，离开章节由页面释放。
import {THREE as T, V, clamp, sm, TAU} from './kit.js';
const maps={};
let ready;
export function loadAirfield(){
  if(!ready){
    const loader=new T.TextureLoader();
    ready=Promise.all(['basin','fronts','spruces'].map(k=>new Promise(resolve=>{
      const tex=maps[k]=loader.load('assets/alpine/'+k+'.webp',()=>resolve(true),undefined,()=>resolve(false));
      tex.anisotropy=k==='fronts'?4:2;
    })));
  }
  return ready;
}
const rand=s=>()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296);
const VERT=`
attribute vec4 tint;
varying vec4 d;
varying vec2 m;
varying vec3 v;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  v=p.xyz; m=uv; d=tint;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
// 建筑批次用小数值表记普通木、覆雪、窗户、树冠、信号灯，避免按窗户拆绘制。
// 用墙面本地坐标给雨檐、雪面边缘和地脚作静态遮蔽。
const FRAG=`
varying vec4 d;
varying vec2 m;
varying vec3 v;
uniform sampler2D plaster,forest;
uniform float clock,night,along,lights;
float h(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.142,.571,.301));q+=dot(q,q.yzx+19.3);
 return fract((q.x+q.y)*q.z);
}
float n(vec2 p) {
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
}
void main(){
  vec3 base=d.xyz;
  vec3 w=v+vec3(0.,0.,along);
  float z=length(cameraPosition-v);
  float mist=smoothstep(12.,110.,z);
  if(d.w>8.) {
    vec4 t=texture2D(forest,m);
    if(t.a<.44)discard;
    float k=smoothstep(0.,3.3,v.y);
    float l=dot(t.rgb,vec3(.22,.65,.13));
    base*=mix(vec3(.065,.116,.159),vec3(.51,.61,.74),l*l)*(.7+.3*k);
  }else if(d.w>6.) {
    base*=1.+.09*sin(clock*2.+d.w*21.3); mist*=.55;
    if(abs(d.w-7.)<.02&&abs(abs(v.x)-7.91)<.5)base*=.12+.95*smoothstep(-.22,.12,lights+clamp(w.z,-120.,35.)*.0142);
  }else if(d.w>4.){
    vec3 t=texture2D(plaster,m).rgb;
    float light=smoothstep(.04,.29,t.r-t.b)*smoothstep(.35,.8,t.r);
    float y=fract(m.y*2.);
    float e=(.66+.34*smoothstep(.0,.15,y))*(1.-.42*smoothstep(.82,1.,y));
    vec3 cold=t*vec3(.65,.82,1.)*e+.028;
    base=mix(cold*base,t*vec3(1.32,1.12,.92),light);
    mist*=1.-.36*light;
  }else if(d.w>2.){
    vec2 s=w.xz;
    float detail=n(s*1.15)*.6+n(s*6.52)*.27+n(s*23.)*.13;
    base*=.82+.3*detail;
    base+=vec3(.068,.082,.105)*smoothstep(.54,.7,detail);
  }else if(d.w>1.){
    float a=n(vec2(w.x+w.z+w.y*.071,w.y*28.))*.42+.58;
    base*=a;
  }
  float air=1.-exp(-z*.0044);
  base=mix(base,vec3(.22,.31,.395),air*.31+.18*mist);
  base*=1.-.21*night;
  vec3 fog=mix(vec3(.128,.218,.318),vec3(.292,.392,.51),smoothstep(.2,8.,v.y));
  gl_FragColor=vec4(mix(base,fog*(1.-.25*night),mist*.81),1.);
}`;
const atmosphere=`
uniform sampler2D snowline;
uniform float night,time;
varying vec3 axis;
void main(){
 vec3 r=normalize(axis);
 float a=atan(-r.x,-r.z);
 // 每一圈三个山口，坡面按方位连续衔接。不要在回头机位翻转采样，山脊会被拉成横条。
 float bearing=.134+a*(2.34/6.2831853);
 float u=.14+mod(bearing,.78);
 float elev=asin(clamp(r.y,-.9999,.9999));
 float y=.184+elev*2.28;
 float v=clamp(y,.008,.997);
 vec2 dx=dFdx(vec2(bearing,v)),dy=dFdy(vec2(bearing,v));
 dx.x=clamp(dx.x,-.01,.01);dy.x=clamp(dy.x,-.01,.01);
 vec3 c=mix(textureGrad(snowline,vec2(u,v),dx,dy).rgb,textureGrad(snowline,vec2(max(.001,u-.78),v),dx,dy).rgb,smoothstep(.782,.919,u));
 c=mix(c,vec3(.106,.204,.32),smoothstep(.93,1.25,y));
 c=mix(c,vec3(.247,.333,.444),1.-smoothstep(.025,.162,y));
 float haze=exp(-abs(elev-.051)*19.);
 c+=haze*vec3(.065,.069,.067)*(.64+.36*sin(77.*elev+7.*a+time*.18));
 c*=vec3(.914,.96,1.04)*(1.-.155*night);
 gl_FragColor=vec4(c,1.);
}`;
function vista(scene,u){
 const sky=new T.Mesh(new T.SphereGeometry(1,40,22),new T.ShaderMaterial({
  uniforms:{snowline:{value:maps.basin},night:u.night,time:u.time},
  depthWrite:false,depthTest:false,side:T.BackSide,
  vertexShader:`varying vec3 axis;
  void main(){axis=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:atmosphere
 }));
 sky.renderOrder=-30;sky.frustumCulled=false;scene.add(sky);
}

function builder(scene,u){
 const pos=[],uv=[],tint=[],ix=[];
 function quad(a,b,c,d,col,kind=0,L=0,B=0,R=1,U=1){
  const k=pos.length/3;
  pos.push(...a,...b,...c,...d);uv.push(L,B,R,B,R,U,L,U);
  for(let i=0;i<4;i++)tint.push(col[0],col[1],col[2],kind);
  ix.push(k,k+1,k+2,k,k+2,k+3);
 }
 function beam(p,q,r,col,kind=0,sides=4){
  const a=V(...p),b=V(...q),n=b.clone().sub(a).normalize();
  const t=n.clone().cross(Math.abs(n.y)<.96?V(0,1,0):V(1,0,0)).normalize(),v=n.clone().cross(t);
  let start,end;
  for(let i=0;i<=sides;i++){
   const x=TAU*(i+.5)/sides;
   const off=t.clone().multiplyScalar(Math.sin(x)*r).addScaledVector(v,Math.cos(x)*r);
   const here=off.clone().add(a).toArray(),there=off.clone().add(b).toArray();
   if(i>0)quad(start,end,there,here,col.map(k=>k*(.78+.21*Math.cos(x))),kind);
   start=here;end=there;
  }
 }
 function bake(trees=false){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('tint',new T.Float32BufferAttribute(tint,4));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeBoundingSphere();
  const o=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{plaster:{value:maps.fronts},forest:{value:maps.spruces},clock:u.time,night:u.night,along:u.along,lights:u.lights},
    vertexShader:VERT,fragmentShader:FRAG,side:T.DoubleSide
  }));o.renderOrder=trees?4:1;
  scene.add(o);
 }
 return {quad,beam,bake};
}
const snow=[.432,.527,.643],slope=[.338,.415,.518],coal=[.083,.109,.146],oak=[.263,.208,.196],lamp=[1,.788,.43];
function town(scene,u,emit){
 const rnd=rand(5933);
 const group=new T.Group();scene.add(group);
 const {quad,beam,bake}=builder(group,u);
 function cabin(x,z,width,h,d,rot,kind,adjacent=false){
  const c=Math.cos(rot),s=Math.sin(rot),at=(i,y,j)=>[x+i*c+j*s,y,z-i*s+j*c];
  const amp=()=>.87+.25*rnd();
  const heavy=kind===2;
  const b=width*.50, l=d*.5, pitch=heavy?.27:.386+rnd()*.29,peak=h+pitch*l;

  function face(p,q,t,shade) {
   const L=(t%2)*.50+.006,B=(t<2?.50:0)+.008;
   quad(p,q,[q[0],h,q[2]],[p[0],h,p[2]],[shade,shade,shade],5,L,B,L+.488,B+.482);
  }
  for(const dir of [-1,1]){
   face(at(-b*dir,-.055,l*dir),at(b*dir,-.055,l*dir),kind,dir>0?.997:.792);
   face(at(b*dir,-.061,l*dir),at(b*dir,-.061,-l*dir),kind===2?0:rnd()>.5?0:1,.750);
   for(const side of [-1,1]){
    const r=b*dir;
    const e=at(r,h,l*side),ridge=at(r,peak,0);
    quad(at(r,h,0),e,ridge,ridge,oak,1.2);
    if(adjacent)beam(at(r*1.003,h,l*side),at(r*1.003,peak,0),.147,coal);
   }
   const a=l+.53;
   const Z=(w,k,dy)=>at(w*(b+.496),h+(l-k*a)*pitch+dy,dir*k*a);
   const A=Z(-1,0,.045),B=Z(1,0,.045),C=Z(1,1,0),D=Z(-1,1,0);
   quad(A,B,C,D,coal);
   quad(D,C,Z(1,1,-.213),Z(-1,1,-.213),[.11,.096,.11],1.2);
   // 脊雪呈圆弧，屋檐处不规则悬垂，山墙能看见截面。
   const scale=amp(),rcol=(dir>0?snow:slope).map(n=>n*scale);
   const col=[rcol[0]*.9,rcol[1]*.96,rcol[2]*.99];
   let prev;
   const num=adjacent?20:5;
   for(let j=0;j<=num;j++){
    const a=2*j/num-1,z=1+rnd()*.034;
    const p=[Z(a,0,.31),Z(a,.78,.226+.095*rnd()),Z(a,z,.108+.09*rnd()),Z(a,z+.006,.004-.14*rnd())];
    if(prev){
     for(let i=1;i<4;i++)quad(prev[i-1],p[i-1],p[i],prev[i],i===3?slope:col,3);
     if(adjacent&&rnd()>.38){
       const e=p[3],b=[e[0],e[1]-.2-rnd()*.32,e[2]];
       quad(e,[e[0]+.038*c,e[1],e[2]-.038*s],b,b,[.57,.674,.743]);
     }
    }else quad(...p,col,3);
    prev=p;
   }
   quad(...prev,col,3);
   if(adjacent){
    beam(at(-b-.025,h*.05,l*dir),at(-b-.025,h,l*dir),.152,coal);
    beam(at( b+.025,h*.05,l*dir),at( b+.025,h,l*dir),.152,coal);
    beam(at(-b-.05,h,l*dir),at( b+.05,h,l*dir),.132,coal);
    if(kind===2){
      for(const i of [-1,1]){
       const post=at(i*b*.636,h*.90,(l+.23)*dir);
       beam(post,at(i*b*.636,h*.947,l*dir),.072,coal);
       emit(post,.82,[1,.592,.216],0,.21);
      }
    }else{
     for(const i of [-1,1]) beam(at(i*b*.95,.15,l*dir),at(i*b*.95,h,l*dir),.048,[.156,.16,.18]);
     const origin=at(0,h*.55,(l+.078)*dir);
     if(kind!==1) emit(origin,.72,[.96,.49,.21],0,.084);
    }
   }
  }
  const chimney=at(-b*.456,peak+.834,-.72);
  if(!heavy) {
   beam(at(-b*.456,h,-.72),chimney,.437,[.164,.175,.215]);
   beam(chimney,at(-b*.456,peak+.97,-.72),.61,slope,3);
   beam(at(-b*.456,peak+.97,-.72),at(-b*.456,peak+1.056,-.72),.576,snow,3);
  }
  // 房基压进雪地的短接触阴影。
  const dark=[.157,.214,.31];
  quad(at(-b-.24,.016,l+.19),at(b+.24,.016,l+.19),at(b+.27,.016,-l-.19),at(-b-.27,.016,-l-.19),dark);
 }
 for(const dir of [-1,1]){
  for(let i=0;i<16;i++){
   const z=-139+i*18.7+rnd()*4;
   const hang=(i===7&&dir<0||i===11&&dir>0);
   if ((i===8&&dir>0)||i===9||i===6&&dir<0)continue;
   const a=hang?14:7.5+rnd()*4.7;
   cabin(dir*(hang?25.9:22.2+12.2*rnd()),z,a,a*(hang?.397:.489),7.1+rnd()*3.,-dir*Math.PI*.5+(rnd()-.5)*.48,
     hang?2:[0,3,1,0][Math.floor(rnd()*4)],i>=4&&i<=14);
  }
  for(let i=0;i<14;i++) {
   const z=-136+i*20.83+rnd()*4;
   cabin(dir*(42+rnd()*19),z,11.23,4.65+rnd()*3.31,9.36,rnd()*1.5,rnd()>.68?1:0);
  }
  // 电线、瓷瓶和荧光警示带。跑道中间不得横跨线缆。
  const x=dir*19.4;let knots=null;
  for(let z=-117;z<=150;z+=29){
   const y=6.38+rnd()*.83;
   beam([x,0,z],[x,y,z],.138,coal);
   beam([x-.845,y-.274,z],[x+.845,y-.274,z],.096,[.17,.192,.231]);
   for(const i of [-.66,.65]){
    const a=[x+i,y,z];beam([a[0],y-.238,z],a,.086,slope);
    if(knots) {
      let p=knots.map((v,j)=>j===0?v+i:v);
      for(let t=1;t<=8;t++){
        const k=t/8,q=[x+i,knots[1]*(1-k)+y*k-.64*Math.sin(k*Math.PI),z-29*(1-k)];
        const w=.036;
        quad(p,q,[q[0],q[1]+w,q[2]],[p[0],p[1]+w,p[2]],coal);
        p=q;
      }
    }
   }
   knots=[x,y,z];
   const light=[x-dir*.884,y-.64,z];
   beam([x,y-.49,z],light,.058,coal);
   emit(light,1.39,[1,.617,.271],0,.34);
  }
  for(let i=0;i<52;i++){
    const z=i*5.12-106,x=dir*15.282;
    const opening=Math.abs(z-10)<9||Math.abs(z+16)<6;
    const h=.82+rnd()*.26;
    beam([x,0,z],[x,h,z],.088,oak);
    beam([x,h,z],[x,h+.087,z],.099,snow);
    if(!opening)for(const t of [.32,.68]){
     quad([x,t,z],[x,t,z+5.12],[x,t+.105,z+5.12],[x,t+.105,z],[.205,.169,.163]);
    }
  }
 }
 bake();
 // 每棵树有三个自交的垂直叶簇，共用一张带透明度的原始雪松纹理。
 const pine=builder(group,u);
 for(let i=0;i<650;i++){
   const d=i%2?1:-1, z=rnd()*305-140;
   const x=d*(rnd()>.48?34+61*rnd():58+34*rnd()),sz=4.4+10*rnd(),photo=Math.floor(rnd()*4);
   const a=7*rnd();
   for(let j=0;j<3;j++){
    const rot=a+Math.PI*j/3,span=sz*(.23+.057*rnd());
    const X=Math.cos(rot)*span,Z=Math.sin(rot)*span,dark=.85+.36*rnd();
    pine.quad([x-X,-.24,z-Z],[x+X,-.24,z+Z],[x+X,sz,z+Z],[x-X,sz,z-Z],
      [dark,dark,dark],9,(photo+.014)/4,.014,(photo+.986)/4,.997);
   }
 }
 pine.bake(true);
 return p=>{group.position.z=-p.abs};
}

// 双列应急灯，每盏都有反光帽和黄色反光条。每段备用电缆接通时向外传一截。
function lamps(scene,u,emit){
 const poles=new T.Group();scene.add(poles);
 const {beam,bake}=builder(poles,u);
 for(let i=-19;i<=21;i++) for(const d of [-1,1]){
   const x=d*7.91,z=i*8;
   beam([x,.001,z],[x,.062,z],.246,[.172,.207,.223],0,8);
   beam([x,.062,z],[x,.095,z],.158,[.356,.374,.372],0,8);
   beam([x,0,z],[x,.53,z],.099,coal,0,8);
   beam([x,.125,z],[x,.246,z],.106,[.8,.48,.25]);
   beam([x,.456,z],[x,.512,z],.17,coal);
   beam([x,.51,z],[x,.603,z],.122,[.932,.49,.18],7,8);
   beam([x,.606,z],[x,.642,z],.119,coal);
   emit([x,.558,z],1.34,[1.0,.466,.186],1,.95);
 }
 bake();
 return p=>poles.position.z=-p.abs;
}
function lightGlows(scene,u){
 const p=[],tints=[],params=[];
 function emit(point,size,tint,kind=0,strength=.35){
  p.push(...point);params.push(size,kind,strength);tints.push(...tint);
 }
 function install(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setAttribute('tint',new T.Float32BufferAttribute(tints,3));
   g.setAttribute('props',new T.Float32BufferAttribute(params,3));
   const m=new T.ShaderMaterial({
    uniforms:{lights:u.lights,height:u.px,time:u.time},transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float lights,height,time;
    attribute vec3 props,tint;
    varying vec4 color;
    void main(){
     vec4 mv=modelViewMatrix*vec4(position,1.);
     float on=props.y>.5?smoothstep(-.22,.12,lights+clamp(position.z,-120.,35.)*.0142):1.;
     float w=props.x*height*projectionMatrix[1][1]/max(-mv.z,2.);
     gl_PointSize=clamp(w,5.,126.);
     color=vec4(tint,props.z*on*(.926+.07*sin(time*9.+position.z))*(1.-smoothstep(93.,202.,-mv.z)));
     gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
     varying vec4 color;
     void main(){
       vec2 q=gl_PointCoord-.5;float l=length(q);
       float halo=exp(-l*8.)*.92*(1.-smoothstep(.36,.5,l));
       float beam=exp(-abs(q.y)*97.-abs(q.x)*5.)*.39;
       float core=exp(-l*l*310.);
       gl_FragColor=vec4(color.rgb*(halo+beam+core)+vec3(1.,.83,.63)*core*1.2,color.a);
     }`
   });
   const cloud=new T.Points(g,m);cloud.frustumCulled=false;cloud.renderOrder=7;scene.add(cloud);return cloud;
 }
 return {emit,install};
}

// 飞雪在三维中穿过视野。循环区随航速推进，停机滑行后仍按重力落下。
function weather(scene,u){
 const a=[],rnd=rand(112);
 for(let i=0;i<1560;i++)a.push(rnd()*75-37.5,rnd()*30,rnd()*80-40);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(a,3));
 const flakes=new T.Points(g,new T.ShaderMaterial({
  uniforms:{time:u.time,along:u.along,height:u.px},
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float time,along,height;varying float alpha;
   void main(){
    vec3 b=position;
    b.x+=sin(time*.82+position.z)*.48;
    b.z=mod(b.z-along+40.,80.)-40.;
    b.y=mod(b.y-time*(.72+abs(b.x)*.019)+43.,30.);
    vec4 p=modelViewMatrix*vec4(b,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(.024*height/max(1.,-p.z),1.,7.);
    alpha=.48*smoothstep(1.8,4.5,-p.z)*(1.-smoothstep(16.,32.,-p.z));
   }`,
  fragmentShader:`varying float alpha;void main(){
   vec2 q=gl_PointCoord-.5;
   gl_FragColor=vec4(.78,.865,1.,alpha*(1.-smoothstep(.02,.5,length(q))));
  }`
 }));
 flakes.frustumCulled=false;flakes.renderOrder=12;scene.add(flakes);
 return flakes;
}

export function makeAirfield(scene,u){
 loadAirfield();
 u.px??={value:1};
 const lit=lightGlows(scene,u);
 vista(scene,u);
 const homes=town(scene,u,lit.emit),stakes=lamps(scene,u,lit.emit);
 const glows=lit.install(),wind=weather(scene,u);
 return function(p,height){
  u.px.value=height;
  // 一次复飞对应一段新跑道。只有镜头抬离道面且信标熄灭时才切到下一段。
  const local={abs:p.z}; homes(local);stakes(local);glows.position.z=-p.z;wind.visible=true;
 };
}
