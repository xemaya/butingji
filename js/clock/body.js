// 钟架、差动轮和擒纵机构。齿形、刻度、舷窗和材质都在本机生成。
import { THREE as T, TAU, V, box, cyl, at, mg, mesh, grp, lathe, hole, ext, gearPts, tube, clamp, cvTex } from '../kit.js';
import { L } from './layout.js';

const { cos, sin, PI } = Math;
const gold = 0xffca74, black = 0x0b1720;
const circle = (r, h, z = 0, n = 56) => at(cyl(r, h, n), 0, 0, z, PI / 2);
const boxG = (x, y, z) => new T.BoxGeometry(x, y, z);
const bezel = (r, w, h, z = 0, n = 72) => {
  const l = r - w, f = Math.min(.016, w * .25, h * .25);
  return at(lathe([[l,0],[r,0],[r,h-f],[r-f,h],[l+f,h],[l,h-f],[l,0]], n), 0, 0, z, PI/2);
};
function tor(r, w, z, n = 72) { return at(new T.TorusGeometry(r, w, 6, n), 0, 0, z); }
function radial(n, r, z, fn, off = 0) {
  return Array.from({length:n}, (_, i) => {
    const a = TAU * i/n + off;
    return at(fn(i), r*cos(a), r*sin(a), z, 0, 0, a);
  });
}
function gear(r, teeth, depth, spokes, center = .22) {
  const s = new T.Shape(gearPts(r, teeth, r * 1.25 / teeth)); hole(s, 0, 0, r * .83);
  return mg([ext(s, depth, 0, 20), ...radial(spokes, .45*r, depth/2, () => boxG(.84*r, r*.105, depth)),
    circle(r*center, depth*1.2, depth/2, 24), tor(.804*r, r*.02, depth, 40)]);
}

