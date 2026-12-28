// 两处只在剧情里出现的坏：油底壳里的挡片松了（Oil），链条跳齿（Timing）。由赛道事故与进站时机触发。
// 接的时候 bite.js 的 T 里要加两行（推多近、从哪边看），见文件最后。别的文件不用动。
//
// 从 G.sim 读三个数，都可以没有：
//   left 0–1 左弯有多急，没有就用 bend    oil 0–1 油压，没有就按吸口堵了几成算    stopped 真：停机了
// 给外面看的：Oil 的 clog（吸口堵了几成，0–1，修好是 0），Timing 的 off（差几齿，对上是 0）
// 加进场景的东西都在自己的 g 里，clear() 一次清完，叫几次都行；重开一局时 G.start 会叫 gone()，也一样清完
import { THREE, V, TAU, clamp, lerp, damp } from '../kit.js';
import { IW, GR, XR } from './tools.js';
import { Fault, host, qt } from '../chain.js';
import { strike, impactRing } from './incidents.js';
import { Xray, uW, KEEP, inner } from '../xray.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { BK } from './space.js';

const TN = Math.tan(18 * Math.PI / 180), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, steel = (color, metalness = .55, roughness = .42, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const wipe = g => { if (!g) return; g.removeFromParent(); g.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); };
const shape = P => { const s = new THREE.Shape(); P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; }, slab = (s, depth) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });

// ================= 油路：X光找到乱滑的挡片 → 抓钳拖回原位 → 扳手拧紧 =================
// 下面的 x y z 都是油底壳里的位置：原点在油底壳中间偏前，x 往车尾（画面右边），y 往上，z 朝人。油底壳不跟着缸的倾角变，L 里也没有它，所以写在这里
const PAN = V(-.75, -.865, .62), SIDE = V(-.25, .20, .95).normalize(), AHEAD = 1.15; // 油底壳外面还挡着排气管和车架：里面的零件整个往镜头挪近这么多，同时按比例缩小，画面上还在原来的地方。推近时看的点（look）也跟着挪，电脑上的虚化才对得准
const HALF = .37, ROW = [-1.02, 1.14], WIDE = [.84, .262]; // 找的时候屏半宽；能找的一段；找到以后切开的那一块半宽半高
const HOME = .40, MOUTH = -.38, MID = -.075, RUN = HOME - MOUTH + MID; // 螺栓在哪，吸油口在哪，挡片中间离螺栓多远，从原位滑到堵住吸口一共多远
const BLADE = () => { const s = shape([[-.245, -.132], [.095, -.132], [.095, -.030], [0, -.030]]); s.absarc(0, 0, .030, -Math.PI / 2, Math.PI / 2, true); for (const q of [[.095, .030], [.095, .112], [-.245, .112]]) s.lineTo(...q); s.closePath(); return s; }; // 挡片：右边开着一道口，正好卡进螺栓

