// 雪谷夜邮。世界轴 Y 向上，跑道沿 -Z，距离按游戏内米计。
// 机轮的地面投影是计时参照，灯与落点都是场景实物，HUD 与输入由调用方处理。
import { THREE as T, V, TAU, clamp, lerp, sm, at, tube, mg, grp } from './kit.js';

const Q=TAU/4;
const X=(x,y,z,r,length,n=18)=>new T.CylinderGeometry(r,r,length,n).rotateZ(Q).translate(x,y,z);
const Z=(x,y,z,r,length,n=24,r2=r)=>new T.CylinderGeometry(r2,r,length,n).rotateX(Q).translate(x,y,z);
const B=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
const oval=(x,y,z,a,b,c,n=14)=>new T.SphereGeometry(1,n,Math.ceil(n*.67)).scale(a,b,c).translate(x,y,z);
const rim=(x,y,z,r,d,n=30)=>new T.TorusGeometry(r,d,6,n).translate(x,y,z);
const mirror=[-1,1];
const position=(o,x,y,z)=>{o.position.set(x,y,z);return o;};
function rod(a,b,r,n=7){
  const p=V(...a),v=V(...b).sub(p),l=v.length();
  const g=new T.CylinderGeometry(r,r,l,n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
  return g.translate(...p.lerp(V(...b),.5).toArray());
}
function part(g,geo,m){
  const q=new T.Mesh(geo,m);g.add(q);return q;
}
const coat=(color,shine=32,k=.35)=>new T.MeshPhongMaterial({
  color,shininess:shine,specular:new T.Color(.21*k,.24*k,.29*k),
});
const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const random=seed=>()=>((seed=seed*16807%2147483647)/2147483647);
function batch(g){
  const mats=new Map();
  return {
    add(m,...geo){if(!mats.has(m))mats.set(m,[]);mats.get(m).push(...geo);},
    done(){
      for(const [m,a] of mats){
        part(g,mg(a),m);
        for(const q of a)q.dispose();
      }
      mats.clear();
    },
  };
}

// 大气与积雪。远景用三层独立山脊，地平线随摄影机俯仰和盘旋转动。
const noise=`
float H(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);
}
float oct(vec2 p){
  mat2 R=mat2(1.97,-.68,.68,1.97);
  return n(p)*.54+n(R*p)*.28+n(R*R*p)*.126+n(R*R*R*p)*.054;
}`;
const skyFragment=`
varying vec3 axis;
uniform float time,night;
${noise}
void main(){
 vec3 d=normalize(axis);
 float h=d.y;
 vec2 p=vec2(atan(d.x,-d.z),h);
 float cloud=oct(p*vec2(3.2,22.)-vec2(time*.009,7.74));
 float wisps=oct(p*vec2(6.43,72.)+cloud*.95-vec2(time*.011,17.44));
 float sun=exp(-1.5*abs(p.x+.76));
 vec3 gold=mix(vec3(.67,.312,.361),vec3(1.,.588,.312),sun);
 vec3 c=mix(gold,vec3(.348,.275,.504),smoothstep(.046,.235,h));
 c=mix(c,vec3(.052,.122,.254),smoothstep(.16,.56,h));
 float density=smoothstep(.35,.76,.68*cloud+.49*wisps);
 c=mix(c,vec3(.195,.185,.35),.68*density);
 c+=vec3(.97,.319,.141)*exp(-abs(h-.107)*13.)*sun*(.92-density*.59);
 float disk=length((p-vec2(-.757,.21))*vec2(1.,1.1));
 c+=vec3(.94,.455,.244)*exp(-disk*7.1)+vec3(.97,.512,.26)*(1.-smoothstep(.021,.024,disk));
 vec2 stars=p*185.;
 float spark=smoothstep(.984,1.,H(floor(stars)))*(1.-smoothstep(.03,.25,length(fract(stars)-.5)));
 c+=spark*smoothstep(.15,.45,h)*(.61+.26*sin(time*2.76+H(floor(stars))*492.));
 gl_FragColor=vec4(c*mix(1.,.63,night),1.);
}`;
const mountainV=`varying vec3 wp,nm;
void main(){
 wp=position;nm=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const mountainF=`varying vec3 wp,nm;
uniform float layer,night;
${noise}
void main(){
 vec3 N=normalize(nm);
 vec2 p=vec2(wp.x*.61-wp.z*.42,wp.y);
 float coarse=oct(p*.045),crag=oct(p*.29+coarse*1.43);
 float relief=clamp(.58+.4*dot(N,normalize(vec3(.84,.36,.44)))+.31*(crag-.55),0.,1.);
 float height=wp.y/(layer<.5?134.:layer<1.5?83.:62.);
 float snow=smoothstep(.52,.586,height+.44*(coarse-.54)+.33*(crag-.58)+.26*N.y);
 if(layer>1.5)snow*=.092;
 vec3 rock=mix(vec3(.047,.074,.151),vec3(.21,.241,.36),relief);
 float fall=oct(vec2(3.17*p.x+p.y,p.y*.47)*.37+coarse);
 vec3 ice=mix(vec3(.235,.313,.532),vec3(.966,.812,.784),pow(relief,2.16))*(.84+.30*fall);
 ice+=vec3(.24,.06,.016)*smoothstep(.69,1.1,height)*relief;
 vec3 col=mix(rock,ice,snow);
 float mist=(1.-smoothstep(.0,.52,height))*(.54-.126*layer);
 col=mix(col,vec3(.45,.366,.54),mist+.118*(1.-layer*.5));
 col*=1.-.13*layer;
 gl_FragColor=vec4(col*mix(1.,.63,night),1.);
}`;
function ridge(parent,uni,layer){
  const R=[606,392,229][layer],sectors=224,rows=13,seed=137+layer*71,rng=random(seed);
  const vals=Array.from({length:512},()=>rng());
  function sample(a,d){
    const x=a*d,i=Math.floor(x),u=x-i;
    return lerp(vals[(i+seed)%d],vals[(i+seed+1)%d],u);
  }
  function shape(a){
    const w=sample(a,13)*.35+sample(a,28)*.33+sample(a,67)*.191+sample(a,145)*.13;
    return .35+1.25*w;
  }
  const pts=[],indices=[];
  for(let i=0;i<=sectors;i++){
    const a=i/sectors,phi=a*TAU-Q,rough=shape(a);
    // 最低处让出通往村落的山口，近坡也不会挡住跑道。
    const valley=.36+.64*Math.min(1,Math.abs(Math.cos(phi))*1.34);
    const h=(layer===0?143:layer===1?76:48)*rough*(layer===0?.9:valley);
    for(let j=0;j<=rows;j++){
      const u=j/rows,f=1-u;
      const r=R*(.804+.236*u+.042*(rough-1))+(rng()-.5)*19;
      const local=phi+.017*Math.sin(rough*18+u*6.+layer)*f;
      pts.push(r*Math.cos(local),-15+u*h+(rng()-.5)*(layer===0?13:6),r*Math.sin(local));
      if(i&&j){
        const k=pts.length/3-1;
        indices.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1);
      }
    }
  }
  // 缝合首尾的随机顶点，避免环形山体在日落方向漏光。
  for(let k=0;k<(rows+1)*3;k++)pts[pts.length-(rows+1)*3+k]=pts[k];
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(indices);g.computeVertexNormals();
  return part(parent,g,new T.ShaderMaterial({
    uniforms:{night:uni.night,layer:{value:layer}},side:T.DoubleSide,vertexShader:mountainV,fragmentShader:mountainF,
  }));
}
function backdrop(scene,u){
  const sky=part(scene,new T.SphereGeometry(1,36,22),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,vertexShader:`varying vec3 axis;
      void main(){axis=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader:skyFragment,
  }));
  sky.frustumCulled=false;sky.renderOrder=-20;
  const ranges=[0,1,2].map(i=>ridge(scene,u,i));
  return distance=>{ranges.forEach((g,i)=>g.position.z=distance*(.039+.092*i));};
}

