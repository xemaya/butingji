// 同一运动件分成油漆、亮钢和灯带。按材质一次合并，螺栓和刀齿不各占一笔。
import { THREE, TAU, at, mg, ext, cyl, tube, mesh, grp } from '../kit.js';
export { cyl };
export const Y=0xffb51c,G=0xd57c0e,B=0x192329,C=0x394449,D=0x0c1217,
  W=0xdde1d8,A=0xa2a6a2,R=0xbb371b,T=0x108989,E=0x8dffff;
export const pi=Math.PI,h=pi*.5;
export const cube=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
export const along=(r,l,n=40,b=r)=>cyl(r,l,n,b).rotateZ(-h);
export const face=(r,l,n=24,b=r)=>cyl(r,l,n,b).rotateX(h);
export const ring=(r,w,n=56)=>new THREE.TorusGeometry(r,w,6,n).rotateY(h);
export const plate=(pts,t,e=.012)=>ext(new THREE.Shape(pts.map(p=>new THREE.Vector2(...p))),t,e,4).translate(0,0,-t/2);
export function arc(r,R,len,a=0,b=TAU,m=48){
  // 管片和钢衬都是真正的中空剖面。
  const n=Math.ceil(m*(b-a)/TAU),p=[];
  for(let i=0;i<=n;i++){const t=a+(b-a)*i/n;p.push([R*Math.cos(t),R*Math.sin(t)]);}
  for(let i=n;i>=0;i--){const t=a+(b-a)*i/n;p.push([r*Math.cos(t),r*Math.sin(t)]);}
  return plate(p,len,0).rotateX(h).rotateZ(h);
}
// 同一层岩性在三个方向投影。纹理锁在岩块自身的坐标里，碎石下滑时不会游移。
let vein;
function quarry(base){
  if(!vein){
    vein=new THREE.TextureLoader().load('assets/tbm/shale.webp');
    vein.wrapS=vein.wrapT=THREE.RepeatWrapping;vein.anisotropy=2;
  }
  base.map=vein;base.roughnessMap=null;base.bumpMap=null;
  base.customProgramCacheKey=()=> 'quarry-cut';
  base.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 strata; varying vec3 cutWeight;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      strata=position*vec3(.47,.69,.52)+position.yzx*vec3(.083,.04,.09);
      vec3 a=abs(normal);
      cutWeight=a*a*a*a/(.0001+dot(a*a,a*a));
    `);
    sh.fragmentShader='varying vec3 strata; varying vec3 cutWeight;\n'+sh.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 coarse=texture2D(map,strata.xy).rgb*cutWeight.z+
             texture2D(map,strata.yz).rgb*cutWeight.x+
             texture2D(map,strata.zx).rgb*cutWeight.y;
        float stone=dot(coarse, vec3(.275,.625,.1));
        float mica=texture2D(map,strata.zx*2.14+strata.xy*2.34).g;
        float vein=stone*.82+mica*.18;
        diffuseColor.rgb*=vec3(.62,.67,.68)*(.26+vein*3.67)*(.32+coarse*2.29);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+clamp(vec3(dFdx(vein),dFdy(vein),0.)*2.4,-.23,.23));
      `).replace('#include <opaque_fragment>',`
        outgoingLight+=max(vec3(0.),coarse-.24)*vec3(.042,.038,.032);
        #include <opaque_fragment>
      `);
  };
  return base;
}
// 近景岩块的破裂面。位置相同的重复顶点使用同一偏移，避免切面开缝。
function shard(detail){
  const g=new THREE.IcosahedronGeometry(1,detail);
  const a=g.getAttribute('position');
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    const k=.93+.105*Math.sin(5.23*x+6.17*y+4.8*z)+.073*Math.cos(6.37*y-9.88*z);
    a.setXYZ(i,(x+.139*y)*k,y*k*(1-.17*Math.abs(x)),z*k);
  }
  g.computeVertexNormals();return g;
}