// 油底壳检修口。铝合金压框与挡片的冲压筋都在各自的工件上，不跟着手指漂。
function rimFrame(g,q){
  if(!q || q.w<26 || q.h<14)return;
  const {w,h}=q;
  g.save();g.translate(q.x,q.y);
  const iron=g.createLinearGradient(0,-h-5,0,h+5);
  for(const [a,b] of [[0,'#e3e1d2'],[.055,'#738286'],[.31,'#3d474b'],[.81,'#989489'],[.955,'#4c5559'],[1,'#192226']])iron.addColorStop(a,b);
  const edge=(off,width,color)=>{
    g.beginPath();g.roundRect(-w-off,-h-off,2*(w+off),2*(h+off),5+off);
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  };
  edge(3,9,'#040d12');edge(3,6,iron);edge(-1,2,'#132027');edge(-2,1,'#93a997');
  for(const i of [-1,1]){
    for(const j of [-1,1]){
      g.fillStyle='#101c20';g.beginPath();g.arc(i*(w-6),j*(h+3),1.95,0,TAU);g.fill();
      g.fillStyle='#a6afaa';g.fillRect(i*(w-6)-1,j*(h+3)-.63,2,1);
    }
  }
  g.restore();
}
function stampedBlade(plate,mat,dark,brass,lip){
  // 红铜冲压件，挂耳前后各有一只锁销。发光边缘只占挡片一小圈。
  const add=(g,m,x,y,z)=>{
    const p=new THREE.Mesh(g,m);p.position.set(x,y,z);plate.add(p);
  };
  for(const side of [-1,1]){
    const x=side<0?-.20:.05;
    add(new THREE.CylinderGeometry(.026,.026,.046,14).rotateZ(Math.PI/2),dark,x,.166,-.028);
    add(new THREE.CylinderGeometry(.012,.012,.017,8).rotateX(Math.PI/2),brass,x,.143,.027);
    add(new THREE.BoxGeometry(.192,.008,.007),lip,-.102,side*.092-.005,.024);
    add(new THREE.CylinderGeometry(.012,.012,.011,10).rotateX(Math.PI/2),dark,-.211,side*.069,.025);
  }
  for(let j=0;j<3;j++){
    const x=-.154+j*.04;
    add(new THREE.BoxGeometry(.022,.107,.006),dark,x,.0,.022);
    add(new THREE.BoxGeometry(.013,.097,.01),mat,x+.002,.002,.023);
  }
}
// 油面按弯道侧向加速度倾斜。液面弯月、槽底暗带和吸入口的涡流共用液位函数。
const amberGlass=`uniform vec4 uW;uniform float t,tilt,bub,flow;uniform vec2 o;varying vec2 q;
float h(float n){return fract(sin(n*91.7)*437.5);}
float level(float x){
  float wave=.0041*sin(x*16.-t*3.1)+.0027*sin(x*39.+t*5.7)+.0015*sin(x*91.-t*3.5);
  float pull=.012*flow*exp(-20.*abs(x-o.x));
  return .07-.30*tilt*x+(1.+1.75*tilt)*wave-pull;
}
void main(){
  ${KEEP}
  float s=level(q.x)-q.y;
  if(s<0.||q.y<-.228||q.x<-1.345)discard;
  vec2 d=q-o;float r=length(d);
  float depth=smoothstep(.01,.24,s);
  float gleam=.54+.24*sin(q.x*29.+t*.45)+.21*cos(q.x*42.-t*.65);
  vec3 c=mix(vec3(.297,.094,.012),vec3(.07,.019,.004),depth);
  float a=mix(.29,.58,depth);
  c+=vec3(.072,.033,.006)*gleam;
  float line=exp(-240.*abs(s-.004));
  c+=vec3(1.,.62,.22)*(line+.18*exp(-106.*abs(s-.017)))*(.55+.81*gleam);
  a=max(a,min(.89,line*1.29));
  float vortex=.5+.5*sin(r*72.+t*12.-atan(d.y+.0001,d.x+.0001)*2.);
  c+=vec3(.5,.26,.077)*exp(-r*6.)*smoothstep(.14,.18,r)*flow*vortex*vortex;
  if(bub>.01&&r<.3){
    for(int j=0;j<18;j++){
      float n=float(j),f=fract(t*(.59+.35*h(n))+h(n+7.));
      float rad=.003+.010*h(n+3.);
      vec2 b=o+vec2((h(n+1.)-.5)*.309+sin(t*6.+n)*.012,-.124+f*.33);
      vec2 delta=(q-b)/rad;
      float z=length(delta);
      if(z<1.05&&h(n+5.)<bub){
        float ring=smoothstep(.55,.92,z);
        float light=1.-smoothstep(.0,.37,length(delta-vec2(-.36,.36)));
        float m=.28*ring+.83*light;
        c=mix(c*.6,vec3(1.2,.91,.55),min(m,1.));a=max(a,.54+.37*m);
      }
    }
  }
  gl_FragColor=vec4(c,a);
}`;

