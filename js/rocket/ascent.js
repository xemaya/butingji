// 演出和选关独用的外景。沿发动机本身的坐标搭建，箭头指向 -X，喷流沿 +X。
// 发射时相机跟箭走，塔架和云带在箭体参考系里后退。地球是有昼夜交界的球体。
import { THREE as T, V, TAU, clamp, lerp, sm, cyl, tube, mesh, mg, at, grp } from '../kit.js';
import { NOISE } from './glsl.js';
import { rad } from './wall.js';

const vertex=`varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,.999997,1.);}`;
const sky=`varying vec2 st;
uniform float air, elev, time, aspect, drift, valley, convoy;
uniform vec2 sun;
${NOISE}
void main(){
 vec2 p=(st-.5)*vec2(aspect,1.);
 float y=st.y+.04*p.x;
 vec2 q=(st-sun)*vec2(aspect,1.);
 float d=length(q);
 vec3 dark=vec3(.00048,.0017,.0044);
 float mist=fb(vec2(p.x*.84,y*2.9)-vec2(.002*time,.016*time));
 vec3 deep=dark+vec3(.005,.021,.046)*mist*mist;
 vec2 cell=p*149.+vec2(drift*.89,.024*time);
 float star=h1(floor(cell));
 float b=length(fract(cell)-.5);
 float sp=(1.-smoothstep(.02,.27,b))*smoothstep(.993,1.,star);
 deep+=vec3(.91,1.01,1.32)*sp*(.15+1.27*star)*(.72+.28*sin(star*731.+time*.54));
 vec3 c=deep;
 if(air>.001){
   vec3 low=mix(vec3(.56,.206,.083),vec3(.078,.27,.53),elev);
   vec3 zen=mix(vec3(.005,.021,.057),vec3(.002,.011,.033),elev);
   c=mix(low,zen,smoothstep(.02,.76,y));
   float glow=exp(-d*4.);
   c+=glow*mix(vec3(1.9,.63,.18),vec3(.5,.57,.72),elev);
   vec2 chart=vec2(p.x*1.45-drift*.076,y*6.3+.123*drift);
   float hills=fb(chart+vec2(0.,.81*mist));
   hills+=.25*(fb(chart*4.43+mist*2.1)-.52);
   float fog=smoothstep(.28,.89,hills+.23*(1.-y));
   c=mix(c,vec3(.027,.061,.103)*(1.08+mist)+glow*vec3(1.1,.5,.15),fog*.92);
   float base=.066+.035*fb(vec2(68.*p.x,9.))-.21*elev;
   c=mix(c,vec3(.009,.021,.038),1.-smoothstep(base-.011,base+.006,y));
   vec2 g=vec2(p.x*123.,y*97.);
   float lamps=(1.-smoothstep(.018,.31,length(fract(g)-.5)))*step(.865,h1(floor(g)));
   c+=step(y,base)*lamps*vec3(1.4,.66,.19);
   // 山那边的一盏灯，和山路上朝塔架开来的一串车灯
   float gone=.21*elev;
   if(valley>.001){
     vec2 l=(st-vec2(.205,.088-gone))*vec2(aspect,1.);float r=length(l);
     c+=valley*vec3(3.4,2.1,.95)*(exp(-r*190.)*3.+.16*exp(-r*26.)+.5*exp(-abs(l.y)*420.)*exp(-abs(l.x)*34.));
   }
   if(convoy>.001)for(int i=0;i<6;i++){
     float u=convoy-.05*float(i);if(u<0.||u>1.)continue;
     vec2 l=(st-vec2(1.02-.30*u,.092+.016*sin(u*15.)-.018*u-gone))*vec2(aspect,1.);
     float blink=i==0?.5+.5*sin(time*7.):0.;
     float r=length(l);
     c+=vec3(3.2,2.7,2.)*exp(-r*230.)*2.+vec3(.5,.42,.3)*exp(-r*46.)*.5;
     c+=blink*vec3(4.,.16,.05)*exp(-length(l-vec2(0.,.012))*230.)*2.;
   }
   c=mix(deep,c,air);
 }
 float glow=exp(-d*6.)+.1*exp(-d*1.7);
 c+=mix(vec3(.21,.36,.55),vec3(.36,.17,.045),air)*glow;
 c+=vec3(1.0,.79,.51)*(12.*exp(-d*64.)+9.*(1.-smoothstep(.017,.024,d)));
 c+=vec3(.36,.42,.68)*exp(-abs(q.y)*270.)*exp(-abs(q.x)*5.);
 gl_FragColor=vec4(c,1.);
}`;
// 海面、岸线和高低两层云在球面上有各自速度。日照方向也决定夜半球城市的亮度。
const sphereV=`varying vec3 n,p,v;
void main(){
 vec4 w=modelViewMatrix*vec4(position,1.);
 n=normalize(normalMatrix*normal);v=-w.xyz;p=normalize(position);gl_Position=projectionMatrix*w;
}`;
const sphereF=`varying vec3 n,p,v;
uniform float time,day;
${NOISE}
void main(){
 vec3 N=normalize(n),V=normalize(v);
 vec3 light=normalize(vec3(-.65,.51,day*.92-.34));
 vec2 q=vec2(p.x+p.z*.8-.025*time,p.z*1.2-p.y*.44)*4.;
 float rim=1.-max(0.,dot(N,V));
 float land=fb(q*1.82+fb(q*5.6)*.65);
 float islands=smoothstep(.49,.544,land);
 vec2 curl=q-vec2(.68,-.66);
 float twirl=.76*exp(-.61*dot(curl,curl));
 curl=mat2(cos(twirl),sin(twirl),-sin(twirl),cos(twirl))*curl;
 vec2 c=curl*vec2(1.9,3.87)+time*.015;
 float haze=fb(c+fb(c*1.4)*1.75);
 float cum=fb(c*6.3+fb(c*4.)*2.1);
 float coverage=smoothstep(.41,.83,.73*haze+.44*cum);
 float edge=dot(N,light),d=smoothstep(-.04,.24,edge);
 vec3 sea=mix(vec3(.004,.018,.051),vec3(.018,.097,.22),.48+.52*land);
 vec3 ground=mix(vec3(.041,.037,.018),vec3(.11,.155,.103),land);
 vec3 albedo=mix(sea,ground,islands*.7);
 albedo+=pow(max(dot(V,reflect(-light,N)),0.),26.)*vec3(.87,.61,.39)*(1.-islands);
 vec3 cloud=vec3(.55,.70,.86)*(.60+.37*cum);
 vec3 col=mix(albedo,cloud,coverage*.86)*(.073+1.13*d);
 vec2 grid=mat2(.81,.59,-.59,.81)*q*72.;
 float city=step(.83,h1(floor(grid)))*smoothstep(.42,.63,fb(q*12.));
 col+=islands*vec3(.93,.49,.12)*(1.-d)*city*(1.-.64*coverage)*smoothstep(.006,.055,1.-rim);
 col+=pow(max(0.,rim),2.4)*mix(vec3(.015,.097,.27),vec3(.048,.24,.475),d);
 col+=pow(max(0.,rim),7.)*mix(vec3(.03,.18,.37),vec3(.37,.74,1.17),d);
 gl_FragColor=vec4(col,1.);
}`;
function world(parent,uniforms){
  const horizon=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,vertexShader:vertex,fragmentShader:sky,uniforms,
  }));
  horizon.renderOrder=-60;horizon.frustumCulled=false;parent.add(horizon);
  const globe=new T.Mesh(new T.SphereGeometry(54,112,76),new T.ShaderMaterial({
    vertexShader:sphereV,fragmentShader:sphereF,uniforms,
  }));
  const rim=mesh(new T.SphereGeometry(55.2,106,72),new T.ShaderMaterial({
    side:T.BackSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:sphereV,uniforms,
    fragmentShader:`varying vec3 n,p,v;
      void main(){
        float a=max(-dot(normalize(n),normalize(v)),0.);
        gl_FragColor=vec4(vec3(.135,.5,1.4)*pow(a*4.,2.85),1.);
      }`,
  }),false);
  rim.renderOrder=-5;globe.add(rim);parent.add(globe);return globe;
}
const steel=(c,m=.43,r=.49)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const lamps=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const X=(x,y,z,r,d,n=28)=>at(cyl(r,d,n),x,y,z,0,0,-TAU/4);
const B=(x,y,z,a,b,c)=>new T.BoxGeometry(a,b,c).translate(x,y,z);
function assembly(parent){
  const bank=new Map();
  const put=(m,...geo)=>{if(!bank.has(m))bank.set(m,[]);bank.get(m).push(...geo);};
  const beam=(m,p,q,r)=>{
    const v=V(...p),u=V(...q).sub(v),len=u.length();
    const g=new T.BoxGeometry(len,r,r);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(1,0,0),u.normalize()));
    put(m,g.translate(...v.addScaledVector(u,.5*len).toArray()));
  };
  function close(){
    for(const [material,geo] of bank){
      parent.add(mesh(mg(geo),material,false));geo.forEach(g=>g.dispose());
    }
    bank.clear();
  }
  return {put,beam,close};
}
// 发射台的四根主梁、独立滑开的加注臂、平台护栏和远处避雷塔。
function launchSite(parent){
  const base=grp(),arm=grp();parent.add(base);base.add(arm);
  const dark=steel(0x142130),sheet=steel(0x3f596b),rust=steel(0xac4e29),pearl=steel(0xaabcc2);
  const yellow=lamps(6.7,2.7,.29),white=lamps(3.4,5.4,6.8),red=lamps(4.6,.055,.011);
  const {put,beam,close}=assembly(base),joint=assembly(arm);
  function tower(y,z,top,size){
    for(const dy of [-1,1])for(const dz of [-1,1])
      put(dark,B((6+top)/2,y+dy*size,z+dz*size,6-top,.16,.16));
    for(let j=0,x=top;x<3.35;x+=2.65,j++){
      for(const dir of [-1,1]){
        beam(j%4?sheet:rust,[x,y+dir*size,z+size],[x+2.65,y-dir*size,z+size],.092);
        beam(sheet,[x,y+size,z+dir*size],[x+2.65,y+size,z-dir*size],.091);
      }
      put(sheet,B(x,y,z,.14,2*size+.27,2*size+.27));
      if(j%3===1){
        put(rust,B(x-.13,y,z,.20,2*size+.61,2*size+.6));
        put(yellow,B(x-.06,y,z+size+.314,.068,2*size+.30,.058));
        put(dark,B(x-.63,y,z+size+.19,.067,2*size+.54,.078));
        for(let k=-2;k<=2;k++)put(sheet,B(x-.43,y+k*.53*size,z+size+.19,.51,.054,.052));
      }
      if(j%2===0)put(white,B(x+.18,y+size-.26,z+size+.142,.184,.50,.12));
    }
    put(dark,X(top-1.8,y,z,.054,3.72,8));put(red,X(top-3.72,y,z,.108,.16,8));
  }
  tower(-4.71,-.92,-28.3,1.13);
  tower(9.42,-9.01,-17.4,.51);
  tower(-13.82,-15.51,-24.2,.63);
  for(const [x,d] of [[-23.1,1.91],[-14.97,2.19],[-4.36,1.64]]){
    joint.put(sheet,B(x,-3.016,-.35,.22,2.85,.91));
    joint.put(rust,B(x+.34,-3.118,-.33,.139,2.86,1.01));
    joint.put(dark,B(x+.083,-1.847,-.075,.61,.38,.92));
    joint.put(yellow,B(x-.17,-2.428,.121,.06,.71,.078));
    joint.put(pearl,tube([[x+.42,-3.904,.26],[x+.69,-2.99,.43],[x+.7,-2.39,.35],[x+.43,-d,.28]],.067,13,7));
    for(const z of [-.738,.136])joint.beam(pearl,[x+1.23,-4.37,z],[x+.46,-2.31,z],.098);
  }
  // 灯台在舱体两侧，中央喷口通向导流槽。
  for(const side of [-1,1]){
    put(dark,B(5,side*5.51,0,2.11,6.87,12.83));
    put(sheet,B(3.87,side*5.52,0,.26,7.14,12.7));
    put(rust,B(4.44,side*5.54,6.34,.38,7.1,.11));
    for(let i=-2;i<=2;i++){
      put(white,B(4.18,side*5.52+i*1.29,6.41,.088,.62,.11));
      put(yellow,B(3.66,side*5.56,i*1.21,.095,.63,.18));
    }
    for(const z of [-2.43,2.43]){
      put(sheet,B(2.82,side*1.74,z*.43,1.97,.28,.29));
      put(dark,B(2.23,side*1.426,z*.42,.68,.51,.336));
    }
  }
  for(const y of [-6.21,6.6])for(const z of [-4.6,3.34]){
    put(sheet,X(-1.95,y,z,.083,12.14,9));
    put(dark,B(-8.06,y,z,.98,1.11,.21));
    for(let k=-1;k<=1;k++)for(let m=0;m<2;m++)put(white,B(-7.82-m*.42,y+.315*k,z+.14,.316,.24,.117));
  }
  for(const dir of [-1,1]){
    const y=dir*5.49;
    put(sheet,B(4.262,y,6.396,.057,6.96,.085));
    for(let i=-6;i<=6;i++){
      put(sheet,B(5.14,y+i*.513,6.46,1.16,.083,.109));
      for(let j=0;j<5;j++)put(sheet,B(4.83+j*.149,y+i*.513+.26,6.366,.033,.389,.051));
    }
    beam(dark,[3.64,y-3.47,6.273],[3.64,y+3.47,6.273],.048);
    for(let j=-5;j<=5;j++)put(sheet,B(3.776,y+j*.657,6.279,.282,.047,.057));
  }
  put(dark,B(4.43,0,-4.51,1.32,12,4.65));
  close();joint.close();return {base,arm};
}
// 舱外段合上检修口。半壳横切时能看到铆缝、隔热环、排流槽以及尾裙。
function fairing(parent){
  const g=grp();parent.add(g);
  const white=steel(0xdedfd5,.32,.46),blue=steel(0x15374c),orange=steel(0xde6127),dark=steel(0x202c33);
  const {put,close}=assembly(g);
  // 发射和入轨时能直接望进喷管。外壳只有筒壁，避免平盖挡住钟形喷嘴。
  const sleeve=(x0,x1,r,m)=>put(m,
    new T.CylinderGeometry(r,r,x1-x0,84,1,true).rotateZ(-TAU/4).translate((x0+x1)*.5,0,0));
  const ring=(profile,m)=>put(m,new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),80).rotateZ(-TAU/4));
  const foil=steel(0x897563,.72,.47),rim=steel(0x8498a3,.73,.25),coal=steel(0x1c2025,.4,.63);
  for(const m of [foil,rim,coal])m.side=T.DoubleSide;
  ring([[2.524,1.63],[2.59,1.688],[2.662,1.657],[2.699,1.532],[2.688,1.45]],rim);
  ring([[2.59,1.56],[2.626,1.50],[2.483,1.227],[2.39,1.083],[2.445,.82]],coal);
  ring([[2.414,.82],[2.73,.957],[3.099,1.074],[3.172,1.03],[3.178,.913],[3.118,.898]],foil);
  ring([[3.157,1.047],[3.208,.99],[3.206,.927],[3.175,.897]],rim);
  ring([[3.178,.911],[3.098,.89],[2.768,.803],[2.34,.633],[1.724,.304],[1.686,.226]],coal);
  for(let i=0;i<25;i++){
    const a=TAU*i/25,c=Math.cos(a),s=Math.sin(a);
    put(rim,X(2.69,c*1.56,s*1.56,.049,.063,6));
    if(i%5===0){
      put(foil,at(B(.023,0,0,.22,.447,.106),2.658,1.24*c,1.24*s,a));
      put(rim,at(B(0,0,0,.092,.19,.174),2.795,1.35*c,1.35*s,a));
    }
  }
  // 白色隔热漆的纵缝和铆接边以世界坐标生成。远景自动放宽高光。
  white.onBeforeCompile=q=>{
    q.vertexShader='varying vec3 casing;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncasing=position;');
    q.fragmentShader='varying vec3 casing;\n'+NOISE+'\n'+q.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float a_=atan(casing.y,casing.z);
      float side_=abs(fract(a_*1.59+.13)-.5)*1.055;
      float abrasion=fb(vec2(casing.x*.64,a_*12.3));
      float seam_=1.-smoothstep(.002,.009+.5*fwidth(side_),side_);
      diffuseColor.rgb*=vec3(.91,.968,1.02)*(.838+.267*abrasion)*(1.-.44*seam_);
      diffuseColor.rgb*=1.-.38*smoothstep(-.6,2.66,casing.x)*(.63+abrasion);
    `);
  };
  sleeve(-9.36,2.591,1.66,white);sleeve(-9.37,-8.936,1.671,blue);
  sleeve(-8.821,-8.70,1.674,orange);sleeve(-2.65,-2.34,1.675,blue);
  sleeve(2.11,2.582,1.681,dark);sleeve(1.901,2.10,1.68,orange);
  for(const x of [-8.09,-6.36,-4.62,-2.94,-.76,1.20])sleeve(x,x+.047,1.689,rim);
  for(const a of [.18,1.83,3.39,4.95]){
    const y=1.643*Math.cos(a),z=1.643*Math.sin(a);
    put(blue,B(-3.83,y,z,10.20,.111,.111));put(white,B(-3.93,y+.05*y,z+.05*z,10.28,.098,.098));
    for(const x of [-5.7,-.72])put(dark,B(x,1.025*y,1.025*z,.235,.23,.214));
  }
  close();return g;
}

// 半透明烟团围着导流槽展开，遮挡和视差由各自的三维位置决定。单次实例绘制。
function vapor(parent,u,cloud=false){
  let seed=78;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const quads=new T.InstancedBufferGeometry(),base=new T.PlaneGeometry(2,2);
  quads.index=base.index;quads.setAttribute('position',base.attributes.position);
  const particles=[];
  for(let i=0;i<72;i++)particles.push(rand(),rand(),rand(),rand());
  quads.instanceCount=72;
  quads.setAttribute('cloud',new T.InstancedBufferAttribute(new Float32Array(particles),4));
  const fog=mesh(quads,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:u,defines:cloud?{HIGH:1}:{},
    vertexShader:`attribute vec4 cloud;
      varying vec2 spot;varying float alpha,seed,glow;
      uniform float time,smoke,crossing;
      void main(){
        float q=fract(cloud.y+time*(.13+cloud.z*.07));
        float theta=cloud.x*6.283185;
        float r=1.78+q*(1.7+smoke*(6.1+2.9*cloud.w));
        vec3 p=vec3(4.15-q*(1.44+2.12*cloud.w),r*cos(theta),r*sin(theta));
        // 冲出云顶时，远处的云先擦过箭体，近处的云再从镜头前散开。
        #ifdef HIGH
        p=vec3(-43.+crossing*84.+cloud.z*12.,(cloud.x-.5)*69.,cloud.w*36.-17.);
        #endif
        vec4 mv=modelViewMatrix*vec4(p,1.);
        spot=position.xy;seed=cloud.x;glow=(1.-q)*smoke;
        alpha=smoothstep(0.,.17,q)*(1.-smoothstep(.56,1.,q))*(.075+smoke*.35);
        mv.xy+=spot*(.49+q*(1.42+smoke*3.1));
        #ifdef HIGH
        alpha=(.20+.27*cloud.y)*smoothstep(.02,.34,crossing)*(1.-smoothstep(.54,.93,crossing));
        glow=.07;mv.xy+=spot*(3.1+6.7*cloud.z);
        #endif
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec2 spot;varying float alpha,seed,glow;
      uniform float time;
      ${NOISE}
      void main(){
        float r=dot(spot,spot);
        if(r>1.)discard;
        float billow=fb(spot*2.4+vec2(71.*seed,time*.22));
        float a=(1.-smoothstep(.05,1.,r+.81*(.51-billow)))*alpha;
        vec3 c=vec3(.181,.27,.368)*(.4+billow)+vec3(1.14,.46,.108)*glow*glow;
        gl_FragColor=vec4(c,a);
      }`,
  }),false);
  fog.frustumCulled=false;fog.renderOrder=6;parent.add(fog);return fog;
}
// 预览单独的火焰。点火时火锋沿曲面向喷喉推进，出唇口后出现明暗相间的激波。
function exhaust(parent,u){
  const g=grp();parent.add(g);
  for(let k=0;k<3;k++){
    const end=[12.7,17.5,9.3][k],profile=[];
    for(let i=0;i<86;i++){
      const x=lerp(-.324,end,i/85);
      const a=Math.max(0,x-3.1);
      const r=x<=3.1?rad(x):.98*(1.+a*(k===1?.095:.042));
      profile.push(new T.Vector2(r*[.42,.81,.23][k],x));
    }
    const geo=new T.LatheGeometry(profile,36);geo.rotateZ(-TAU/4);
    const flame=mesh(geo,new T.ShaderMaterial({
      uniforms:{...u,band:{value:k},end:{value:end}},
      side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`uniform float time,thrust,band,front;
        varying vec3 pt;varying float rim;
        void main(){
          vec3 p=position;pt=p;
          float outside=max(0.,p.x-3.1);
          float cell=cos(4.9*outside-.8*sin(time*.7));
          p.yz*=mix(.69,1.,thrust)*(1.+.013*sin(time*47.-p.x*6.)-.14*cell*smoothstep(0.,.32,outside)*exp(-.32*outside));
          p.yz+=vec2(.018*sin(6.*p.x-time*26.),.027*sin(4.*p.x-time*21.))*min(1.,outside);
          p.x+=outside*(thrust-1.)*.72;
          vec4 v=modelViewMatrix*vec4(p,1.);
          rim=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`uniform float time,thrust,band,end,front;
        varying vec3 pt;varying float rim;
        ${NOISE}
        void main(){
          float x=pt.x,tail=max(0.,x-3.1);
          float out_=smoothstep(2.82,3.33,x);
          vec2 radial=normalize(pt.yz+vec2(.0001));
          float a=atan(radial.x,radial.y);
          vec2 p=vec2(x*1.54-time*9.,radial.x*5.1+radial.y*2.2+band*.37);
          float n=fb(p+vec2(.1,1.)*n1(p*1.6));
          float tendril=n1(vec2(x*3.54-time*19.,radial.x*8.+radial.y*10.+n*1.61));
          float modulate=.23+.65*n+.51*tendril+.128*sin(a*13.+1.8*x+time*3.+3.*n);
          float compression=pow(max(0.,.5+.5*cos(4.9*tail-.8*sin(time*.7))),5.)*exp(-tail*.34);
          float cell=1.+out_*compression*(band==1.?.51:1.37);
          float shear=.56+.81*n1(vec2(14.*radial.y+4.*n,x*2.35-time*20.));
          cell*=mix(1.,shear*.87,out_);
          vec3 hot=mix(vec3(.85,.137,.029),vec3(1.92,.70,.145),smoothstep(-.14,.82,x));
          vec3 cool=mix(vec3(.62,.81,1.43),vec3(.042,.14,.692),smoothstep(.21,7.36,tail));
          vec3 col=mix(hot,cool,out_*.93);
          if(band==1.)col=mix(vec3(.82,.102,.021),vec3(.105,.19,.58),out_)*.26;
          if(band==2.)col=mix(vec3(2.61,1.36,.67),vec3(1.44,1.61,2.1),out_)*.65;
          float falloff=1.-smoothstep(2.9,end,x);
          float power=thrust*cell*falloff*falloff*modulate*(.19+.79*pow(clamp(rim,.0,1.),1.48));
          power*=smoothstep(-.333,-.118,x)*(1.-smoothstep(front-.26,front+.24,x));
          gl_FragColor=vec4(col*power,1.);
        }`,
    }),false);
    flame.frustumCulled=false;flame.renderOrder=3+k;g.add(flame);
  }
  return g;
}

