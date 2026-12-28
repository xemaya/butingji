// 渡鸦的车：老式长头的黑车，两只大圆灯，机盖上一只铜色的乌鸦（和那只铜圈上的是同一只）。车身与饰条合批，轮毂用实例跟着渡鸦的里程转
// 车头朝 -x，原点在车头正下方的地上；lamp 是大灯的亮度，0 是没开
import { THREE, V, TAU, clamp, lerp, cyl, lathe, mg, at, grp, mesh, cvTex } from '../kit.js';
import { CROW } from './parts.js';
const pick = T => x => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const [a, b] = T[i], [c, d] = T[i + 1], k = clamp((x - a) / (c - a)); return lerp(b, d, k * k * (3 - 2 * k)); };
const W = pick([[0, .66], [.12, .80], [.40, .92], [1.1, .95], [2.2, .89], [3.4, .98], [4.3, .82]]), F = pick([[0, .54], [.10, .74], [.34, .86], [.9, .90], [1.8, .76], [2.6, .80], [3.4, .95], [4.3, .76]]), H = pick([[0, .46], [.12, .56], [.55, .68], [1.5, .83], [2.0, .86], [3.4, .88], [4.3, .74]]), LX = .10, LY = .60, LZ = .64; // 半宽、翼子板顶、机盖中线；大灯的位置
const geo = (p, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
const top = (x, z) => { const a = Math.abs(z) / W(x), h = H(x), f = F(x); return a < .30 ? h : lerp(h, f, (k => k * k * (3 - 2 * k))(clamp((a - .30) / .46))); }; // 机盖低，两边翼子板高
function shell() { // 一圈圈断面串起来
  const X = [0, .05, .12, .22, .34, .5, .7, .95, 1.25, 1.55, 1.9, 2.3, 2.7, 3.1, 3.4, 3.7, 4.0, 4.3], p = [], I = [], sec = x => { const w = W(x), f = F(x), b = x < .1 ? .26 : .17, h = [[.90, b], [.98, lerp(b, f, .35)], [1, lerp(b, f, .62)], [.955, lerp(b, f, .90)], [.88, f * .995], [.78, 0], [.66, 0], [.52, 0], [.38, 0], [.20, 0], [0, 0]].map(([k, y]) => [k * w, y || top(x, k * w)]); return [...h.map(([z, y]) => [-z, y]), ...h.slice(0, -1).reverse()]; }, n = sec(0).length;
  for (const x of X) for (const [z, y] of sec(x)) p.push(x, y, z); for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; I.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [i, s] of [[0, 1], [X.length - 1, 0]]) { const o = p.length / 3, q = sec(X[i]); for (const [z, y] of q) p.push(X[i], y, z); p.push(X[i] - (s ? .03 : -.03), .40, 0); for (let j = 0; j < n; j++) { const a = o + j, b = o + (j + 1) % n; s ? I.push(o + n, b, a) : I.push(o + n, a, b); } }
  return geo(p, I);
}
function cabin(top = 1.26) { // 前后玻璃、两侧玻璃一整块，顶另外一块
  const P = [[1.52, .80, .66], [2.12, top, .50], [2.86, top - .02, .49], [3.62, .84, .62]], q = (a, b, c, d) => { const p = [a, b, c, d].flat(); return geo(p, [0, 1, 2, 0, 2, 3]); }, m = ([x, y, z]) => [x, y, -z], [a, b, c, d] = P;
  return { glass: mg([q(m(a), a, b, m(b)), q(m(c), c, d, m(d)), q(a, d, c, b), q(m(b), m(c), m(d), m(a))]), roof: at(mg([at(new THREE.BoxGeometry(.86, .05, 1.02), 2.49, top, 0)]), 0, 0, 0) };
}
function crow() { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'); g.translate(12, 8); g.scale(1.82, 1.92); g.fillStyle = '#fff'; g.fill(new Path2D(CROW)); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 3.4; g.lineCap = 'round'; g.stroke(new Path2D('M47 34 C60 36 78 46 96 59')); g.beginPath(); g.arc(42, 17, 3.4, 0, TAU); g.fill(); return cvTex(c, 1, true); } // 实心剪影，留一只眼睛和一道翅膀边，远了也认得出
// 在远车道并行时能看到的外侧细节。窗框、前唇、镀铜边合并为车身同一批次。
function trim(home,field) {
  const black=[.007,.009,.012], gold=home?[.93,.175,.034]:[.78,.40,.095], chrome=[.28,.32,.34];
  const parts=[];
  const add=(g,c)=>parts.push([g,c]);
  const beam=(p,q,r,color)=>{
    const a=V(...p),b=V(...q),d=b.clone().sub(a);
    const shape=cyl(r,d.length(),7);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));
    shape.translate(...a.lerp(b,.5).toArray());add(shape,color);
  };
  const box=(x,y,z,l,h,w,color)=>add(at(new THREE.BoxGeometry(l,h,w),x,y,z),color);
  for(const s of [-1,1]){
    const p=[1.50,.79,.665*s], q=[2.12,1.26,.514*s], a=[2.87,1.24,.50*s], b=[3.64,.85,.63*s];
    beam(p,q,.032,chrome); beam(q,a,.021,gold); beam(a,b,.044,chrome);
    beam([2.65,.81,.68*s],[2.62,1.24,.52*s],.039,black);
    beam([1.44,.81,.71*s],[2.95,.855,.685*s],.017,gold);
    beam([1.7,.79,.75*s],[1.81,.90,1.02*s],.019,black);
    box(1.78,.918,1.016*s,.16,.086,.18,black);
    box(1.77,.956,1.02*s,.17,.012,.18,gold);
    box(2.15,.22,.924*s,1.84,.065,.047,black);
    box(2.17,.262,.929*s,1.8,.027,.039,gold);
    box(2.72,.65,.962*s,.16,.019,.035,chrome);
    for(let i=0;i<4;i++)box(1.37+i*.082,.51,.976*s,.029,.20,.025,black);
    for(const x of [.86,3.34]){
      add(at(new THREE.TorusGeometry(.365,.025,6,40,Math.PI*1.22),x,.348,s*.972,0,0,-.11*Math.PI),black);
      add(at(new THREE.TorusGeometry(.363,.007,5,40,Math.PI*1.14),x,.349,s*.996,0,0,-.07*Math.PI),gold);
    }
    if(home) {
      // 老八号的两道镀铬排气管与低位扰流板。
      for(let i=0;i<2;i++)add(at(cyl(.045,1.37,12),2.05,.2+.08*i,.995*s,0,0,Math.PI/2),chrome);
      box(4.18,.805,.68*s,.14,.13,.03,black);
    } else box(4.13,.94,s*.55,.12,.38,.034,black);
    box(4.17,home?.86:1.12,s*.89,.31,.119,.024,gold);
    box(4.31,.59,s*.57,.035,.09,.42,[.9,.033,.007]);
    box(4.31,.46,s*.57,.035,.032,.42,[.48,.015,.004]);
    for (let i=0;i<2;i++)add(at(cyl(.045,.20,12),4.28,.26,s*(.44+.14*i),0,0,Math.PI/2),chrome);
  }
  box(4.16,home?.87:1.13,0,.27,.043,1.8,black);
  if(home) {
    box(.98,.787,0,.73,.075,.55,[.016,.052,.071]);
    box(.74,.864,0,.35,.116,.53,[.043,.099,.112]);
    box(.55,.858,0,.04,.082,.51,black);
    for(let j=-4;j<=4;j++)box(.521,.858,j*.054,.022,.075,.008,chrome);
    box(.725,.932,0,.45,.015,.55,gold);
    for(const s of [-1,1]){
      box(2.49,1.286,.297*s,.85,.007,.09,gold);
      box(2.49,1.286,.37*s,.85,.007,.018,chrome);
      for(let i=0;i<8;i++)box(1.057+i*.058,.875-i*.003,.679*s,.02,.012,.194,black);
    }
  }
  box(.044,.255,0,.33,.041,1.58,chrome);
  box(.04,.226,0,.42,.041,1.68,black);
  for(let i=0;i<5;i++)box(-.056,.315+i*.031,0,.026,.008,.63,chrome);
  if(field){
    // 宽镜头能看到前格栅、双尾灯和风挡，车壳上的编号不靠飘字区分。
    box(4.31,.53,0,.04,.245,1.52,black);
    for(const z of [-.76,-.39,.39,.76]){
      box(4.351,.536,z,.037,.18,.013,chrome);
    }
    for(let i=0;i<9;i++)box(4.356,.455+.019*i,0,.019,.006,.66,chrome);
    box(4.34,.705,0,.064,.026,1.54,chrome);
    box(4.31,.252,0,.115,.053,1.66,black);
    box(4.34,.278,0,.084,.016,1.64,gold);
    for(let j=-4;j<=4;j++)box(4.31,.176,j*.16,.22,.142,.019,black);
    for(const side of [-1,1]){
      // 高位制动灯、后视镜、雨刷、引擎盖固定销。
      box(4.349,.548,side*.577,.036,.102,.316,[1.8,.026,.003]);
      box(4.355,.458,side*.577,.026,.021,.306,[1.42,.03,.005]);
      for(let i=0;i<5;i++)box(4.369,.55,side*(.45+.061*i),.008,.093,.011,black);
      box(4.345,.623,side*.567,.029,.025,.331,[.97,.20,.012]);
      beam([1.49,.823,side*.041],[1.685,.938,side*.53],.009,black);
      beam([1.6,.835,side*.666],[2.13,1.267,side*.51],.016,chrome);
      box(2.2,.864,side*.618,1.12,.014,.017,chrome);
      add(at(cyl(.039,.018,16),.42,top(.42,side*.48)+.013,side*.48),chrome);
      add(at(cyl(.018,.024,12),.42,top(.42,side*.48)+.018,side*.48),black);
      box(-.039,.432,side*.496,.054,.04,.28,black);
      box(-.078,.43,side*.498,.018,.022,.182,[1.0,.246,.012]);
      box(.019,.27,side*.77,.106,.079,.069,black);
      for(const k of [-1,1]){
        const x=2.205+k*.502;
        beam([x,.29,side*.957],[x+.041,.77,side*.949],.007,black);
      }
      for(let j=0;j<6;j++)box(3.575+j*.053,.944-j*.012,side*.58,.012,.014,.18,black);
    }
    for(let i=0;i<9;i++)box(-.067,.32+.013*i,0,.017,.005,.745,i%3===0?chrome:black);
  }
  return parts;
}
function wheels() {
  const rim=(r,t)=>new THREE.TorusGeometry(r,t,6,36);
  const band=[rim(.218,.012),rim(.196,.006),rim(.06,.009)];
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    band.push(at(new THREE.BoxGeometry(.146,.016,.026),Math.cos(a)*.128,Math.sin(a)*.128,0,0,0,a+.12));
  }
  const m=new THREE.MeshStandardMaterial({color:0xc5bba7,roughness:.32,metalness:.8});
  const out=new THREE.InstancedMesh(mg(band),m,4);
  out.frustumCulled=false;
  return out;
}
// 八号车的引擎盖号码膜。和车门颜色来自同一套车队涂装。
function numberEight(){
  const c=document.createElement('canvas');c.width=384;c.height=256;
  const g=c.getContext('2d');
  for(const x of [20,330]){
    g.fillStyle='#fa622e';g.fillRect(x,0,34,256);
    g.fillStyle='#ffe8b9';g.fillRect(x+11,0,4,256);
  }
  g.fillStyle='#ffebca';g.beginPath();g.ellipse(192,57,53,44,0,0,TAU);g.fill();
  g.save();g.translate(192,57);g.rotate(Math.PI);g.fillStyle='#14262a';
  g.textAlign='center';g.font='900 italic 93px Arial';g.fillText('8',0,31);g.restore();
  return cvTex(c,1,true);
}
function stripe(home) {
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d');
  g.fillStyle=home?'#ff592c':'#d9ab65';g.fillRect(0,103,512,19);g.fillRect(0,130,512,6);
  if(home){
    g.fillStyle='#ffe8b9';g.beginPath();g.arc(256,128,116,0,TAU);g.fill();
    g.strokeStyle='#0b191d';g.lineWidth=6;g.stroke();
    g.fillStyle='#10252a';g.textAlign='center';g.font='italic 900 212px Arial';g.fillText('8',249,202);
  }else{
  g.fillStyle='#121719';g.fillRect(140,15,232,226);
  g.strokeStyle='#d9ab65';g.lineWidth=6;g.strokeRect(140,15,232,226);
  g.fillStyle='#eee4c9';g.textAlign='center';g.font='italic 900 188px Arial';g.fillText('17',250,197);
  }
  const p=new THREE.Mesh(new THREE.PlaneGeometry(1.42,.55),new THREE.MeshBasicMaterial({map:cvTex(c,1,true),transparent:true,depthWrite:false}));
  p.position.set(2.27,.53,.966);
  return p;
}
function contact(){
  const c=document.createElement('canvas');c.width=128;c.height=64;
  const g=c.getContext('2d');g.scale(2,1);
  const grad=g.createRadialGradient(32,32,5,32,32,32);
  grad.addColorStop(0,'rgba(0,0,0,.94)');grad.addColorStop(.68,'rgba(0,0,0,.86)');grad.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=grad;g.fillRect(0,0,64,64);
  const geo=new THREE.PlaneGeometry(6.1,3.14).rotateX(-Math.PI/2);
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:cvTex(c,1,true),transparent:true,depthWrite:false}));
  m.position.set(2.13,.013,0);
  return m;
}