function painting(sz, fill) {
  const c = document.createElement('canvas'); c.width = c.height = sz;
  const p = c.getContext('2d'); p.scale(sz/1024,sz/1024); fill(p);
  return cvTex(c, 1, true);
}
function dialMap(small) {
  return painting(small ? 512 : 1024, c => {
    c.translate(512,512);
    const grad = c.createRadialGradient(0,0,290,0,0,512);
    grad.addColorStop(0,'#8d6546'); grad.addColorStop(.52,'#f0e7ce'); grad.addColorStop(.90,'#ddd1ae'); grad.addColorStop(1,'#8a714c');
    c.fillStyle = grad; c.fillRect(-512,-512,1024,1024);
    const ring = (r, w) => { c.lineWidth=w; c.beginPath(); c.arc(0,0,r,0,TAU); c.stroke(); };
    c.strokeStyle='#3b3125'; ring(489,4);ring(386,3);ring(375,2);
    c.textAlign='center'; c.textBaseline='middle';
    for (let i=0;i<60;i++) {
      const a=i*TAU/60, hour=!(i%5);
      c.fillStyle = hour && !(i%15) ? '#913813' : '#1b2429';
      c.save();c.rotate(a);c.fillRect(hour?-5:-3,-478,hour?10:6,hour?24:15);c.restore();
      if (!hour) continue;
      c.font = small?'bold 55px Georgia, serif':'bold 61px Georgia, serif';
      const v = small?i:i/5||12; c.fillText(String(v),418*sin(a),-418*cos(a)+2);
    }
  });
}
function dialSurface(r, inner) {
  const g = new T.RingGeometry(inner, r, 112), p = g.attributes.position, uv = g.attributes.uv;
  for (let i=0;i<p.count;i++) uv.setXY(i, p.getX(i)/2/r+.5, p.getY(i)/2/r+.5);
  return g;
}
function seaMap() {
  return painting(512, c => {
    const sky=c.createLinearGradient(0,0,0,1024);
    for(const [t,col] of [[0,'#031120'],[.35,'#154161'],[.53,'#7ab1ba'],[.60,'#d9c0a0'],[.605,'#42657b'],[.70,'#1c3945'],[1,'#08121b']]) sky.addColorStop(t,col);
    c.fillStyle=sky;c.fillRect(0,0,1024,1024);
    let seed=22; const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<128;i++) {
      c.fillStyle='rgba(20,50,69,'+(.02+rand()*.1)+')';c.beginPath(); c.ellipse(rand()*1024,180+rand()*340,50+rand()*180,4+rand()*24,0,0,TAU);c.fill();
    }
    c.fillStyle='#0b2433';
    c.beginPath();c.moveTo(0,620);
    for(let i=0;i<=72;i++) c.lineTo(i*1024/72,610-Math.max(0,Math.sin(i*.14)*80+Math.sin(i*.41)*40+(rand()-.5)*28));c.lineTo(1024,660);c.lineTo(0,660);c.fill();
    for(let i=0;i<680;i++) {c.fillStyle='rgba(175,220,222,'+rand()*.35+')'; c.fillRect(rand()*1024,635+rand()*390,rand()*34,rand()*5);}
    for(const [x,y] of [[210,575],[208,607],[875,612]]) { c.fillStyle='#ea7854';c.fillRect(x,y,4,12); }
  });
}
function navigationBackdrop(root, M) {
  const add=(geo,m)=>{const obj=mesh(geo,m,false);root.add(obj);return obj;};
  const m=new T.MeshBasicMaterial({map:seaMap(),toneMapped:false});
  m.map.repeat.x=3.2;
  const sea=add(at(new T.PlaneGeometry(82,19),0,4.7,-9),m);
  const navy = M.enamel.clone();navy.color.set(0x123747);navy.roughness=.83;navy.metalness=.48;
  const polys = [at(boxG(78,12,.18),0,-4.63,-2.1),at(boxG(78,7,.18),0,7.05,-2.1)];
  for(let i=-2;i<=2;i++) polys.push(at(boxG(.19,4,.23),i*5.9,2.25,-2.1,0,0,.17));
  add(mg(polys),navy);
  add(mg([at(boxG(78,.04,.16),0,1.34,-1.9),at(boxG(78,.12,.14),0,1.24,-1.9),at(boxG(78,.10,.08),0,3.55,-1.9)]),M.dark);
  const wood=M.wood.clone(); wood.color.set(0x5f311e);wood.metalness=.22;wood.roughness=.91;wood.bumpScale=.018;wood.bumpMap=M.black.bumpMap;
  const shell=mg([at(box(7.35,3.67,.38,.14),0,0,-.61), ...[-1,1].flatMap(i=>[
    at(box(7.26,.23,.74,.07),0,1.77*i,-.30),at(box(.24,3.40,.75,.07),3.57*i,0,-.28)])]);
  add(shell,wood);
  // 侧悬臂插入仪表台；下面两条滑轨承受木箱重量。背板既是底座，也把窗框遮回内衬里。
  add(mg([at(box(8.3,4.32,.54,.12),0,-.17,-1.18),
    ...[-1,1].flatMap(i=>[
      at(box(.34,3.6,.62,.065),i*2.88,-.13,-.78),
      at(box(1.06,.28,.67,.08),i*2.88,-1.91,-.43),
      at(box(1.28,.16,.29,.025),i*2.88,-2.024,-.22),
      at(box(1.80,.55,.78,.08),i*3.11,-.78,-1.63)])]),navy);
  add(mg([at(box(6.88,3.31,.15,.12),0,0,-.37),...[-1,1].map(i=>at(box(1.42,2.84,.4,.15),i*2.64,0,-.16))]),navy);
  const goldEdge=M.brass.clone();goldEdge.color.set(0x936334);goldEdge.roughness=.72;
  add(mg([-1,1].flatMap(i=>[
    at(boxG(7.1,.025,.026),0,1.705*i,.073),
    ...[-1,1].flatMap(j=>[at(box(.38,.32,.10,.04),3.50*i,1.67*j,.06),
      at(box(.10,.41,.23,.02),i*3.64,1.48*j,0)])])),goldEdge);
  return sea;
}
// 铜件和钢件共用一张由同心车纹组成的低频反射贴图。把颜色留在局部空间，轮子转动时车纹会跟着转。
function turnedMap() {
  return painting(512,c=>{
    c.translate(512,512);c.fillStyle='#baac9c';c.fillRect(-512,-512,1024,1024);
    for(let i=0;i<1024;i++) {
      const a=i*TAU/1024;
      const q=.47+.22*cos(2*a+.42)+.16*sin(4*a-.36)+.1*cos(8*a)+.03*sin(11*a);
      const r=Math.round(125+q*126);
      c.fillStyle='rgb('+r+','+r+','+r+')';
      c.beginPath();c.moveTo(0,0);c.arc(0,0,750,a,a+TAU/1024+.003);c.fill();
    }
    for(let i=4;i<511;i+=3) {
      c.strokeStyle='rgba(255,244,230,'+(.07+.045*cos(i*3))+')';
      c.lineWidth=1.25;c.beginPath();c.arc(0,0,i,0,TAU);c.stroke();
    }
    const wash=c.createRadialGradient(0,0,9,0,0,510);
    wash.addColorStop(0,'rgba(32,19,14,.48)');wash.addColorStop(.36,'rgba(28,18,12,0)');
    wash.addColorStop(.89,'rgba(28,18,12,0)');wash.addColorStop(.97,'rgba(255,248,224,.37)');wash.addColorStop(1,'rgba(125,123,110,.32)');
    c.fillStyle=wash;c.fillRect(-512,-512,1024,1024);
  });
}
function turnUV(g) {
  const p=g.attributes.position,uv=g.attributes.uv;
  let R=.001;
  for(let i=0;i<p.count;i++)R=Math.max(R,Math.hypot(p.getX(i),p.getY(i)));
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/(2*R)+.5,p.getY(i)/(2*R)+.5);
}
const relief = (color,m=.7,r=.52) => new T.MeshStandardMaterial({color,metalness:m,roughness:r,envMapIntensity:.92});
export class Body {
  constructor(M) {
    const root=this.root=grp(), ship=this.ship=grp();root.add(ship);
    this.sea=navigationBackdrop(ship,M);
    const goldM=relief(gold,.86,.34), bronze=relief(0xd9904c,.77,.47), navy=relief(black,.52,.45),
      aged=relief(0xbb7840,.79,.49), steel=relief(0xd8e6e8,.82,.31), blue=relief(0x21506f,.60,.36),
      cherry=relief(0x9d241c,.32,.38), noir=relief(0x091219,.35,.68);
    const turn=turnedMap();
    for(const m of [goldM,bronze,steel,aged]){m.map=turn;m.envMapIntensity=1.21;}
    const add=(geo,m,parent=root,cast=false)=>{
      if(m.map===turn)turnUV(geo);
      const o=mesh(geo,m,cast);parent.add(o);return o;
    };
    const put=(geo,m,x,y,z,parent=root,cast=false)=>{const o=add(geo,m,parent,cast);o.position.set(x,y,z);return o;};
    const pivot=(name,geo,m)=>{const o=this[name]=add(geo,m.clone(),root,true);o.position.set(...L[name]);return o;};
    // 万向环与侧轴。内环始终保持水平，外环和舱壁一起摇。
    const frame=this.frameG=grp();root.add(frame);
    add(mg([bezel(1.66,.088,.16,.05,96),tor(1.635,.015,.212,96),
      ...[-1,1].map(i=>at(cyl(.13,.47,24),i*1.61,0,.16,0,0,PI/2))]),bronze,frame,true);
    add(mg([-1,1].map(i=>at(cyl(.07,.38,24),0,i*1.58,.16))),steel,frame,true);
    add(mg([-1,1].map(i=>at(box(.34,.34,.42,.055),i*1.62,0,.14))),aged);
    for(const name of ['Nut','Stop']){
      const nut=pivot(name,mg([circle(.157,.09,-.04,24),circle(.113,.052,.023,10)]),steel);
      add(at(boxG(.20,.033,.018),0,0,.05),navy,nut);
      add(mg([tor(.115,.008,.044,36),tor(.146,.007,.007,36)]),goldM,nut);
    }
    const face=this.face=grp();root.add(face);
    add(mg([circle(1.45,.38,-.09,96),bezel(1.48,.16,.48,.08,96)]),aged,face,true);
    add(mg([bezel(1.48,.028,.032,.53,112),bezel(1.415,.033,.052,.53,112),
      bezel(1.04,.037,.034,.57,96),tor(1.014,.012,.61),tor(1.45,.011,.57)]),goldM,face);
    add(mg([circle(1.104,.08,.139),bezel(1.008,.049,.20,.177,96),tor(1.392,.014,.552)]),navy,face);
    const ivory=new T.MeshStandardMaterial({map:dialMap(false),metalness:.14,roughness:.73});
    add(mg(radial(12,1.435,.574,()=>circle(.018,.013,0,12))),steel,face);
    add(at(dialSurface(1.385,1.025),0,0,.54),ivory,face);
    // 拨出一颗齿时，轮系同一拍前进，摆轮在两边的回摆点切换方向。
    this.wheels=[];
    // 相邻轮的一只齿始终对着下一只的齿隙。齿数不同，角速度按齿数之比反转。
    const chain=[];
    for(const [x,y,r,n,dir] of [[-.49,.42,.342,24,1],[.115,.53,.27,19,-1],[.533,.165,.287,20,1],[-.48,-.219,.295,21,-1],[.445,-.415,.3,21,-1],[-.14,-.603,.219,15,1]]){
      const g=put(gear(r,n,.065,5),bronze,x,y,.24,face,true);
      const parent=[-1,0,1,0,2,3][chain.length];
      let zero=0;
      if(parent>=0){
        const prev=chain[parent],axis=Math.atan2(y-prev.y,x-prev.x);
        zero=axis+PI+((axis-prev.zero)*prev.n-PI)/n;
      }
      chain.push({x,y,zero,n});this.wheels.push({g,dir,n,zero});
      put(circle(.042,.13),steel,x,y,.307,face);
    }
    const bal=this.balance=grp();bal.position.set(...L.pivot);face.add(bal);
    add(mg([bezel(.63,.064,.064,0,72),...radial(3,.34,.024,()=>boxG(.5,.055,.054)),circle(.135,.093,.039,28)]),goldM,bal,true);
    add(mg([...radial(12,.589,.076,()=>circle(.033,.038,0,8)),tor(.616,.012,.065)]),steel,bal);
    // 游丝螺旋。回摆时弹性呼吸，托板在更前面盖住发条轴。
    this.spring=add(tube(Array.from({length:111},(_,i)=>{const a=TAU*i/24,r=.12+i*.00374;return [r*cos(a),r*sin(a),-.089];}),.012,138,5),blue,bal);
    put(mg([at(box(1.16,.107,.056,.018),-.44,0,0),circle(.19,.072,0,32)]),steel,0,-.13,.665,face,true);
    this.Pin=pivot('Pin',mg([circle(.135,.095,-.075,24),circle(.074,.050,-.008,16)]),cherry);
    this.Finish=this.Pin;
    const cannon=grp();cannon.position.set(0,0,.850);face.add(cannon);this.hands=cannon;
    add(mg([at(boxG(.043,.704,.04),.19,.287,.035,0,0,-.59),at(boxG(.028,.892,.044),-.31,.33,.055,0,0,.75),circle(.088,.09,.061,28)]),blue,cannon,true);
    this.seconds=add(mg([at(boxG(.016,1.64,.014),0,.49,0),at(tor(.074,.018,0,24),0,-.29,0),circle(.071,.028,0,16)]),cherry,cannon);
    this.seconds.position.z=.114;
    add(tor(.73,.014,.39),bronze,face);
    add(mg([tor(.089,.01,.13,32),at(boxG(.008,.506,.005),.19,.285,.062,0,0,-.59),
      at(boxG(.007,.717,.005),-.31,.33,.085,0,0,.75)]),goldM,cannon);
    add(mg([tor(.128,.013,-.022,36),tor(.076,.009,.017,28)]),goldM,this.Pin);
    // 一颗圆弧宝石，反射出舷窗的亮边。
    const jewel=relief(0xb61925,.24,.13);
    add(at(new T.SphereGeometry(.060,20,10).scale(1,1,.48),0,0,.021),jewel,this.Pin);
    const bridge=mg([at(box(.76,.015,.008,.003),-.57,-.15,.696),at(box(.76,.009,.008,.003),-.57,-.108,.696)]);
    add(bridge,blue,face);
    // 吹除盐霜与退磁时，磁路上的高光沿手势消退。
    this.paths={};
    for (const key of ['Seam','Flux']) {
      const p=L[key],list=p.slice(1).flatMap((q,i)=>Array.from({length:15},(_,j)=>V(...p[i]).lerp(V(...q),(j+.5)/15)));
      const g=mg(list.map(v=>at(new T.SphereGeometry(.025,8,5),...v.toArray())));
      this.paths[key]=this[key]=add(g,blue.clone());this[key].visible=false;
    }
    // 左边是裸露发条盒，右边是航向差分盘。
    for (const side of [-1,1]) {
      const x=L.aux*side,y=-.03;
      put(mg([circle(.779,.39),bezel(.75,.075,.18,.20),tor(.685,.025,.382)]),aged,x,y,.00,root,true);
      put(circle(.676,.08),noir,x,y,.211);
      put(mg([...radial(8,.714,.38,()=>circle(.029,.014,0,8),PI/8),tor(.77,.021,.18)]),steel,x,y,0);
      const g=put(gear(.574,40,.067,6),side<0?bronze:steel,x,y,.31,root,true);
      this.wheels.push({g,dir:side,n:40});
      if(side<0) {
        const Lf=grp();Lf.position.set(x,y,.30);root.add(Lf);this.coil=Lf;
        add(tube(Array.from({length:173},(_,i)=>{const a=TAU*i/23,r=.118+i*.00198;return [r*cos(a),r*sin(a),0];}),.014,196,4),steel,Lf);
        const key=pivot('Cart',mg([circle(.152,.163,-.071,28),at(box(.09,.43,.071,.026),0,0,.009)]),goldM);
        this.Prime=key;
        add(mg([tor(.149,.014,.011,36),tor(.126,.008,.016,36)]),bronze,key);
      } else {
        const enamel=new T.MeshStandardMaterial({map:dialMap(true),metalness:.22,roughness:.68});
        put(dialSurface(.655,.46),enamel,x,y,.46);
        this.needle=put(mg([at(boxG(.034,.67,.038),0,.215,.03),circle(.088,.062,0,24)]),cherry,x,y,.46);
        this.Cup=pivot('Cup',bezel(.156,.046,.085,-.079,32),goldM);
        this.fill=put(circle(.112,.033,0,24),blue.clone(),x,y,.59);
      }
      // 两只副盘由四根黄铜螺钉压在护桥上，不随船体滚动。
      const mount=mg([-1,1].flatMap(i=>[-1,1].map(j=>at(circle(.052,.073,0,18),x+i*.47,j*1.18,.079))));
      add(mount,aged);
      add(mg([-1,1].map(i=>at(box(.91,.026,.022,.005),x,i*.951,.06))),bronze);
      const key=side<0?'Dust':'Block', beads=Array.from({length:36},(_,i)=>{
        const a=i*2.4,r=.10+Math.sqrt(i/36)*.32;
        return at(new T.IcosahedronGeometry(.018+(.5+.5*cos(i*17))*.024),r*cos(a),r*sin(a),0);
      });
      pivot(key,mg(beads),M.ceramic).visible=false;
    }
    // 看穿时才看得到的反向离合轮。在正常速度下挡在刻度盘下。
    const inside=this.inside=grp();root.add(inside);
    add(at(box(2.61,.71,.14,.065),0,0,.14),noir,inside);
    add(mg([-1,1].flatMap(k=>[
      at(box(2.72,.05,.16,.012),0,k*.363,.13),
      ...L.clutch.map(([x])=>at(box(.094,.285,.10,.018),x,k*.251,.20))])),bronze,inside);
    add(mg(L.clutch.flatMap(([x,y])=>[at(bezel(.294,.026,.088,.198,42),x,y,0),
      ...[-1,1].map(i=>at(circle(.019,.017,0,8),x,i*.362,.227))])),steel,inside);
    this.guides=L.clutch.map(([x,y,z])=>{
      const arm=put(gear(.254,18,.063,4,.24),goldM,x,y,z,inside,true);
      add(at(boxG(.029,.16,.019),0,.13,.065),M.ceramic,arm);
      add(circle(.05,.07,.07,18),cherry,arm);
      return arm;
    });
    const ring=add(mg([bezel(.142,.045,.063,-.05,48),at(boxG(.10,.05,.034),0,.116,.017)]),M.copper.clone(),inside,true);
    this.Ring=ring;
    this.Jam=put(mg([at(box(.19,.056,.03,.014),.08,.104,0,0,0,.62),
      at(box(.041,.068,.03,.006),.143,.118,0,0,0,.62)]),cherry.clone(),0,0,.43,inside,true);
    const lens=add(at(boxG(2.74,.84,.009),0,0,.405),M.glass.clone(),inside);lens.material.opacity=.05;
    this.pulses=[-1,1].map((sign,i)=>put(
      mg([at(box(.103,.033,.034,.012),0,0,0),at(box(.028,.104,.031,.011),sign*.043,0,0)]),
      relief(i?0xcef4fc:0xffca65,.17,.34),sign*.872,-.13,.608,face));
    this.highlight=put(tor(.197,.009,0,48),relief(0xa9815b),0,-.13,.714,face);
    this.reset();
  }
  seam(p,key='Seam') {
    const g=this.paths[key].geometry;
    const n=g.attributes.position.count/45, skip=clamp(Math.floor(p*45),0,45);
    g.setDrawRange(skip*n,(45-skip)*n);
  }
  oil(p) { this.fill.scale.setScalar(.22+.76*clamp(p));this.fill.material.color.set(p<.08?0x271c15:0x087393); }
  reset() {
    for(const key of ['Nut','Stop','Pin','Cup','Cart','Dust','Block','Seam','Flux','Ring','Jam']) {
      const o=this[key];if(L[key]&&!this.paths[key])o.position.set(...L[key]);
      o.rotation.z=0;o.material.emissive.set(0);o.visible=!['Ring','Dust','Block','Seam','Flux'].includes(key);
    }
    this.inside.visible=false;this.face.visible=this.Pin.visible=true; this.oil(1);
  }
  frame(G) {
    const t=G.now,u=G.silent?G.lastTurn:G.turn, phase=u*TAU, r=G.sim, scale=G.state==='lost'?.22:1;
    const j=Math.floor(u*2), step=j+Math.min(1,(u*2-j)*5);
    this.sea.material.map.offset.x=t*.003;
    this.sea.material.map.offset.y=.012*sin(t*.71);
    const roll=(sin(t*.87)*.026+sin(t*1.6)*.010)*(1+r.err*.55)+r.wave*.046*sin(t*8);
    this.ship.rotation.z=roll;this.frameG.rotation.y=roll*1.65;this.frameG.rotation.x=roll;
    this.balance.rotation.z=cos(phase)*1.22*scale;this.spring.scale.setScalar(1-.046*cos(phase));
    this.coil.rotation.z=-u*.14-(G.wind||0)*TAU;
    this.seconds.rotation.z=-(.227+step/120)*TAU;
    this.needle.rotation.z=-clamp(r.delta||0,-1,1)*2.64;
    const pulse=Math.pow(Math.abs(cos(phase)),16);
    for(const [i,lamp] of this.pulses.entries()) {
      const lit=(i===0?cos(phase)>0:cos(phase)<0)&&!G.silent;
      lamp.material.emissive.setRGB(...(i?[.34,1.38,1.66]:[1.83,.74,.17])).multiplyScalar(lit?pulse:0);
      lamp.scale.setScalar(lit?1+pulse*.55:1);
    }
    const glow=this.highlight.material.emissive;
    if(r.panic>0)glow.setRGB(1.22,.067,.01).multiplyScalar(r.panic/.34);
    else glow.setRGB(.085,.82,.62).multiplyScalar(Math.min(1,r.rebound/6));
    this.wheels.forEach(({g,n,dir,zero=.42})=>g.rotation.z=zero+dir*step*TAU/n);
    if(!G.faults.some(f=>f.by==='fill'))this.oil(1);
    const occ=G.faults.find(f=>f.slot!=null), visible=!!(occ && (G.see||!occ.hid));
    this.inside.visible=visible;this.face.visible=this.Pin.visible=!visible;
    if(visible) {
      this.guides.forEach((arm,i)=>{
        const odd=i===occ.slot;
        arm.rotation.z=odd&&occ.key==='Jam'?0:(odd?-1:1)*u*2.34;
      });
      if(G.see)this[occ.key].position.set(...L.clutch[occ.slot]).add(V(0,0,.16));
      this.Ring.visible=!occ.hid&&occ.key==='Ring';
      this.Jam.visible=!occ.hid&&occ.key==='Jam';
    }
  }
}
