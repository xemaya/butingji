// 阿岚在座舱里留下的两条线索。滤杯里分层的燃油，和气象台报反风况的原始录音。
import {THREE as T, clamp, sm, cyl, mesh, grp, TAU} from './kit.js';
import {Kit,block,disc,palette,paint,ink,decal,aureole,sides,IRON,NICKEL,INK} from './engine-panel.js';
import {makeLens} from './engine-grade.js';
import {seal} from './engine-seal.js';

const brass=0xb68446, steel=0x6c807f, black=0x141d21;
const rib=(r,w)=>new T.TorusGeometry(r,w,7,56);
function plaque(text,bg='#183334',fg='#e8cda4'){
  return paint(588,117,g=>{
    g.fillStyle=bg;g.fillRect(0,0,588,117);
    g.strokeStyle=fg;g.lineWidth=2;g.strokeRect(8,8,572,101);
    ink(g,text,294,63,67,fg);
    for(const x of [25,563]){g.beginPath();g.fillStyle=fg;g.arc(x,58,5,0,TAU);g.fill();}
  });
}
function board(m){
  const a=new Kit(m);
  a.put(0x1a292c,block(1530,771,80,9),0,0,-87);
  for(let i=-13;i<=13;i++){
    a.put(0x354549,block(35,556,34,4),i*43,0,-42,'metal');
    for(const d of sides)a.bolt(i*43,123*d,-23,1.8);
  }
  for(const d of sides){
    a.put(black,block(1160,38,64,7),0,d*151,-36);
    a.put(steel,block(1154,5,12),0,d*147,-1,'metal');
    a.put(0x101d1c,cyl(19,441,20),d*311,0,0);
    for(const x of [265,283])a.put(x===265?brass:IRON,cyl(6,524,12),d*x,0,6,'metal');
    for(let i=-1;i<=1;i++)a.put(steel,cyl(22,7,22),d*311,i*94,0,'metal');
    for(let i=0;i<4;i++){
      a.line(i%2===0?0x1f2023:0x773620,[[d*(484-i*12),246,-20],[d*(339-i*9),73-i*13,-6],[d*295,76-i*15,57],[d*226,65-i*17,11]],3.241,'paint');
    }
    a.put(black,disc(48,20,44),d*274,-55,28);
    a.put(steel,rib(43,5),d*274,-55,38,'metal');
    a.put(brass,disc(39,3,45),d*274,-55,39,'metal');
    a.put(0x152425,disc(36,5,54),d*274,-55,43);
    for(let i=0;i<28;i++){
      const t=i*.18+.68;
      a.put(0xcbb58f,block(.89,i%4===0?7:3,.81),d*274+Math.sin(t)*30,-55-Math.cos(t)*30,46,'bulb',0,0,t);
    }
    a.put(0xa83312,block(2.47,32,1),d*274+11*d,-46,47,'paint',0,0,-.91*d);
    a.put(brass,disc(4,4,14),d*274,-55,48,'metal');
  }
  a.put(0x102022,block(482,244,56,12),0,1,-15);
  a.put(steel,block(457,235,29,10),0,2,11,'metal');
  a.put(0x1b3639,block(449,227,21,8),0,2,20);
  a.put(0x1f2421,block(230,19,34,5),0,121,53);
  a.put(0xffd68a,block(190,5,11,1),0,112,66,'bulb');
  for(const d of sides)for(const e of sides){
    a.bolt(208*d,97*e,31,2.);
    a.put(brass,block(91,1.61,1),129*d,e*99,31,'metal');
  }
  const o=a.done();
  aureole(o,0,111,81,312,63,0xffbf61).value=.51;
  return o;
}
function sample(m){
  const a=new Kit(m),jewel=0x42615f;
  for(const d of sides){
    const x=d*175;
    a.line(steel,[[x+65*d,57,22],[x,50,46],[x-d*26,62,59],[-75+d*56,68,57]],6,'metal');
    for(let j=0;j<3;j++){
      a.put(black,cyl(6.87,9,14),x+13*j*d,52+2*j,45-j*4,'metal',0,0,Math.PI/2);
    }
    a.put(black,cyl(7,181,24),-72+62*d,-2,55);
    a.put(steel,cyl(4.1,163,12),-72+62*d,0,61,'metal');
    for(const s of sides){
      a.put(brass,cyl(9,17,6),-72+62*d,s*73,56,'metal');
      a.put(0x283737,cyl(52,18,48),-72,s*64,57,'metal');
      a.put(0x959686,cyl(50,6,48),-72,s*57,57,'metal');
      a.put(0xb98b54,cyl(52.5,5.6,46),-72,s*69,57,'metal');
    }
  }
  a.put(jewel,cyl(42,19,40),-72,78,57,'paint');
  a.put(0x88999f,cyl(30,7,26),-72,89,57,'metal');
  a.put(brass,cyl(16,16,6),-72,-81,57,'metal');
  a.put(0x101717,block(154,166,16,7),87,5,39);
  a.put(0x314443,block(147,157,12,6),87,5,45,'metal');
  a.put(black,block(131,94,10,4),87,-7,51);
  for(let j=0;j<7;j++)a.put(0x54605c,block(108,5,6,1.5),88,24-j*10,58,'metal');
  for(const d of sides)a.bolt(151,67*d+3,53,1.35);
  // 油箱口的封条被割开了：一截还压在盖子上，另一截耷拉下来，切口是齐的
  a.put(0xb23a22,block(19,25,2),-55,85,101,'paint',0,.12,.03);a.put(0xf0dcb4,block(19.4,2.2,2.4),-55,72.6,101,'paint',0,.12,.2);
  a.put(0xb23a22,block(19,46,2),-49,41,113,'paint',.05,.12,-.16);a.put(0xf0dcb4,block(19.4,2.2,2.4),-45.4,63.6,112,'paint',.05,.12,-.34);
  const obj=a.done();
  decal(obj,paint(200,200,g=>{g.fillStyle='#7d1f1a';g.beginPath();g.arc(100,100,97,0,TAU);g.fill();seal(g,100,100,80,'#ffd9ae');}),-49.5,38,115,25,25);
  decal(obj,plaque('燃油取样'),86,55,57,105,21);
  const label=decal(obj,plaque('检测到水','#68281b','#ffdab6'),87,-4,65,118,23);
  const warn=aureole(obj,84,-3,69,226,62,0xff622c);
  const ticks=paint(96,432,g=>{
    for(let j=0;j<21;j++){
      g.fillStyle='#fdf5d8';g.fillRect(0,j*20+11,j%5===0?46:21,3);
      if(j%5===0)ink(g,''+(20-j)*5,49,j*20+13,23,'#eee4ce','left');
    }
  });
  decal(obj,ticks,-89,0,105,20,87);
  // 折射高光画在圆柱玻璃的前半面。燃油在上，水沉在杯底。
  const fluid=new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:`
      uniform float time;varying vec3 p;
      float h(float i){return fract(sin(78.989*i+12.97)*471.7);}
      void main(){
        float x=p.x/42.,y=p.y/56.,z=max(p.z/42.,0.);
        float t=time,k=smoothstep(.05,2.06,t);
        float level=-.84+.71*k+.018*sin(8.*x+2.2*t)+.087*x*sin(5.72*t)*exp(-.69*t);
        float top=.82+.041*x*sin(t*6.)+.013*cos(t*4.-x*3.);
        float water=1.-smoothstep(level-.013,level+.02,y);
        float near=abs(level-y);
        vec3 tea=mix(vec3(.27,.098,.012),vec3(.996,.652,.157),z*(.58+.31*y));
        tea+=vec3(.074,.05,.009)*sin(40.*x+6.*y+sin(x*7.));
        vec3 clear=mix(vec3(.026,.116,.167),vec3(.481,.832,.862),z*z*.678+.18);
        clear*=.854+.101*sin(12.*x+sin(t*1.76+4.*y))+.053*cos(25.*x+3.*y+t*.39);
        clear+=vec3(.21,.23,.21)*exp(-18.*abs(y+.90));
        vec3 color=mix(tea,clear,water);
        color=mix(color,vec3(.114,.19,.193),smoothstep(top,top+.02,y));
        color+=.44*exp(-81.*abs(y-top))+.62*exp(-137.*near);
        float stripe=exp(-64.*abs(x-.57))+.71*exp(-27.*abs(x+.81))+.28*exp(-24.*abs(x-.41));
        color+=stripe*vec3(.783,.916,.937)+pow(1.-min(1.,z),6.)*.49;
        color*=.77+.24*(1.-abs(y));
        for(int i=0;i<24;i++){
          float v=float(i),r=.012+.049*h(v);
          vec2 a=vec2(-.73+1.46*h(v+3.),.81-fract(h(v+7.)+t*(.14+h(v)*.43))*1.88);
          vec2 q=(vec2(x,y)-a)*vec2(.84,1.)/r;
          float d=length(q);
          if(d<1.&&a.y>level+r&&a.y<top-r){
            color*=.56+.49*d;
            color+=.24*smoothstep(.59,.94,d)+.71*(1.-smoothstep(.05,.34,length(q-vec2(-.42,.41))));
          }
        }
        gl_FragColor=vec4(color,1.);
      }`
  });
  const cup=mesh(cyl(42,112,56),fluid,false);cup.position.set(-72,0,57);obj.add(cup);
  return {obj,step(t){
    fluid.uniforms.time.value=t;label.visible=t>=1.66;
    warn.value=t<1.66?0:.18+.15*Math.sin((t-1.66)*6);
  }};
}

