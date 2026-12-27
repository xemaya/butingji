// 第一章第四场，停机坪上的交接。这里只负责画，所有坐标、命中和结局都由剧本决定。
import {THREE as T,V,TAU,clamp,sm,lerp,at,mg,cyl,tube,grp,mesh} from './kit.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const PI=Math.PI,H=PI/2;
// 不足一像素的倒角直接用直棱，避免小五金吃掉预算。
const block=(w,h,d,r=0)=>r>=1?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
const disc=(r,d,n=14)=>cyl(r,d,n).rotateX(H);
const sphere=(x,y,z)=>new T.SphereGeometry(1,11,7).scale(x,y,z);
const shape=(rows,n=18,p=.92)=>{
  const v=[],f=[],uv=[];
  const pw=x=>Math.sign(x)*Math.pow(Math.abs(x),p);
  rows.forEach(([y,w,d,x=0,z=0,cup=0],j)=>{
    for(let i=0;i<n;i++){
      const a=TAU*i/n,k=pw(Math.cos(a)),b=pw(Math.sin(a));
      v.push(x+w*k,y,z+d*b+cup*k*k);uv.push(i/n,j/(rows.length-1));
      if(!j)continue;
      const a0=(j-1)*n+i,b0=(j-1)*n+(i+1)%n;
      f.push(a0,a0+n,b0,b0,a0+n,b0+n);
    }
  });
  const g=new T.BufferGeometry();
  g.setIndex(f);g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();return g;
};
const IRON=0x465561,NICKEL=0xc7d0cc,INK=0x101a22;
function palette(){
  const lit=(roughness,metalness)=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness});
  return {
    paint:lit(.47,.1), metal:lit(.37,.38), leather:lit(.39,.035), skin:lit(.69,0),
    bulb:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  };
}
// 袖口、箱扣、乡间小屋等按材质合批。顶点色保存皮手套的压线和折痕。
class Kit{
  constructor(m){this.m=m;this.rows={};}
  put(color,g,x=0,y=0,z=0,key='paint',rx=0,ry=0,rz=0){
    (this.rows[key]??=[]).push([new T.Color(color),at(g,x,y,z,rx,ry,rz)]);
  }
  line(color,pts,r,key='paint',n=12){
    this.put(color,tube(pts,r,n,6),0,0,0,key);
  }
  done(){
    const out=grp();
    for(const [key,list] of Object.entries(this.rows)){
      const g=mg(list.map(it=>it[1])),colors=new Float32Array(g.attributes.position.count*3);
      let offset=0;
      for(const [col,q] of list){
        const count=q.index?q.index.count:q.attributes.position.count;
        for(let j=0;j<count;j++){col.toArray(colors,offset);offset+=3;}
        q.dispose();
      }
      g.setAttribute('color',new T.BufferAttribute(colors,3));out.add(mesh(g,this.m[key],false));
    }
    return out;
  }
}