export class Ascent{
  constructor(G){
    const root=this.root=grp();
    G.body.root.add(root);
    const u=this.u={
      time:{value:0},air:{value:0},elev:{value:0},aspect:{value:2},
      drift:{value:0},day:{value:.54},sun:{value:new T.Vector2(.17,.63)},
      thrust:{value:0},front:{value:18},smoke:{value:0},crossing:{value:0},valley:{value:0},convoy:{value:0},
    };
    this.earth=world(root,u);
    this.cover=fairing(root);this.rocket=exhaust(root,u);
    const {base,arm}=launchSite(root);
    this.tower=base;this.arm=arm;this.vapor=vapor(base,u);this.cirrus=vapor(root,u,true);
    root.visible=false;
  }
  frame(G,s){
    const u=this.u,c=G.cam,film=!!s;
    this.root.visible=true;G.body.sky.visible=false;
    for(const f of G.body.fl)f.visible=false;
    const t=film?G.show.t:G.tt;
    u.crossing.value=s?.crossing||0;
    this.cirrus.visible=u.crossing.value>.01&&u.crossing.value<.93;
    this.tower.visible=!!s?.pad;
    this.tower.position.x=s?.lift||0;
    this.arm.rotation.x=(s?.retract||0)*.57;
    this.arm.position.y=-(s?.retract||0)*1.86;
    this.cover.visible=!!s?.closed;
    this.rocket.visible=G.m.flame>.01;
    u.thrust.value=G.m.flame;
    u.front.value=s?.front??18;
    u.time.value=t;u.aspect.value=G.w/G.h;
    u.air.value=s?.air||0;u.elev.value=s?.elev||0;u.smoke.value=s?.smoke||0;
    u.day.value=s?.day??.73;
    u.drift.value=(s?.lift||0)*.075+.081*t;
    if(s?.sunPos)u.sun.value.set(...s.sunPos);
    else if(film)u.sun.value.set(-.21,.79);
    else u.sun.value.set(.598+.031*Math.sin(t*.083),.316+.02*Math.cos(t*.153));
    const far=film&&!G.show.active&&G.ep?.far||null; // 这一场在远处要亮的灯
    u.valley.value=far?far.lamp*(.86+.14*Math.sin(t*9.)):0;u.convoy.value=far?far.convoy:0;
    const earth=this.earth;
    earth.visible=film?s.horizon!=null:true;
    if(earth.visible){
      const y=s?.horizon??(.615+.021*Math.sin(.17*t));
      const x=s?.earthX??.837;
      const dist=93.6;
      const ray=V(x*2-1,1-2*y,.44).unproject(c).sub(c.position).normalize();
      const right=V(1,0,0).applyQuaternion(c.quaternion);
      ray.applyAxisAngle(right,-Math.asin(54/dist));
      earth.position.copy(c.position).addScaledVector(ray,dist);
      earth.quaternion.copy(c.quaternion);earth.rotateZ(s?.earthRoll??.28);earth.rotateY(.0016*t);
    }
  }
  hide(G){this.root.visible=false;G.body.sky.visible=true;}
}
