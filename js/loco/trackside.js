// 只在海报和观摩中挂载。近景机件沿用正片车轮、连杆和分汽阀的几何与运动。
import { THREE as T, V, TAU, at, box, cyl, mg, mesh, grp, sm, cvTex } from '../kit.js';
import { L } from './layout.js';

const Q = TAU / 4;
const cap = (x,y,z,r,h,n=8) => at(cyl(r,h,n),x,y,z,Q);
const ring = (x,y,z,r,d,n=48) => at(new T.TorusGeometry(r,d,6,n),x,y,z);
const circle = (n,fn) => Array.from({length:n},(_,i)=>fn(i*TAU/n));
const mark = (root,geo,material) => {
  const m=mesh(mg(geo),material,false);
  geo.forEach(g=>g.dispose());
  root.add(m);
  return m;
};

function air() {
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [k,a] of [[0,1],[.16,.72],[.39,.23],[.74,.038],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return cvTex(c);
}

function lamp(root,tex) {
  // 体积光近灯口最亮，侧看有散射，顺着灯轴看只剩晕光。
  const beam = new T.Mesh(new T.CylinderGeometry(1.31,.17,6.6,32,1,true).rotateZ(-Q),new T.ShaderMaterial({
    uniforms:{energy:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,
    vertexShader:`varying vec2 uvBeam;varying vec3 viewRay;varying vec3 viewN;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);uvBeam=uv;viewRay=p.xyz;viewN=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float energy;varying vec2 uvBeam;varying vec3 viewRay;varying vec3 viewN;
      void main(){float a=abs(dot(normalize(viewRay),normalize(viewN)));
        float fog=(1.-smoothstep(.0,.99,uvBeam.y))*pow(a,1.35)*energy;
        gl_FragColor=vec4(1.,.78,.4,.18*fog);}`
  }));
  beam.position.set(8.92,2.035,0);root.add(beam);
  const glow=new T.Sprite(new T.SpriteMaterial({map:tex,color:0xffcd80,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  glow.position.set(5.68,2.035,0);
  root.add(glow);
  return (camera,energy)=>{
    const k=sm(5.42,6.85,camera.position.x)*energy;
    glow.material.opacity=.69*k;
    glow.scale.setScalar(1.8+.5*energy);
    beam.material.uniforms.energy.value=energy;
  };
}

function runningGear(group,body) {
  const P=body.P;
  const wheels=body.drivers.map(d=>{
    const a=grp();group.add(a);a.position.copy(d.position);
    const bolts=circle(10,t=>cap(.888*Math.cos(t),.888*Math.sin(t),.098,.025,.027,6));
    mark(a,[...bolts,ring(0,0,.114,.986,.011,72),ring(0,0,.14,.211,.012,40)],P.steam);
    mark(a,[...circle(6,t=>cap(.17*Math.cos(t),.17*Math.sin(t),.149,.019,.018,6)),ring(0,0,.159,.129,.009,32)],P.brass);
    return a;
  });
  const rod=grp();group.add(rod);
  // 大头和小头衬套、油杯与连杆的筋条。两端的轴距与正片用同一个常量。
  mark(rod,[at(box(L.rod-.47,.065,.018,.008),L.rod*.5,0,.041),
    ...[0,L.rod].map(x=>ring(x,0,.076,.138,.014,28))],P.steel);
  mark(rod,[0,L.rod].flatMap(x=>[at(cyl(.034,.077,12),x,.166,0),
    at(cyl(.048,.018,12),x,.207,0)]),P.brass);
  const slider=grp();group.add(slider);
  mark(slider,[ring(0,0,.156,.116,.009,24),
    ...[-1,1].flatMap(k=>[-1,1].map(j=>cap(.126*k,.151*j,.103,.021,.02,6)))],P.steam);
  return ()=>{
    for(let i=0;i<wheels.length;i++)wheels[i].quaternion.copy(body.drivers[i].quaternion);
    rod.position.copy(body.rod.position);rod.quaternion.copy(body.rod.quaternion);
    slider.position.copy(body.guide.position);
  };
}

function steam(root,tex) {
  const n=30,m=new T.MeshBasicMaterial({map:tex,color:0xb5dde5,transparent:true,depthWrite:false});
  const p=new T.InstancedMesh(new T.PlaneGeometry(1,1),m,n), q=new T.Object3D();
  p.frustumCulled=false;root.add(p);
  return (cam,turn,amount)=>{
    p.visible=amount>.01;
    if(!p.visible)return;
    m.opacity=.26*amount;
    for(let i=0;i<n;i++){
      // 每半圈换向时缸头吐一股白汽，气团离缸后被相对的风吹向车后。
      const age=(turn*2+.035*(i%10)+Math.floor(i/10)/3)%1;
      const a=i*2.4, x=4.12-age*(1.82+Math.sin(a)*.59);
      q.position.set(x,-1.12-age*.57+.22*age*Math.cos(a),1.31+.39*age+.09*Math.sin(a));
      q.quaternion.copy(cam.quaternion);q.rotateZ(a+age);
      q.scale.setScalar((.1+1.36*age)*(1-sm(.59,1,age)));
      q.updateMatrix();p.setMatrixAt(i,q.matrix);
    }
    p.instanceMatrix.needsUpdate=true;
  };
}


// 炉门后的耐火砖和煤层。上下两层火舌分别漂移，只有从炉门内侧才能看到。
function furnace(root,P) {
  const fire=new T.Mesh(new T.CircleGeometry(.307,52),new T.ShaderMaterial({
    uniforms:{t:{value:0}},vertexShader:`varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float t;varying vec2 p;
      float n(vec2 v){return fract(sin(dot(v,vec2(439.37,48.13)))*5123.3);}
      float noise(vec2 p){
        vec2 q=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(n(q),n(q+vec2(1,0)),u.x),mix(n(q+vec2(0,1)),n(q+vec2(1)),u.x),u.y);
      }
      void main(){
        vec2 q=vec2(p.x*4.2,p.y*1.95-t*3.3);
        q.x+=.67*noise(vec2(1.2*p.x,p.y-2.*t));
        float f=noise(q)+.48*noise(q*2.15-vec2(0,t))+.22*noise(4.4*q);
        float flame=smoothstep(.40,1.28,f-.26*p.y);
        vec3 c=mix(vec3(.085,.008,.002),vec3(3.55,.38,.018),flame);
        c+=vec3(3.1,2.13,.49)*smoothstep(.81,1.,flame);
        gl_FragColor=vec4(c*(1.-.74*smoothstep(.62,1.,dot(p,p))),1.);
      }`
  }));
  const group=grp(fire);group.position.set(-3.963,.78,1.172);root.add(group);
  const coal=[];
  for(let i=0;i<17;i++){
    const x=Math.sin(i*4.33)*.225;
    const r=.038+.014*Math.sin(i*7.5);
    coal.push(at(new T.IcosahedronGeometry(r,0),x,-.206+.05*Math.sin(i*2)+.18*Math.abs(x),.013,.3,i*.3,1.8));
  }
  mark(group,coal,P.dark);
  mark(group,[ring(0,0,.005,.318,.018,48)],P.bronze);
  return t=>fire.material.uniforms.t.value=t;
}

// 睡枕之间的碎石用一段短轨反复铺。第三层山谷雾挡住木板和地面的交界。
function trackBed(root,P) {
  const pieces=[],rocks=grp(),span=7.14;
  // 在桥面下方铺有方向和纵深的山谷，不让雾层与远山接出一条硬缝。
  const terrain=new T.Mesh(new T.PlaneGeometry(125,80).rotateX(-Math.PI/2),
    new T.ShaderMaterial({uniforms:{z:{value:0}},
      vertexShader:`varying vec2 v;
        void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float z;
        float hash(vec2 p){p=fract(p*vec2(109.83,417.14));p+=dot(p,p+46.);return fract(p.x*p.y);}
        float wave(vec2 p){vec2 k=floor(p),u=fract(p);u=u*u*(3.-2.*u);return
          mix(mix(hash(k),hash(k+vec2(1,0)),u.x),mix(hash(k+vec2(0,1)),hash(k+1.),u.x),u.y);}
        void main(){
          vec2 p=vec2(v.x+z,v.y);float k=wave(p*.47)+.52*wave(p*1.35)+.21*wave(p*4.);
          vec3 c=mix(vec3(.025,.024,.026),vec3(.027,.069,.073),smoothstep(1.2,4.8,abs(p.y)));
          c*=.37+.64*k;
          c=mix(c,vec3(.015,.039,.047),smoothstep(5.,22.,length(v)));
          gl_FragColor=vec4(c,1.);}`
    }));
  terrain.position.y=-2.86;root.add(terrain);
  let seed=337;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<154;i++){
    const x=rand()*span,z=(rand()-.5)*3.13;
    const g=new T.IcosahedronGeometry(.034+rand()*.05,0).scale(1.4,.72,1.08);
    pieces.push(at(g,x,-2.337,z,rand()*.8,rand()*TAU,rand()*.4));
  }
  const gravel=new T.InstancedMesh(mg(pieces),P.floor,9),matrix=new T.Matrix4();
  for(let i=0;i<9;i++)gravel.setMatrixAt(i,matrix.makeTranslation((i-4)*span,0,0));
  pieces.forEach(g=>g.dispose());rocks.add(gravel);root.add(rocks);
  const fog=new T.Mesh(new T.PlaneGeometry(120,7),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{t:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float t;varying vec2 v;
      void main(){float a=.61+.096*sin(v.x*74.+t)+.04*sin(v.x*168.+.7*t);
        float alpha=smoothstep(.07,.32,v.y)*(1.-smoothstep(.32,a,v.y))*.48;
        gl_FragColor=vec4(.13,.23,.29,alpha);}`
  }));
  fog.position.set(0,-1.74,-2.3);root.add(fog);
  return (turn,t)=>{
    rocks.position.x=-((turn*TAU*L.radius)%span);
    terrain.material.uniforms.z.value=turn*TAU*L.radius;
    fog.material.uniforms.t.value=t;
  };
}

export class Trackside {
  constructor(body) {
    this.body=body;
    const group=this.group=grp(), tex=air(),P=body.P;
    this.lamp=lamp(group,tex);
    this.train=runningGear(group,body);
    this.steam=steam(group,tex);
    this.coals=furnace(group,P);this.road=trackBed(group,P);
    // 烟箱紧固件与正面的门闩。近景的铆钉合成两批。
    mark(group,[
      ...circle(20,t=>at(cyl(.031,.051,6),5.297,.94+.605*Math.cos(t),.605*Math.sin(t),0,0,Q)),
      at(new T.TorusGeometry(.698,.016,6,68),5.271,.94,0,0,Q),
      ...[-1,1].map(k=>at(box(.075,.12,.3,.023),5.293,.94+.265*k,.583)),
      ...[-1,1].map(k=>at(cyl(.025,.32,12),5.36,.94+.265*k,.69)),
    ],P.steel);
    mark(group,[at(new T.TorusGeometry(.239,.017,8,48),5.639,2.035,0,0,Q),
      ...circle(10,t=>at(cyl(.018,.034,6),5.634,2.035+.25*Math.cos(t),.25*Math.sin(t),0,0,Q))],P.brass);
    const slats=this.fire=new T.Sprite(new T.SpriteMaterial({map:tex,color:0xff5b17,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
    slats.position.set(-3.96,.78,1.18);slats.scale.set(1.67,1.42,1);group.add(slats);
    // 镜头从导汽管下方经过时，用未裁剪的原装阀组。正片仍由 X 光窗口负责裁剪。
    this.chest=body.previewChest;
    this.chest.visible=false;
    this.chest.children.filter(v=>v.isGroup).forEach(v=>{
      mark(v,[ring(0,0,.07,.103,.013,24),cap(0,0,.088,.05,.035,6)],P.bronze);
    });
    group.add(this.chest);
    body.root.add(group);
    this.restore();
  }
  restore() {
    this.group.visible=false;
    const B=this.body;
    B.cover.position.set(0,0,0);B.cover.rotation.set(0,0,0);
    for(const id of ['Cart','Nut','Relief','Grate']){
      B[id].position.set(...L[id]);B[id].rotation.set(0,0,0);
    }
    B.bezel.position.set(0,0,0);
    B.P.lamp.emissiveIntensity=5;
    B.valley.preview(0xffffff,0xffffff);
    B.valley.work.color.set(0xa8dbe5);B.valley.work.intensity=0;
  }
  frame(G,s) {
    this.group.visible=true;
    const B=this.body, v=B.valley, d=s.open||0;
    this.lamp(G.cam,s.lamp);B.P.lamp.emissiveIntensity=2+6*s.lamp;
    this.steam(G.cam,G.turn,s.vapor);this.train();
    this.road(G.turn,G.now);this.coals(G.now);
    this.fire.material.opacity=.09+s.flame*(.26+.05*Math.sin(G.now*17));
    B.P.slot.emissiveIntensity*=.81+s.flame*2.7;
    B.Grate.position.x=L.Grate[0]+.65*s.flame;
    B.Relief.position.z=L.Relief[2]+s.release*(.12+.013*Math.sin(G.now*36));
    B.Relief.rotation.z=-s.release*.72;
    // 先转开两颗锁帽，导汽管整体拔出再抬升，阀组随轮轴依次开合。
    const lift=d>0?sm(.15,.98,d):0;
    B.cover.position.set(0,lift*1.37,sm(0,.4,d)*.44);
    B.bezel.position.copy(B.cover.position);
    for(const k of ['Cart','Nut']){
      const nut=B[k];nut.position.set(...L[k]).add(B.cover.position);
      nut.position.z+=sm(0,.14,d)*.13;nut.rotation.z=-TAU*sm(0,.19,d);
    }
    this.chest.visible=d>.27;
    if(d>.27){
      for(let i=0;i<5;i++){
        const q=this.chest.children[i], phase=TAU*G.turn-i*1.22;
        q.rotation.z=.79*Math.sin(phase);
        q.position.z=L.boreZ+.044*(1-Math.cos(phase));
      }
    }
    v.preview(s.sky,s.land);
    if(s.local){
      v.work.position.copy(s.local);
      v.work.intensity=s.power;
      v.work.color.set(s.localColor||0xb0dff1);
    } else v.work.intensity=0;
  }
}
