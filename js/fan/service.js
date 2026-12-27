// 外露管路、五个小叶轮、风扇动平衡台。只把探针窗口里的那块外壳裁开。
import { THREE as T, V, mesh, grp, mg, at, tube, TAU, clamp, rnd } from '../kit.js';
import { shell as cut, inner, plate } from '../xray.js';
import { Seams } from '../chain.js';
import { L, bore, slot } from './layout.js';
import { B, Z, O, Q, rail, row, batch, blade } from './metal.js';
const bolt=(r=.17)=>mg([Z(0,0,0,r,.105,6),Z(0,0,.062,r*.68,.048,14),B(.042,0,.09,.122,.027,.014)]);
const bend=(a,...r)=>tube([a,...r],.052,27,9);
const mark=(x,y,z,r=.24)=>O(x,y,z,r,.027,26);
function hid(group,light){
  group.traverse(o=>{if(o.isMesh)o.material=light?inner(o.material.clone(),light):cut(o.material.clone());});
}

function mounts(b,P){
  const g=b.root,a=batch(g),put=(geo,m,pos)=>{
    const q=mesh(geo,m.clone(),false);q.position.set(...pos);g.add(q);return q;
  };
  // 让气管与引气口沿切面排列，留出完整的转子视线。
  const hose=[[-3.07,1.22,1.01],[-2.42,1.135,1.149],[-1.39,1.271,1.016],[-.47,1.34,.967],[.74,1.42,.89],[2.56,1.194,.872],[3.12,1.024,.828],[3.87,.75,1.081]];
  a.add(P.haze,tube(hose,.097,48,9));
  a.add(P.coolant,tube(hose.map(([x,y,z])=>[x,y+.123,z-.042]),.037,48,7));
  for(const [k,r,c] of [['lock',.197,P.gold],['gate',.176,P.bronze],['jet',.194,P.iron],['plug',.15,P.bronze],['seal',.188,P.steel],['port',.133,P.coolant]]){
    const [x,y,z]=L[k];
    a.add(P.dark,Z(x,y,z-.139,r+.051,.223,28));
    a.add(P.steel,O(x,y,z-.029,r+.039,.031,30));
    b[k]=put(k==='jet'?mg([Z(0,0,.016,r,.123,16),...row(6,t=>Z(.115*Math.cos(t),.115*Math.sin(t),.105,.033,.11,8))]):bolt(r),c,L[k]);
  }
  a.add(P.cool,bend([3.3,-.85,.97],[3.58,-.79,.996],[3.62,-.36,1.179],[3.98,.069,1.341],[4.41,.19,1.25]));
  a.add(P.iron,bend([.507,1.4,.88],[.614,1.23,1.062],[.71,.57,1.076],[1.57,.55,1.094],[1.75,.89,.92]));
  a.add(P.haze,B(1.133,.445,1.102,1.102,.449,.192,.061));
  a.add(P.steel,B(1.133,.445,1.207,1.086,.41,.061,.033));
  // 压在燃油管上的鞍座，两边落在管面。中间留给焊缝，不打字。
  for(const x of [.632,1.637]){
    a.add(P.dark,B(x,.445,1.217,.053,.375,.084,.019));
    for(const y of [.312,.58])a.add(P.bronze,Z(x,y,1.265,.026,.039,6));
  }
  a.add(P.bronze,tube([[1.56,.45,1.015],[1.761,.455,1.014],[1.879,.34,.856],[1.889,.212,.621]],.061,19,8));
  const [px,py,pz]=L.inlet;
  a.add(P.haze,at(Z(0,0,0,.078,.05,8),px,py,pz,0,-Q));
  a.add(P.coolant,at(Z(0,0,0,.051,.047,8),px-.021,py,pz,0,-Q));
  const puddle=b.puddle=put(mg([B(0,.01,0,.992,.36,.052,.024),
    B(-.236,-.221,.012,.141,.175,.032,.015),B(.129,-.24,.012,.101,.19,.03,.015)]),P.glass,[1.133,.443,1.26]);
  puddle.material.color.setHex(0x332313);
  const [x,y,z]=L.oil;
  a.add(P.dark,B(x,y,z-.082,.426,.513,.241,.062));
  a.add(P.cool,bend([x-.59,y+.16,z-.21],[x-.35,y-.08,z-.18],[x,y,z-.065],[x+.47,y+.014,z-.27]));
  b.oil=put(mg([B(0,0,0,.385,.459,.093,.031),Z(0,.17,.052,.058,.042)]),P.steel,L.oil);
  b.level=put(B(0,.128,0,.152,.256,.026,.012),P.yellow,[x,y-.127,z+.056]);
  const [X,Y,Z0]=L.jam;
  a.add(P.iron,Z(X,Y,Z0-.13,.229,.152));
  a.add(P.haze,O(X,Y,Z0-.05,.221,.023,29));
  a.add(P.dark,Z(X,Y,Z0-.057,.181,.026));
  b.jam=put(mg([Z(.018,-.022,.018,.177,.093,7),B(-.105,.11,.03,.14,.115,.156,.027)]),P.iron,L.jam);
  b.lip=put(mg([B(-.012,.001,.001,.35,.098,.113,.027),at(B(0,0,0,.154,.34,.083,.028),-.072,.14,.018,0,0,.48)]),P.bronze,L.lip);
  // 网绳斜着交叉，边上一圈粗绳，坠着三个铅坠。原点在夹钳咬住的绳结上
  const cord=[],W=.74,H=1.06,lean=(u,v)=>V(-.13+u*W,-v*H+.50+.07*Math.cos(u*6),.20+.05*Math.sin(u*5+v*4));
  const run=(f,r)=>cord.push(tube(Array.from({length:7},(_,i)=>f(i/6).toArray()),r,14,5));
  // 两组斜绳交叉成菱形格，伸出边的那段截掉
  for(let i=-2;i<=4;i++)for(const d of [1,-1])for(let j=0;j<4;j++){
    const at=t=>{const v=(j+t)/4,u=i/4-.5+v*.5;return [d*u,v];},[a]=at(0),[b]=at(1);
    if(Math.max(Math.abs(a),Math.abs(b))<=.51)run(t=>lean(...at(t)),.019);
  }
  for(const v of [0,1])run(t=>lean(-.5+t,v),.034);
  for(const u of [-.5,.5])run(t=>lean(u,t),.026);
  for(const u of [-.45,0,.45]){const q=lean(u,1.03);cord.push(Z(q.x,q.y,q.z,.055,.10,8));}
  b.net=put(mg([...cord,B(0,0,.20,.15,.15,.13,.03)]),P.iron,L.net);
  b.seams=new Seams(g,{r:.030,max:96});a.bake();
}