// 积雪和跑道共用一张曲面。灯笼、灯架与机翼在湿跑道上分别留下暖光和轮影。
const roadF=`varying vec2 here;
uniform float night,power,along,mark,lights,signal,flash,x,alt,cover;
${noise}
float period(float v,float d){return abs(fract(v/d+.5)-.5)*d;}
float block(vec2 p,vec2 r,float aa){return 1.-smoothstep(.0,aa,max(abs(p.x)-r.x,abs(p.y)-r.y));}
void main(){
  vec2 p=here+vec2(0.,along);float dx=abs(p.x),dist=length(here),z=here.y+mark;
  float aa=.008+min(.231,max(fwidth(p.x),fwidth(p.y)));
  float grain=n(p*.49),wet=n(p*vec2(3.8,.16)),ice=oct(p*.19+1.23);
  vec3 runway=vec3(.18,.205,.282)*(.74+.24*grain+.18*wet);
  runway*=1.-.171*exp(-abs(dx-1.23)*2.8);
  vec3 field=mix(vec3(.189,.228,.31),vec3(.477,.494,.587),smoothstep(.28,.73,ice));
  vec3 c=mix(runway,field*(.94+.13*grain),smoothstep(7.02,7.53,dx+.47*(grain-.5)));
  float edge=1.-smoothstep(.047,.071+.5*aa,abs(dx-6.84));
  float center=block(vec2(p.x,period(p.y,11.4)),vec2(.105,1.86),aa);
  c=mix(c,vec3(.53,.54,.57),max(.74*center,.72*edge)*(.66+.31*grain));
  float stripes=block(vec2(period(dx+.22,.87),abs(z)-3.13),vec2(.238,1.67),aa);
  stripes*=smoothstep(1.73,1.93,dx)*(1.-smoothstep(5.88,6.09,dx));
  float line=block(vec2(p.x,z),vec2(6.89,.218),aa);
  c=mix(c,vec3(.742,.724,.687),cover*max(line,.92*stripes)*(.84+.16*wet));
  c*=1.-.34*night;
  c+=vec3(.71,.30,.073)*(.64*signal+.43*flash)*(1.-smoothstep(0.,1.46,abs(z)))*(1.-smoothstep(7.,9.6,dx));
  c+=vec3(.48,.21,.043)*signal*stripes;
  float rg=period(p.y,8.),rail=abs(dx-7.91),wave=smoothstep(-.27,.4,lights+p.y*.018)*(1.-smoothstep(8.27,11.95,p.y));
  c+=vec3(.96,.318,.05)*wave*(.58*exp(-.36*rail*rail-.46*rg*rg)+.47*exp(-.8*rail-.41*rg)*(wet*wet+.18));
  float boot=exp(-37.*(dx-8.38)*(dx-8.38)-5.71*rg*rg);
  c*=1.-.54*wave*boot;
  c+=vec3(.32,.59,.74)*power*exp(-.9*abs(dx-6.55)-.76*period(p.y+4.,8.))*.75;
  c+=vec3(.92,.31,.02)*signal*exp(-.28*z*z-.68*abs(dx-5.41))*(.68+.51*wet);
  vec2 r=here-vec2(x,0.);float spread=.16+.28*alt,fade=1./(1.+alt*.27);
  vec2 q=r+vec2(.32+alt*.46,.09+alt*.17);
  float wing=block(q+vec2(0.,.57),vec2(5.31,.91),.61+spread);
  float fuse=block(q,vec2(.61,3.19),.58+spread),tail=block(q-vec2(0.,3.02),vec2(1.93,.51),.55+spread);
  c*=1.-.55*fade*max(max(wing,fuse),tail);
  float wheel=exp(-length(vec2(abs(r.x)-1.114,r.y+1.035)*vec2(2.83,1.74))*(3.5/(.65+alt)));
  c*=1.-.859*wheel*fade;
  vec2 spot=vec2(r.x*.164,(r.y+7.91+alt*1.7)*.109);
  c+=vec3(.216,.151,.074)*exp(-dot(spot,spot)*1.82)*fade*(.887+wet*.24);
  c=mix(c,vec3(.252,.261,.369)*(1.-.28*night),smoothstep(39.,176.,dist));gl_FragColor=vec4(c,1.);
}`;
function ground(scene,u){
  const floor=part(scene,new T.PlaneGeometry(680,680).rotateX(-Q),new T.ShaderMaterial({
    uniforms:u,vertexShader:`varying vec2 here;void main(){here=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:roadF,
  }));
  floor.renderOrder=-18;
  const poles=grp(),gate=grp(),p=batch(poles),g=batch(gate);scene.add(poles,gate);
  const body=coat(0x3b424e),amber=lit(0xff7e33),cold=lit(0xbdf1ff),band=coat(0xb1ada1);
  for(const d of mirror){
    for(let i=-14;i<=12;i++){
      const x=d*6.67,z=i*8-4;
      p.add(body,B(x,.043,z,.276,.093,.211));p.add(cold,B(x,.128,z,.185,.066,.142));
    }
    const x=d*6.38;
    g.add(body,B(x,.257,0,.148,.514,.141),B(x,.48,0,.473,.147,.34));
    g.add(band,B(x,.342,0,.166,.107,.16));
    g.add(amber,oval(x,.609,0,.178,.177,.174,10));
    for(let j=0;j<3;j++)g.add(amber,B(d*(3.62+j*.734),.018,.0,.447,.024,.198));
  }
  p.done();g.done();
  return pose=>{
    poles.position.z=-pose.abs+Math.round(pose.abs/8)*8;
    gate.position.z=-pose.z;gate.visible=pose.z>=-18&&pose.cover>.02;
    const k=u.power.value;
    cold.color.setRGB(.011+.53*k,.019+.82*k,.028+.97*k);
    amber.color.setRGB(.105+.655*k+pose.glow,.094+.735*k+.56*pose.glow,.073+.671*k+.12*pose.glow);
  };
}
// 屋瓦、窗格、雪松和围栏分组绘制。山村沿跑道两边连续铺开。
function village(scene){
  const ring=grp(),land=grp(),{add,done}=batch(land),rnd=random(337);
  scene.add(ring);
  const wood=coat(0x784538),slate=coat(0x405269),roof=coat(0x5d352d),snow=coat(0xc9d5e5,4,.05);
  const dark=coat(0x312e35),warm=lit(0xffc168),red=lit(0xff8242);
  const treeKnots=[],colors=[],pineSeed=random(764);
  function spruce(x,z,h){
    const tip=V(x,h,z),segs=7;
    for(let k=0;k<6;k++){
      const v=k/6,base=h*(.125+.746*v),W=h*(.267-.239*v);
      const crown=k===5?tip:V(x,base+h*.269,z),turn=pineSeed()*TAU;
      const points=[];
      for(let j=0;j<segs;j++){
        const a=turn+TAU*j/segs,w=W*(.762+.388*pineSeed());
        points.push([x+Math.sin(a)*w,base+(pineSeed()-.67)*.1*h,z+Math.cos(a)*w]);
      }
      for(let j=0;j<segs;j++){
        const a=points[j],b=points[(j+1)%segs];
        treeKnots.push(...a,...b,crown.x,crown.y,crown.z);
        const frost=.062+v*.217+.266*pineSeed();
        colors.push(.005,.021,.027,.007,.037,.048,frost*.661,frost*.788,frost);
      }
    }
  }
  function cabin(x,z,w,h,d,side,hangar=false){
    const face=x-side*w*.5,c=rnd()>.46?wood:slate;
    add(c,B(x,h*.5-.11,z,w,h+.142,d),B(x,h+d*.098,z,w,d*.197,d*.51));
    for(const dir of mirror){
      add(roof,at(B(0,0,0,w+.76,.26,d*.62),x,h+d*.124,z+dir*d*.24,dir*.443));
      add(snow,at(B(0,0,0,w+.83,.145,d*.63),x,h+d*.124+.195,z+dir*d*.25,dir*.443));
      add(dark,B(face-side*.048,h*.483,z+dir*(d*.5-.18),.16,h,.171));
    }
    // 三角山墙、屋檐下的横梁和暖窗立面。
    const shape=new T.Shape();
    shape.moveTo(-d*.5,0);shape.lineTo(0,d*.236);shape.lineTo(d*.5,0);shape.closePath();
    add(c,new T.ExtrudeGeometry(shape,{depth:w+.03,bevelEnabled:false}).translate(0,0,-w*.5).rotateY(Q).translate(x,h-.012,z));
    add(dark,B(face-side*.095,h-.064,z,.183,.19,d+.128));
    if(!hangar){
      add(wood,B(face-side*.076,h*.258,z,.101,h*.507,.924));
      add(dark,B(face-side*.087,h*.108,z,.088,.133,d+.119));
      add(warm,B(face-side*.16,h+.266,z,.078,.353,.626));
    }
    add(wood,B(x+side*w*.1,h+d*.33,z-.19,.551,1.73,.513));
    add(snow,B(x+side*w*.1,h+d*.33+.864,z-.19,.70,.104,.644));
    if(hangar){
      add(dark,B(face-side*.08,h*.412,z,.18,h*.811,d*.785));
      add(slate,B(face-side*.18,h*.337,z,.067,h*.69,d*.723));
      add(wood,B(face-side*.262,h*.349,z,.155,h*.694,.163));
      for(const d0 of mirror){
        const n=face-side*.255;
        add(wood,rod([n,.242,z],[n,3.587,z+d0*4.31],.109),
          rod([n,.234,z+d0*4.331],[n,3.563,z],.086));
        add(roof,B(n,2.1,z+d0*4.489,.14,4.16,.16));
      }
      for(const j of [-1,0,1])add(warm,B(face-side*.23,h*.71,z+j*d*.205,.102,.341,d*.187));
    }else{
      for(const j of [-1,1]){
        const pz=z+j*1.14,y=h*.63;
        add(dark,B(face-side*.06,y,pz,.217,1.26,1.11));
        add(rnd()>.46?warm:red,B(face-side*.191,y,pz,.065,.932,.886));
        add(wood,B(face-side*.24,y,pz,.055,.97,.073),B(face-side*.241,y+.119,pz,.059,.078,.863));
        add(rnd()>.46?red:warm,B(x-.54,h*.56,z+j*(d*.5+.037),1.154,.922,.069));
      }
    }
  }
  for(const d of mirror){
    cabin(28*d,-17.1,9,5.44,12.31,d,true);
    for(let i=0;i<11;i++){
      const z=-77+14.78*i+rnd()*3.;
      cabin(d*(26+rnd()*11+(Math.abs(z+17)<14?16:0)),z,4.3+rnd()*3.89,2.64+rnd()*2.4,4.38+rnd()*3.72,d);
    }
    for(let i=0;i<84;i++){
      const x=d*(35+rnd()*94),h=3.8+rnd()*11.3,z=(rnd()-.5)*163;
      add(dark,B(x,h*.219,z,.29,h*.46,.29));
      spruce(x,z,h);
    }
    for(let i=0;i<25;i++){
      const z=-81.75+i*6.73,x=d*18.33;
      if(Math.abs(z+11)<11||Math.abs(z-31)<6.2)continue;
      add(wood,B(x,.574,z,.181,1.27,.186),B(x,.837,z+3.37,.12,.114,6.73),B(x,.427,z+3.37,.117,.123,6.73));
      add(snow,B(x,1.23,z,.267,.083,.27));
    }
    for(let i=0;i<16;i++)add(snow,oval(d*(14.34+rnd()*3.58),-.057,-79+162*rnd(),.786+rnd(),.31+rnd()*.37,1.82+rnd()*2.37,7));
    for(const z of [-53,-5,26,68]){
      const x=19.672*d;
      add(dark,B(x,3.167,z,.131,6.312,.126),B(x-.41*d,6.172,z,1.052,.135,.119));
      add(warm,B(x-.716*d,6.06,z,.471,.167,.323));
    }
  }
  done();
  const fir=new T.BufferGeometry();
  fir.setAttribute('position',new T.Float32BufferAttribute(treeKnots,3));fir.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  fir.computeVertexNormals();part(land,fir,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  for(const z of [-168,0,168]){const q=land.clone();q.position.z=z;ring.add(q);}
  return (abs,night)=>{
    ring.position.z=-abs+Math.round(abs/168)*168;
    warm.color.setRGB(.986-.681*night,.52-.36*night,.17-.13*night);
    red.color.setRGB(.706-.416*night,.234-.146*night,.054);
  };
}

// 邮机的蒙皮用逐渐收细的椭圆截面构造。机翼有弯度、后掠、上反和收薄的后缘。
function surface(v,uv,ids){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ids);g.computeVertexNormals();return g;
}
function shell(profile,a0=0,a1=TAU,n=28){
  const v=[],uv=[],ids=[];
  for(let i=0;i<profile.length;i++){
    const [z,r,h,y]=profile[i];
    for(let j=0;j<=n;j++){
      const a=lerp(a0,a1,j/n);
      v.push(r*Math.cos(a),y+h*Math.sin(a),z);uv.push(j/n,.125*(z+3));
      if(i&&j){const k=v.length/3-1;ids.push(k-n-2,k-n-1,k,k-n-2,k,k-1);}
    }
  }
  return surface(v,uv,ids);
}
function aero(d,span,length,height,z,chord,lift,n=22){
  const v=[],uv=[],ids=[];
  for(let j=0;j<span.length;j++){
    const [x,r]=span[j],t=x/length;
    for(let k=0;k<=n;k++){
      const a=k*TAU/n,u=(1-Math.cos(a))*.5;
      const dy=r*chord*(Math.sin(a)*(.091-.059*u)+.024*Math.sin(Math.PI*u));
      v.push(d*x,height+dy+t*t*lift,z+chord*(r*(u-.43)+.086*t*t));
      uv.push(u,t);
      if(j&&k){
        const i=v.length/3-1,b=[i-n-2,i-n-1,i,i-n-2,i,i-1];
        ids.push(...(d>0?b:b.reverse()));
      }
    }
  }
  return surface(v,uv,ids);
}
const WHEEL=.374,AXLE=-1.035,TRACK=1.114;
function airframe(scene){
  const aircraft=grp(),motor=grp();scene.add(aircraft);aircraft.add(motor);
  const {add,done}=batch(aircraft),rot=batch(motor);
  const enamel=coat(0x1c6562,54,.9),metal=coat(0xb1b2ae,65,.97),trim=coat(0xd39c4b,51,.85);
  const steel=coat(0x34465b,67,.86),coal=coat(0x141a24,18,.21),rubber=coat(0x10131a,12,.06);
  const ivory=coat(0xead8a0,26,.44),red=coat(0xe44122,39,.59),amber=coat(0xffb946,31,.41);
  const glass=coat(0x214158,114,1.81),pilot=coat(0x8b4521,32,.42);
  const head=lit(0xffedbf),nav=[lit(0xff3625),lit(0x60ffc9)];
  for(const m of [enamel,ivory,glass,red])m.side=T.DoubleSide;
  const skin=[[-2.41,.644,.693,1.535],[-1.743,.674,.723,1.559],[-1.315,.655,.662,1.59],
    [-.59,.607,.581,1.583],[.27,.554,.508,1.561],[.965,.46,.417,1.532],
    [2.69,.264,.253,1.446],[3.41,.201,.214,1.413],[3.786,.09,.11,1.384],[3.86,.008,.012,1.381]];
  add(ivory,shell(skin));
  const paint=skin.map(([z,x,y,c])=>[z,x+.012,y+.014,c]);
  add(enamel,shell(paint,-Math.PI-.234,.234,24));
  for(const a of [.258,Math.PI-.333])add(red,shell(paint,a,a+.078,4));
  for(const i of [1,4,6]){
    const [z,x,y,h]=skin[i];
    add(trim,shell([[z-.031,x+.028,y+.029,h],[z+.012,x+.023,y+.022,h]],0,TAU,24));
  }
  // 九缸星形发动机、金属机罩和双叶木桨。
  add(enamel,shell([[-2.692,.638,.638,1.56],[-2.647,.73,.73,1.56],[-2.563,.774,.774,1.56],[-2.139,.736,.736,1.56],[-2.051,.657,.657,1.56]]));
  add(metal,rim(0,1.56,-2.653,.697,.052),rim(0,1.56,-2.145,.731,.027));
  add(amber,Z(0,1.56,-2.523,.778,.136,32,.778));
  add(coal,Z(0,1.56,-2.58,.653,.127,24));
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    add(steel,at(B(0,0,0,.278,.337,.295),.425*Math.cos(a),1.56+.425*Math.sin(a),-2.621,0,0,a-Q));
    add(metal,at(B(0,0,0,.311,.062,.206),.565*Math.cos(a),1.56+.565*Math.sin(a),-2.656,0,0,a-Q));
  }
  add(steel,Z(0,1.56,-2.774,.293,.191,18),Z(0,1.56,-2.88,.14,.153,18));
  for(const d of mirror){
    add(steel,tube([[d*.46,1.02,-2.29],[d*.529,.954,-2.08],[d*.633,.91,-1.849]],.084,8,7));
    rot.add(coal,at(oval(0,0,0,.144,.774,.054,14),0,d*.696,0,0,d*.27));
    rot.add(amber,oval(0,d*1.341,0,.088,.135,.047,10));
  }
  rot.add(red,Z(0,0,-.139,.117,.31,24,.202),oval(0,0,-.237,.14,.124,.164));
  rot.done();position(motor,0,1.56,-2.947);
  const disc=part(aircraft,new T.CircleGeometry(1.457,54),new T.MeshBasicMaterial({
    color:0xf8d9ac,transparent:true,opacity:.073,side:T.DoubleSide,depthWrite:false,
  }));
  disc.position.copy(motor.position);
  const trace=part(aircraft,rim(0,1.56,-2.952,1.383,.022,45),new T.MeshBasicMaterial({
    color:0xffc061,opacity:.24,transparent:true,depthWrite:false,
  }));
  add(enamel,shell([[-1.81,.654,.35,1.817],[-1.19,.616,.343,1.846],[.27,.543,.326,1.793],[.79,.43,.208,1.766]],0,Math.PI,18));
  add(glass,at(B(0,0,0,1.155,.788,.047),0,2.136,-1.39,.596),
    at(B(0,0,0,.955,.633,.062),0,2.136,.511,-.908));
  add(pilot,oval(0,2.174,-.468,.229,.256,.24),oval(0,1.901,-.395,.331,.225,.207));
  add(red,oval(0,1.986,-.48,.264,.074,.279));
  add(coal,B(0,1.98,-.196,.508,.53,.151));
  const fin=new T.Shape();fin.moveTo(1.612,1.495);
  fin.bezierCurveTo(2.63,1.726,2.798,2.95,3.509,2.918);
  fin.bezierCurveTo(3.913,2.9,3.901,2.39,3.778,1.46);fin.closePath();
  add(red,new T.ExtrudeGeometry(fin,{depth:.087,bevelEnabled:false,curveSegments:9}).translate(0,0,-.0435).rotateY(-Q));
  for(const d of mirror){
    add(steel,rod([.56*d,1.91,-1.58],[.59*d,2.51,-1.19],.044),
      rod([d*.55,1.814,.735],[d*.504,2.491,.149],.051),
      rod([d*.563,1.88,-.219],[d*.545,2.474,-.21],.035),
      rod([d*.525,2.466,0],[d*.504,2.44,-1.23],.052));
    add(amber,rod([.608*d,1.88,-1.387],[d*.51,1.83,.565],.039));
    add(metal,X(d*.179,2.135,-.453,.128,.118,14));
    add(glass,at(B(0,0,0,.071,.429,.65),d*.49,2.103,.156,.18,0,0));
    const wing=seg=>aero(d,seg,5.83,2.498,-.813,1.978,.235);
    add(ivory,wing([[0,1.041],[1.168,1.039],[3.23,1.005],[4.542,.963]]));
    add(red,wing([[4.542,.963],[4.896,.944]]));
    add(ivory,wing([[4.896,.944],[5.156,.921]]));
    add(red,wing([[5.156,.921],[5.42,.881],[5.631,.767],[5.778,.51],[5.844,.041]]));
    add(nav[d>0?1:0],oval(d*5.767,2.772,-.872,.103,.068,.124,9));
    add(steel,rod([d*.433,1.158,-.955],[d*3.486,2.526,-1.393],.048),
      rod([d*.471,1.152,-.915],[d*3.415,2.505,-.039],.04),
      rod([d*1.779,1.807,-.83],[d*1.779,2.492,-.934],.026));
    add(trim,rod([d*.62,2.53,-1.661],[d*4.216,2.648,-1.569],.042));
    // 副翼铰链、尾撑张线和翼肋在斜光里显示出布面的弧度。
    add(steel,rod([d*1.731,2.588,.003],[d*4.293,2.699,.102],.014),
      rod([d*1.51,1.582,3.12],[d*.046,2.352,3.335],.012),
      rod([d*.402,1.529,.911],[d*.212,1.49,2.71],.021));
    for(const x of [1.56,2.35,3.14,3.93,4.54]){
      const f=x/5.83,k=2.498+f*f*.235;
      add(trim,rod([d*x,k+.104,-1.46+f*.056],[d*x,k+.18,-1.126+f*.072],.012));
    }
    add(enamel,rod([d*.391,1.151,-1.402],[d*TRACK,.375,AXLE],.091),
      rod([d*.38,1.262,.084],[d*TRACK,.384,AXLE],.064));
    add(metal,rod([d*.854,.656,-1.123],[d*TRACK,.375,AXLE],.047),
      X(d*TRACK,.375,AXLE,.089,.428,9));
    const tail=seg=>aero(d,seg,1.967,1.542,3.072,1.147,.08,15);
    add(ivory,tail([[.0,1],[1.578,.742]]));add(red,tail([[1.578,.742],[1.821,.532],[1.967,.028]]));
    add(steel,rod([d*.171,1.36,2.503],[d*1.312,1.553,3.031],.027));
    // 垂尾上的信封徽章。
    add(ivory,X(d*.054,2.216,3.193,.347,.024,30));
    add(enamel,B(d*.072,2.21,3.206,.021,.275,.466));
    add(amber,rod([d*.094,2.314,3.005],[d*.094,2.193,3.212],.024),
      rod([d*.094,2.193,3.212],[d*.094,2.321,3.404],.024));
    add(head,Z(d*1.202,2.52,-1.69,.098,.12,12));
  }
  add(enamel,rod([0,1.365,3.26],[0,.813,3.65],.06));
  add(rubber,X(0,.764,3.612,.171,.153,16));add(metal,X(0,.764,3.612,.075,.184,11));
  done();
  const wheels=mirror.map(d=>{
    const g=position(grp(),d*TRACK,WHEEL,AXLE),b=batch(g);aircraft.add(g);
    b.add(rubber,new T.TorusGeometry(.268,.106,10,27).rotateY(Q),X(0,0,0,.281,.198));
    b.add(steel,X(0,0,0,.205,.236));b.add(trim,X(0,0,0,.101,.265));
    for(let j=0;j<6;j++){
      const a=j*TAU/6;b.add(metal,X(0,.141*Math.cos(a),.141*Math.sin(a),.022,.243,7));
    }
    b.done();return g;
  });
  const light=new T.PointLight(0xff883d,2.25,7.5,1.26);scene.add(light);
  return (p,n)=>{
    aircraft.visible=p.visible;
    aircraft.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
    const foot=V(0,WHEEL+p.compress,AXLE).applyQuaternion(aircraft.quaternion);
    aircraft.position.set(p.x,p.alt+WHEEL-foot.y,0);
    for(const w of wheels){w.position.y=WHEEL+p.compress;w.rotation.x=-p.wheel;}
    motor.rotation.z=p.prop;
    disc.material.opacity=.095*p.spin;trace.material.opacity=.247*p.spin;
    position(light,p.x,.152,-1.71);light.intensity=(.18+1.94*n)*(1.+p.glow*2.3);
  };
}

// 每一排村民共用几何。肩、腿、灯笼和柔光的变换分别随步幅更新。
function villagers(scene){
  const count=40,all=[],rnd=random(883);
  const obj=new T.Object3D();
  const batch=(m,...geo)=>{
    const g=mg(geo);geo.forEach(o=>o.dispose());
    const inst=new T.InstancedMesh(g,m,count);inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
    inst.frustumCulled=false;scene.add(inst);all.push(inst);return inst;
  };
  const cloth=()=>new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
  const coats=batch(cloth(),new T.CylinderGeometry(.179,.244,.682,8).translate(0,.92,0),
    oval(0,1.183,0,.244,.127,.179,8));
  const faces=batch(cloth(),oval(0,1.441,0,.157,.185,.146,9));
  const hats=batch(cloth(),oval(0,1.553,0,.173,.131,.154,9),
    new T.CylinderGeometry(.18,.176,.067,9).translate(0,1.516,0),
    new T.CylinderGeometry(.194,.216,.082,9).translate(0,1.246,0),
    at(B(0,0,0,.079,.275,.062),.094,1.117,.153,0,0,.24));
  const leg=mirror.map(()=>batch(coat(0x24263a,9),B(0,-.316,0,.129,.656,.171),B(-.044,-.652,0,.19,.147,.213)));
  const arm=mirror.map(()=>batch(cloth(),oval(0,-.259,0,.088,.336,.086,7),B(0,-.599,0,.136,.144,.141)));
  const paper=batch(new T.ShaderMaterial({
    vertexShader:`varying vec3 layer;varying vec3 shape;
      void main(){shape=position;layer=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 layer;varying vec3 shape;
      void main(){
        float y=abs(shape.y)/.32;
        float line=.77+.23*abs(sin(shape.y*54.));
        vec3 core=mix(vec3(1.,.274,.039),vec3(1.,.901,.56),smoothstep(.24,.62,layer.g));
        vec3 col=core*(.92+.21*line-.63*y*y)+vec3(.0,.19,.089)*(1.-y);
        gl_FragColor=vec4(mix(vec3(.195,.057,.032),col,min(1.,layer.r)),1.);
      }`
  }),oval(0,0,0,.262,.319,.258,14));
  const handle=batch(coat(0x865b34),B(0,0,0,.57,.036,.034));
  const frame=batch(coat(0x7d2419,22),new T.CylinderGeometry(.154,.167,.063,12).translate(0,.284,0),
    new T.CylinderGeometry(.165,.142,.065,12).translate(0,-.285,0),
    B(0,-.408,0,.034,.221,.037),B(0,.426,0,.029,.242,.033),
    ...[-.164,0,.163].map(y=>new T.TorusGeometry(y?.222:.264,.011,4,12).rotateX(Q).translate(0,y,0)));
  const glowMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;varying vec3 strength;
      void main(){
        strength=instanceColor;v=position.xy;
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*length(instanceMatrix[0].xyz);p.z+=.13;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 v;varying vec3 strength;void main(){
      float r=length(v);
      float glow=exp(-r*5.12)+.37*exp(-r*2.36);
      gl_FragColor=vec4(strength,glow*(1.-smoothstep(.64,1.,r)));
    }`,
  });
  const aura=batch(glowMat,new T.PlaneGeometry(2,2));aura.renderOrder=5;
  const cool=batch(glowMat.clone(),new T.PlaneGeometry(2,2));cool.renderOrder=4;
  const cols=[0x7c241e,0x1c5b5a,0xa04421,0x273750,0x904737,0x194043];
  const caps=[0xf19c4c,0xf64420,0x7cacc1,0xffd183,0xebe1b4,0xbf3330];
  const figures=Array.from({length:count},(_,i)=>({
    seed:rnd(),h:.89+.2*rnd(),delay:rnd()*.14,
    color:new T.Color(cols[(i*17+3)%cols.length]),hat:new T.Color(caps[i%caps.length]),
  }));
  const glow=new T.Color(),temp=new T.Color(),skin=new T.Color(0xc67b4b);
  const put=(inst,i,x,y,z,size,angle=0,turn=0)=>{
    obj.position.set(x,y,z);obj.scale.setScalar(size);obj.rotation.set(0,turn,angle,'YXZ');
    obj.updateMatrix();inst.setMatrixAt(i,obj.matrix);
  };
  return (p,t,u,cam)=>{
    const base=Math.round((p.abs-54)/8);
    let j=0;
    for(let row=0;row<20;row++){
      const z0=8*(base+row-10),z=z0-p.abs;
      if(z>cam.position.z+4||z0>8.38)continue;
      for(const side of mirror){
        const i=j++,st=figures[((z0*2+side+41)%count+count)%count],age=t-.83-.0188*(8-z0)-st.delay;
        const on=sm(0,.28,age),pace=sm(-.26,1.14,age);
        const walk=Math.sin(age*11.53+st.seed*18.2)*sm(-.42,.14,age)*(1-pace);
        const gate=Math.abs(z0-p.origin)<.24;
        const raise=gate?p.raise:0,bright=gate?p.glow:0;
        const x=side*(8.383+(1-pace)*(5.1+st.seed*1.52));
        const y=.055+.063*Math.abs(walk),stride=st.h;
        const tilt=side*(-.073*(1-pace)+.021*Math.sin(t*3.+st.seed*7)),turn=-side*.847;
        coats.setColorAt(i,st.color);faces.setColorAt(i,skin);hats.setColorAt(i,st.hat);
        put(coats,i,x,y,z,stride,tilt,turn);
        put(faces,i,x,y,z,stride,tilt,turn);
        put(hats,i,x,y,z,stride,tilt,turn);
        for(let b=0;b<2;b++){
          const k=b?1:-1,a=(walk*.763+.124)*k;arm[b].setColorAt(i,st.color);
          put(leg[b],i,x+.041*k,y+.648*stride,z+.105*k,stride,a,-side*.26);
        }
        const a=-side*(1.626+.105*walk+.13*Math.sin(t*2.16+st.seed*7)+1.03*raise);
        const shoulder=x-.137*side,h=1.18*stride+y;
        put(arm[0],i,shoulder,h,z+.102,stride,a);
        put(arm[1],i,x+.145*side,h-.008,z-.158,stride,.67*walk+.22*side);
        const lx=shoulder+.598*Math.sin(a)*stride,ly=h-.598*Math.cos(a)*stride;
        const b=.096+1.129*raise,swing=.57*stride;
        const len=(gate?1.073:.836)*(.86+st.h*.17);
        const X=lx-side*Math.cos(b)*swing,Y=ly+Math.sin(b)*swing-.529*len,Z=z+.12;
        put(handle,i,(lx+X)/2,ly+.5*Math.sin(b)*swing,Z,stride,-side*b);
        put(paper,i,X,Y,Z,len,.084*walk);put(frame,i,X,Y,Z,len,.084*walk);
        const flicker=.89+.063*Math.sin(t*7.35+st.seed*8.)+.047*Math.cos(3*t+st.seed*54);
        temp.setRGB(.026+1.44*on,.006+.152*on+bright*.48,.002+.009*on+bright*.11);
        paper.setColorAt(i,temp);
        const scale=clamp(1.536+Math.hypot(cam.position.x-X,cam.position.z-Z)*.024,1.3,5.2);
        const k=on*flicker*(.851+bright*.87);
        glow.setRGB(1.394*k,(.298+.252*bright)*k,.063*k);
        put(aura,i,X,Y,Z,scale*len);aura.setColorAt(i,glow);
        glow.setRGB(.54,.96,1.46).multiplyScalar(u.power.value);
        put(cool,i,6.673*side,.148,z-4.,scale);cool.setColorAt(i,glow);
      }
    }
    for(const o of all){o.count=j;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;}
    cool.visible=u.power.value>.001;
  };
}

function spray(scene){
  const rng=random(771),pos=[],seed=[];
  for(let i=0;i<136;i++){pos.push(0,0,0);seed.push(rng(),rng(),rng(),i%2?1:-1);}
  const g=new T.BufferGeometry(),age={value:0},x={value:0},scale={value:1};
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('seed',new T.Float32BufferAttribute(seed,4));
  const cloud=new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{age,x,scale},
    vertexShader:`attribute vec4 seed;uniform float age,x,scale;varying float a;void main(){
      float t=max(0.,age-seed.x*.442),z=seed.y;
      vec3 p=vec3(x+seed.w*(1.11+t*(.47+seed.z*1.48)),.032+t*(1.64+.83*z)-3.51*t*t,-1.035+t*(7.1+7.1*z));
      a=smoothstep(0.,.069,t)*(1.-smoothstep(.31,.72,t))*step(0.,p.y);
      vec4 q=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*q;gl_PointSize=scale*(.025+.23*t)/max(1.,-q.z);
    }`,
    fragmentShader:`varying float a;void main(){
      float v=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.91,.841,.695,.494*a*(1.-smoothstep(.16,.5,v)));
    }`,
  }));
  cloud.frustumCulled=false;scene.add(cloud);
  return (p,height)=>{age.value=p.vapor;x.value=p.x;scale.value=height;cloud.visible=p.vapor>0&&p.vapor<1.12;};
}

