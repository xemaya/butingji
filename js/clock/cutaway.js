// 演出的分层机构和舱窗外景。齿轮、指针、摆轮沿用实际钟芯，各层只沿轴线移动。
import { THREE as T, V, TAU, at, box, cyl, mg, mesh, grp, tube, cvTex } from '../kit.js';

const Q=TAU/4;
const zc=(x,y,z,r,h,n=24)=>at(cyl(r,h,n),x,y,z,Q);
const ring=(x,y,z,r,t)=>at(new T.TorusGeometry(r,t,7,36),x,y,z);
const metal=(color,metalness=.76,roughness=.33)=>new T.MeshStandardMaterial({color,metalness,roughness});
function add(root,mat,...shapes){
  const q=mesh(mg(shapes),mat,false);
  root.add(q);
  shapes.forEach(g=>g.dispose());
  return q;
}
function glowMap(){
  const c=document.createElement('canvas');c.width=c.height=96;
  const g=c.getContext('2d'),v=g.createRadialGradient(48,48,0,48,48,48);
  for(const [t,a] of [[0,1],[.08,.92],[.18,.38],[.53,.053],[1,0]])v.addColorStop(t,'rgba(255,255,255,'+a+')');
  g.fillStyle=v;g.fillRect(0,0,96,96);return cvTex(c);
}
function coast(root,wall){
  // 海面后是礁石与灯塔，窗前是水汽。塔灯扫过时与机芯高光同相。
  // 低角度看轮系时，舷窗和后舱延伸至视线两侧。用一层完整弧壁围住机位。
  const arc=new T.Mesh(new T.CylinderGeometry(62,62,112,64,1,true),
    new T.ShaderMaterial({side:T.BackSide,vertexShader:`varying vec2 uvCabin;
     void main(){uvCabin=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 uvCabin;
      void main(){vec2 p=uvCabin;
        float y=p.y-.51;
        float edge=1.-smoothstep(.008,.016,abs(fract(p.x*23.)-.5));
        float port=smoothstep(.014,.047,y)*(1.-smoothstep(.098,.131,y));
        vec3 c=mix(vec3(.004,.012,.024),vec3(.017,.054,.076),smoothstep(-.21,.08,y));
        c+=vec3(.029,.052,.074)*port*(1.-edge);
        gl_FragColor=vec4(c,1.);}`}));
  root.add(arc);
  // 只延长原舱壁的两端，避免宽屏在拆解侧视时拍到舱板的截面。
  add(root,wall,...[-1,1].flatMap(i=>[
    at(new T.BoxGeometry(58,17,.18),68*i,-7.13,-2.1),
    at(new T.BoxGeometry(58,17,.18),68*i,12.05,-2.1),
    ...Array.from({length:6},(_,k)=>at(new T.BoxGeometry(.19,4,.23),i*(41.3+k*5.9),2.25,-2.1,0,0,.17))
  ]));
  // 沿仪表台下沿的木条、两道压边和铜铆钉。
  const wood=metal(0x452614,.17,.62), rim=metal(0xaf7951);
  add(root,wood,at(box(21,.24,2.5,.06),0,-2.27,-.55));
  add(root,rim,at(box(20,.023,.04,.008),0,-2.21,.72),
    at(box(20,.025,.037,.009),0,-2.325,.72),
    ...Array.from({length:25},(_,i)=>zc((i-12)*.78,-2.27,.722,.028,.035,8)));
  const shoal=new T.MeshBasicMaterial({color:0x0c2331}),stone=[];
  for(let i=0;i<23;i++){
    const size=.62+.45*Math.cos(i*.45);
    const geo=new T.IcosahedronGeometry(size,0);
    geo.scale(1.26,.36,.42);
    stone.push(at(geo,-3.05+(i-11)*.23,2.36+.047*Math.sin(i*3.4),-7.63,0,i*.5,0));
  }
  add(root,shoal,...stone);
  const tower=grp();tower.position.set(-2.4,2.55,-7.47);root.add(tower);
  add(tower,metal(0xe7d7bc,.21,.72),at(cyl(.181,.82,24,.108),0,.39,0));
  add(tower,metal(0x9b3920,.3,.6),at(cyl(.155,.125,24,.143),0,.35,0),at(cyl(.154,.114,20,.012),0,1.066,0));
  add(tower,shoal,at(cyl(.188,.068),0,.815,0),at(cyl(.131,.03),0,.997,0),
    ...[-1,1].map(i=>at(cyl(.011,.18,8),.091*i,.911,.044)));
  const fire=new T.MeshBasicMaterial({color:0xffe7ac});
  add(tower,fire,at(cyl(.091,.15),0,.906,0));
  const lamp=new T.Sprite(new T.SpriteMaterial({map:glowMap(),color:0xffb05a,blending:T.AdditiveBlending,depthWrite:false}));
  lamp.position.set(0,.906,.163);tower.add(lamp);
  const beam=mesh(new T.PlaneGeometry(8.45,1).translate(4.225,0,0),
    new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,
      uniforms:{gain:{value:1}},vertexShader:`varying vec2 v;
       void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float gain;varying vec2 v;
       void main(){float y=(v.y-.5)/(.018+v.x*.25);gl_FragColor=vec4(1.,.65,.20,.41*exp(-y*y)*pow(1.-v.x,1.6)*gain);}`
    }),false);
  beam.position.set(0,.906,.15);tower.add(beam);
  // 分三层的反光短浪，不随舷窗平移。
  const points=[];
  for(let i=0;i<155;i++){
    const x=Math.sin(i*3.7569)*12,y=1.32+(i%23)*.047,z=-6.47-.75*(i%3);
    points.push(at(new T.PlaneGeometry(.08+.11*(1+Math.sin(i*4)),.017),x,y,z));
  }
  const sea=add(root,new T.MeshBasicMaterial({color:0xc9eef8,transparent:true,opacity:.38,depthWrite:false}),...points);
  return (t,q)=>{
    const glow=Math.pow(.5+.5*Math.cos(t*1.46),4);
    lamp.scale.setScalar(.86+glow*2.9);lamp.material.opacity=.84+glow*1.43;
    beam.rotation.z=.018+.053*Math.sin(t*1.46);beam.material.uniforms.gain.value=.46+.72*glow;
    sea.position.set(.115*Math.sin(t*.7),.04*Math.cos(t*1.33),0);
    sea.material.opacity=.17+.15*glow+.13*q;
  };
}