function inspection(b,P){
  const back=b.box=grp(),core=b.vanes=grp(),outside=grp();b.root.add(back,core,outside);
  const a=batch(outside),m=batch(back);
  const y=L.railY,z=L.railZ;
  a.add(P.haze,B(.27,y,z-.01,4.992,.537,.141,.047));
  a.add(P.coolant,B(.27,y-.16,z+.06,4.927,.026,.014));
  a.add(P.night,B(.27,y+.065,z+.064,4.88,.25,.034,.017));
  for(const x of L.cross){
    a.add(P.iron,B(x,y+.065,z+.077,.934,.209,.04,.019));
    a.add(P.haze,B(x,y+.066,z+.10,.724,.065,.036));
    a.add(P.steel,Z(x+.395,y+.07,z+.106,.031,.03,8));
  }
  a.bake();hid(outside);
  // 断叶与新件是实物。故障那只由单独模型呈现，抽出后轴座保持空着。
  const rotor=broken=>{
    const r=grp(),w=batch(r);
    w.add(P.steel,Z(0,0,0,.092,.121,9),...row(6,a=>at(B(0,0,0,.086,.189,.041),.161*Math.cos(a),.161*Math.sin(a),.038,.17,.07,a-1.14)).slice(0,broken?4:6));
    w.add(P.gold,Z(0,0,.078,.053,.041,6),O(0,0,.052,.227,.021,23));
    w.bake();return r;
  };
  const good=rotor(false),bad=rotor(true);
  b.wheels=L.cross.map((x,j)=>{
    const c=bore(j),q=good.clone();
    q.position.copy(c);back.add(q);
    m.add(P.night,Z(x,y,z-.132,.38,.125,28));
    m.add(P.cool,O(x,y,z-.058,.316,.025,32));
    return q;
  });
  m.bake();b.broken=bad;back.add(bad);hid(back,[.075,.134,.182]);
  b.carrier=good;b.root.add(good);
  const sheet=plate(6.06,1.18);sheet.position.set(.27,y,z-.153);back.add(sheet);
  // 第二次从进气口正面扫过平衡环。金属屑在固定窗下，黄叶沿自己的原轨迹通过。
  const station=grp(),ha=batch(station),haInner=batch(core);
  for(let j=0;j<5;j++){
    const {x,y,z}=slot(j);
    ha.add(P.cool,at(Z(0,0,0,.238,.08,28),x+.032,y,z,0,-Q));
    ha.add(P.dark,at(Z(0,0,0,.189,.043,24),x-.014,y,z,0,-Q));
    ha.add(P.steel,at(mark(0,0,0,.17),x-.054,y,z,0,-Q));
    haInner.add(P.dark,at(Z(0,0,0,.335,.059,24),x+.038,y,z,0,-Q));
    haInner.add(P.haze,at(O(0,0,0,.283,.029,32),x+.004,y,z,0,-Q));
    haInner.add(P.steel,at(Z(0,0,0,.091,.056,7),x-.014,y,z,0,-Q));
  }
  ha.add(P.steel,rail(L.slotX+.109,1.263,.394,2.745,.06,32));
  for(const a of [.51,2.625]){
    ha.add(P.haze,at(B(0,0,0,.116,.746,.119),L.slotX+.082,1.605*Math.cos(a),1.605*Math.sin(a),a));
  }
  ha.bake();hid(station);haInner.bake();b.stations=station;b.root.add(station);
  // 渡鸦塞进来的追踪器：黑盒、短天线、一粒红灯。
  const spy=grp(),sp=batch(spy);
  sp.add(P.night,B(0,0,0,.35,.25,.13,.036));
  sp.add(P.steel,B(0,.118,0,.37,.026,.15,.009),B(0,-.118,0,.37,.026,.15,.009),at(Z(0,0,0,.013,.22,8),.13,.235,0,Q));
  sp.add(new T.MeshBasicMaterial({color:0xff3a24}),Z(-.095,.03,.072,.037,.03,14));sp.bake();
  const bug=b.bug=spy;b.root.add(bug);
  const dark=b.embedded=grp();spy.children.forEach(o=>dark.add(new T.Mesh(o.geometry,o.material)));
  core.add(dark);dark.rotation.y=-Q;
  b.catch=mesh(B(0,0,0,.062,.061,.37,.019),P.steel,false);core.add(b.catch);
  hid(core,[.093,.142,.174]);
  const shadow=plate(3.99,3.94);shadow.position.set(L.slotX+.106,0,0);shadow.rotation.y=-Q;core.add(shadow);
  // 黄叶贴在低压盘第 0 片叶上。压合时窗口始终固定，不追着扇叶晃动。
  const tag=b.tag=mesh(blade(L.fanX-.007,.40,L.disk,L.blades,.57,1,true),P.yellow.clone(),false);
  tag.material.side=T.DoubleSide;tag.material.emissive.setHex(0xbf7014);b.low.add(tag);
  const g=b.dock=grp(),q=batch(g);b.root.add(g);
  q.add(P.dark,at(Z(0,0,0,.237,.059,28),.009,0,0,0,-Q));
  q.add(P.yellow,at(O(0,0,0,.246,.025,38),-.009,0,0,0,-Q));
  q.add(P.steel,B(.015,0,.419,.113,.075,.329,.031),B(.014,0,.613,.184,.276,.058,.024));
  q.bake();
  b.weight=mesh(mg([at(Z(0,0,0,.182,.147,8),0,0,0,0,-Q),at(Z(0,0,0,.079,.149,6),-.041,0,0,0,-Q)]),P.gold.clone(),false);
  b.root.add(b.weight);
}
export const service={
  init(){mounts(this,this.P);inspection(this,this.P);},
  fill(v,dirty=false){
    this.level.scale.y=clamp(v,.017,1);this.level.material.color.setHex(dirty?0x512717:0xffbf52);
  },
  spill(v){this.puddle.visible=v>0;this.puddle.scale.set(clamp(v,.016,1),clamp(v,.016,1),1);},
  release(){
    this.pulled=false;this.carrier.visible=this.catch.visible=this.embedded.visible=false;
    this.bug.visible=false;this.bug.rotation.set(0,-Q,0);
    this.wheels.forEach(w=>w.visible=true);
  },
  reset(){
    this.release();this.broken.visible=true;this.seams.clear();this.spill(0);this.fill(1);
    for(const k of ['lock','gate','jet','seal','port','plug','oil','jam','lip','net']){
      const q=this[k];q.position.set(...L[k]);q.material.emissive.setRGB(0,0,0);q.rotation.set(0,0,0);
    }
    for(const k of ['box','vanes','weight','dock','tag','stations','lip','net','jam'])this[k].visible=false;
  },
  window(on,f){
    this.box.visible=!!(on&&f&&!f.final);
    this.vanes.visible=!!(on&&f?.final);
    if(!on||!f)return;
    if(f.final){
      this.embedded.visible=f.st<2;this.catch.visible=f.st<2;
      this.embedded.position.copy(f.pos);this.embedded.position.x-=.076;
      this.catch.position.copy(f.pos);this.catch.position.x-=.135;
    }else{
      this.wheels.forEach((w,i)=>w.visible=i!==f.inner);
      this.broken.visible=!this.pulled;this.broken.position.x=f.pos.x;this.broken.position.z=f.pos.z;
    }
  },
  leaks(G,dt){
    const fx=G.fx;
    for(const f of G.faults){
      if(f.done||G.cur&&G.cur!==f)continue;
      const k=1-f.p;
      if(f.id==='jet'){
        // 排气沿轴正向带走火星，冷却时迅速缩短。
        const p=f.hole();p.z+=.127;
        if(Math.random()<dt*52*k){
          fx.add({ty:1,x:p.x,y:p.y+rnd(-.08,.10),z:p.z,vx:rnd(1.7,2.8),vy:rnd(.28,.94),vz:.47,
            life:rnd(.22,.54),c:[4.1,.91,.18],a:.78,s0:.283*k,s1:.06});
        }
        if(Math.random()<dt*14*k)fx.smoke(p,1,.08,{vx:3.11,vy:.78,vz:.4,w:0,life:.54,a:.52,s1:.35});
      }else if(f.id==='jam'&&f.st===0&&Math.random()<dt*22*k){
        // 烧红的铁片冒着火星和烟，一看就知道要先降温
        const p=f.hole();fx.spark(p,1,1.1,[4,1.1,.2]);if(Math.random()<.5)fx.smoke(p,1,.05,{life:.6,a:.45,s1:.3});
      }else if(f.id==='lock'&&Math.random()<dt*19*k){
        fx.steam(f.hole(),1,{vx:1.08,vy:.53,vz:.39,w:0,life:.42,a:.29,s0:.051,s1:.29});
      }else if(f.wet&&!f.st&&Math.random()<dt*8*k){
        fx.oil(f.hole(),1,V(1,-.31,.23),1.42);
      }
    }
  },
  serviceStep(G,dt){
    this.seams.step(dt);
    const hidden=G.faults.find(f=>f.x&&!f.done),w=G.faults.find(f=>f.axial&&!f.done);
    this.stations.visible=!!hidden?.final;
    this.tag.visible=!!(G.sim.index&&w);
    this.dock.visible=!!(w&&!w.final);
    if(this.dock.visible){
      this.dock.position.copy(w.pos);this.dock.rotation.x=Math.atan2(w.pos.z,w.pos.y)-Q;
      this.weight.material.emissive.setRGB(.93*(1-w.p),.22,0);
    }
    if(hidden&&!hidden.final){
      for(const f of this.wheels)f.rotation.z=G.now*2.71;
      this.broken.rotation.z=.213*Math.sin(G.now*9);
      this.broken.position.y=L.railY+.053*Math.sin(G.now*12);
    }
    const r=this.bug;
    r.visible=!!(hidden?.final&&hidden.st===2);
    if(r.visible&&!hidden.hd)r.position.copy(hidden.hole()).x-=.096;
    this.port.material.emissive.setRGB(0,.062+.11*Math.min(1,G.portT||0),.094);
  },
};