// 跑道沿 -Z 延伸。机轮触白线相位 .78，门灯举起时段 .68 至 .88。
const SPEED=14,SPIN=4.137*TAU;
function flight(u,t){
  const d=Math.max(.0,1.-u/.78);
  const pulse=sm(.669,.681,u)*(1-sm(.88,.895,u));
  return {
    x:-1.4*d*d+.716*d*Math.sin(u*7.14),
    z:-AXLE+(.78-u)*5*SPEED,alt:.165+5.83*Math.pow(d,1.225)+.167*sm(.832,1,u),
    roll:-.19*d*Math.cos(u*5.79)+.022*d*Math.sin(t*3.27),
    pitch:-.105*d+.087*sm(.46,.78,u)+.009*d*Math.sin(t*3.4),
    yaw:-.078*d*Math.sin(u*5.491+.57),
    distance:15.23+1.44*sm(.1,.785,u),azimuth:.399+.493*sm(.095,.85,u),
    cameraHeight:3.96-.822*sm(0,.78,u),
    focus:1.53,lead:-.631,glow:pulse,raise:sm(.593,.703,u)*(1.-sm(.857,.955,u)),flash:Math.exp(-Math.pow((u-.78)/.042,2)),
    prop:t*SPIN,spin:1,wheel:0,compress:0,vapor:0,visible:true,
  };
}
const initial=flight(0,0);
function route(){
  let last=null,from=null,origin=0,next=0;
  return (phase,u,t)=>{
    if(!last||phase!==last.phase||u<last.u-.01||t<last.t){
      const prev=last?.p;
      if(phase==='lights'||t<(last?.t??0)){origin=next=0;from=null;}
      if(phase==='approach'){origin=last?.phase==='miss'?next:0;from=null;}
      else if(phase==='miss'||phase==='taxi'){
        from=last?.phase==='approach'?prev:flight(phase==='miss'?1:.78,t);
        if(phase==='miss')next=origin-8*Math.round((initial.z-from.z+SPEED*2.2)/8);
      }
    }
    let p;
    if(phase==='lights'){
      p=flight(0,t);p.z+=(1-u)*4*SPEED;p.alt+=(1-u)*4.87;
    }else if(phase==='miss'){
      // 复飞时抬头越过旧灯列，下一次对正前方的另一组灯。
      const k=sm(0,1,u),a=flight(0,t),arc=Math.sin(u*Math.PI);
      p={...from};
      for(const key of ['x','alt','roll','pitch','yaw','distance','azimuth','cameraHeight','focus','lead'])
        p[key]=lerp(from[key],a[key],k);
      p.z=lerp(from.z,initial.z+next-origin,u);
      p.pitch+=.276*arc;p.roll+=.213*arc;p.x+=1.077*arc;
      p.alt=Math.max(.072,p.alt-.113*Math.sin(TAU*u)+.744*arc*k);
      p.raise=from.raise*(1-sm(0,.21,u));p.glow=from.glow*(1-sm(0,.16,u));p.flash=0;p.prop=t*SPIN;
    }else if(phase==='taxi'){
      const sec=u*3.2,ground=.212+Math.min(.22,from.alt*.211),a=sec-ground;
      p={...from};
      const travel=SPEED*sec-5.86*sec*u;
      p.z=from.z-travel;
      p.alt=from.alt*(1-sm(0,ground,sec))+.042*Math.sin(Math.PI*clamp(a/.218));
      p.compress=a>0?.081*Math.sin(Math.PI*clamp(a/.143))+.014*sm(.14,.21,a):0;
      p.pitch=lerp(from.pitch,.123,sm(0,1.963,sec))+.013*Math.sin(a*17.)*Math.exp(-Math.max(0,a)*5.)*sm(0,.06,a);
      p.yaw=from.yaw*(1-sm(0,.51,sec));p.x=from.x*(1-sm(0,2.21,sec));p.roll=from.roll*(1-sm(0,.21,sec));
      p.wheel=Math.max(0,travel-SPEED*ground+5.86*ground*ground/3.2)/WHEEL;
      const brake=clamp(sec/1.39);
      p.prop=from.prop+SPIN*1.39*(brake-brake*brake+.333333*brake*brake*brake);
      p.spin=(1.-brake)**2;p.vapor=a;
      const curve=sm(0,1,u);
      p.distance=lerp(from.distance,13.05,curve);p.azimuth=lerp(from.azimuth,2.17,curve);
      p.cameraHeight=lerp(from.cameraHeight,2.42,curve);
      p.lead=lerp(from.lead,-1.01,curve);p.focus=lerp(from.focus,1.584,curve);
      p.raise=from.raise*(1-sm(.17,.92,sec));p.glow=from.glow*(1-sm(.13,.75,sec));p.flash=from.flash*(1-sm(0,.167,sec))+sm(0,.18,sec)*Math.exp(-Math.pow(a/.099,2));
    }else p=flight(u,t);
    p.cover=phase==='miss'?1.-sm(.39,.53,u)+sm(.55,.816,u):1;
    p.origin=origin;p.abs=p.z+origin;
    if(phase==='miss'&&u>.54){p.origin=next;p.z=p.abs-next;}
    p.phase=phase;p.u=u;
    last={phase,u,t,p};
    return p;
  };
}
function cameraShot(cam,p,w,h){
  const radius=p.distance*(1.+.069*sm(1.9,1.61,w/h)),az=p.azimuth;
  const pos=V(p.x+radius*Math.sin(az),p.alt+p.cameraHeight,radius*Math.cos(az));
  const target=V(p.x,p.alt+p.focus,p.lead);
  let fov=37;
  if(p.phase==='lights'){
    const a=p.u,u=sm(.294,1,a),v=sm(.5,1,a);
    const fresh=V(5.23-4.38*a,2.61+1.78*a,18.131+3.6*a-p.abs);
    const fix=V(-.5,.852,-11.24-p.abs);
    pos.lerpVectors(fresh,pos,u);pos.y+=1.9*Math.sin(u*Math.PI);
    target.lerpVectors(fix,target,v);
    fov=lerp(43,37,u);
    p.visible=pos.z>.1;
  }
  cam.position.copy(pos);cam.up.set(0,1,0);cam.lookAt(target);
  cam.rotateZ(-p.roll*.27);
  cam.aspect=w/h;cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
}

