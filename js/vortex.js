// 一次启动用一个短命场景。风眼的螺栓和外围散件共享局部坐标，最后四分之一圈同时归位。
import * as T from 'three';
const tau=2*Math.PI;
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
function ring(radius,hole,depth,teeth=0,detail=48){
  const shape=new T.Shape();
  const n=teeth?teeth*4:detail;
  for(let i=0;i<n;i++){
    const a=i/n*tau;
    const r=teeth&&i%4<2?radius*.86:radius;
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    i?shape.lineTo(x,y):shape.moveTo(x,y);
  }
  shape.closePath();
  if(hole){
    const path=new T.Path();
    path.absarc(0,0,hole,0,tau,true);shape.holes.push(path);
  }
  const g=new T.ExtrudeGeometry(shape,{depth,steps:1,curveSegments:16,bevelSize:.016,bevelThickness:.022,bevelSegments:2});
  g.translate(0,0,-depth*.5);return g;
}
function environment(){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d');
  const grad=g.createLinearGradient(0,0,0,256);
  for (const [v,col] of [[0,'#9db2c2'],[.34,'#192631'],[.49,'#05080c'],[.57,'#5b6b78'],[.62,'#182125'],[1,'#06070a']])grad.addColorStop(v,col);
  g.fillStyle=grad;g.fillRect(0,0,512,256);
  for(const [x,y,w,h,k] of [[80,8,84,97,'#eaf6ff'],[180,34,6,158,'#9ceaff'],[300,57,124,33,'#ffdbbc'],[274,65,9,66,'#b4dbff'],[365,92,90,6,'#ffd099'],[154,185,130,5,'#e7faff']]){
    g.fillStyle=k;g.fillRect(x,y,w,h);
  }
  const tx=new T.CanvasTexture(c);tx.mapping=T.EquirectangularReflectionMapping;tx.colorSpace=T.SRGBColorSpace;return tx;
}
export function makeVortex(canvas){
  const r=new T.WebGLRenderer({canvas,alpha:true,antialias:!window.APP,powerPreference:'low-power'});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(37,1,.08,45);
  scene.environment=environment();
  scene.environmentIntensity=1.8;
  scene.fog=new T.FogExp2(0x081316,.041);
  const rig=new T.Group(),head=new T.Group();scene.add(rig);rig.add(head);
  let seed=1373;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function metal(color,m=.8,rough=.27){return new T.MeshStandardMaterial({color,metalness:m,roughness:rough});}
  const iron=metal(0x869da6), rim=metal(0xd7e6eb,.95,.22), cobalt=metal(0x28353a,.66,.36), bronze=metal(0xd47732,.73),orange=metal(0xf45618,.48,.3);
  const glow=new T.MeshBasicMaterial({color:0xff772d});
  function add(parent,g,m,z){
    const o=new T.Mesh(g,m);o.position.z=z;parent.add(o);return o;
  }
  function lamp(color,intensity,x,y,z){
    const o=new T.DirectionalLight(color,intensity);o.position.set(x,y,z);scene.add(o);return o;
  }
  lamp(0xaddfff,3.5,-3,6,5);lamp(0xff9042,4,6,-3,1);
  const key=lamp(0xffe6cb,3,3,1,5);
  add(rig,ring(2.05,.62,.17,34),cobalt,-.32);
  add(rig,ring(1.75,1.6,.08),iron,-.21);
  add(rig,ring(1.48,1.45,.1),bronze,-.2);
  add(rig,ring(1.23,.57,.15,16),iron,-.15);
  add(rig,ring(.99,.54,.16),bronze,-.048);
  const studs=ring(.086,.024,.11,0,6);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    add(rig,studs,i%3?rim:orange,0).position.set(1.35*Math.cos(a),1.35*Math.sin(a),-.115);
  }
  // 下沉量和旋转角共用位移。牙纹、倒角、六角套筒在落锁镜头里都能看见。
  add(head,ring(.49,0,1.15),cobalt,-.69);
  const groove=ring(.54,.46,.035);
  for(let i=0;i<9;i++)add(head,groove,iron,-.17-i*.105).rotation.x=.071;
  add(head,ring(.9,.32,.36,0,6),iron,.11);
  add(head,ring(.72,.32,.04),cobalt,.296);
  add(head,ring(.61,.55,.035),bronze,.33);
  add(head,ring(.51,.304,.075,0,6),rim,.348);
  add(head,ring(.3,0,.05,0,6),cobalt,.18);
  const stripe=new T.BoxGeometry(.06,.108,.026);
  for(let i=0;i<24;i++){
    const a=i*tau/24;const o=add(head,stripe,i%4?iron:glow,.332);
    o.position.set(.665*Math.sin(a),.665*Math.cos(a),.332);o.rotation.z=-a;
  }
  const swarm=[];
  const box=new T.BoxGeometry(.32,.064,.07);
  const shapes=[ring(.22,.121,.045),ring(.39,.17,.056,11),ring(.164,.065,.102,0,6),box];
  for(let j=0;j<4;j++){
    const count=[30,16,30,72][j], m=new T.InstancedMesh(shapes[j],[rim,iron,bronze,orange][j],count);
    m.frustumCulled=false;
    scene.add(m);
    const pieces=Array.from({length:count},(_,i)=>({
      theta:i*tau/count+j, orbit:1.8+random()*4.9, z:random()*5-2, phase:random()*tau, scale:.27+.68*random(),
      r:2.32+j*.42, omega:1.5+random()*1.2,
    }));
    swarm.push({m,pieces});
  }
  const dot=new T.Object3D();
  const fire=new T.InstancedMesh(new T.BoxGeometry(1,1,1),glow,206);
  fire.frustumCulled=false;scene.add(fire);
  const sparks=Array.from({length:fire.count},(_,i)=>[i*.768,random(),random(),random()]);
  let ratio=0,w=0,h=0;
  function draw(t){
    const W=canvas.clientWidth,H=canvas.clientHeight;
    if(!W||!H)return;
    if(W!==w||H!==h){
      w=W;h=H;ratio=w/h;
      const scale=Math.min(1.6,devicePixelRatio||1,Math.sqrt((window.APP?310000:1000000)/(w*h)));
      r.setSize(Math.round(w*scale),Math.round(h*scale),false);cam.aspect=ratio;cam.updateProjectionMatrix();
    }
    const storm=smooth(.35,2.55,t), snap=smooth(2.56,2.86,t),settle=smooth(2.87,3.38,t);
    const kick=Math.exp(-Math.max(0,t-2.84)*11)*Math.sin(Math.max(0,t-2.84)*36);
    const dist=4.6+6.9*smooth(0,2.05,t)-4.8*smooth(2.06,2.88,t)+2.55*settle+.31*kick;
    cam.position.set(0,0,dist);
    cam.setViewOffset(w,h,w*.212*settle,0,w,h);
    rig.rotation.set(-.8*(1-storm)+.055*kick,-.34*(1-storm),-.32+.32*storm);
    head.position.z=1.01-.8*storm-.16*snap+.03*kick;
    head.rotation.z=.52+.052*Math.sin(58*t)*(1-storm)-storm*tau*1.5-snap*tau/4;
    key.position.set(Math.sin(t*3)*5,Math.cos(3*t)*3,3);
    key.intensity=1.5+storm*2+Math.max(0,kick)*6;
    for(const {m,pieces} of swarm){
      pieces.forEach((p,i)=>{
        const join=smooth(1.53+.72*(p.phase/tau),2.84,t);
        const a=p.theta+p.omega*(2.84-t)*(1-join)+Math.PI/2*(1-snap);
        const radius=p.orbit*(1-join)+join*p.r+(1-storm)*1.1;
        dot.position.set(Math.cos(a)*radius,Math.sin(a)*radius,p.z*(1-join)-.6);
        dot.rotation.set((p.phase+t*4)*(1-join),(p.z-t*3)*(1-join),a+Math.PI/2);
        dot.scale.setScalar(p.scale*(1-.27*join)*(1-.92*settle*smooth(.24,.8,Math.cos(a))));dot.updateMatrix();m.setMatrixAt(i,dot.matrix);
      });
      m.instanceMatrix.needsUpdate=true;
    }
    sparks.forEach(([theta,u,v,k],i)=>{
      const blast=Math.min(1,Math.max(0,t-2.82)*2.3);
      const a=theta-(t*(.52+v)*2+storm*5)*(1-blast);
      const rad=.98+(7*u+1)*(1-.8*storm)+blast*(v*6+2);
      dot.rotation.set(0,0,a+Math.PI/2*(1-blast));
      dot.position.set(rad*Math.cos(a),rad*Math.sin(a),k*3-1.1);
      dot.scale.set(.02+u*(.22*storm+.045),.007+.012*k,.012).multiplyScalar(Math.max(0,1-blast));
      dot.updateMatrix();fire.setMatrixAt(i,dot.matrix);
    });
    fire.instanceMatrix.needsUpdate=true;r.render(scene,cam);
  }
  return {draw,dispose(){
    const resources=new Set([scene.environment]);
    scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material);if(o.isInstancedMesh)o.dispose();});
    resources.forEach(a=>a.dispose());r.dispose();r.forceContextLoss();
  }};
}
