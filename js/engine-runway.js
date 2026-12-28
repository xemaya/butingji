import { makeLens } from './engine-grade.js';
// 雪谷夜邮。世界轴 Y 向上，跑道沿 -Z，距离按游戏内米计。
// 机轮的地面投影是计时参照，灯与落点都是场景实物，HUD 与输入由调用方处理。
import { makeAirfield } from './engine-airfield.js';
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
// 积雪和跑道共用一张曲面。灯笼、灯架与机翼在湿跑道上分别留下暖光和轮影。
const roadF=`varying vec2 here;
uniform sampler2D reflected;
uniform vec2 dim;
uniform float night,power,along,mark,lights,signal,flash,x,alt,cover;
${noise}
float period(float v,float d){return abs(fract(v/d+.5)-.5)*d;}
float block(vec2 p,vec2 r,float aa){return 1.-smoothstep(.0,aa,max(abs(p.x)-r.x,abs(p.y)-r.y));}
void main(){
  vec2 p=here+vec2(0.,along);float dx=abs(p.x),dist=length(here-cameraPosition.xz),z=here.y+mark;
  float aa=.008+min(.231,max(fwidth(p.x),fwidth(p.y)));
  float grain=n(p*.49),wet=n(p*vec2(3.8,.16)),ice=oct(p*.19+1.23);
  vec2 dUV=gl_FragCoord.xy/dim;
  float grit=oct(p*3.1);
  float chip=n(p*54.);
  float wear=oct(vec2(p.x*3.2,p.y*.35));
  float broken=smoothstep(.28,.59,grit*.46+wear*.64);
  vec2 warp=vec2(n(p*8.2)-.5,oct(vec2(p.x*9.,p.y*22.))-.5);
  vec2 pick=vec2(1.-dUV.x,dUV.y)+warp*vec2(.009,.073)*(.43+grit);
  vec3 reflection=texture2D(reflected,pick).rgb;
  float rough=.42*(1.-smoothstep(.16,1.92,abs(dx-1.16)))+.55*broken;
  vec3 runway=vec3(.096,.126,.17)*(.68+.4*grain+.18*wet)+.069*(chip-.46)+.063*(grit-.4);
  runway*=1.-.32*exp(-abs(dx-1.2)*4.1);
  runway=mix(runway,reflection,clamp(.13+rough*.49-.11*chip,.06,.55));
  runway+=vec3(.046,.081,.109)*grain*broken*wet;
  runway-=.036*block(vec2(period(p.x,4.71),0.),vec2(.009,2.),aa*.21);
  runway*=1.-.171*exp(-abs(dx-1.23)*2.8);
  vec3 field=mix(vec3(.215,.274,.358),vec3(.433,.511,.612),smoothstep(.28,.73,ice));
  float salt=oct(p*1.57);
  field*=.78+.37*grain+.163*chip-.127*grit;
  field-=.1*exp(-abs(dx-8.28)*2.)+.057*exp(-abs(dx-10.31)*6.);
  vec3 c=mix(runway,field*(.91+.14*grain),smoothstep(6.84,7.44,dx+.68*(grain-.5)+.5*salt));
  float chunks=step(.77,grit*1.2+salt*.21)*smoothstep(2.8,6.95,dx);
  c=mix(c,vec3(.377,.461,.556),chunks*.66*salt);
  float edge=1.-smoothstep(.047,.071+.5*aa,abs(dx-6.84));
  float center=block(vec2(p.x,period(p.y,11.4)),vec2(.105,1.86),aa);
  c=mix(c,vec3(.53,.54,.57),max(.74*center,.72*edge)*(.66+.31*grain));
  float stripes=block(vec2(period(dx+.22,.87),abs(z)-3.13),vec2(.238,1.67),aa);
  stripes*=smoothstep(1.73,1.93,dx)*(1.-smoothstep(5.88,6.09,dx));
  float line=block(vec2(p.x,z),vec2(6.89,.218),aa);
  c=mix(c,vec3(.742,.724,.687),cover*max(line,.92*stripes)*(.7+.18*wet+.12*chip));
  c*=1.-.34*night;
  c+=vec3(.093,.81,.535)*(.70*signal+.43*flash)*(1.-smoothstep(0.,1.46,abs(z)))*(1.-smoothstep(7.,9.6,dx));
  c+=vec3(.136,.5,.313)*signal*stripes;
  float rg=period(p.y,8.),rail=abs(dx-7.91),wave=smoothstep(-.22,.12,lights+clamp(p.y,-120.,35.)*.0142);
  float lp=exp(-.36*rail*rail-.46*rg*rg);
  c+=vec3(.93,.327,.031)*wave*(.64*lp+.47*exp(-.8*rail-.41*rg)*(wet*wet+.18));
  float pole=abs(dx-19.3);
  c+=vec3(.41,.183,.036)*exp(-.041*pole*pole-.1*period(p.y+117.,29.)*period(p.y+117.,29.))*(.68+.32*grit);
  c*=1.-.36*smoothstep(18.,24.,dx);
  c+=vec3(.785,.31,.034)*wave*.45*exp(-1.9*rail-.27*rg)*(chip*.63+grit*.72);
  float boot=exp(-21.*rail*rail-4.02*rg*rg);
  c*=1.-.54*wave*boot;
  c+=vec3(.32,.59,.74)*power*exp(-.9*abs(dx-6.55)-.76*period(p.y+4.,8.))*.75;
  c+=vec3(.046,.89,.456)*signal*exp(-.28*z*z-.68*abs(dx-5.41))*(.68+.51*wet);
  vec2 r=here-vec2(x,0.);float spread=.16+.28*alt,fade=1./(1.+alt*.27);
  vec2 q=r+vec2(.32+alt*.46,.09+alt*.17);
  float wing=block(q+vec2(0.,.57),vec2(5.31,.91),.61+spread);
  float fuse=block(q,vec2(.61,3.19),.58+spread),tail=block(q-vec2(0.,3.02),vec2(1.93,.51),.55+spread);
  c*=1.-.478*fade*max(max(wing,fuse),tail);
  float wheel=exp(-length(vec2(abs(r.x)-1.114,r.y+1.035)*vec2(2.83,1.74))*(3.5/(.65+alt)));
  c*=1.-.859*wheel*fade;
  vec2 spot=vec2(r.x*.164,(r.y+7.91+alt*1.7)*.109);
  c+=vec3(.216,.151,.074)*exp(-dot(spot,spot)*1.82)*fade*(.887+wet*.24);
  c=mix(c,vec3(.225,.305,.404)*(1.-.28*night),smoothstep(30.,152.,dist));gl_FragColor=vec4(c,1.);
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
    g.add(body,B(x,.041,0,.524,.082,.396),B(x,.243,0,.242,.407,.223),B(x,.418,0,.473,.126,.34));
    g.add(body,B(x,.637,0,.382,.05,.30));
    g.add(band,B(x,.342,0,.166,.107,.16));
    g.add(amber,B(x,.547,0,.351,.143,.266));
    for(let j=0;j<3;j++)g.add(amber,B(d*(3.62+j*.734),.018,.0,.447,.024,.198));
  }
  p.done();g.done();
  // 跑道灯自己的光晕，掐了就一起没
  const at0=[];for(const d of mirror)for(let i=-14;i<=12;i++)at0.push(d*6.67,.2,i*8-4);const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(at0,3));
  const halo=new T.Points(gg,new T.ShaderMaterial({uniforms:{power:u.power,height:u.px??={value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'uniform float height;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);a=1.-smoothstep(80.,190.,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp(2.6*height*projectionMatrix[1][1]/max(-v.z,2.),7.,150.);}',
    fragmentShader:'uniform float power;varying float a;void main(){float l=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.62,.88,1.)*(exp(-l*9.)*.9*(1.-smoothstep(.34,.5,l))+exp(-l*l*420.)*1.4),a*power);}'}));
  halo.frustumCulled=false;halo.renderOrder=6;poles.add(halo);
  return {floor,step(pose){
    halo.visible=u.power.value>.01;
    poles.position.z=-pose.abs+(pose.visible||pose.phase!=='lights'?Math.round(pose.abs/8)*8:-16); // 开头的远景离飞机很远，灯架跟着镜头走
    gate.position.z=-pose.z;gate.visible=pose.z>=-18&&pose.cover>.02;
    const k=u.power.value;
    cold.color.setRGB(.011+.53*k,.019+.82*k,.028+.97*k);
    amber.color.setRGB(.023+.655*k+.13*pose.glow,.041+.735*k+pose.glow,.064+.671*k+.72*pose.glow);
  }};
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
// 翼面是带肋的涂布，机身是铆接蒙皮。使用模型坐标，斜穿镜头时接缝不会游移。
function weatherSkin(mat,glass=false){
  mat.customProgramCacheKey=()=>glass?'cockpit':'mail-skin';
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 panel;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npanel=position;');
    s.fragmentShader='varying vec3 panel;\n'+noise+'\n'+s.fragmentShader;
    if(glass){
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 spec=reflect(-normalize(vViewPosition),normal);
        float band=smoothstep(.22,.8,spec.y);
        outgoingLight=mix(outgoingLight*.6,vec3(.27,.46,.58),band*.65);
        outgoingLight+=vec3(.245,.243,.215)*exp(-16.*abs(spec.y-.25));
        #include <opaque_fragment>
      `);
      return;
    }
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=panel;
      vec2 q=p.zy+vec2(.0095,.45)*p.x;
      float cloth=step(2.3,p.y)*step(.585,abs(p.x));
      q=mix(q,p.xz,cloth);
      // 蒙皮拼缝和缝边的漆磨。远到不足一像素时，按覆盖率逐步收掉铆钉图案。
      vec2 uv=q*vec2(1.98,3.05)+vec2(.2,.7);
      float fw=clamp(fwidth(uv.x),.018,.425);
      float seam=abs(fract(uv.x)-.5);
      float crease=1.-smoothstep(.01,.019+fw,seam);
      float hole=length(abs(fract(uv*vec2(1.,3.)+vec2(.067,.0))-.5));
      float rivets=(1.-smoothstep(.015,.094+fw,hole))*(1.-smoothstep(.083,.24,fw));
      float scuff=oct(q*vec2(13.,37.)),fleck=n(q*157.);
      float grime=1.-smoothstep(.48,1.32,p.y);
      float weather=mix(.68,1.04,scuff)+.045*fleck;
      float weld=(.245+.35*cloth)*crease+.32*rivets;
      float panelShade=1.-.32*step(.90,fract(3.3*(p.y+.23)))*(1.-cloth)*step(1.2,p.z);
      diffuseColor.rgb*=weather*panelShade*(1.-weld-.45*grime);
      diffuseColor.rgb+=vec3(.07,.083,.096)*smoothstep(.54,.8,fleck)*crease;
      if(p.z>-.95&&p.z<.45&&p.y<2.45)
        diffuseColor.rgb*=.61+.39*smoothstep(.0,.8,abs(p.x));
    `).replace('#include <opaque_fragment>',`
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
      outgoingLight+=vec3(.19,.31,.427)*(edge*.65+.215*exp(-11.*abs(ray.y-.12)));
      outgoingLight+=vec3(.105,.057,.02)*exp(-11.*abs(ray.y+.3))*(.7+.25*sin(6.*ray.x));
      #include <opaque_fragment>
    `);
  };
}

export function airframe(scene){
  const aircraft=grp(),motor=grp();scene.add(aircraft);aircraft.add(motor);
  const {add,done}=batch(aircraft),rot=batch(motor);
  const enamel=coat(0x1c6562,54,.9),metal=coat(0xb1b2ae,65,.97),trim=coat(0xd39c4b,51,.85);
  const steel=coat(0x34465b,67,.86),coal=coat(0x141a24,18,.21),rubber=coat(0x10131a,12,.06);
  const ivory=coat(0xead8a0,26,.44),red=coat(0xe44122,39,.59),amber=coat(0xffb946,31,.41);
  const glass=coat(0x243948,114,1.81);
  for(const m of [enamel,red,ivory,amber,trim])weatherSkin(m);
  weatherSkin(glass,true);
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
    // 避免从侧面透见空机舱。夹层玻璃闭合在前后两道窗框之内。
    add(glass,at(B(0,0,0,.028,.51,1.02),d*.533,2.164,-.769,0,0,d*.078));
    add(steel,rod([d*.548,1.885,-.811],[d*.541,2.464,-.766],.021),
      rod([d*.482,1.841,.513],[d*.476,2.399,.289],.023));
    add(metal,X(d*.179,2.135,-.453,.128,.118,14));
    for(let j=0;j<7;j++){
      add(metal,oval(d*(.689-j*.002),1.638,-1.977+j*.097,.022,.021,.024,7));
    }
    // 布翼外设灯座，尾翼下各一根交叉钢索。
    add(steel,rod([d*5.597,2.735,-.86],[d*5.766,2.761,-.87],.070),
      rod([d*1.539,1.49,3.156],[d*.092,1.275,3.041],.016),
      rod([d*1.495,1.52,3.016],[d*.034,2.153,3.019],.012));
    add(trim,rod([d*.369,1.74,1.37],[d*.241,1.639,2.637],.023));
    // 机尾的收报天线和绷线。
    add(steel,rod([d*.023,2.614,.018],[d*.026,2.862,3.219],.009,6));
    add(glass,at(B(0,0,0,.071,.429,.65),d*.49,2.103,.156,.18,0,0));
    const wing=seg=>aero(d,seg,5.83,2.498,-.813,1.978,.235);
    add(ivory,wing([[0,1.041],[1.168,1.039],[3.23,1.005],[4.542,.963]]));
    add(red,wing([[4.542,.963],[4.896,.944]]));
    add(ivory,wing([[4.896,.944],[5.156,.921]]));
    add(red,wing([[5.156,.921],[5.42,.881],[5.631,.767],[5.778,.51],[5.844,.041]]));
    add(nav[d>0?1:0],oval(d*5.767,2.772,-.872,.103,.068,.124,9));
    add(steel,rod([d*.433,1.158,-.955],[d*3.486,2.569,-1.393],.048),
      rod([d*.471,1.152,-.915],[d*3.415,2.598,-.039],.04),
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
    const blink=sm(.94,1,Math.cos(4.7*p.t));
    nav[0].color.setRGB(.596+.4*blink,.042,.024);nav[1].color.setRGB(.062,.56+.44*blink,.45+.45*blink);
    position(light,p.x,.152,-1.71);light.intensity=(.18+1.94*n)*(1.+p.glow*2.3);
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

// 跑道沿 -Z 延伸。机轮触白线相位 .78，两侧着陆灯同步点亮。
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
    cameraHeight:3.38+.21*sm(0,.78,u),
    focus:1.53,lead:-.631,glow:pulse,raise:sm(.593,.703,u)*(1.-sm(.857,.955,u)),flash:Math.exp(-Math.pow((u-.78)/.042,2)),
    prop:t*SPIN,spin:1,wheel:0,compress:0,vapor:0,visible:true,
  };
}
const initial=flight(0,0);
// 最后一次进场由玩家飞：还没到白线几米、轮子离地几米都从那一场的数里来，这里只管姿势和镜头。白线在 0，START 是每次对准以后离白线多远
export const LAND={start:130,alt:9,speed:SPEED};
const far=LAND.start-(initial.z+AXLE);
function pose(q,t){
  const p=flight(clamp(.78-q.left/(5*SPEED)),t),air=clamp(q.alt/4);
  p.z=q.left-AXLE;p.alt=Math.max(.05,q.alt);p.pitch=clamp(-.02+q.vs*.035,-.13,.16)+.075*(1-air)+.009*air*Math.sin(t*3.4);
  p.roll*=air;p.yaw*=air;p.x*=air;p.glow=q.on;p.raise=q.on;p.flash=0;p.distance=16.4;p.cameraHeight=3.38+.10*q.alt;return p;
}
const ready=t=>pose({left:LAND.start,alt:LAND.alt,vs:0,on:0},t);
function route(){
  let last=null,from=null,origin=0,next=0;
  return (phase,u,t,q)=>{
    if(!last||phase!==last.phase||u<last.u-.01||t<last.t){
      const prev=last?.p;
      if(phase==='lights'||t<(last?.t??0)){origin=next=0;from=null;}
      if(phase==='final'){origin=last?.phase==='miss'?next:0;from=null;}
      else if(phase==='miss'||phase==='taxi'){
        from=last?.phase==='final'?prev:flight(phase==='miss'?1:.78,t);
        if(phase==='miss')next=origin-8*Math.round((initial.z+far-from.z+SPEED*2.2)/8);
      }
    }
    let p;
    if(phase==='lights'){
      p=ready(t);p.z+=(1-u)*4*SPEED;p.alt+=(1-u)*4.87;
    }else if(phase==='miss'){
      // 复飞时抬头越过旧灯列，下一次对正前方的另一组灯。
      const k=sm(0,1,u),a=ready(t),arc=Math.sin(u*Math.PI);
      p={...from};
      for(const key of ['x','alt','roll','pitch','yaw','distance','azimuth','cameraHeight','focus','lead'])
        p[key]=lerp(from[key],a[key],k);
      p.z=lerp(from.z,initial.z+far+next-origin,u);
      p.pitch+=.276*arc;p.roll+=.213*arc;p.x+=1.077*arc;
      p.alt=Math.max(.072,p.alt-.113*Math.sin(TAU*u)+.744*arc*k);
      p.raise=from.raise*(1-sm(0,.21,u));p.glow=from.glow*(1-sm(0,.16,u));p.flash=0;p.prop=t*SPIN;
    }else if(phase==='taxi'){
      const sec=q.elapsed??u*3.2,ground=.212+Math.min(.22,from.alt*.211),a=sec-ground;
      p={...from};
      const travel=q.travel??(SPEED*sec-5.86*sec*u);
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
    }else if(phase==='still')p={...ready(t),z:-8,alt:0,roll:0,pitch:0,yaw:0,x:0,visible:false};
    else p=pose(q,t);
    p.cover=phase==='miss'?1.-sm(.39,.53,u)+sm(.55,.816,u):1;
    p.origin=origin;p.abs=p.z+origin;
    if(phase==='miss'&&u>.54){p.origin=next;p.z=p.abs-next;}
    p.phase=phase;p.u=u;p.t=t;
    last={phase,u,t,p};
    return p;
  };
}
function cameraShot(cam,p,w,h){
  const radius=p.distance*(1.+.111*sm(1.9,1.61,w/h)),az=p.azimuth;
  const pos=V(p.x+radius*Math.sin(az),p.alt+p.cameraHeight-1.12,radius*Math.cos(az));
  const target=V(p.x,p.alt+p.focus+.14,p.lead);
  let fov=37;
  if(p.phase==='still'){pos.set(-3.1,2.3,9);target.set(1.2,2.5,-22);fov=33;} // 停稳以后，站在道边往村里看，给交药那一幕当远景
  if(p.phase==='lights'){
    const a=p.u;
    if(a<.55){
      // 切到山谷全景，灯从近端断电。长焦机位沿滑行道缓慢向前。
      pos.set(11.1-a*13,9.1-a*8.5,47.1-a*24-p.abs);
      target.set(-2.7,6.13,-12.8-p.abs);
      fov=39.2-a*4.6;p.visible=false;
    }else{
      // 从机身左后方过肩跟随，保留山体与灯列的视差。
      const k=1-sm(.55,1,a);
      pos.x-=5.5*k;pos.y+=1.7*k;pos.z+=4.2*k;target.y+=.36*k;
      fov+=4*k;
    }
  }
  cam.position.copy(pos);cam.up.set(0,1,0);cam.lookAt(target);
  cam.rotateZ(-p.roll*.27);
  cam.aspect=w/h;cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
}

// 道面上的一圈光：此刻收油，轮子会落在这里。压上白线就变成四个角都亮的方框，不只靠颜色认
function touchSpot(scene){
  const glow=c=>new T.MeshBasicMaterial({color:c,transparent:true,depthWrite:false,fog:false,side:T.DoubleSide}),root=grp(),ringM=glow(0xffb45a),boxM=glow(0x7dffc4);
  const ring=part(root,new T.RingGeometry(1.9,2.5,40).rotateX(-Q),ringM),box=grp();root.add(box);
  for(const a of mirror)for(const b of mirror){part(box,new T.PlaneGeometry(1.7,.6).rotateX(-Q),boxM).position.set(a*2.6,0,b*3.1);part(box,new T.PlaneGeometry(.6,2).rotateX(-Q),boxM).position.set(a*3.15,0,b*2.4);}
  part(box,new T.CircleGeometry(.8,24).rotateX(-Q),boxM);root.renderOrder=9;scene.add(root);
  return (p,q,t)=>{
    root.visible=!!q&&q.spot!=null&&p.cover>.5;if(!root.visible)return;
    // 越远越扁，拉长一点才看得清
    const d=q.spot,k=1+.012*Math.max(0,d);root.position.set(0,.06,AXLE-d);root.scale.set(k,1,k*1.9);
    ring.visible=q.on<.5;box.visible=!ring.visible;ringM.opacity=.85;boxM.opacity=.82+.16*Math.sin(t*7);
  };
}

export function makeRunway(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(37,2,.126,1100);
  const u={
    reflected:{value:null},dim:{value:new T.Vector2(1,1)},time:{value:0},night:{value:0},along:{value:0},mark:{value:0},power:{value:1},
    lights:{value:0},cover:{value:1},flash:{value:0},signal:{value:0},x:{value:0},alt:{value:0},
  };
  scene.fog=new T.Fog(0x546b81,34,190);
  const road=ground(scene,u),airfield=makeAirfield(scene,u);
  const aero=airframe(scene),dust=spray(scene),spot=touchSpot(scene);
  const motion=route(),fill=new T.HemisphereLight(0x9ebeff,0x946968,1.55);
  const key=new T.DirectionalLight(0xffd1a0,2.74),edge=new T.DirectionalLight(0x85c5ff,1.41);
  key.position.set(-6.2,5.6,-4.7);edge.position.set(4.296,4.669,3.325);scene.add(fill,key,edge);
  const lens=makeLens(scene,cam,{floor:road.floor,uniforms:u});
  let disposed=false;
  function render(r,state){
    if(disposed||!state||!state.w||!state.h)return;
    const {phase,t,w,h}=state,delta=clamp(state.u);
    const p=motion(phase,delta,t,state.pose);
    spot(p,phase==='final'?state.pose:null,t);
    cameraShot(cam,p,w,h);
    const litTime=phase==='lights'?4*delta:4;
    const power=phase==='lights'?1.-sm(.90,.97,litTime)+.416*sm(1.0,1.04,litTime)*(1-sm(1.06,1.13,litTime)):0;
    const night=(1.-power)*(1.-.725*sm(1.4,3.8,litTime));
    u.time.value=t;u.night.value=night;u.power.value=power;
    u.along.value=p.abs;u.mark.value=p.z;u.lights.value=(phase==='lights'?litTime:Math.max(4,t))-1.901;
    u.cover.value=p.cover;u.signal.value=p.glow;u.flash.value=p.flash;u.x.value=p.x;u.alt.value=p.alt;
    fill.intensity=1.387-night*.574;key.intensity=2.61-night*1.243;edge.intensity=1.412-night*.57;
    road.step(p);airfield(p,r.domElement.height);aero(p,1.-night);dust(p,r.domElement.height);
    lens.render(r,t);
  }
  function dispose(){
    if(disposed)return;disposed=true;lens.dispose();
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
  // 飞向镜头的桨尖：豁口、弧形前缘和旧桨上的两道黄漆同时翻出来。
  const split=new T.Shape();
  split.moveTo(-.09,.16);split.lineTo(.14,.05);split.lineTo(.035,-.026);
  split.lineTo(.17,-.13);split.lineTo(.02,-.19);
  split.quadraticCurveTo(.62,-.205,1.09,-.088);split.quadraticCurveTo(1.18,.04,1.08,.12);
  split.quadraticCurveTo(.48,.23,-.09,.16);
  chip.add(black,new T.ExtrudeGeometry(split,{depth:.065,bevelEnabled:false,curveSegments:6}).translate(0,0,-.03));
  chip.add(brass,B(.95,0,0,.20,.229,.082),B(.71,0,0,.052,.266,.079));
  chip.add(metal,rod([-.09,.16,.02],[.14,.05,.02],.019),rod([.035,-.026,.02],[.17,-.13,.02],.017));chip.done();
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
      const a=after,front=sm(.02,.5,a),depth=o.d-2.5-front*o.d*.20;
      fragment.position.copy(g.wld(target.x+d*a*.72*h,target.y+h*(.84*a*a-a*.29),depth));
      fragment.scale.setScalar(h*(.142+.083*front)/o.k);
      fragment.rotation.set(a*3.85,.19*Math.sin(7*a),d*(a*7.7-.46)+(d<0?Math.PI:0));
    }
  }
  return {step,hide};
}