export class Rival {
  constructor(home=false, field=false) {
    this.home=home;
    const { glass, roof } = cabin(), X = 'x', wh = [], hub = [], rim = [], black = [.005, .005, .007], dark = [.004, .004, .005], sil = [.42, .44, .46];
    for (const x of [.86, 3.34]) for (const s of [-1, 1]) { wh.push(at(cyl(.35, .24, 28), x, .35, s * .86, TAU / 4)); hub.push(at(cyl(.20, .25, 20), x, .35, s * .865, TAU / 4)); }
    for (const s of [-1, 1]) rim.push(at(lathe([[.125, 0], [.178, 0], [.186, .02], [.178, .05], [.165, .30], [.10, .34]], 32), LX - .05, LY, s * LZ, 0, 0, -TAU / 4)); // 大灯外面一圈亮边，后面一截灯壳
    const mouth = at(new THREE.SphereGeometry(1, 24, 10), 0, 0, 0); mouth.scale(.03, .085, .40); mouth.translate(-.03, .38, 0);
    const L = [...trim(home,field), [shell(), home?[.038,.205,.258]:black], [roof, home?[.016,.082,.121]:black], [glass, [.010, .015, .019]], [mg(wh), dark], [mg(hub), [.018, .020, .025]], [mg(rim), sil], [mouth, dark]], n = L.map(([g]) => (g.index || g.attributes.position).count), g = mg(L.map(q => q[0])), C = []; L.forEach(([, c], i) => { for (let j = 0; j < n[i]; j++) C.push(...c); }); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    this.m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .2, roughness: .26, envMapIntensity: .75 }); // 夜里黑车黑路，靠边上一道冷光把轮廓勾出来
    this.m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.15, .23, .33) * pow(max(0., 1. - abs(dot(normal, normalize(vViewPosition)))), 3.4);'); };
    { const nx = 10, nz = 18, p = [], u = [], I = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = .34 + i / nx * .92, z = (j / nz - .5) * 1.44; p.push(x, top(x, z) + .012, z); u.push(j / nz, i / nx); if (i < nx && j < nz) { const a = i * (nz + 1) + j, b = a + nz + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } } const q = geo(p, I); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); this.c = new THREE.MeshBasicMaterial({ map: home?numberEight():crow(), transparent: true, depthWrite: false, side: THREE.DoubleSide }); this.crow = new THREE.Mesh(q, this.c); }
    this.l = new THREE.MeshBasicMaterial(); const lens = new THREE.Mesh(mg([-1, 1].map(s => at(new THREE.SphereGeometry(.165, 24, 10, 0, TAU, 0, TAU / 4).scale(1, .35, 1), LX - .06, LY, s * LZ, 0, 0, TAU / 4))), this.l);
    const body = mesh(g, this.m, false); body.receiveShadow = false; this.wheels=wheels(); this.rot=new THREE.Matrix4();
    this.rotate(0);
    const left=stripe(home);
    if(home)this.c.color.setScalar(1);
    this.root = grp(body, this.crow, lens, this.wheels, left, contact());
    if(field){
      const right=left.clone();
      right.rotation.y=Math.PI;right.position.z=-left.position.z;
      this.root.add(right);
    }
    this.eyes = [-1, 1].map(s => V(LX - .14, LY, s * LZ)); this.root.visible = false;
  }
  rotate(m) {
    const q=this.rot.makeRotationZ(m/.35);
    for(let i=0;i<4;i++)this.wheels.setMatrixAt(i,q.setPosition(i<2?.86:3.34,.35,(i%2?1:-1)*1.011));
    this.wheels.instanceMatrix.needsUpdate=true;
  }
  light(k) { this.l.color.setRGB(.05 + 3.4 * k, .055 + 3.1 * k, .06 + 2.5 * k); if(!this.home)this.c.color.setRGB(.55 + .45 * k, .27 + .23 * k, .13 + .11 * k); }
}