export class Cutaway {
  constructor(body,spot){
    this.body=body;this.spot=spot;
    const stage=this.stage=grp();body.root.add(stage);
    const brass=metal(0xe7a642,.85,.31),steel=metal(0xb2d6e5,.86,.29),blued=metal(0x184470,.73,.28);
    const ruby=metal(0xc34337,.33,.22);ruby.emissive.set(0x55100a);
    this.room=grp();stage.add(this.room);
    this.coast=coast(this.room,body.sea.userData.wall);
    // 延续两侧舷窗外的海面，纹理相位与中央完全连续。
    for(const side of [-1,1]){
      const panel=body.sea.geometry.clone(),uv=panel.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+side);
      panel.computeBoundingSphere();
      const half=new T.Mesh(panel,body.sea.material);
      half.position.x=side*82;this.room.add(half);
    }
    const train=this.train=grp(), fork=this.fork=grp();
    stage.add(train);train.add(fork);
    // 末级轮齿从两颗红宝石间逐个通过。叉身在游丝和轮片之间。
    fork.position.set(-.126,-.319,.401);
    add(fork,steel,
      tube([[-.184,-.165,0],[-.13,-.079,0],[-.061,-.035,0],[0,0,0],[.068,-.036,0],[.142,-.086,0],[.169,-.171,0]],.018,34,7),
      at(box(.048,.22,.028,.008),.046,.07,.003,0,0,-.57),zc(0,0,.011,.045,.032),
      at(box(.069,.024,.036,.007),.133,.136,.009,0,0,.71),
      at(box(.066,.024,.036,.007),.077,.179,.009,0,0,.96));
    add(fork,ruby,...[-1,1].map(i=>at(box(.049,.053,.035,.007),i*.178,-.167,0,0,0,i*.6)));
    add(fork,brass,zc(0,0,.029,.024,.03),ring(0,0,.041,.021,.004));
    const rings=[],heads=[],slots=[],pins=[];
    const pitch=[.342,.270,.287,.295,.300,.219];
    this.bands=[];
    for(const [index,{g}] of body.wheels.slice(0,6).entries()){
      const {x,y}=g.position;
      rings.push(ring(x,y,.366,.047,.006));
      heads.push(zc(x,y,.378,.029,.019));
      slots.push(at(box(.04,.007,.004,.001),x,y,.389,0,0,x+y));
      pins.push(zc(x,y,0,.015,1,10));
      const r=pitch[index];
      const band=add(train,brass,ring(0,0,0,.881*r,.0045),
        ...Array.from({length:5},(_,i)=>zc(.868*r*Math.cos(i*TAU/5),.868*r*Math.sin(i*TAU/5),.004,.009,.009,8)));
      band.position.set(x,y,.308);this.bands.push(band);
    }
    add(train,brass,...rings);
    add(train,steel,...heads);
    add(train,blued,...slots);
    this.axles=add(stage,steel,...pins);
    this.stem=add(stage,brass,zc(0,-.13,0,.037,1,24));
    this.hourPipe=add(stage,steel,zc(0,0,0,.024,1,24));
    this.regulator=grp();stage.add(this.regulator);
    // 雕花圈贴在摆轮外框的正面，十二颗螺钉随摆轮一起往复。
    const regulator=this.regulator;
    const ticks=[],notches=[];
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      ticks.push(zc(.589*Math.cos(a),.589*Math.sin(a),.099,.017,.011,6));
      notches.push(at(box(.022,.005,.003,.001),.589*Math.cos(a),.589*Math.sin(a),.106,0,0,a));
    }
    add(regulator,brass,...ticks,ring(0,0,.033,.565,.005));
    add(regulator,blued,...notches);
    this.layers={};
    for(const [name,list] of Object.entries(body.layers))
      this.layers[name]=list.map(o=>({o,z:o.position.z,visible:o.visible}));
    this.restSpot={color:spot.color.clone(),angle:spot.angle,penumbra:spot.penumbra};
    this.restore();
  }
  layer(key,d,visible=true){
    for(const {o,z} of this.layers[key]){
      o.position.z=z+d;o.visible=visible;
    }
  }
  frame(G,s){
    const b=this.body,a=this.spot,advance=s.train||0,reg=s.regulator||0,hands=s.hands||0;
    this.stage.visible=true;
    this.layer('train',advance);
    this.layer('regulator',reg,!s.gearsOnly);
    this.layer('hands',hands,!s.gearsOnly&&!s.noHands);
    this.train.position.z=advance;
    this.axles.visible=advance>.004;
    this.axles.position.z=.185+advance*.5;this.axles.scale.z=.13+advance;
    this.stem.visible=reg>.006;
    this.stem.position.z=.55+(reg+advance)*.5;this.stem.scale.z=.51+reg-advance;
    this.hourPipe.visible=hands>.006;
    this.hourPipe.position.z=.622+(hands+advance)*.5;
    this.hourPipe.scale.z=.642+hands-advance;
    for(let i=0;i<this.bands.length;i++)this.bands[i].rotation.z=b.wheels[i].g.rotation.z;
    this.regulator.visible=!s.gearsOnly;
    this.regulator.position.copy(b.balance.position);
    this.regulator.quaternion.copy(b.balance.quaternion);
    const phase=G.turn*TAU;
    this.fork.rotation.z=.155*Math.tanh(6*Math.cos(phase-.5*Math.PI+.18));
    b.Cart.rotation.z=-(s.winding||0)*TAU;
    b.coil.rotation.z+=b.Cart.rotation.z*.72;
    b.coil.scale.setScalar(1-.064*(s.winding||0));
    b.ship.rotation.z*=s.swell||1.36;b.frameG.rotation.y*=s.swell||1.36;
    b.frameG.rotation.x*=s.swell||1.36;
    this.room.rotation.copy(b.ship.rotation);
    b.sea.material.color.set(s.sky||0xe4f9ff);
    this.coast(G.now,s.day||0);
    if(s.spot){
      a.color.set(s.tint||0xffda92);a.angle=s.cone||.36;
      a.position.copy(s.spot);a.target.position.copy(s.at);
      a.intensity=s.power||0;
    }else a.intensity=0;
  }
  restore(){
    const b=this.body;
    this.stage.visible=false;
    for(const entries of Object.values(this.layers))
      for(const {o,z,visible} of entries){o.position.z=z;o.visible=visible;}
    b.Cart.rotation.z=0;b.coil.scale.setScalar(1);
    b.sea.material.color.set(0xffffff);
    const light=this.spot,was=this.restSpot;light.color.copy(was.color);
    light.intensity=0;light.angle=was.angle;light.penumbra=was.penumbra;
  }
}