const GLOVE=0x2b3542, HIDE=0x384657, SKIN=0xe6a379;
// 四指三个指节，拇指根部对掌。曲面由真实骨链驱动，每个关节前后两圈混合权重。
function digits(m,glove){
  const fingers=[
    [-17.1,11.2,1.2,40,6.42,-.175],
    [-5.65,14,.1,43.8,6.67,-.039],
    [5.84,13.4,.24,40.5,6.24,.115],
    [16.68,9.4,1.03,32.7,5.48,.29],
    [-14.9,-12.9,5.98,37.5,7.63,-.99],
  ];
  const bones=[],parts=[],profile=[
    [-.12,.61],[-.05,.94],[.03,1],[.16,.962],[.30,.91],[.39,.955],[.43,.89],[.46,.92],
    [.56,.845],[.67,.831],[.71,.853],[.744,.792],[.79,.797],[.86,.77],[.919,.709],[.968,.53],[.994,.245],[1,.005],
  ];
  const C0=new T.Color(glove?HIDE:SKIN),C1=new T.Color(glove?0x10141a:0xbc6d51);
  const color=new T.Color(),verts=[],indices=[],weights=[];
  fingers.forEach(([x,y,z,len,r],j)=>{
    const base=new T.Bone(),mid=new T.Bone(),tip=new T.Bone(),i=bones.length;
    base.position.set(x,y,z);mid.position.y=len*.43;tip.position.y=len*.301;
    base.add(mid);mid.add(tip);bones.push(base,mid,tip);
    const n=10,geo=shape(profile.map(([u,w])=>[u*len,r*w,r*w*.93]),n,.947).translate(x,y,z);
    const q=geo.toNonIndexed();
    for(let k=0;k<geo.index.count;k++){
      const index=geo.index.getX(k),row=Math.floor(index/n),u=profile[row][0];
      const angle=TAU*index/n;
      const fold=row===6||row===11;
      color.copy(C0).lerp(C1,fold?(glove?.82:.32):.15-.14*Math.sin(angle));
      verts.push(color.r,color.g,color.b);
      const first=sm(.31,.55,u),second=sm(.64,.82,u);
      indices.push(i,i+1,i+2,0);weights.push(1-first,first-second,second,0);
    }
    parts.push(q);geo.dispose();
  });
  const geo=mg(parts);parts.forEach(q=>q.dispose());
  geo.setAttribute('color',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const o=new T.SkinnedMesh(geo,glove?m.leather:m.skin);
  for(let i=0;i<bones.length;i+=3)o.add(bones[i]);
  o.bind(new T.Skeleton(bones));o.frustumCulled=false;
  function bend(time,curl){
    fingers.forEach((q,j)=>{
      const base=bones[j*3],mid=bones[j*3+1],tip=bones[j*3+2];
      const k=clamp(curl+.038*Math.sin(time*2.65+j*.72)+.028*j);
      if(j===4){
        base.rotation.set(.23+.48*k,-.58,.98-.28*k,'ZXY');
        mid.rotation.z=-.59-.24*k;mid.rotation.x=.25+.35*k;
        tip.rotation.z=-.37-.21*k;tip.rotation.x=.13+.48*k;
      }else{
        base.rotation.set(.036+.85*k,0,-q[5]*(1.02-.74*k),'ZXY');
        mid.rotation.x=.074+1.21*k;
        tip.rotation.x=.14+.94*k;
      }
    });
  }
  return {o,bend};
}

function hand(m,glove=false,inner=false){
  const a=new Kit(m),skin=glove?GLOVE:SKIN,cloth=glove?0x222b36:0x28676a;
  const type=glove?'leather':'skin';
  // 手指根沿掌骨呈弧形，掌心稍凹，拇指下留出独立鱼际。
  a.put(skin,shape([
    [-52,12,9,2,-2],[-36,14.4,9.6,2,-1],[-23,15.3,9.41,1,0],
    [-18,17.2,9.8,0,0],[-10,21.2,10.1,.22,-.6,1.2],[0,23.5,9.18,.3,-1,2.3],
    [8.6,23.9,8.2,.09,-1,2.3],[13.6,22.6,6.75,-.3,-.8,1.6],
    [17.42,19.4,5.38,-1.71,-.6,1],[19.72,14.5,3.3,-2.1,-.53],[20.4,.01,.01,-2,0],
  ],22,.826),0,0,0,type);
  a.put(glove?HIDE:0xe5a275,sphere(11.8,16.9,6.3),-11.7,-5.3,6,type,0,.16,-.34);
  a.put(skin,sphere(8.32,14.1,4.59),13.41,-2.7,5.17,type,0,-.1,-.16);
  // 袖管从画面边缘伸进来。衬衣露在水绿色工作服和腕部之间。
  const sleeve=[
    [-495,51,39,inner?-221:19,-11],[-224,38,30,inner?-91:11,-7],
    [-128,29,24,inner?-41:5,-5],[-96,26,22,inner?-24:4,-4],
    [-88,27,22.8,inner?-19:3.8,-4],[-84,25,20.4,inner?-16:3.4,-4],
    [-72,26,21.4,inner?-9:3.1,-3],[-67,24,19,inner?-6:3,-3],
    [-61,25,20,inner?-2:3,-2],[-55,22,18,inner?0:2,-2],[-40,20,17,2,-1],[-34,15,12,1,-1],
  ];
  a.put(cloth,shape(sleeve),0,0,0,type);
  if(glove){
    a.put(0x090e15,shape([[-53,22,17,1,-1],[-49,22,18,1,-1],[-36,19.4,14.3,1,-1],[-28,17.7,13,1,0],[-24,16.1,10.1,1,0]]),0,0,0,type);
    a.put(0x672c28,shape([[-57,22.7,18.8,1,-1],[-51,22.6,18.6,1,-1]]));
    a.put(0x414550,block(32,8,5,2.2),1,-35,12,type);
    a.put(NICKEL,disc(3.22,1.84),-7,-35.05,15.12,'metal');
    a.put(INK,disc(1.75,1.67),-7,-35.05,15.72,'metal');
    // 掌根的补强缝、五指根部的衬垫和皮革排线。
    a.put(0x293545,sphere(12.4,6.34,2.75),4.19,-9.56,7.59,type,-.21,-.16,.19);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*11.37;
      a.put(0x36434f,sphere(5.72,4.39,1.61),x,9.38-.007*x*x,7.51+.0035*x*x,type);
    }
    a.line(0x525d72,[[-18,6.6,7.8],[-2,4.8,8.03],[12,3.23,9.83],[19,4.81,9.82]],.58,type);
    a.line(0x10151c,[[-7,3.64,11],[-3,-2,10],[1,-9,8],[1.1,-16.62,7.56]],.75,type);
    for(let j=0;j<8;j++)a.put(0xc3bcc3,block(1.8,.42,.68),-12+j*3.55,-39.26,14.2,type);
  }else{
    // 工作服外侧缝线绕过袖章，手腕弯曲时仍与袖管同向。
    a.line(0x225756,sleeve.slice(0,-2).map(([y,xr,zr,x,z])=>[x+xr*.62,y,z+zr*.835]),.62,type,24);
    a.put(0xcbd4c8,shape([[-46,21,16,1,0],[-42,21,16,1,0],[-29,18.1,14,1,0],[-25,17.5,12,1,0],[-24,14.6,9.8,1,0]]));
    a.put(0x47817b,shape([[-34,19.7,15.1,1,0],[-31.5,19.1,14.8,1,0]]));
    a.put(0xfbfbef,block(18,14,2.37,2),2,-52,17.3);
    a.put(0x158879,block(4.7,12,.93,.44),2,-52,18.96);
    a.put(0x158879,block(13,4.56,.96,.47),2,-52,18.98);
    a.line(0xd98c66,[[-12,6.2,8.47],[-3,3.94,8.3],[3,3.92,8.23],[14,4.52,10.91]],.39,type);
    a.line(0xd78f69,[[-5.2,2.86,10.88],[-2,-2.35,9.4],[-.5,-7,9.1],[-1,-12.1,9.86]],.33,type);
  }
  const d=digits(m,glove),root=grp(a.done(),d.o);
  return {root,bend:d.bend};
}