export function paint(m){
  const tint=(src,options={})=>Object.assign(src.clone(),{color:new THREE.Color(0xffffff),vertexColors:true},options);
  return {p:tint(m.enamel,{map:null,roughness:.75,metalness:.32,bumpScale:.045}),s:tint(m.steel,{color:new THREE.Color(.54,.54,.54),roughness:.86,metalness:.51,bumpScale:.1}),
    e:new THREE.MeshBasicMaterial({color:new THREE.Color(.71,.71,.71),vertexColors:true,toneMapped:false}),
    rock:quarry(tint(m.enamel,{roughness:.92,metalness:.05,envMapIntensity:.14}))};
}
export class SetOf {
  constructor(p){this.p=p;this.g={};}
  add(c,geometry,x=0,y=0,z=0,m='p',rx=0,ry=0,rz=0){
    const a=this.g[m]||(this.g[m]=[]);a.push({c,g:at(geometry,x,y,z,rx,ry,rz)});return this;
  }
  pipe(c,pts,r,m='p'){return this.add(c,tube(pts,r,22,8),0,0,0,m);}
  spoke(c,geom,x,y,z,t,m='p'){return this.add(c,at(geom,x,y,z).rotateX(t),0,0,0,m);}
  finish(shadow=true){
    const out=grp();
    for(const [k,a] of Object.entries(this.g)){
      const g=mg(a.map(q=>q.g)),rgb=new Uint8Array(g.attributes.position.count*3);let offset=0;
      for(const q of a){
        const color=new THREE.Color(q.c),n=q.g.index?q.g.index.count:q.g.attributes.position.count;
        for(let i=0;i<n;i++){rgb[offset++]=Math.round(color.r*255);rgb[offset++]=Math.round(color.g*255);rgb[offset++]=Math.round(color.b*255);}
      }
      g.setAttribute('color',new THREE.BufferAttribute(rgb,3,true));
      out.add(mesh(g,this.p[k],shadow&&k!=='e'&&k!=='rock'));
    }
    return out;
  }
}