export function makeRunway(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,2,.126,1100);
  const u={
    time:{value:0},night:{value:0},along:{value:0},mark:{value:0},power:{value:1},
    lights:{value:0},cover:{value:1},flash:{value:0},signal:{value:0},x:{value:0},alt:{value:0},
  };
  scene.fog=new T.Fog(0x44465f,42,188);
  const sky=backdrop(scene,u),road=ground(scene,u),homes=village(scene);
  const people=villagers(scene),aero=airframe(scene),dust=spray(scene);
  const motion=route(),fill=new T.HemisphereLight(0x9ebeff,0x946968,1.55);
  const key=new T.DirectionalLight(0xffc994,2.74),edge=new T.DirectionalLight(0x7dc2ed,1.41);
  key.position.set(-6.2,5.6,-4.7);edge.position.set(4.296,4.669,3.325);scene.add(fill,key,edge);
  const viewport=new T.Vector4(),scissor=new T.Vector4();
  let disposed=false;
  function render(r,state){
    if(disposed||!state||!state.w||!state.h)return;
    const {phase,t,w,h}=state,delta=clamp(state.u);
    const p=motion(phase,delta,t);
    cameraShot(cam,p,w,h);
    const litTime=phase==='lights'?4*delta:4;
    const power=phase==='lights'?1.-sm(.348,.42,litTime)+.416*sm(.434,.472,litTime)*(1-sm(.48,.553,litTime)):0;
    const night=(1.-power)*(1.-.777*sm(1.04,3.75,litTime));
    u.time.value=t;u.night.value=night;u.power.value=power;
    u.along.value=p.abs;u.mark.value=p.z;u.lights.value=(phase==='lights'?litTime:Math.max(4,t))-1.21;
    u.cover.value=p.cover;u.signal.value=p.glow;u.flash.value=p.flash;u.x.value=p.x;u.alt.value=p.alt;
    fill.intensity=1.387-night*.574;key.intensity=2.61-night*1.243;edge.intensity=1.412-night*.57;
    sky(-213*Math.tanh(p.abs/213));road(p);homes(p.abs,night);
    people(p,t,u,cam);aero(p,1.-night);dust(p,r.domElement.height);
    const target=r.getRenderTarget(),face=r.getActiveCubeFace(),mip=r.getActiveMipmapLevel();
    const color=r.outputColorSpace,tone=r.toneMapping,auto=r.autoClear,shadow=r.shadowMap.enabled;
    const testing=r.getScissorTest();r.getViewport(viewport);r.getScissor(scissor);
    try{
      r.setRenderTarget(null);r.setScissorTest(false);
      const d=r.getPixelRatio();r.setViewport(0,0,r.domElement.width/d,r.domElement.height/d);
      r.autoClear=false;r.shadowMap.enabled=false;r.toneMapping=T.NoToneMapping;
      r.outputColorSpace=T.SRGBColorSpace;
      r.clear(true,true,true);r.render(scene,cam);
    }finally{
      r.autoClear=auto;r.shadowMap.enabled=shadow;r.toneMapping=tone;r.outputColorSpace=color;
      r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(testing);
      r.setRenderTarget(target,face,mip);
    }
  }
  function dispose(){
    if(disposed)return;disposed=true;
    const all=new Set();
    scene.traverse(o=>{
      if(o.isInstancedMesh)all.add(o);
      if(o.geometry)all.add(o.geometry);
      if(o.material)for(const m of [].concat(o.material)){all.add(m);if(m.map)all.add(m.map);}
    });
    for(const x of all)x.dispose();scene.clear();
  }
  return {render,dispose};
}