function medicine(m){
  const a=new Kit(m);
  const orange=0xff720e;
  a.put(0x722b0f,block(101,65,37,5),0,0,-4);
  a.put(0x2a3035,block(102,65.1,34,5),0,0,-.9);
  a.put(orange,block(100,63.6,15,5),0,0,10.6);
  a.put(0xc6460c,block(85,51,5,2.3),0,0,17.11);
  a.put(0xff811b,block(82,48,5,2.2),0,0,18.1);
  // 白色十字为嵌在箱面上的搪瓷件。两道翻扣分别穿过箱盖和密封边。
  a.put(0xfffaed,block(12.6,35,.94,.45),0,0,21.3,'bulb');
  a.put(0xfffaed,block(34,12.6,.96,.45),0,0,21.34,'bulb');
  for(const k of [-1,1]){
    for(const j of [-1,1]){
      a.put(INK,block(14,12,41,3.2),k*44,j*27,-2.1);
      a.put(0x41454a,block(13.3,7,4,1),k*44,j*29,17.74,'metal');
      a.put(NICKEL,disc(1.56,1.4,8),k*44,j*28,20,'metal');
    }
    a.put(0x252b30,block(12,27,4,1.75),k*34.5,3,22.2);
    a.put(NICKEL,block(10,22,3,1.14),k*34.5,3,24,'metal');
    a.put(0x49545b,block(6.9,8.1,1.5,.67),k*34.5,6,25.7,'metal');
    a.put(0xf7f3dc,block(7.2,4.3,2,.67),k*34.5,-.1,26.2,'metal');
    a.put(0x1e2227,block(8,4,9,1),k*17.35,33,-.38);
    a.put(IRON,block(5.7,9.2,6,1),k*17.35,38,-.27,'metal');
    for(let j=0;j<3;j++)a.put(0xb54514,block(2.14,19,2,.79),k*(20+j*3.33),-1.2,20.53);
  }
  a.put(INK,block(38.91,6.44,8,2.64),0,42,0);
  a.put(IRON,block(25,4,8.62,1.45),0,42,.2,'metal');
  return a.done();
}