class Sump extends Xray { // 找到以后切开的那一块是横着的一长条，吸油口和原位都看得见
  // 只有左弯里挡片才滑，才认得出来。快进滑得远，看一眼就够；慢进只挪一点，得多看几秒。出弯没看完，看到的留着。
  // 停稳多久都不算找到，只认左弯里看清了几成
  hit() { if ((this.clue||0) < 1) { this.still = 0; return false; } return super.hit(); }
  upd(dt) {
    const hit=super.upd(dt); if(hit||this.found)return hit;
    const s=G.sim, L=this.f.lean, left=s.corner.left && s.phase!=='straight' && s.phase!=='exit';
    // 出了左弯挡片就不滑了：镜头自己退回全景，去忙别的；探针还在手里，下个左弯前自己推近
    if(!left){ if(!this.held && G.view===this.view && (this.out=(this.out||0)+dt)>.5){this.out=0;G.go('all',.5);} }
    else { this.out=0; if(G.hud.tool===XR && G.view==='all' && !G.cur && !this.back){this.back=1;G.go(this.view);} }
    if(!left)this.back=0;
    this.clue??=0;
    if(this.on && this.held && this.aligned && L>.3){
      const was=Math.floor(this.clue*4); this.clue=Math.min(1,this.clue+dt*(s.thr>.5?.6:.11));
      this.trail=[...(this.trail||[]).slice(-5),this.f.u];
      if(Math.floor(this.clue*4)>was){A.click(.7);G.hud.buzz(14);}
      if(this.clue>=1)return this.hit();
    }
    return false;
  }
  draw(p){
    super.draw(p);
    const q=this.q||this.rest(), g=p.g, y=q.y+this.h+9, w=this.w;
    // 看清了几成；出弯断了也留着
    if(this.f.lean<=.3 && !G.hard){
      const t=this.clue>0?'看到一截了，下个左弯接着看':'进左弯它才滑';
      g.font='900 13px "PingFang SC",sans-serif';g.textAlign='center';const tw=g.measureText(t).width+14;
      g.fillStyle='rgba(6,14,16,.92)';g.fillRect(q.x-tw/2,y+8,tw,20);g.fillStyle='#ffe3a0';g.fillText(t,q.x,y+23);
    }
    g.fillStyle='rgba(6,14,16,.9)';g.fillRect(q.x-w,y-4,w*2,9);
    g.fillStyle=this.f.lean>.3?'#77e3cf':'#ffcc74';g.fillRect(q.x-w+2,y-2,(w*2-4)*(this.clue||0),5);
    if(this.clue>0 && this.f.g){ // 上一回看到它滑过的那一小段
      const a=G.scr(this.f.blade(.3)),b=G.scr(this.f.blade(.35+.6*this.clue));
      if(this.held&&Math.abs(b.x-q.x)<w*1.4){g.setLineDash([5,4]);g.strokeStyle='#ffcc74';g.lineWidth=2;g.beginPath();g.moveTo(a.x,q.y+this.h*.62);g.lineTo(b.x,q.y+this.h*.62);g.stroke();g.setLineDash([]);}
    }
  }
  frame(p){if(this.found)rimFrame(p.g,this.win);}
  get win() { if (!this.found) return super.win; if (this.o < .02) return null; const s = G.scr(this.f.at3(0, 0, 0)); return { x: s.x, y: s.y, w: Math.max(WIDE[0] * this.f.sc * s.k, 26) * this.o, h: Math.max(WIDE[1] * this.f.sc * s.k, 12) * this.o }; }
}
export class Oil extends Fault {
  constructor() {
    super({ blind: 1, label: '油压往下掉', cause: '油底壳里的挡片松了', view: 'duct', pos: PAN.clone(), look: PAN.clone().add(V(.13, 0, 0)).addScaledVector(SIDE, AHEAD), u: .5, uv: 0, tilt: 0, sc: 1, turn: 0, spill: 0, steps: [{ k: XR, m: 'scan', h: '' }, { k: GR, m: 'fit', h: '拖回虚线框，右弯最省力', t: [3, 6, 11] }, { k: IW, m: 'turn', n: 3, h: '左弯前拧紧，转圈' }] });
    this.x = new Sump(this, { view: 'duct', kind: 'pan', a: V(), b: V(), pos: V(), keep: 1, hint: '外面看不出，拿X光探针照油底壳。', hint2: '进左弯它才滑。盯住那块橙色铁片。', beat: v => { A.nz(.04, 900 + 1300 * v, 2.2, .05 + .45 * v, 500); } });
  }
  // ---- 外面用的数 ----
  get lean() { const s = G.sim; return clamp(s.left ?? s.bend ?? 0); } // 别叫 left：chain.js 里 left(i) 是“第几步做完”
  get clog() { return this.done ? 0 : this.st === 2 ? .30 * (1 - this.p) * this.lean : sm(.55, 1, this.u); } // 吸口盖住几成
  get press() { return clamp(G.sim.oil ?? 1 - .85 * this.clog); }
  fx(e) { e.hot *= 1 + .25 * this.clog; } // 油上不来，机器更烫
  // ---- 位置 ----
  at3(x, y, z = 0) { return V(x, y, z).multiplyScalar(this.sc).add(this.g ? this.g.position : this.pos); }
  blade(u = this.u) { return this.at3(HOME + MID - RUN * u, -.01, .10); } bolt() { return this.at3(HOME, 0, .16); }
  a() { return this.st > 1 ? this.bolt() : this.blade(); } hole() { return this.st > 1 ? this.bolt() : this.st ? this.blade(0) : this.blade(); }
  get off() { return V(-RUN * this.u * this.sc, 0, 0); } set off(v) { }
  born() { this.build(); this.place(); this.shot(); }
  gone() { if (this.done && !this.bye) { this.bye = 1; return; } this.x.shut = 1; this.clear(); } // 修好时先留着给人看一眼，屏合上再清；中途重开直接清
  clear() { this.unshot(); wipe(this.g); this.g = this.plate = this.nut = this.ghost = this.wet = null; }
  build() {
    const g = this.g = new THREE.Group(), M = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; }, B = (w, h, d, mat, x, y, z) => M(new THREE.BoxGeometry(w, h, d), mat, x, y, z), I = (c, m, r, l) => inner(steel(c, m, r), l);
    const wall = I(0x8d979c, .4, .5), dim = I(0x3c474d, .3, .7, [.05, .06, .07]), grey = I(0x546669, .58, .4, [.04,.051,.057]), pipe = I(0x788487, .78, .3, [.036,.052,.058]), dark = I(0x0a1013, .2, .8, [.01, .02, .02]), brass = I(0xe0b45a, .85, .3, [.18, .13, .05]), paint = inner(steel(0xb44513, .47, .38), [.101, .022, .005]);
    // 最里面的深色底
    M(new THREE.PlaneGeometry(7, 2), new THREE.ShaderMaterial({ uniforms: { uW }, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec4 uW;varying vec2 q;void main(){${KEEP}float i=step(abs(q.y),.235);gl_FragColor=vec4(mix(vec3(.002,.005,.008),vec3(.012,.026,.034)*(1.1+q.y*2.),i),1.);}` }), 0, 0, -.16);
    B(3.3, .035, .30, wall, .30, -.245, 0); B(.035, .50, .30, wall, -1.36, 0, 0); B(3.3, .022, .03, dim, .30, .235, -.12); for (let i = 0; i < 9; i++) B(.022, .46, .02, dim, -1.15 + i * .36, 0, -.14); // 底、前壁、上沿、筋
    // 吸油口：一根管子下来，喇叭口朝着人，里面一层网
    M(new THREE.CylinderGeometry(.050, .050, .34, 16), pipe, MOUTH, .30, -.03); M(new THREE.TorusGeometry(.150, .026, 10, 36), pipe, MOUTH, -.01, .02); M(new THREE.CylinderGeometry(.150, .11, .06, 28, 1, true).rotateX(Math.PI / 2), pipe, MOUTH, -.01, -.01); M(new THREE.CircleGeometry(.142, 28), dark, MOUTH, -.01, .005);
    for (let i = -2; i <= 2; i++) { const l = 2 * Math.sqrt(.0200 - (i * .052) ** 2); B(.007, l, .006, grey, MOUTH + i * .052, -.01, .014); B(l, .007, .006, grey, MOUTH, -.01 + i * .052, .014); }
    M(new THREE.CylinderGeometry(.011,.011,1.18,12).rotateZ(Math.PI/2),pipe,0,.165,.054);
    for(const k of [-1,1]){
      B(.053,.079,.082,dim,k*.581,.164,.034);
      M(new THREE.CylinderGeometry(.015,.015,.031,6).rotateX(Math.PI/2),brass,k*.581,.165,.083);
    } // 挡片挂在这根杆上滑
    // 挡片：橙色那块是松的；右边灰的那块好好拧着，可以对比
    const bg = new THREE.ExtrudeGeometry(BLADE(), {depth:.02,bevelEnabled:true,bevelSize:.004,bevelThickness:.003,bevelSegments:2}), P = this.plate = new THREE.Group(); P.add(new THREE.Mesh(bg, paint)); for (const x of [-.20, .05]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.045, .095, .050), paint); t.position.set(x, .148, -.005); P.add(t); } P.position.set(HOME, 0, .085); stampedBlade(P,paint,dim,brass,pipe); g.add(P);
    M(bg, grey, HOME + .72, 0, .085); const hex = new THREE.CylinderGeometry(.056, .056, .040, 6).rotateX(Math.PI / 2), ring = new THREE.CylinderGeometry(.070, .070, .012, 20).rotateX(Math.PI / 2); M(hex, pipe, HOME + .72, 0, .135); M(ring, pipe, HOME + .72, 0, .113);
    const N = this.nut = new THREE.Group(), head = new THREE.Mesh(hex, brass), rod = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .20, 10).rotateX(Math.PI / 2), pipe); head.position.z = .022; rod.position.z = -.10; N.add(head, new THREE.Mesh(ring, pipe), rod);
    const inset=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.004,6).rotateX(Math.PI/2),dark);
    inset.position.z=.042;N.add(inset);g.add(N);
    // 原位：一圈虚线，拖的时候一闪一闪
    const D = BLADE().getSpacedPoints(60), at = []; for (let i = 0; i < 60; i += 3) { const a = D[i], b = D[i + 2], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = -(b.y - a.y) / l * .006, y = (b.x - a.x) / l * .006; at.push(a.x + x, a.y + y, 0, a.x - x, a.y - y, 0, b.x + x, b.y + y, 0, b.x + x, b.y + y, 0, a.x - x, a.y - y, 0, b.x - x, b.y - y, 0); }
    this.ghost = M(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), inner(new THREE.MeshBasicMaterial({ color: 0xc8fbff, side: THREE.DoubleSide, transparent: true, depthWrite: false })), HOME, 0, .113); this.ghost.renderOrder = 3;
    // 油：半透明的一片。油面会斜；吸口通的时候一圈圈往里收，堵住了往上冒泡
    const wet = this.wet = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uW, t: { value: 0 }, tilt: { value: 0 }, bub: { value: 0 }, flow: { value: 1 }, o: { value: new THREE.Vector2(MOUTH, -.01) } }, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: amberGlass }); M(new THREE.PlaneGeometry(3.3, .5).translate(.30, 0, 0), wet, 0, 0, .150).renderOrder = 2;
    g.traverse(o => { o.frustumCulled = false; }); G.body.root.add(g);
  }
  // 顺着视线往镜头挪近，同时按比例缩小：画面上一点不变，但不会被排气管和车架挡住
  place() {
    const g = this.g, x = this.x, c = G.cam.position; if (!g) return; const s = this.sc = Math.max(.25, 1 - AHEAD / Math.max(1.6, G.scr(PAN).d)); g.position.copy(PAN).sub(c).multiplyScalar(s).add(c); g.scale.setScalar(s); g.updateMatrixWorld();
    x.half = HALF * s; x.near = .30 * s; x.sc = .53 / x.half; x.a.set(ROW[0], 0, 0).multiplyScalar(s).add(g.position); x.b.set(ROW[1], 0, 0).multiplyScalar(s).add(g.position); x.pos.set(HOME + MID - RUN * this.u, 0, .1).multiplyScalar(s).add(g.position);
  }
  // 找的时候的机位：借“罩子里漏水”那个机位的名字，画面换成油底壳。屏在故障牌下面，手指在工具栏上面
  shot() {
    const S = G.shots; if (!S || !this.blind || S.duct && S.duct.by === this) return; const b = G.hud.box, rail = b.solid[3], top = b.solid[1].b + 6, h = clamp((rail.t - 53 - top) / 2, 33, 62), w = Math.min(h * 1.09 / .81, (b.open.r - b.open.l) * .94 / (ROW[1] - ROW[0]) * HALF), k = Math.max(w, 44) / HALF;
    S.duct = { by: this, look: PAN.clone().add(V((ROW[0] + ROW[1]) / 2, 0, 0)), d: G.h / 2 / TN / k, ox: (b.open.l + b.open.r) / 2 - 12, oy: top + h - 5, n: SIDE };
  }
  unshot() { const S = G.shots; if (S && S.duct && S.duct.by === this) delete S.duct; }
  find() { G.foundAt = G.sim.distance; this.blind = 0; this.view = 'all'; this.t = 1; this.next(qt(this.x.tw, [5, 9, 15])); this.unshot(); G.mark(); G.view = 'all'; G.aim(this); }
  // ---- 抓钳：挡片挂在杆上，只能左右滑。松手它会自己溜走 ----
  down(x, y) { if (this.st !== 1) return super.down(x, y); this.touched = 1; const h = G.scr(this.hole()), s = G.scr(this.a()), l = Math.hypot(x - h.x, y - h.y) || 1; this.from = { x, y, u: this.u, dx: h.x - x, dy: h.y - y, l }; this.s.k2 = Math.max(.01, Math.hypot(s.x - h.x, s.y - h.y) / l); this.hd = true; A.grab(); }
  move(x, y) {
    if (this.st !== 1) return super.move(x, y); if (!this.hd) this.down(x, y); const f = this.from; this.idle = 0; const q = ((x - f.x) * f.dx + (y - f.y) * f.dy) / (f.l * f.l), u0 = this.u; this.u = clamp(f.u * (1 - q), 0, 1.02); this.uv = 0; this.p = clamp(1 - this.u);
    if (Math.floor(this.u * 9) !== Math.floor(u0 * 9)) A.nz(.03, 1500, 3, .12, 900); if (this.u < .13) { this.u = 0; this.hd = false; this.from = null; this.place(); G.fx.spark(this.hole(), 14, 1.4, [2, 4, 7]); this.next(qt(this.tw, this.s.t)); }
  }
  up() { if (this.st !== 1) return super.up(); this.hd = false; this.from = null; }
  on() { if (this.st === 2) this.turn = this.p; }
  upd(dt) {
    this.place(); this.shot(); const L = this.lean, t = G.now, x = this.x; if (x.upd(dt)) this.find(); super.upd(dt); if (this.done) { this.dead = false; if ((this.end = (this.end || 0) + dt) > .5) x.shut = 1; if (x.o <= 0) { this.clear(); this.dead = true; return; } }
    if (this.hd && !host.grip.touch) this.up(); // 抬手只是停下，手势那边不会叫 up，这里自己看
    // 挡片松着：左弯时一下滑到吸口上，直道上在中间来回晃；放回原位没拧紧时只会轻轻抖
    if (this.st < 2 && !this.hd) {
      const R = clamp(G.sim.bend - G.sim.left), hard = L > .30, to = hard ? (G.sim.thr > .5 ? 1 : .74) : R > .3 ? .2 : .32 + .02 * Math.sin(t * 2.3), v0 = this.uv; this.uv += ((to - this.u) * (hard ? 26 : 7) - this.uv * (hard ? 7 : 3.6)) * dt; this.u += this.uv * dt; if (this.u < .16) { this.u = .16; this.uv = Math.abs(this.uv) * .3; }
      if (this.u > 1) { this.u = 1; this.uv *= -.25; if (v0 > .5) { A.nz(.05, 700, 2, .4, 300); if (G.view === this.view || G.cur === this) G.shake = Math.max(G.shake, 3); } }
    }
    // 手里拖着时，左弯把它往吸口拽，右弯帮着往回送
    if (this.st === 1 && this.hd) { const pull = (L * .55 - clamp(G.sim.bend - G.sim.left) * .30) * dt; this.u = clamp(this.u + pull, .02, 1.02); if (this.from) this.from.u = clamp(this.from.u + pull * 1.4, .05, 1.1); }
    // 拧到一半进了左弯：已经吃住的那几扣留着，只退没拧实的
    if (this.st === 2 && L > .3 && !this.done) { const keep = Math.floor(this.p * 4 + .001) / 4; this.p = Math.max(keep, this.p - dt * .22); this.turn = this.p; }
    if (this.st === 1 && host.grip.t === this && !this.hd) { const g = host.grip, h = G.scr(this.hole()), s = G.scr(this.a()), m = Math.min(1, 128 / (Math.hypot(s.x - h.x, s.y - h.y) || 1)); g.dx = (s.x - h.x) * m; g.dy = (s.y - h.y) * m; this.s.k2 = 1 / m; } // 松手以后挡片溜走了，再按下去从它现在的地方接着拖
    if (!this.g) return; const rat = this.st === 2 && !this.done ? (1 - this.turn) * (.3 + L) : 0, P = this.plate, N = this.nut, W = this.wet.uniforms;
    P.position.x = HOME - RUN * this.u + rat * Math.sin(t * 47) * .006; P.rotation.z = this.st < 2 ? this.uv * .035 + (this.hd ? 0 : Math.sin(t * 9) * .012 * (1 + L)) : rat * Math.sin(t * 39) * .02; N.position.set(HOME, 0, .128 + .075 * (1 - this.turn)); N.rotation.set(0, .18 * (1 - this.turn) * (this.st < 2 ? 1 : .3), -this.turn * TAU * 2 + (this.st < 2 ? Math.sin(t * 11) * .10 : 0));
    this.ghost.visible = this.st < 2; this.ghost.material.opacity = this.st === 1 ? .75 + .25 * Math.sin(t * 7) : .55; this.tilt = damp(this.tilt, L, 5, dt); this.spill = damp(this.spill, Math.max(this.clog, this.st < 2 ? L * .5 : 0), 6, dt); W.t.value = t % 600; W.tilt.value = this.tilt; W.bub.value = this.done ? 0 : clamp(this.spill * 1.2 + (1 - this.press) * .3 * (this.st < 2 ? 1 : 0)); W.flow.value = 1 - this.clog;
  }
}

// ================= 正时：转凸轮轮把两个尖对上 → 圈合上时敲紧 =================
// 站在车头看近的那只凸轮轮。角度从画面右边起，逆时针为正，一齿 22.5 度。轮子的位置跟着缸的倾角走，从 L 里算
const AXLE = () => BK(0, -2.36, 2.18, 0), TOOTH = TAU / 16, POINT = 168 * Math.PI / 180, BITE = 1.05, STICK = 2.3, REST = .18; // 指针在左上；手指转一弧度走几齿；对上以后要多转几齿才脱得开；在对上的地方待多久算数
const TAPS = 3, BEAT = .95;
const wrap8 = x => x - 16 * Math.round(x / 16), near = r => { const n = Math.floor(r); return n + .16 * (r - n) + .84 * sm(.32, .68, r - n); }; // 链条卡在齿里：先顶着不动，过半才跳过去
export class Timing extends Fault {
  constructor(n = 3 + Math.floor(Math.random() * 2)) { // n 跳了几齿，正数要顺时针转回去
    const o = AXLE(), c = o.clone().add(V(-.10, -.005, -.04)); super({ label: '链条跳齿了', cause: '凸轮轮的记号没对上', o, pos: c, look: c.clone(), r: n, e: n, n0: Math.abs(n) || 1, lock: null, dwell: 0, q1: 1, taps: 0, miss: 0, er: 0, sink: 0, glow: 0, last: -9, beats: 0, steps: [{ k: IW, m: 'turn', n: 1, h: '', dir: n < 0 ? -1 : 1, t: [4, 7, 13] }, { k: IW, m: 'tap', n: TAPS, h: '圈合上时敲一下' }] });
  }
  get off() { return this.st || this.done ? 0 : Math.abs(Math.round(this.r)); } set off(v) { } get beat() { return this.st === 1; } // beat：还没咬上也先看得到节拍
  get win() { return Math.min(.25, (G.hard ? .13 : .19) + .02 * this.miss); } // 早晚差多少秒都算敲准。一直敲不准就放宽一点
  get late() { return this.beats ? Math.min(this.q1, Math.abs(1 - this.q1)) * BEAT : this.q1 * BEAT; } // 离圈合上差多少秒，早晚都算；头一圈还没合上过，不算晚
  hint() { return this.st ? [IW, this.s.h] : [IW, this.s.dir > 0 ? '顺时针转，对齐箭头' : '逆时针转，对齐箭头']; }
  fx(e) { if (!G.sim.stopped) e.pow *= .72; } // 停机时修它不影响快慢
  hole() { return this.o.clone().add(V(-.13, 0, 0)); } a() { return this.hole(); }
  rim(a, r) { return V(this.o.x - .11, this.o.y + Math.sin(a) * r, this.o.z + Math.cos(a) * r); } // 轮面上某个角度、离轴多远的点
  born() {
    this.wheel = G.body.n.sprN.children[0]; this.base = G.m.ang / 2; const g = this.g = new THREE.Group(), flat = s => slab(s, .016).rotateY(-Math.PI / 2), M = (geo, mat, x = 0) => { const m = new THREE.Mesh(geo, mat); m.position.x = x; return m; }; g.position.copy(this.o);
    this.lit = [steel(0xffc814, .1, .45, { emissive: 0xff9a00, emissiveIntensity: .35 }), steel(0xf4f7f2, .1, .45, { emissive: 0xffffff, emissiveIntensity: .25 })]; const dark = steel(0x11181b, .4, .6), nut = steel(0xd9a441, .9, .28);
    // 轮子上的黄箭头，跟着轮子转；机壳上的白箭头不动，尖朝着轮子
    const k = this.mark = new THREE.Group(); k.add(M(flat(shape([[-.036, .070], [.036, .070], [.036, .128], [.078, .128], [0, .226], [-.078, .128], [-.036, .128]])), dark, -.098), M(flat(shape([[-.025, .078], [.025, .078], [.025, .138], [.058, .138], [0, .212], [-.058, .138], [-.025, .138]])), this.lit[0], -.106)); k.rotation.x = Math.PI / 2 - POINT - this.base; this.wheel.add(k);
    const f = new THREE.Group(); f.rotation.x = Math.PI / 2 - POINT; f.add(M(flat(shape([[0, .232], [.084, .334], [.084, .425], [-.084, .425], [-.084, .334]])), dark, -.086), M(flat(shape([[0, .246], [.062, .322], [.027, .322], [.027, .395], [-.027, .395], [-.027, .322], [-.062, .322]])), this.lit[1], -.096)); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .02, 6).rotateZ(Math.PI / 2), nut); b.position.set(-.106, .400, .058 * s); f.add(b); } const leg = new THREE.Mesh(new THREE.BoxGeometry(.22, .030, .06), steel(0x6d777c, .8, .4)); leg.position.set(.03, .405, 0); f.add(leg); g.add(f);
    const b = this.nut = new THREE.Group(); b.add(new THREE.Mesh(new THREE.CylinderGeometry(.050, .050, .044, 6).rotateZ(Math.PI / 2), nut), new THREE.Mesh(new THREE.CylinderGeometry(.064, .064, .012, 24).rotateZ(Math.PI / 2), nut), new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .12, 12).rotateZ(Math.PI / 2), steel(0x8b9499, .9, .3))); b.children[1].position.x = .028; b.children[2].position.x = .085; g.add(b); G.body.root.add(g); this.pose();
  }
  gone() { if (this.done && !this.bye) { this.bye = 1; return; } this.clear(); } // 修好时箭头留一会儿给人看清楚，中途重开直接清
  clear() { if (this.wheel) { this.wheel.rotation.x = 0; this.wheel.parent.userData.hold = null; } wipe(this.mark); wipe(this.g); this.wheel = this.mark = this.g = this.nut = this.lit = null; }
  pose() {
    if (!this.g) return; const [a, b] = this.lit, g = this.glow; this.wheel.rotation.x = (this.wheel.parent.userData.hold = this.base - this.e * TOOTH) - G.m.ang / 2; /* 停机和着车时轴的角度和 G.m.ang 不一样，由 mech.js 按 hold 再摆一次 */ this.nut.position.x = -.128 - .045 * (1 - this.sink); this.nut.rotation.x = this.base - this.e * TOOTH + this.sink * TAU * .9;
    a.color.setRGB(lerp(1, .10, g), lerp(.58, 1, g), lerp(.01, .28, g)); a.emissive.setRGB(lerp(1, .05, g), lerp(.34, 1, g), lerp(0, .25, g)); a.emissiveIntensity = .35 + g * .7; b.color.setRGB(lerp(.92, .10, g), lerp(.94, 1, g), lerp(.9, .28, g)); b.emissive.setRGB(lerp(1, .05, g), 1, lerp(1, .25, g)); b.emissiveIntensity = .22 + g * .8;
  }
  // ---- 手势 ----
  down(x, y) { this.touched = 1; this.idle = 0; if (this.st) return this.tap(); const s = G.scr(this.a()); this.ta = Math.atan2(y - s.y, x - s.x); this.hd = true; A.click(); }
  move(x, y) {
    if (this.st || this.done) return; const s = G.scr(this.a()), a = Math.atan2(y - s.y, x - s.x); let d = a - this.ta; d -= TAU * Math.round(d / TAU); this.ta = a; this.hd = true; d = clamp(d, -1, 1) * BITE; this.idle = 0; if (!d) return;
    if (this.lock != null) { this.lock += d; if (Math.abs(this.lock) < STICK) return; this.r = -Math.sign(this.lock) * 1.02; this.lock = null; this.bad += .12; A.slip(); G.note('过头了', this.hole(), 1); return; } // 对上以后卡住，再使劲才转得过去
    const r0 = this.r, n0 = Math.round(r0); this.r -= d; if (Math.abs(this.r) < .32 || r0 * this.r < 0) { this.r = 0; this.lock = 0; this.dwell = 0; this.seat(); return; }
    if (Math.abs(this.r) > 8) { const w = wrap8(this.r) - this.r; this.r += w; this.e += w; } if (Math.round(this.r) !== n0) { A.click(.5 + .4 * this.p); G.hud.buzz(9); }
  }
  up() { this.hd = false; }
  seat() { A.clang(.7); G.hud.buzz([22, 30, 46]); G.shake = Math.max(G.shake, 5); G.fx.spark(this.rim(POINT, .235), 12, 1.6, [1, 5, 2]); G.note('对上了', this.rim(POINT, .30), 3); }
  tap() { // 圈合上时敲。没敲准不倒退，等下一圈再来
    const e = this.late, fresh = this.fresh; this.fresh = false;
    if (fresh && e>=this.win) return false; // 空点咬合不消耗节拍
    const result = strike(this,this.beats,this.q1);
    if (result==='again') return false;
    if (result==='ready' && e < this.win) { this.taps++; this.er += e; this.hit = this.taps; this.p = this.taps / TAPS; host.knock && host.knock(this); A.clang(.9); G.shake = Math.max(G.shake, 8); G.fx.spark(this.hole(), 18, 2.6); if (this.taps >= TAPS) { const m = this.er / TAPS; this.next(m < .075 ? 4 : m < .13 ? 3 : 2); } }
    else if (!fresh) { this.miss++; this.bad += .3; G.kick = .45; A.slip(); G.note(result==='rebound' ? '别连点，等下一圈' : this.q1 < .5 ? '早了' : '晚了', this.hole(), 1); } return false; // 咬上的那一下没赶上节拍，不算敲错
  }
  use() { this.fresh = this.st === 1; } left(i) { if (!i) { this.r = 0; this.lock = null; this.hd = false; this.q1 = 1.35; } }
  upd(dt) {
    super.upd(dt); if (this.done) { this.dead = false; this.end = (this.end || 0) + dt; if (this.end > .9) { this.clear(); this.dead = true; return; } }
    if (this.hd && !host.grip.touch) this.hd = false; // 抬手
    if (!this.st && !this.done) {
      if (this.lock != null) { if ((this.dwell += dt) > REST) this.next(qt(this.tw, this.s.t)); } else if (!this.hd) this.r = damp(this.r, Math.round(this.r), 14, dt); // 松手：落进最近的一齿
      if (!this.st) { this.s.dir = this.r < 0 ? -1 : 1; this.p = clamp(1 - Math.abs(this.r) / Math.max(this.n0, Math.abs(this.r))); }
    } else if (this.st === 1 && !this.done) { this.q1 -= dt / BEAT; if (this.q1 <= 0) { this.q1 += 1; this.beats++; if (G.cur === this) A.nz(.03, 1900, 5, .22, 1500); } }
    this.e = damp(this.e, this.lock != null || this.st ? 0 : near(this.r), 34, dt); this.sink = damp(this.sink, this.taps / TAPS, 22, dt); this.glow = damp(this.glow, this.lock != null || this.st ? 1 : 0, 14, dt); this.pose();
  }
  draw(o) {
    const p = o.p, g = p.g, s = o.at(this), R = Math.max(22, .078 * s.k); if (this.st) { p.beat(s.x, s.y, R, impactRing(this.beats,this.q1,this.win/BEAT), this.taps, TAPS, this.late < this.win); p.mark(s.x, s.y, R, o.on(this), o.was(this)); return; }
    // 从黄箭头到白箭头一齿一格：还差几格一眼看得出
    const n = Math.abs(this.e), z = Math.sign(this.e) || 1; if (n > .3) { g.beginPath(); for (let i = 0; i <= 20; i++) { const q = G.scr(this.rim(POINT + z * TOOTH * n * i / 20, .262)); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } p.ink(4, '#ffd77a', .9); for (let i = 0; i < n - .2; i++) { const a = POINT + z * TOOTH * i, u = G.scr(this.rim(a, .240)), v = G.scr(this.rim(a, .285)); g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(v.x, v.y); p.ink(3.5, '#fff4d2'); } }
    if (!o.on(this)) p.mark(s.x, s.y, R, false); if (!o.busy(this)) p.turn(s.x, s.y, R + 2, this.s.dir);
  }
}