// 雪岭上空的渡鸦截击机。机头朝局部 -Z，弯曲翼面与邮机共用截面生成器。
// 只在铁链飞过的三秒参与渲染。机身掠过发动机背后，链条接近桨时进入近景。
export function makeFlyby(scene){
  const aircraft=grp(),rotor=grp(),fragment=grp();
  const dark=coat(0x18232c,66,.85),wing=coat(0x3e5462,50,.85),metal=coat(0x91a4aa,46,.9);
  const red=coat(0xb32519,32,.65),brass=coat(0xcfa853,55,.82),black=coat(0x060d11,58,.45);
  const glass=coat(0x426c82,120,2),light=lit(0xff7635),tip=lit(0xffdf96);
  for(const m of [dark,wing,red,glass,metal])m.side=T.DoubleSide;
  const {add,done}=batch(aircraft);
  const trunk=[[-2.66,.49,.56,0],[-2,.62,.69,0],[-.84,.67,.7,0],
    [.51,.56,.55,.05],[1.48,.34,.37,.11],[2.74,.17,.2,.2],[3.44,.045,.04,.25]];
  add(dark,shell(trunk),Z(0,0,-2.45,.68,.57),oval(0,0,-2.75,.535,.535,.11));
  add(wing,shell(trunk.map(([z,r,h,y])=>[z,r*1.01,h*1.01,y]),.96*Q,2.96*Q,14));
  add(red,Z(0,0,-2.665,.692,.16),rim(0,0,-2.74,.65,.033));
  add(black,Z(0,0,-2.76,.54,.08),B(0,-.67,.38,.55,.2,1.66));
  add(metal,rim(0,0,-2.24,.67,.032),rim(0,0,-2.8,.58,.037),Z(0,0,-2.86,.16,.35));
  for(let i=0;i<9;i++){
    const a=TAU*i/9,x=Math.sin(a),y=Math.cos(a);
    add(wing,rod([.21*x,.21*y,-2.85],[.475*x,.475*y,-2.85],.095,6));
    add(brass,Z(x*.4,y*.4,-2.93,.052,.056,6));
  }
  add(glass,shell([[-1.55,.38,.1,.57],[-.98,.50,.53,.56],[-.24,.48,.55,.55],[.79,.32,.12,.51]],0,2*Q,12));
  add(dark,shell([[-1.08,.504,.53,.569],[-.98,.523,.557,.567]],0,2*Q,12),
    shell([[-.33,.51,.57,.56],[-.24,.49,.57,.56]],0,2*Q,12));
  add(wing,rod([0,.22,3.12],[0,1.5,3.26],.132));
  // 垂尾、折角白标与机身两侧的绞盘。
  const fin=new T.Shape();
  fin.moveTo(1.78,.23);fin.lineTo(2.92,1.54);fin.lineTo(3.43,1.48);fin.lineTo(3.38,.21);fin.closePath();
  add(dark,new T.ExtrudeGeometry(fin,{depth:.1,bevelEnabled:false}).translate(0,0,-.05).rotateY(-Q));
  add(red,B(0,1.34,3.09,.13,.18,.67));
  for(const d of mirror){
    add(wing,aero(d,[[.12,1],[2.1,.90],[3.79,.60],[4.27,.49]],4.9,-.10,-.76,1.95,.26,14),
      aero(d,[[0,1],[1.49,.66],[1.78,.35],[1.87,.03]],1.88,.32,2.69,1.25,.08,10));
    add(red,aero(d,[[4.27,.49],[4.73,.39],[4.89,.045]],4.9,-.092,-.76,1.95,.26,14));
    add(light,oval(4.78*d,.145,-.72,.096,.083,.126,8));
    add(metal,rod([d*.48,.22,-1.99],[d*.6,.13,-1.29],.053),
        rod([d*.21,.29,2.5],[d*1.37,.43,2.81],.025),
        rod([d*.565,.49,-1.26],[d*.615,.42,-.235],.04),
        rod([d*.071,.93,2.67],[d*.071,.67,3.11],.077),
        rod([d*.071,.67,3.11],[d*.071,.93,3.30],.077));
    add(black,X(.36*d,-.58,.35,.31,.19,14));
    add(brass,X(.48*d,-.58,.35,.21,.072,14),rod([d*.48,-.58,.35],[0,-.97,.35],.04));
    // 艉侧一条红色折带。
    add(red,rod([d*.585,.16,.4],[d*.542,-.12,.59],.11),rod([d*.542,-.12,.59],[d*.341,.035,1.54],.11));
    add(tip,oval(.34*d,-.14,-2.96,.052,.065,.10,7));
  }
  done();
  const blade=batch(rotor);
  for(let i=0;i<3;i++){
    const a=TAU*i/3;
    blade.add(black,oval(0,.87,0,.125,.89,.055,9).rotateZ(a));
    blade.add(brass,B(0,1.565,0,.174,.12,.07).rotateZ(a));
  }
  blade.add(red,oval(0,0,0,.27,.27,.37));blade.done();
  rotor.position.z=-3.04;aircraft.add(rotor);
  const blur=new T.MeshBasicMaterial({color:0xb1cfce,opacity:.105,transparent:true,depthWrite:false,side:T.DoubleSide});
  part(rotor,new T.CircleGeometry(1.72,34),blur);
  const links=new T.InstancedMesh(new T.TorusGeometry(.205,.073,6,14).scale(1.25,.73,1),coat(0xd1c5ae,45,1.05),14);
  links.frustumCulled=false;
  const weight=grp(),shackle=batch(weight);
  shackle.add(dark,X(0,0,0,.20,.57,9));
  shackle.add(red,X(.16,0,0,.215,.114,9),X(-.16,0,0,.215,.114,9));shackle.done();
  const chip=batch(fragment);
  chip.add(black,B(.46,0,0,.92,.22,.114));chip.add(brass,B(.91,0,0,.19,.205,.125));chip.done();
  const root=grp(aircraft,links,weight,fragment);root.visible=false;scene.add(root);
  const mover=new T.Object3D(), axis=V(1,0,0), twist=V(1,0,0);
  const hide=()=>{root.visible=false};
  function step(g,t,d){
    if(!t||t>=3.15){hide();return;}
    const w=g.w,h=g.h,c=g.cam,o=g.scr(V(0,0,0));
    root.visible=true;
    const u=t/2.30, z=o.d+Math.max(9,o.d*.45);
    const x=w*(.5+d*(.72-1.53*u)), y=h*(.35-.080*Math.sin(u*Math.PI));
    const unit=z/(o.d*o.k);
    const k=unit*h*(.066+.015*Math.sin(u*Math.PI));
    aircraft.visible=u<1.045;
    aircraft.position.copy(g.wld(x,y,z));
    aircraft.scale.setScalar(k);
    aircraft.quaternion.copy(c.quaternion).multiply(new T.Quaternion().setFromEuler(
      new T.Euler(.10-.22*u,d*(1.19+.63*u),d*(-.44+.14*Math.sin(u*TAU)),'YXZ')));
    rotor.rotation.z=t*48;
    const after=t-1.7, f=clamp((t-.65)/1.05);
    links.visible=weight.visible=t>.65&&after<.86;
    const target=g.scr(V(d*3.4,2.6,.83));
    if(links.visible){
      // 链条从机腹放开，先下垂，飞过桨盘后整体往下坠。首尾链环间距固定。
      const elapsed=Math.max(0,after);
      const D=lerp(z,o.d-2.6,sm(0,.86,f));
      const size=h*.076*D/(o.d*o.k);
      const ax=lerp(w*(.5+d*.29),target.x,f)+d*h*(f*(1-f)*.38+elapsed*.66);
      const ay=lerp(h*.34,target.y,f*f)+h*(.12*Math.sin(f*Math.PI)+elapsed*elapsed*1.64-.16*elapsed);
      let prev=g.wld(ax,ay,D);
      weight.position.copy(prev);weight.rotation.set(.71*t,3.1*t,7*t);
      weight.scale.setScalar(size*1.2);
      for(let i=0;i<links.count;i++){
        const angle=(d>0 ? 0 : Math.PI) + d*(-.90+f*1.45+i*.068+Math.sin(t*7+i*.47)*.28+2.5*elapsed);
        const dir=V(Math.cos(angle),Math.sin(angle),.16*Math.sin(i*.53+t*6)).normalize().applyQuaternion(c.quaternion);
        mover.position.copy(prev).addScaledVector(dir,.39*size);
        mover.scale.setScalar(size);
        mover.quaternion.setFromUnitVectors(axis,dir).multiply(new T.Quaternion().setFromAxisAngle(twist,i%2?1.96:.43));
        mover.updateMatrix();links.setMatrixAt(i,mover.matrix);prev=mover.position.clone();
      }
      links.instanceMatrix.needsUpdate=true;
    }
    fragment.visible=after>0;
    if(fragment.visible){
      fragment.position.copy(g.wld(target.x+d*after*.96*h,target.y+h*(1.64*after*after-after*.66),o.d-2.5));
      fragment.scale.setScalar(h*.104/o.k);fragment.rotation.set(after*6,after*4,after*12);
    }
  }
  return {step,hide};
}