function gripper(m){
  const a=new Kit(m);
  a.put(IRON,block(10,224,9,2),0,139,0,'metal');
  a.put(0x357e7c,block(22,21,14,3),0,31,1);
  a.put(NICKEL,block(23,5,15,2),0,25,1,'metal');
  a.put(0x9aeddf,block(12,2.62,1),0,35,8.5,'bulb');
  for(const s of [-1,1]){
    a.put(IRON,block(5,27,8,1.7),s*8.1,12,1.8,'metal',0,0,-s*.29);
    a.put(NICKEL,block(6,13,10,1.7),s*11.23,1,2.1,'metal');
    a.put(0x23827c,block(9.12,5,9.83,1.29),s*9,-6,2.4);
    a.put(0xe4b863,disc(2.72,2,11),s*11.2,4.3,7,'metal');
  }
  return a.done();
}

function dock(m){
  const a=new Kit(m);
  a.put(0x303d44,block(151,12,405,3),0,-45,164);
  a.put(0x192125,block(134,2,419,.73),0,-38,172);
  for(const s of [-1,1]){
    a.put(0x566470,block(11,7,410,1.8),s*74,-36,162,'metal');
    a.put(0x111920,block(5,4,410,1.3),s*71,-33.8,163,'metal');
    for(let i=0;i<12;i++){
      a.put(0x926b3e,block(8,.61,9),s*74,-32.24,-23+i*24);
      if(s>0)a.put(0x343e40,block(119,1.6,4.6,.67),0,-36.41,-26+i*24);
      if(i<4)a.put(0x373e44,block(4,6,25,1),s*55,-35.13,42+i*32);
    }
  }
  for(const k of [-69,-62,62,69])a.put(0xd1aa75,cyl(1.64,2,10),k,-36.72,-6,'metal');
  return a.done();
}

