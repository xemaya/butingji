// 轻量的远景和汽雾。两层山脊按不同速度横移，火线距车越近，余烬与橙色反光越强。
import { THREE as T, V, at, mg, mesh, clamp, cvTex } from '../kit.js';
import { L } from './layout.js';

function ridge(near) {
  const c = document.createElement('canvas'), W = c.width = 1536, H = c.height = 512;
  const g = c.getContext('2d'), grad = (a,b,colors) => {
    const q=g.createLinearGradient(0,a,0,b);colors.forEach((v,i)=>q.addColorStop(i/(colors.length-1),v));return q;
  };
  let seed=230; const rand = ()=> (seed=seed*16807%2147483647)/2147483647;
  if (!near) {
    g.fillStyle = grad(40,330,['#09141e','#2d3c51','#b07d73','#f28c58','#fe6526']);
    g.fillRect(0,0,W,H);
    for(let i=0;i<150;i++) {
      const a=W*rand(), y=60+rand()*124, w=65+160*rand(), h=4+13*rand();
      g.fillStyle='rgba(19,31,44,.025)';
      for(const x of [a-W,a,a+W]) {g.beginPath();g.ellipse(x,y,w,h,-.06,0,Math.PI*2);g.fill();}
    }
  }
  for(let k=0;k<(near?1:3);k++) {
    g.fillStyle = near?grad(225,304,['#243337','#192428','#0c161b']):['#48505a','#35424a','#1e303a'][k];
    g.beginPath();g.moveTo(-5,H);
    const y=x=>(near?284:205+25*k)+Math.sin(x*Math.PI*6/W+k*2)*(near?9:19)+Math.sin(x*Math.PI*14/W+1.6*k)*(near?6:10)+Math.sin(x*Math.PI*26/W+k)*5;
    for(let x=0;x<W;x+=4) g.lineTo(x,y(x)+rand()*5);g.lineTo(W,y(0));g.lineTo(W,H);g.fill();
    if(k===2||near)for(let x=0;x<W;x+=3+rand()*6) {
      let t=y(x)+7,h=(near?26:11)*(.2+.8*rand());
      g.beginPath();g.moveTo(x,t-h);g.lineTo(x-h*.21,t);g.lineTo(x+h*.21,t);g.fill();
    }
  }
  return cvTex(c,1,true);
}
function smokeMap() {
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  for(let i=0;i<27;i++){
    const x=64+Math.cos(2.3*i)*i,y=64+Math.sin(2.3*i)*i,r=28+11*Math.sin(i*1.21);
    const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#ffffff50');q.addColorStop(.5,'#ffffff1c');q.addColorStop(1,'#ffffff00');
    g.fillStyle=q;g.fillRect(0,0,128,128);
  }
  return cvTex(c);
}
function plume(root, tex, count, color, mix) {
  const m=new T.MeshBasicMaterial({ map:tex, color, transparent:true, opacity:mix, depthWrite:false, side:T.DoubleSide, forceSinglePass:true, toneMapped:false });
  const p = new T.InstancedMesh(new T.PlaneGeometry(1,1),m,count), temp = new T.Object3D();
  p.frustumCulled=false;root.add(p);
  return (pos,amount,t,dx,dy,sz)=>{
    p.visible=amount>.005;
    if(!p.visible)return;
    m.opacity=mix*amount;
    for(let i=0;i<count;i++){
      const v=(t+i/count)%1, a=i*4.17, scale=sz*(.145+v*1.54)*Math.min(1,(1-v)*3.1);
      temp.position.set(pos[0]+v*(dx+.27*Math.cos(a)),pos[1]+v*dy+.11*v*Math.sin(a+v*7),pos[2]+.3*v*Math.cos(a));
      temp.scale.set(scale*1.28,scale,scale);temp.rotation.set(0,0,a+v*(i%2?1:-1));temp.updateMatrix();p.setMatrixAt(i,temp.matrix);
    }
    p.instanceMatrix.needsUpdate = true;
  };
}
export class Valley {
  constructor(root) {
    this.sky=ridge(false); this.wood=ridge(true);this.backdrops=[];
    // 环形远景。纹理首尾同高，三分之四机位沿轨道望去也没有幕布边缘。
    this.sky.repeat.set(3,1);this.wood.repeat.set(4,1);
    for(const [map,r,h,y] of [[this.sky,31,64,-1.3],[this.wood,25,52,1.65]]){
      const geo=new T.CylinderGeometry(r,r,h,84,1,true);
      const p=new T.Mesh(geo,new T.MeshBasicMaterial({map,side:T.BackSide,transparent:map===this.wood,toneMapped:false}));
      this.backdrops.push(p.material);p.renderOrder=-20;p.position.set(0,y,0);root.add(p);
    }
    const box=(x,y,z,w,h,d)=>at(new T.BoxGeometry(w,h,d),x,y,z);
    root.add(mesh(mg([1,-1].flatMap(z=>[box(0,-2.09,z,82,.18,.16),box(0,-2.177,z,82,.048,.27)])),new T.MeshStandardMaterial({ color:0x333a3d,roughness:.47,metalness:.8 }),false));
    this.sleepers=mesh(mg(Array.from({length:52},(_,i)=>box(1.19*(i-25),-2.253,0,.51,.142,3.16))),new T.MeshStandardMaterial({color:0x27211e,roughness:.89}),false);
    root.add(this.sleepers);
    const foot=new T.Mesh(mg(Array.from({length:26},(_,i)=>[
      box((i-12)*4.76,-3.34,-1.28,.41,2.08,.32),
      box((i-12)*4.76,-3.34, 1.28,.41,2.08,.32),
      box((i-12)*4.76,-2.71,0,.84,.21,3.68)
    ]).flat()),new T.MeshBasicMaterial({color:0x111519}));
    root.add(foot);this.foot=foot;
    const deck=mesh(box(0,-2.54,0,140,.41,3.25),new T.MeshStandardMaterial({color:0x141c24,roughness:.96}),false);
    root.add(deck);
    const bed=mesh(box(0,-3.11,0,350,.41,65),new T.MeshBasicMaterial({color:0x222b2f}),false);
    root.add(bed);
    const tex=smokeMap();
    this.stack=plume(root,tex,16,0x172532,.28);
    this.cloud=plume(root,tex,11,0xe9efef,.29);
    this.whistle=plume(root,tex,13,0xf6fcff,.34);
    this.flash=plume(root,tex,6,0xff6a26,.5);
    this.spray=plume(root,tex,9,0xbbeeff,.22);
    this.ember=new T.BufferGeometry();
    this.ember.setAttribute('position',new T.BufferAttribute(new Float32Array(3*24),3));
    this.burn=new T.Points(this.ember,new T.PointsMaterial({size:.028,color:0xffd486,depthWrite:false,
      transparent:true,blending:T.AdditiveBlending}));
    this.burn.frustumCulled=false;root.add(this.burn);
    // 机车托梁和缸头处在影子里，保留一条冷光勾轮廓。
    this.work=new T.PointLight(0xa8dbe5,0,2.4,1.8);root.add(this.work);
    const bridge=this.bridge=new T.Group();
    const braces=[],beams=[];
    for(let i=-5;i<=6;i++){
      const x=i*7.2;
      braces.push(box(x,-.06,-2.47,.305,5.01,.258),box(x,2.36,-2.47,1.094,.65,.274),
        box(x,-2.09,-2.47,1.192,.865,.274));
      for(const s of [1,-1])braces.push(at(new T.BoxGeometry(8.565,.226,.197),x+3.6,.051,-2.47,0,0,.572*s));
    }
    beams.push(box(0,2.45,-2.47,80,.411,.25),box(0,-2.15,-2.47,80,.542,.25));
    const girder=new T.MeshBasicMaterial({color:0x172128,toneMapped:false});
    bridge.add(new T.Mesh(mg(braces),girder),new T.Mesh(mg(beams),girder));
    root.add(bridge); bridge.visible=false;
    const glow=this.flame=new T.PointLight(0xff570d,44,15,1.8);glow.position.set(-6.1,1.5,2.2);root.add(glow);
    const p=this.ash=new T.BufferGeometry(), a=new Float32Array(3*52);
    p.setAttribute('position',new T.BufferAttribute(a,3));
    const sparks=this.sparks=new T.Points(p,new T.PointsMaterial({color:0xff8422,size:.047,depthWrite:false,transparent:true,blending:T.AdditiveBlending}));
    sparks.frustumCulled=false;root.add(sparks);
    // 火线本身只在车尾的背景露出；过桥后褪去。
    const v=this.haze=new T.Mesh(new T.PlaneGeometry(84,26),new T.ShaderMaterial({
      transparent:true, depthWrite:false, uniforms:{ t:{value:0}, close:{value:0} },
      vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q;uniform float t,close;
        void main(){
          float x=(q.x-.5)*2.2+.5,y=(q.y-.5)*1.6+.5,w=sin(x*126.+1.68*t)*.036+sin(x*53.-1.7*t)*.033+sin(x*255.+5.*t)*.014;
          float k=smoothstep(.70-close*.15,1.11-close*.23,1.-x*.6);
          float fire=1.-smoothstep(.42+w*.8,.68+w,y), smoke=1.-smoothstep(.38,.89+w*.5,y);
          vec3 hue=mix(vec3(.80,.185,.057),vec3(1.,.40,.09),fire*fire);
          gl_FragColor=vec4(hue,clamp((.41*smoke+.52*fire)*k*(.61+close)*smoothstep(.18,.40,q.x),0.,.87));
        }`
    }));
    v.position.set(0,.72,-3.3);v.renderOrder=-10;root.add(v);
  }
  preview(sky,land) {
    this.backdrops[0].color.set(sky);
    this.backdrops[1].color.set(land);
  }
  frame(G) {
    const t=G.now,s=G.sim,close=G.state==='lost'?1:G.state==='win'?-.55:G.state==='play'?clamp(.16+.84*(1-s.ratio)):G.show?.active?G.show.threat:.4;
    this.haze.material.uniforms.t.value=t;this.haze.material.uniforms.close.value=close;
    this.flame.intensity=(1.58+.08*Math.sin(t*16)+.07*Math.sin(t*7.4))*(35+65*close);
    this.sleepers.position.x=-((G.turn*2*Math.PI*L.radius)%1.19);
    this.foot.position.x=-((G.turn*2*Math.PI*L.radius)%4.76);
    this.wood.offset.x=-G.turn*.017;this.sky.offset.x=-G.turn*.003;
    const atBridge=(G.state==='play'||G.state==='win')&&s.ep===4&&s.stage===6?s.since:G.show?.active?G.show.bridge:0;
    this.bridge.visible=atBridge>0;this.bridge.position.x=G.show?.active
      ?44-atBridge:Math.max(0,46-atBridge*8)-((G.turn*2*Math.PI*L.radius)%7.2);
    this.stack([4.28,2.48,0],G.state==='lost'?.44:.88,t*.54,-5.31,2.42,2.12);
    const leak=G.faults.find(f=>f.jet&&!f.done&&!f.blind);
    this.cloud(leak?leak.a().toArray():[0,0,0],leak?(.96-.79*leak.p)*(G.cur?.5:1):0,t*1.62,-.84,1.32,1.035);
    if(s.route?.job==='signal'&&G.state==='play')
      this.whistle([-4.911,1.997,1.213],clamp(s.route.whistle*2.6),t*1.65,-1.02,2.19,1.27);
    else this.whistle([.68,1.72,1.0],s.release||G.show?.steam?1:s.burst>0?s.burst*.45:0,t*1.4,-1.48,2.08,1.43);
    const hot=G.faults.find(f=>f.fire);
    this.flash(hot?hot.a().toArray():[0,0,0],hot?(.78-.71*hot.p):0,t*2.8,-.47,.92,1.11);
    this.spray(G.spray===3&&G.held?G.held.a().toArray():[0,0,0],G.spray===3?.84:0,t*2.86,-.28,.36,.76);
    if(G.cur&&G.state==='play'){
      this.work.position.copy(G.cur.a()).add(V(.39,.33,.48));
      this.work.intensity=G.weld?1.28+.43*Math.cos(t*50):G.spray?.64:G.swing>.1?.67:.16;
    }else this.work.intensity=0;
    this.burn.visible=!!(G.weld||G.swing>.1)&&G.state==='play'&&!!G.cur;
    if(this.burn.visible){
      const tip=G.cur.a(),v=this.ember.attributes.position;
      for(let i=0;i<v.count;i++){
        const k=G.weld?(i/24+t*3.1)%1:1-G.swing,a=i*2.397,r=k*(.26+.37*((i*1.33)%1));
        v.setXYZ(i,tip.x+r*Math.cos(a),tip.y+r*Math.sin(a)-k*k*.34,tip.z+.078+k*.23);
      }
      this.burn.material.opacity=G.weld?.84:clamp(G.swing);
      v.needsUpdate=true;
    }
    this.sparks.visible=close>0;
    const a=this.ash.attributes.position;
    for(let i=0;i<a.count;i++){
      const u=(i*.6169+t*.35)%1,h=Math.cos(i*1.3187)*3;
      a.setXYZ(i,-3.78-12*u+close*7.46,h+u*3.93+.33*Math.sin(i*6.7+t*3),-2.97+((i*.6892)%1)*4);
    }
    a.needsUpdate=true;
  }
}
