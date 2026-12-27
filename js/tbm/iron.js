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
export function paint(m){
  const tint=(src,options={})=>Object.assign(src.clone(),{color:new THREE.Color(0xffffff),vertexColors:true},options);
  return {p:tint(m.enamel,{map:null,roughness:.75,metalness:.32,bumpScale:.045}),s:tint(m.steel,{color:new THREE.Color(.54,.54,.54),roughness:.86,metalness:.51,bumpScale:.1}),
    e:new THREE.MeshBasicMaterial({color:new THREE.Color(.71,.71,.71),vertexColors:true,toneMapped:false}),
    rock:tint(m.enamel,{roughness:1,metalness:.05,envMapIntensity:.15,bumpScale:.13})};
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
    const g=new THREE.DodecahedronGeometry(1,0);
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

// 贯通时的避难舱。先露出缝里一线白光，裂口张开以后才能看见工友和检修灯。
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
  a.add(0xffdf7e,cube(.49,.079,.11),0,.80,.09,'e');
  // 黄帽剪影和挥起的手臂，只有破壁后可见。
  for(const s of [-1,1]){
    const x=s*.26,y=s*.064;
    a.add(0x162b36,face(.127,.12,12),x,y+.126,.16);
    a.add(Y,new THREE.SphereGeometry(.14,12,6,0,TAU,0,h),x,y+.171,.16);
    a.add(Y,cyl(.165,.037,18),x,y+.166,.16);
    a.add(0xfff9c4,face(.036,.035),x,y+.221,.299,'e');
    a.add(B,cube(.31,.42,.165),x,y-.198,.163);
    for(const dir of [-1,1]){
      a.add(B,cube(.119,.53,.124),x+dir*.081,y-.643,.163,'p',0,0,dir*.093);
      a.add(0xe5a51d,cube(.037,.30,.066),x+dir*.072,y-.172,.248);
      a.add(0x101a20,cube(.143,.08,.208),x+dir*.113,y-.924,.202);
    }
    a.add(Y,cube(.34,.1,.12),x,y-.32,.233);
    a.add(0x172126,cube(.093,.461,.121),x+s*.204,y-.084,.216,'p',0,0,-.47*s);
    a.add(0x16191c,cube(.097,.284,.133),x+s*.30,y+.216,.221,'p',0,0,.19*s);
    a.add(0xd4a76e,face(.058,.12,10),x+s*.272,y+.369,.22);
  }
  bay.add(a.finish(false));
  bay.position.set(5.09,0,-.66);bay.rotation.y=.43;
  const walls=[];
  for(const s of [-1,1]){
    const b=new SetOf(p);
    for(let i=0;i<6;i++){
      const g=new THREE.DodecahedronGeometry(1,0);
      g.rotateY(i*.81).rotateX(i*.12).scale(.76,.54,.43);
      b.add([0x4a392c,0x44372d,0x342d25][i%3],g,.31*(i%2?1:-1),s*.12+(i-3)*.39,.16,'rock');
    }
    const o=b.finish(false);walls.push(o);bay.add(o);
  }
  bay.visible=false;
  return {bay,walls};
}