// 纸灯由逐圈车出的骨架支撑，中心亮、两端暗，竹篾投下的横纹随曲面转向。
function lantern(m){
  const skin=new T.ShaderMaterial({
    uniforms:{flame:{value:1}},
    vertexShader:`varying vec3 p;varying float facing;
    void main(){
      p=position;vec4 v=modelViewMatrix*vec4(p,1.);
      facing=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`varying vec3 p;varying float facing;uniform float flame;
    void main(){
      float r=abs(p.y/23.),a=atan(p.z,p.x);
      float silk=.85+.15*smoothstep(.01,.20,abs(fract((p.y+1.0)/4.)-.5));
      silk*=.976+.024*cos(90.*a+sin(p.y*1.9));
      float hot=(.57+.43*facing)*(1.-.62*r*r)*flame;
      vec3 lamp=mix(vec3(.71,.085,.019),vec3(1.,.428,.071),smoothstep(.24,.80,hot));
      lamp+=vec3(.21,.48,.25)*pow(hot,4.);
      gl_FragColor=vec4(lamp*silk,1.);
    }`,
  });
  const shell=mesh(shape([[-23,13,13],[-21,17,17],[-16,21,21],[-8,23,23],[0,23.7,23.7],
    [8,23,23],[16,21,21],[21,17,17],[23,13,13]],30,1),skin,false);
  const a=new Kit(m);
  for(const side of [-1,1]){
    a.put(0x632810,cyl(15.5,5.4,22),0,23.4*side);
    a.put(0xe2a442,cyl(16,1.8,22),0,21.5*side,0,'metal');
    a.put(0x381d12,cyl(12.4,2.2,22),0,26.4*side);
    a.put(0xb1702c,cyl(10.4,1.72,22),0,28*side,0,'metal');
    a.put(0x68361b,disc(2.4,2.7,10),side*12,23.9,8,'metal');
  }
  a.line(0x926238,[[-12.5,24,5],[-15,34,1],[0,42,0],[15,34,1],[12.5,24,5]],1.35,'metal',16);
  for(let i=0;i<6;i++){
    const k=(i+.2)*TAU/6;
    a.line(0xa34b15,[[15,-22],[21.36,-16],[23.9,0],[21.36,16],[15,22]].map(([r,y])=>[r*Math.sin(k),y,r*Math.cos(k)]),.54,'paint',15);
  }
  const group=grp(shell,a.done());
  return {group,flame:skin.uniforms.flame};
}

// 远景与近景用同一条消失线。地面在视线与路面相交的位置采样，积水反射灯列。
function valley(){
  const u={aspect:{value:1},time:{value:0},fire:{value:new T.Vector2(.74,.46)}};
  const g=new T.ShaderMaterial({
    depthWrite:false,uniforms:u,
    vertexShader:'varying vec2 c;void main(){c=uv;gl_Position=vec4(position.xy,.999999,1.);}',
    fragmentShader:`
    varying vec2 c;
    uniform float aspect,time;
    uniform vec2 fire;
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.31);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),v=fract(p);
      v=v*v*(3.-2.*v);
      return mix(mix(hash(i),hash(i+vec2(1,0)),v.x),
                 mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),v.x),v.y);
    }
    float bank(vec2 v){return .59*noise(v)+.29*noise(v*2.13+3.2)+.12*noise(v*5.36+7.5);}
    void main(){
      vec2 v=c-.5;v.x*=aspect;
      float y=.68-c.y;
      float cloud=bank(vec2(v.x*3.32-.021*time,v.y*14.8));
      float haze=exp(-abs(y+.016)*6.2);
      vec3 col=mix(vec3(.056,.123,.164),vec3(.42,.592,.665),haze);
      col+=vec3(.22,.27,.29)*(cloud-.46);
      col+=vec3(.20,.122,.049)*exp(-4.2*abs(v.x+.301))*haze;
      for(int i=0;i<3;i++){
        float l=float(i),a=bank(vec2(v.x*(2.4+1.35*l)+l*1.77,5.+l*17.));
        float height=(a-.40)*.251+.18-l*.053+.071*abs(v.x);
        col=mix(col,vec3(.175,.267,.32)-l*vec3(.035,.066,.072),
          smoothstep(-.006,.003,height+y));
      }
      if(y>.0){
        float d=181./max(y,.003);
        float x=v.x*d/1.539;
        float water=bank(vec2(x*.068,d*.083))+noise(vec2(x*.014,d*.392))*.27;
        float grit=hash(floor(c*vec2(1020.,490.)));
        float side=abs(x);
        float shoulder=1.-smoothstep(186.,229.,side+water*17.);
        vec3 road=mix(vec3(.022,.057,.057),vec3(.066,.112,.139),shoulder);
        road+=vec3(.08,.145,.17)*(water-.39)*shoulder;
        road+=.021*(grit-.5);
        float line=1.-smoothstep(1.8,4.3,abs(side-166.)+water*.66);
        line+=.65*(1.-smoothstep(6.,9.,side))*smoothstep(.18,.25,fract(d/138.));
        road+=vec3(.31,.284,.21)*line*(.63+.32*water)*smoothstep(.09,.42,y);
        float wash=exp(-.016*side)*water;
        road+=vec3(.056,.105,.121)*wash;
        float dx=abs(v.x-(fire.x-.5)*aspect);
        road+=vec3(.30,.129,.024)*exp(-13.*dx)*water*smoothstep(.11,.47,y)*smoothstep(-.15,.49,fire.y);
        float horizon=smoothstep(.05,.157,y);
        col=mix(col,road,horizon);
      }
      col*=1.-.39*smoothstep(.38,1.16,length(vec2(v.x/aspect*1.8,v.y*1.56)));
      gl_FragColor=vec4(max(vec3(0),col),1.);
    }`,
  });
  const o=mesh(new T.PlaneGeometry(2,2),g,false);o.frustumCulled=false;o.renderOrder=-30;
  return {o,u};
}

function lights(){
  // 一次绘制所有光晕和跑道上的湿反光。
  const verts=[],coord=[],color=[],index=[];
  const halo=(x,y,z,w,h,c)=>{
    const i=verts.length/3;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      verts.push(x+w*a*.5,y+h*b*.5,z);coord.push(a,b);color.push(...c);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  };
  const finish=()=>{
    const g=new T.BufferGeometry();
    g.setIndex(index);g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(coord,2));g.setAttribute('glow',new T.Float32BufferAttribute(color,3));
    const o=mesh(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'attribute vec3 glow; varying vec3 tint; varying vec2 v; void main(){v=uv;tint=glow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec3 tint;varying vec2 v;void main(){ float d=dot(v,v); float i=max(0.,1.-d);gl_FragColor=vec4(tint,i*i/(1.+9.*d));}',
    }),false);o.renderOrder=2;return o;
  };
  return {halo,finish};
}

function hamlet(m){
  const backdrop=new Kit(m),g=lights();
  const makeHome=(x,z,w,h,windowColor)=>{
    const y=-108;
    const front=z+.39*w;
    backdrop.put(0x152837,block(w,h,.78*w),x,y+h*.5,z,'bulb');
    backdrop.put(0x223443,block(w,h,.86),x,y+h*.5,front+.2,'bulb');
    backdrop.put(0x14222c,block(.189*w,h*.687,3),x+w*.231,y+.345*h,front+1,'bulb');
    for(const k of [-1,1]){
      const slope=-k*.518;
      backdrop.put(0x15212b,block(w*.336,5,5),x+k*w*.326,y+h-.017*w,front+26,'bulb');
      backdrop.put(0x152630,block(w*.662,9,w*1.02),x+k*w*.274,y+h+w*.117,z,'bulb',0,0,slope);
      backdrop.put(0x465464,block(w*.665,2.9,4),x+k*w*.274,y+h+w*.111,front+w*.125,'bulb',0,0,slope);
      backdrop.put(0x132331,block(6,h+3,4),x+w*.47*k,y+h*.5,front+1,'bulb');
    }
    const triangle=new T.Shape();
    triangle.moveTo(-w*.48,0);triangle.lineTo(w*.48,0);triangle.lineTo(0,w*.28);
    backdrop.put(0x253a4a,new T.ShapeGeometry(triangle),x,y+h-.3,front+.75,'bulb');
    backdrop.put(0x111f2a,block(w*.12,w*.088,3),x,y+h+w*.096,front+2,'bulb');
    backdrop.put(0x182b38,block(4,h*.42,4),x+w*.12,y+.214*h,front+3,'bulb');
    backdrop.put(0x243846,block(w*.078,h*.53,w*.125),x-.31*w,y+h+.165*w,z-.05*w,'bulb');
    const wx=x-.151*w,wy=y+.54*h,wz=front+3;
    backdrop.put(0x192732,block(w*.44,h*.419,3),wx,wy,wz,'bulb');
    for(const k of [-1,1]){
      for(const j of [-1,1])backdrop.put(windowColor,block(w*.14,.115*h,2.32),wx+k*.091*w,wy+j*.081*h,wz+2,'bulb');
    }
    g.halo(wx,wy,wz+5,w*.96,h*1.54,[.32,.14,.021]);
  };
  let seed=1907;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const sign of [-1,1]){
    for(let j=0;j<8;j++){
      const d=655+j*181;
      const x=(472+random()*126)*sign;
      makeHome(x,-d,131+random()*62,65+random()*47,j%2?0xf0af4b:0xffcf81);
    }
    for(let j=0;j<23;j++){
      const x=sign*(245+random()*702),z=-625-random()*1340;
      const h=52+random()*135;
      // 分层树冠压在村口房屋前。每层下沿散开，远景不使用湿亮的金属高光。
      const pine=shape([[0,.22,.21],[.34,.12,.13],[.30,.19,.18],[.56,.086,.079],
        [.52,.145,.12],[.74,.063,.058],[.72,.098,.095],[1,.004,.003]],5).scale(h,h,h);
      backdrop.put(j%2?0x0e1d25:0x0c1c21,pine,x,-114,z,'bulb',0,j*.92);
    }
    for(let i=0;i<11;i++){
      const x=sign*181,z=-(578+i*189);
      backdrop.put(0x24262a,cyl(2.56,14,8),x,-108,z);
      backdrop.put(0xffbf5c,new T.SphereGeometry(6.15,6,4).scale(1,1.28,1),x,-97,z,'bulb');
      backdrop.put(0x5e3622,cyl(4.4,2.4,10),x,-89,z);
      g.halo(x,-97,z+6.3,59,59,[.866,.338,.068]);
      g.halo(x,-134,z+7,25,47,[.51,.192,.036]);
    }
  }
  return grp(backdrop.done(),g.finish());
}

export function makeParcel(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,1,6100);
  const materials=palette(),sky=valley(),town=hamlet(materials);
  const box=medicine(materials),tool=gripper(materials),rail=dock(materials);
  const glove=hand(materials,true),left=hand(materials,false,true),right=hand(materials),lamp=lantern(materials);
  box.name='medicine';tool.name='gripper';glove.root.name='glove';
  left.root.name='doctorLeft';right.root.name='doctorRight';lamp.group.name='lantern';
  const glow=lights();glow.halo(0,0,24,144,153,[.65,.234,.026]);lamp.group.add(glow.finish());
  const sun=new T.DirectionalLight(0xffedd8,2.05);
  sun.position.set(.31,.76,.79);
  const rim=new T.DirectionalLight(0x91dcff,3.15);rim.position.set(-.51,.52,-.62);
  const warm=new T.PointLight(0xff8520,4900,245,2);
  const bounce=new T.PointLight(0xff9139,1550,216,2);
  const sideLight=new T.PointLight(0x8bcaff,10470,202,2);
  const sideOffset=V(-49,61,22),palms=[[left,-1],[right,1]];
  scene.add(new T.HemisphereLight(0xb7daf9,0x89776a,1.56),sun,rim,warm,bounce,sideLight);
  scene.add(sky.o,town,rail,glove.root,left.root,right.root,lamp.group,box,tool);
  scene.fog=new T.FogExp2(0x132a37,.00044);
  town.scale.setScalar(1.64);
  // 托架留在拖动前的位置，窗口旋转后仍按原比例对准机舱开口。
  const home={x:.5,y:120/270};
  let scale=1,w=0,h=0,D=0;
  const place=(o,x,y,z,k=1)=>{
    const d=(D-z)/D;
    o.position.set((x-w*.5)/scale*d,(h*.32-y)/scale*d,z);
    o.scale.setScalar(k*d);
  };
  function render(renderer,state){
    w=state.w;h=state.h;
    if(!(w>0&&h>0))return;
    const {t=0,box:pos,glove:l,doctor:r,held=false}=state;
    const wrong=clamp(state.wrong||0),give=clamp(state.given||0);
    scale=Math.min(h/270,w/694);D=h/(2*scale*Math.tan(PI/10));
    if(camera.view?.fullWidth!==w||camera.view.fullHeight!==h){
      // 地平线在上方 32%。各物件按相机深度换算尺寸，拖动时始终以屏幕坐标为准。
      camera.position.z=D;camera.setViewOffset(w,h,0,h*.18,w,h);camera.updateMatrixWorld();
    }
    sky.u.aspect.value=w/h;sky.u.time.value=t;
    town.position.z=D;
    if(!held&&!wrong&&!give&&Math.abs(pos.x/w-.5)<.125){home.x=pos.x/w;home.y=pos.y/h;}
    place(rail,home.x*w,home.y*h,5);rail.scale.x*=.81;rail.scale.z*=D/415;
    place(box,pos.x,pos.y,18+8*Number(held),.978);
    box.lookAt(camera.position);
    box.rotateX(.166+.064*Number(held));box.rotateY(-.16+.087*wrong);
    box.rotateZ(held?.035*Math.sin(t*5):-.085*wrong);
    tool.visible=!!held&&give<.18;
    tool.position.copy(box.position);tool.quaternion.copy(box.quaternion);tool.scale.copy(box.scale);
    tool.translateY(42*box.scale.y);tool.translateZ(2*box.scale.y);
    // 错递信号从 1 回落，先扣指，等腕部退开再松手。
    const grab=sm(.035,.51,t),arrival=sm(.46,1.09,t);
    const refuse=sm(0,.67,wrong)*(1-.89*sm(.80,1,wrong));
    glove.root.visible=grab>.001&&give<.998;
    lamp.group.visible=left.root.visible=right.root.visible=arrival>.001;
    const dt=Math.max(0,t-.46);
    const reach=grab+Math.sin(Math.min(PI,dt*10))*Math.exp(-dt*7)*.044*grab;
    const gx=l.x-62*scale*(1-reach)-61*scale*refuse-43*scale*give;
    const gy=l.y+h*.6*(1-reach)+14*scale*refuse+h*.74*give;
    place(glove.root,gx,gy,-15,1.15-.103*wrong);
    glove.root.lookAt(camera.position);glove.root.rotateZ(-.58+.024*Math.sin(t*2)+.86*refuse);
    glove.root.rotateX(-.28-.21*refuse);glove.root.rotateY(.17);
    sideLight.position.copy(glove.root.position).add(sideOffset);
    glove.bend(t,.185+.068*Math.sin(t*3.4)+.63*wrong*(1-sm(.91,1,wrong)));
    const dy=r.y+h*.69*(1-arrival);
    // 靠近时先把灯移到箱后，让出两边的手指；收手时把掌心落在箱底。
    const distance=Math.hypot(pos.x-r.x,pos.y-r.y)/scale;
    const ready=Math.max(sm(0,.45,give),1-sm(15,103,distance)),close=sm(.16,.95,give);
    const lanternX=r.x+scale*(2.65*Math.sin(t*1.8)+ready*39);
    const lanternY=dy-scale*(32.7+ready*15.3+1.68*Math.sin(t*2.2));
    place(lamp.group,lanternX,lanternY,-60,1.07);
    lamp.group.rotation.z=.038*Math.sin(t*1.94);
    lamp.flame.value=1+.015*Math.sin(t*18.7)+.019*Math.sin(t*7.34);
    sky.u.fire.value.set(lanternX/w,1-lanternY/h);
    warm.position.copy(lamp.group.position);warm.position.z+=90;warm.position.x*=.932;
    warm.intensity=(7960+310*Math.sin(t*15.72))*arrival;
    bounce.position.copy(box.position);bounce.position.x-=38;bounce.position.y+=37;bounce.position.z+=30;
    for(const [palm,side] of palms){
      const xx=lerp(r.x,pos.x,close)+side*scale*(36.3+22*ready-5.8*close);
      const yy=lerp(dy,pos.y,close)+scale*(11.9*ready+10.8*close-.73*side*Math.sin(t*2.4));
      place(palm.root,xx,yy,-13+close*(side===1?95:53),.868);
      palm.root.scale.x*=side;
      palm.root.lookAt(camera.position);palm.root.rotateZ(side*.163+(side===-1?.184+.36*close:.08)+.016*Math.cos(t*1.75));
      palm.root.rotateX(-.83+.29*close);palm.root.rotateY(-side*(.39+.52*close));
      palm.bend(t,.124+.012*side+.18*close);
    }
    // 本镜头自带曝光与灯晕，渲完交还主引擎原来的线性色彩设置。
    const tone=renderer.toneMapping,ex=renderer.toneMappingExposure,space=renderer.outputColorSpace,auto=renderer.autoClear;
    try{
      renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
      renderer.autoClear=true;
      renderer.render(scene,camera);
    }finally{
      renderer.toneMapping=tone;renderer.toneMappingExposure=ex;renderer.outputColorSpace=space;renderer.autoClear=auto;
    }
  }
  function dispose(){
    const geometry=new Set(),surface=new Set();
    scene.traverse(o=>{
      if(o.geometry)geometry.add(o.geometry);
      if(o.material)surface.add(o.material);
      if(o.skeleton)o.skeleton.dispose();
    });
    geometry.forEach(o=>o.dispose());surface.forEach(o=>o.dispose());scene.clear();
  }
  return {render,dispose};
}