function recorder(m,log){
  const a=new Kit(m),tape=0x180d09;
  function spool(){
    const reel=new Kit(m);
    reel.put(0x211c19,disc(48,16,56),0,0,3);
    reel.put(steel,rib(47,2.1),0,0,11,'metal');
    for(let j=0;j<10;j++)reel.put(j%3===0?0x74452d:0x3c291d,rib(19+j*2.5,.49),0,0,11,'metal');
    for(let j=0;j<3;j++){
      const angle=j*TAU/3;
      reel.put(0x899087,block(13,40,3,1.5),Math.sin(-angle)*28,Math.cos(angle)*28,13,'metal',0,0,angle);
      reel.put(brass,block(4,31,1),Math.sin(-angle)*26,Math.cos(angle)*26,15,'metal',0,0,angle);
    }
    reel.put(0x9ba69f,disc(16,7,30),0,0,13,'metal');
    reel.put(black,disc(12,9,24),0,0,13);
    reel.put(brass,disc(8,5,6),0,0,18,'metal');reel.bolt(0,0,21,1.34);
    return reel.done();
  }
  const reels=sides.map(d=>{
    const item=spool();item.position.set(-112+d*55,25,51);
    a.put(black,disc(52,12,48),item.position.x,25,37);
    a.put(NICKEL,rib(51,1.4),item.position.x,25,44,'metal');
    return item;
  });
  for(const d of sides){
    a.line(tape,[[-112+d*101,21,62],[-112+d*84,-22,65],[-112+d*42,-44,66],[-112,-47,66]],1.66,'paint',14);
    const x=-112+d*79;
    a.put(black,disc(11,13),x,-24,56);
    a.put(steel,disc(9,13),x,-24,61,'metal');a.bolt(x,-24,68,1.5);
  }
  a.put(0x352b22,block(102,24,18,4),-112,-47,48);
  a.put(brass,block(106,8,20,1),-112,-42,52,'metal');
  for(const i of [-1,1])a.bolt(-112+i*43,-51,61,1.35);
  a.put(black,block(192,155,12,11),99,3,37);
  a.put(0x7d7864,block(190,153,7,8),99,3,44,'metal');
  a.put(0x0a1718,block(179,142,12,6),99,3,45);
  for(const i of [0,1]){
    const y=22-i*58;
    a.put(steel,block(162,41,11,5),99,y,55,'metal');
    a.put(INK,block(159,39,12,4),99,y,56);
  }
  a.put(0xfee4b2,block(125,4,5,1),99,62,54,'bulb');
  const obj=grp(a.done(),...reels);
  decal(obj,plaque('气象台录音'),-113,-71,55,94,18.7);
  decal(obj,plaque('风况记录'),99,58,60,110,21.5);
  // 只回放这一场里真报过的两句，和当时真的风
  const frames=log.slice(0,2).map(({report,smoke},idx)=>{
    const words=[];
    for(const j of [0,1]){
      const col=j?'#afffe0':'#ffb58e';
      const map=paint(710,165,g=>{
        g.fillStyle='#081a1e';g.fillRect(0,0,710,165);
        g.lineWidth=3;g.strokeStyle='#325052';g.strokeRect(7,7,696,151);
        ink(g,j?'实况':'播报',112,88,66,col);
        ink(g,j?(smoke?'往上抬':'往下压'):report,j?380:432,88,76,col);
        if(j){
          g.save();g.translate(592,82);g.scale(1,smoke?-1:1);g.strokeStyle=col;g.lineWidth=13;
          g.beginPath();g.moveTo(0,-52);g.lineTo(0,52);g.moveTo(-36,14);g.lineTo(0,52);g.lineTo(36,14);g.stroke();g.restore();
        }
      });
      words.push(decal(obj,map,99,22-j*58,63,151,35));
    }
    words.push(decal(obj,plaque(idx?'最后一座桥':'进谷','#171714','#ffc173'),96,-76,55,84,16));
    return words;
  });
  const flare=aureole(obj,99,58,63,204,41,0xffc467);
  return {obj,step(t){
    const roll=Math.min(4.4,t)*(1-.04*sm(3.36,4.26,t));
    for(let i=0;i<reels.length;i++)reels[i].rotation.z=roll*(i?3.19:2.98)+i*.49;
    const which=t>2.17?1:0;
    frames.forEach((v,i)=>v.forEach((stamp,j)=>stamp.visible=which===i&&(j!==1||t-(i?2.17:0)>.48)));
    flare.value=.45+.15*Math.sin(t*23);
  }};
}
export function makeEvidence(index,log){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,1,2000);
  const materials=palette(),shell=board(materials);
  const part=index===1?sample(materials):recorder(materials,log);
  const cockpit=grp(shell,part.obj);
  const edge=new T.DirectionalLight(0x90cbff,2.26),key=new T.DirectionalLight(0xffd194,1.9);
  key.position.set(.16,.82,.61);edge.position.set(-.41,.84,-.67);
  const lamp=new T.PointLight(0xffaf51,32566,435,2);
  scene.background=new T.Color(0x0d181a);
  scene.add(cockpit,lamp,key,edge,new T.HemisphereLight(0xc7dbec,0x8d8575,1.19));
  const lens=makeLens(scene,camera);
  return {render(r,w,h,t){
    const k=sm(0,3.84,t),aspect=w/h;
    const d=90+Math.max(423,809/aspect)*(1.04-.127*k);
    camera.position.set((index===1?-1:1)*(.161-.137*k)*d,47-40*k,d);
    camera.aspect=aspect;camera.lookAt(0,2-10*k,24);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    lamp.position.set(-98+164*k,108,124);cockpit.rotation.z=(index===1?1:-1)*(.057-.036*k);
    part.step(t);
    lens.render(r,t);
  },dispose(){
    lens.dispose();
    const set=new Set(Object.values(materials));
    scene.traverse(o=>{if(o.geometry)set.add(o.geometry);if(o.material){set.add(o.material);if(o.material.map)set.add(o.material.map);}});
    set.forEach(it=>it.dispose());scene.clear();
  }};
}