// 螺旋叶片和中轴一体。左侧是落土口，螺旋和泥块总是朝同一方向送。
export function auger(p,len){
  const a=new SetOf(p),thread=[],uv=[],turn=9,n=turn*24;
  const xyz=(i,b,d)=>{const w=i*TAU*turn/n;return [i/n*len+d,b*Math.cos(w),b*Math.sin(w)];};
  for(let i=0;i<n;i++){
    const edge=[[.095,-.030],[.345,-.019],[.345,.019],[.095,.030]];
    for(let j=0;j<3;j++){
      const l=edge[j],r=edge[j+1];
      thread.push(...xyz(i,...l),...xyz(i,...r),...xyz(i+1,...r),...xyz(i+1,...r),...xyz(i+1,...l),...xyz(i,...l));
      uv.push(0,0,.2,0,.2,.24,.2,.24,0,.24,0,0);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(thread,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  a.add(0xb5aea2,g,0,0,0,'s');a.add(C,along(.119,len+.23,18),len/2);
  return a.finish(false);
}

export function cutter(p){
  const a=new SetOf(p);
  a.add(0x33261f,along(2.10,.05,72),-.18);
  a.add(C,arc(1.89,2.23,.30,0,TAU-.002,84),.025);
  a.add(A,ring(2.225,.033,84),.158,0,0,'s');
  a.add(G,ring(1.84,.052),.013);
  a.add(0x625746,ring(1.10,.127),-.035);
  a.add(B,along(.67,.33),.075);
  a.add(0xa13e19,ring(.674,.033,52),.21);
  a.add(Y,along(.60,.31,12,.52),.21);
  a.add(B,along(.44,.19,32),.35);
  a.add(A,along(.37,.17,20,.31),.44,0,0,'s');
  a.add(0x464743,along(.28,.16,8,.20),.57);
  for(let i=0;i<6;i++){
    const t=TAU*i/6;
    const bar=(offset)=>plate([[.37,-.254],[1.04,-.277],[1.91,-.158],[2.13,.084],[1.93,.326],[1.01,.206],[.53,.27]],.22,offset).rotateX(h).rotateZ(h);
    a.spoke(0x7e481e,bar(.024),.005,0,0,t);
    a.spoke(0xd0d2ca,bar(.014),.202,0,0,t);
    a.spoke(0xffbd2c,cube(.09,1.51,.077),.17,1.24,-.26,t);
    // 每根刀梁的滚刀和刮齿交错装。
    for(let j=0;j<3;j++){
      const y=.83+j*.45+(i%2)*.085,z=-.04+.068*j;
      a.spoke(B,cube(.16,.28,.26),.33,y,z,t);
      a.spoke(0x55504a,cyl(.155,.16,18),.412,y,z,t,'s');
      a.spoke(W,cyl(.184,.051,18),.412,y,z,t,'s');
      a.spoke(A,along(.034,.08,6),.42,y-.1,z+.091,t,'s');
      a.spoke(A,along(.034,.08,6),.42,y+.1,z-.091,t,'s');
    }
    for(let j=0;j<3;j++)a.spoke(j===1?W:A,cube(.17,.17,.10),.29,.98+.34*j,-.266+.038*j,t,'s');
    a.spoke(Y,arc(1.908,2.186,.108,t+.065,t+TAU/6-.01,84),.19,0,0,0);
    for(let j=0;j<5;j++){
      const b=t+TAU/6*j/5;
      a.spoke(B,cube(.155,.272,.143),.25,2.07,0,b);
      a.spoke(W,cube(.095,.18,.105),.36,2.116,.026,b,'s');
      a.spoke(A,along(.041,.03,6),.255,2.017,.149,b,'s');
    }
    a.spoke(W,along(.039,.047,6),.39,.484,0,t,'s');
    a.spoke(i===0?0xffce60:0x80d8dd,cube(.028,.22,.058),.334,1.324,-.128,t,'e');
    a.spoke(0xf7b942,cube(.076,.077,.12),.53,.265,.06,t);
  }
  return a.finish();
}

export function tunnel(p,random){
  const a=new SetOf(p);
  for(let i=0;i<10;i++){
    const x=-7-i*1.24;
    for(let j=0;j<6;j++){
      const t=pi*.82+(j+i%2*.5)*.62;
      a.add(i%2?0x45443e:0x3e3f3d,arc(2.20,2.39,1.218,t,t+.61),x);
    }
    a.add(B,arc(2.145,2.255,.075,pi*.82,TAU+.36),x-.6);
    if(i%3===0)a.add(0x6eaead,cube(.65,.044,.055),x,1.49,-1.55,'e');
  }
  // 剖面后方岩壁厚而暗，前缘只在右上和右下露出几层泥岩。
  // 封住远端截面，保留湿润的拱券和轨枕作为距离参照。
  a.add(0x171d21,along(54,.38,42),-18.42,0,0,'rock');
  for(let j=0;j<5;j++){
    a.add(0x26383b,arc(2.21+j*.37,2.32+j*.37,.27),-18.12,0,0,'rock');
    a.add(0x263538,cube(.38,.075,6.5),-17.71,-1.97-j*.41,1.36);
  }
  a.add(0x14252a,along(2.42,.18,42),-18.05);
  for(const s of [-1,1]){
    a.add(0x4e534f,cube(20,.095,.12),-6,-2.18,s*.82);
    a.add(0x323d3f,cube(20,.11,.21),-6,-2.27,s*.82);
    a.add(0x2c3334,cube(15.5,.088,.092),-11,s*.82,-1.91);
    a.add(0x414446,cube(15.5,.05,.067),-11,s*.71,-1.94);
  }
  for(let i=0;i<23;i++)a.add(0x272826,cube(.124,.146,2.81),3.36-i*.894,-2.334,0);
  a.add(0x171e20,cube(24,.194,.85),-4,-2.52,2.61);
  // 临近镜头的一道切边和水沟，不能遮住排土口。
  a.add(0x41413c,cube(23,.13,.186),-5.8,-2.395,2.89);
  a.add(0x385456,cube(22,.045,.032),-5.8,-2.291,2.78,'s');
  a.add(0x406f71,arc(1.45,1.50,.1),-17.92,0,0,'e');
  for(const j of [-1,1])a.add(0x446163,cube(.23,.035,2.97),-17.85,j*.5,0,'e');
  a.add(0x191b1a,cube(67,43,.52),0,0,-8,'rock');
  a.add(0x181919,cube(47,.69,23),0,-2.77,-3,'rock');
  a.add(0x131618,cube(38,.56,9),0,2.89,-4.03,'rock');
  const block=(x,y,z,w,r,d,c,k=0)=>{
    const g=shard(z>-3?1:0);
    g.rotateX(random()*3).rotateY(random()*4).scale(w,r,d);
    a.add(c,g,x,y,z,'rock',0,0,k);
  };
  const shade=[0x30241d,0x382d21,0x262321,0x1d1c1b,0x362e25,0x312920];
  for(let i=0;i<156;i++){
    const x=random()*27-14,y=random()*14-7;
    block(x,y,-4.8+random()*1.5,2+random()*2,.8+random(),1.1+random()*.34,shade[i%6],-.23);
  }
  for(let i=0;i<74;i++){
    const x=random()*22-13,s=i%2?-1:1;
    block(x,s*(3.04+.23*random()),random()*2.2-1.4,1.82+random()*1.76,.52+random()*.44,1+random(),shade[i%6],-.13);
  }
  // 受压的岩层沿工作面收口，切口尽头透出一条矿灯光。
  a.add(0x1d2526,arc(2.49,2.65,10,pi*1.06,TAU-.16),8.63,0,-.51,'rock');

  for(let i=0;i<52;i++){
    const x=4.25+random()*8,y=random()*5-2.5;
    block(x,y,-2.15-random()*.36,random()*1.58+.75,.36+random()*.71,.74+random()*.59,shade[i%6],-.4);
  }
  return a.finish(false);
}

// 贯通时的避难舱。先露出缝里一线白光，开门后亮起两盏救援灯，广播确认两人脱险。
export function refuge(p){
  const bay=grp(),a=new SetOf(p);
  a.add(0x1c3337,cube(1.78,2.38,.15),0,0,-.18);
  a.add(0x194e4e,cube(1.53,2.19,.1),0,0,-.05);
  a.add(0x4a6a64,cube(1.38,1.88,.12),0,0,.03);
  for(const s of [-1,1]){
    a.add(C,cube(.125,2.16,.38),s*.803,0,.13);
    a.add(0xf7ba3a,cube(.084,2.15,.14),s*.784,0,.306);
    a.add(0xa7fff9,cube(.064,1.82,.068),s*.664,0,.194,'e');
    a.add(C,cube(1.62,.126,.21),0,s*1.078,.18);
    a.add(0xe1fff9,cube(.91,.056,.065),0,s*.933,.16,'e');
  }
  // 舱体坐在轨道底座上，门框两侧的筋板承受土压。
  a.add(C,cube(1.768,.544,.69),0,-1.357,-.03);
  a.add(0x4f5e66,cube(1.98,.114,.793),0,-1.612,.039,'s');
  a.add(B,cube(1.915,.097,.265),0,-1.174,.245);
  for(const d of [-1,1]){
    a.add(B,cube(.21,3.15,.39),d*.939,-.112,-.11);
    a.add(0xaa7928,cube(.045,3.10,.106),d*.923,-.112,.113,'s');
    for(let i=0;i<7;i++)a.add(A,face(.035,.05,6),d*.978,i*.45-1.504,.127,'s');
    a.add(Y,cube(.3,.105,.09),d*.655,-1.386,.347);
  }
  // 避难舱内的双回路呼吸器。雾玻璃遮住后方通道，检修灯提供进深。
  a.add(B,cube(1.25,1.68,.094),0,0,.086);
  for(const d of [-1,1]){
    const x=d*.314;
    a.add(0x215457,cube(.557,1.52,.06),x,0,.138);
    a.add(0x081c22,cube(.502,1.46,.057),x,0,.175);
    a.add(0x997643,cyl(.178,.882,24),x,-.099,.228,'s');
    a.add(Y,cyl(.168,.733,24),x,-.088,.237);
    a.add(C,cyl(.09,.199,20),x,.381,.237);
    a.pipe(0x507979,[[x,.45,.222],[x+d*.112,.499,.20],[x+d*.213,.4,.197],[x+d*.205,-.518,.193]],.026);
    for(const y of [-.42,-.04,.244]){
      a.add(0x21343d,cube(.451,.058,.048),x,y,.393);
      a.add(A,cube(.085,.07,.054),x,y,.399,'s');
    }
    for(let i=0;i<3;i++)a.add(0x8bffe2,cube(.38,.032,.037),x,.56+i*.06,.206,'e');
    a.add(A,cube(.545,.065,.061),x,-.653,.198,'s');
  }
  a.add(0x73ffca,cube(.99,.034,.036),0,.823,.155,'e');
  const interior=a.finish(false),exit=portal(p);bay.add(interior,exit);exit.visible=false;
  bay.position.set(5.09,0,-.66);bay.rotation.y=.43;
  const walls=[];
  for(const s of [-1,1]){
    const b=new SetOf(p);
    for(let i=0;i<6;i++){
      const g=shard(1);
      g.rotateY(i*.81).rotateX(i*.12).scale(.76,.54,.43);
      b.add([0x4a392c,0x44372d,0x342d25][i%3],g,.31*(i%2?1:-1),s*.12+(i-3)*.39,.16,'rock');
    }
    const o=b.finish(false);walls.push(o);bay.add(o);
  }
  bay.visible=false;
  return {bay,walls,interior,exit};
}

// 第四场的另一头已经是地面。背后能看见天、脚手架和塔吊，第三场的舱门留在身后。
function portal(p){
  const mouth=grp(),frame=new SetOf(p);
  const sky=mesh(new THREE.CircleGeometry(1.292,64),new THREE.ShaderMaterial({
    vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 q;
      void main(){
        vec3 c=mix(vec3(1.,.83,.58),vec3(.36,.71,.86),smoothstep(.47,1.,q.y));
        float d=distance(q,vec2(.361,.636));
        c+=vec3(.52,.27,.068)*exp(-14.*d);
        c=mix(c,vec3(1.,1.,.955),1.-smoothstep(.048,.051,d));
        float dist=.355+.027*sin(q.x*17.)+.019*cos(q.x*30.);
        c=mix(c,vec3(.41,.57,.611),1.-smoothstep(dist,dist+.006,q.y));
        c=mix(vec3(.105,.181,.214),c,smoothstep(.14,.37,q.y));
        gl_FragColor=vec4(c,1.);
      }`
  }),false);
  sky.position.z=.017;mouth.add(sky);
  // 天际线、逆光的楼群和施工吊臂分层，不把风景贴在机身上。
  for(let j=0;j<15;j++){
    const x=(j-7)*.159,y=-.24+.286*(.54+.46*Math.sin(j*2.4));
    frame.add(j%2?0x748e95:0x577680,cube(.169,.43,.078),x,y-.215,.07,'e');
    for(let k=0;k<3;k++)frame.add(k===j%3?0xffebc4:0x9fb6b9,cube(.068,.014,.008),x+.027,y-.069-.07*k,.113,'e');
  }
  for(const d of [-1,1]){
    frame.add(0x243844,cube(.034,1.303,.07),.367+d*.075,.134,.183,'e');
    frame.add(0x3b4b51,cube(1.70,.034,.071),.134,.611+d*.049,.183,'e');
    frame.add(Y,cube(.036,.085,.075),d*.09+.179,.557,.212);
  }
  for(let i=0;i<8;i++)frame.add(0x3b4b51,cube(.024,.214,.04),.367,i*.149-.444,.183,'e',0,0,i%2?.783:-.783);
  for(let i=0;i<13;i++)frame.add(0x35454d,cube(.023,.15,.05),i*.126-.63,.611,.183,'e',0,0,i%2?.87:-.87);
  frame.pipe(B,[[-.47,.664,.135],[.36,.89,.137],[.811,.671,.138]],.009);
  frame.add(0x152b36,cube(.018,.38,.042),-.566,.38,.176,'e');
  frame.add(Y,cube(.065,.085,.07),-.566,.187,.188,'e');
  frame.add(0x314958,cube(.244,.163,.092),.315,.508,.196,'e');
  frame.add(0xffeba8,cube(.15,.092,.02),.297,.524,.249,'e');
  // 两圈钢衬、轨道和引导灯。
  for(let i=0;i<28;i++){
    const a=i*TAU/28,x=1.323*Math.cos(a),y=1.323*Math.sin(a);
    frame.add(i%2?0x48545a:0x313c43,cube(.182,.294,.386),x,y,.21,'p',0,0,a);
    frame.add(i%3?Y:B,cube(.059,.287,.03),x*.972,y*.972,.41,'p',0,0,a);
    frame.add(A,face(.026,.048,6),x*1.026,y*1.026,.418,'s');
  }
  frame.add(0x151f24,new THREE.TorusGeometry(1.225,.064,6,56),0,0,.187);
  frame.add(0xffefca,new THREE.TorusGeometry(1.175,.022,6,56),0,0,.169,'e');
  frame.add(0x33404a,cube(2.003,.539,.249),0,-.865,.228);
  for(const d of [-1,1]){
    frame.add(0x9effd3,cube(.047,.608,.05),d*1.128,.038,.29,'e');
    frame.add(B,cube(.226,1.066,.28),d*1.04,-1.412,.199);
    frame.add(0xafa58a,cube(.118,1.151,.433),d*.433,-1.072,.444,'s',.53,0,d*.393);
    frame.add(0xffb637,cube(.124,.517,.107),d*.949,-.822,.438,'e');
  }
  frame.add(0x232a30,cube(2.24,.307,.589),0,-1.721,.211);
  mouth.add(frame.finish(false));
  return mouth;
}
