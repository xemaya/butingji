// 第二场的岩桥、崖壁和飘带。镜头在机头前往后看：岩桥从头顶压过来，再往机器后面退下去
//   const g = new Gorge(G.sky.mesh 所在的场景);  g.step(dt, sim, wind)   wind 这会儿的风，正数往上托      用完 g.dispose()
import { THREE as T, V, TAU, clamp, damp, lerp, sm } from './kit.js';
import { G } from './game.js';
const DEEP = .55, TALL = .17, NEAR = .055; // 一米在画面里往后退多少、高多少。按真比例岩桥会远得看不见，缩过；离岩石多远缩得更狠，过了桥还看得见它
const VS = 'varying vec3 w;varying float z;varying vec3 n;void main(){vec4 q=modelMatrix*vec4(position,1.);w=position;n=normalize(mat3(modelMatrix)*normal);vec4 v=viewMatrix*q;z=-v.z;gl_Position=projectionMatrix*v;}';
const FS = `varying vec3 w;varying float z;varying vec3 n;uniform float s,o,cut,dk;uniform vec3 fog;
float h(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float v(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 p=w;p.z+=s;float a=v(p*vec3(.16,.42,.16)),b=v(p*vec3(.5,1.5,.5)+7.),c=v(p*2.3);
 if(cut>.5&&w.y>17.+9.*v(vec3(p.z*.09,2.,3.))+4.*v(vec3(p.z*.31,5.,1.)))discard;
 float r=a*.5+b*.33+c*.17;vec3 k=mix(vec3(.020,.026,.026),vec3(.105,.108,.090),smoothstep(.28,.74,r));k*=.55+.75*smoothstep(-.7,.9,n.y)+.35*smoothstep(.2,1.,n.z);k+=vec3(.07,.075,.06)*smoothstep(.62,.80,b)*smoothstep(-.2,.6,n.y);
 k=mix(k*dk,k*1.5+vec3(.05,.058,.044),smoothstep(.55,1.,n.y)*(1.-cut)*.6);gl_FragColor=vec4(mix(k,fog*mix(.34,1.,cut),smoothstep(14.,96.,z)*.92),o*smoothstep(102.,84.,z));}`;
// 飘带的布：粗平纹，晒褪了色，两边各一道缝线。布边和末梢是磨毛的，按这张图透明的地方裁
function cloth() {
  const W = 512, H = 128, c = document.createElement('canvas'), g = c.getContext('2d'), r = i => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5453; return q - Math.floor(q); }; c.width = W; c.height = H;
  const b = g.createLinearGradient(0, 0, 0, H); for (const [u, k] of [[0, '#8c2415'], [.16, '#b93520'], [.5, '#cb4228'], [.84, '#b03019'], [1, '#7d1e12']]) b.addColorStop(u, k); g.fillStyle = b; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { const x = r(i) * W, y = r(i + 40) * H, z = 18 + 46 * r(i + 80), q = g.createRadialGradient(x, y, 0, x, y, z), k = i % 3 ? '58,12,8' : '236,150,112'; q.addColorStop(0, `rgba(${k},${.10 + .16 * r(i + 9)})`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x - z, y - z, z * 2, z * 2); }
  for (let y = 0; y < H; y += 4) { g.fillStyle = `rgba(40,6,4,${.20 + .18 * r(y)})`; g.fillRect(0, y, W, 1.4); g.fillStyle = 'rgba(255,196,160,.12)'; g.fillRect(0, y + 2, W, 1); } for (let x = 0; x < W; x += 4) { g.fillStyle = `rgba(40,6,4,${.12 + .16 * r(x + 7)})`; g.fillRect(x, 0, 1.3, H); }
  for (const y of [19, H - 19]) { g.fillStyle = 'rgba(40,8,5,.5)'; g.fillRect(0, y + 2, W, 2.4); g.fillStyle = '#e6a688'; for (let x = 4; x < W; x += 13) g.fillRect(x, y, 8, 2.2); }
  // 磨毛：长边一根根缺，隔一段豁个小口；末梢裂成两股，线头长短不一
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let x = 0; x < W; x += 2) for (const k of [0, 1]) { const n = x * .5 + k * 700, d = 2 + 5 * r(n) + 9 * Math.max(0, Math.sin(x * .061 + k * 2) * Math.sin(x * .023 + 1 + k) - .45) * 2; g.fillRect(x, k ? H - d : 0, 2, d); }
  for (let y = 0; y < H; y += 2) { const v = Math.abs(y / H - .46) * 2, d = 10 + 60 * (1 - v) ** 1.5 + 26 * r(y + 300) * r(y + 500); g.fillRect(W - d, y, d, 2); }
  const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 4; return m;
}
// 绑在左边竹架上的红布条，跟着风抬高、压低。前后两层布夹着一点厚，边上另挂几十根散线
const ROOT = V(-4.742, 1.737, .20), LONG = 2.6, HALF = .21, THICK = .026, ROWS = [0, .10, .32, .5, .68, .90, 1], NU = 26;
class Flag {
  constructor(root) {
    const g = this.g = new T.BufferGeometry(), C = ROWS.length, n = (NU + 1) * C, uv = [], idx = [], id = (l, i, j) => l * n + i * C + j; for (let l = 0; l < 2; l++) for (let i = 0; i <= NU; i++) for (const v of ROWS) uv.push(i / NU, v);
    for (let i = 0; i < NU; i++) for (let j = 0; j < C - 1; j++) for (let l = 0; l < 2; l++) { const a = id(l, i, j), b = id(l, i + 1, j), c = id(l, i, j + 1), d = id(l, i + 1, j + 1); idx.push(...(l ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
    for (let i = 0; i < NU - 3; i++) for (const j of [1, C - 2]) { const a = id(0, i, j), b = id(0, i + 1, j), c = id(1, i, j), d = id(1, i + 1, j); idx.push(a, c, b, b, c, d, a, b, c, b, d, c); } // 布边的厚度
    this.P = new T.BufferAttribute(new Float32Array(n * 6), 3); this.C = new T.BufferAttribute(new Float32Array(n * 6), 3); g.setAttribute('position', this.P); g.setAttribute('color', this.C); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); this.n = n;
    const map = this.map = cloth(); this.mat = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.4, alphaTest: .5, roughness: .96, metalness: 0, vertexColors: true, side: T.DoubleSide }); const m = new T.Mesh(g, this.mat); m.frustumCulled = false;
    const K = this.K = 54, r = i => Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1, h = this.h = new T.BufferGeometry(), col = []; this.S = Array.from({ length: K }, (_, i) => ({ u: i < 14 ? .86 + .12 * r(i) : .06 + .9 * r(i), v: i < 14 ? r(i + 90) : i % 2, end: i < 14, l: .05 + .13 * r(i + 31) ** 2 + (i < 14 ? .07 : 0), q: r(i + 60) * TAU })); this.L = new T.BufferAttribute(new Float32Array(K * 12), 3); for (let i = 0; i < K; i++) { const k = .10 + .22 * r(i + 11); for (let j = 0; j < 4; j++) col.push(k * 1.5, k * .42, k * .26); }
    h.setAttribute('position', this.L); h.setAttribute('color', new T.Float32BufferAttribute(col, 3)); this.wire = new T.LineBasicMaterial({ vertexColors: true }); const lines = new T.LineSegments(h, this.wire); lines.frustumCulled = false;
    // 绑在竹竿上的结：缠两圈，打一个扣
    this.knot = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1, color: 0xb0a098, roughness: .96 }); const tie = new T.Group(), ring = new T.TorusGeometry(.092, .024, 8, 24).scale(1, 1, 1.5); for (const y of [-.032, .034]) { const o = new T.Mesh(ring, this.knot); o.rotation.x = TAU / 4; o.position.y = y; tie.add(o); } const lump = new T.Mesh(new T.SphereGeometry(.058, 14, 10).scale(1, .9, .8), this.knot); lump.position.set(-.06, 0, .085); tie.add(lump); tie.position.copy(ROOT); tie.rotation.z = Math.atan2(ROOT.y, ROOT.x); this.tie = tie;
    for (const o of [m, lines, tie]) { o.userData.keep = 1; root.add(o); } tie.traverse(o => { o.userData.keep = 1; }); this.parts = [m, lines];
    this.guide=new T.Group();root.add(this.guide);this.guide.add(m,lines,tie);
    this.t = 0; this.k = 1; this.pt = Array.from({ length: NU + 1 }, () => V()); this.wd = this.pt.map(() => V()); this.nm = this.pt.map(() => V()); this.sh = [];
  }
  // 推近修东西的时候，布离镜头太近：按画面里的大小缩小，还会碰到左上角的字、提示和左下的键就收起来
  fit(dt, up) {
    // 近看检修座时保留同一根真飘带，好让手上正焊着也能判断风向。
    const guide=this.guide;
    if((G.cur&&G.cur.task!=='flag'||G.close)&&!G.over&&G.state==='play'){
      const D=Math.max(.72,G.dist*.64);
      const s=Math.min(G.h*.21,G.w*.093)*2*Math.tan(Math.PI/10)*D/(LONG*G.h);
      const screen=G.wld(G.w*(G.hud.left?.339:.737),G.h*.49,D);
      guide.quaternion.copy(G.cam.quaternion);
      guide.scale.setScalar(s);
      guide.position.copy(screen).sub(ROOT.clone().multiplyScalar(s).applyQuaternion(guide.quaternion));
      this.k=1;return 1;
    }
    guide.position.set(0,0,0);guide.quaternion.identity();guide.scale.setScalar(1);
    const near = sm(.15, .75, G.near || 0); let s = 1, show = 1; if (near > 0 && G.hud) {
      const a = G.scr(ROOT), e = G.scr(V(ROOT.x - Math.cos(up) * LONG * .86, ROOT.y + Math.sin(up) * LONG, ROOT.z)), px = Math.hypot(e.x - a.x, e.y - a.y) || 1, S = G.hud.box.solid, m = S[0], key = S[5]; s = lerp(1, Math.min(1, G.w * .11 / px), near); const w = px * s * .12 + (this.k < .5 ? 14 : 8), x = Math.min(a.x, a.x + (e.x - a.x) * s) - w, y = Math.min(a.y, a.y + (e.y - a.y) * s) - w;
      const X = Math.max(a.x, a.x + (e.x - a.x) * s) + w, Y = Math.max(a.y, a.y + (e.y - a.y) * s) + w; if (x < Math.max(m.r, G.w * .44) && y < Math.max(m.b + 54, 106) || key && x < key.r + (G.h >= 480 ? 80 : 60) && X > key.l && y < key.b && Y > key.t) show = 0;
    }
    this.k = damp(this.k, show, show ? 5 : 14, dt); return s * this.k;
  }
  step(dt, w) {
    const t = this.t += dt, a0 = clamp(w / 5, -1.15, 1.15) * 1.15, k = this.fit(dt, a0), P = this.pt, W = this.wd, N = this.nm, on = k > .04; for (const o of this.parts) o.visible = on; this.tie.visible = on; if (!on) return; this.tie.scale.setScalar(this.k); // 布缩小了，结还得箍得住竹竿
    // 中线：越往梢上甩得越开，风大就绷直些；布面一路拧着，亮面暗面交替露出来
    const calm = 1.25 - Math.abs(a0) * .45; for (let i = 0; i <= NU; i++) { const u = i / NU, r = LONG * u * k * (1-.63*(this.tangle||0)), a = a0 * (1-(this.tangle||0)) + 4.7*u*(this.tangle||0) + (Math.sin(t * 7.4 - u * 6.2) * .20 + Math.sin(t * 11.3 - u * 10.5 + 1) * .09) * u * calm; P[i].set(ROOT.x - .07 - Math.cos(a) * r * .9, ROOT.y + Math.sin(a) * r, ROOT.z + .10 + .14 * sm(0, .3, u) * k - r * .12 + Math.sin(t * 8.1 - u * 8.4) * .20 * u * k * calm); }
    const T0 = V(), Z = V(0, 0, 1); for (let i = 0; i <= NU; i++) {
      const u = i / NU; T0.copy(P[Math.min(NU, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); W[i].crossVectors(T0, Z).normalize(); N[i].crossVectors(W[i], T0).normalize(); const f = (.62 * Math.sin(t * 5.2 - u * 7.6) + .34 * Math.sin(t * 9.1 - u * 13 + 2)) * sm(0, .3, u), c = Math.cos(f), d = Math.sin(f), wx = W[i].clone(); W[i].multiplyScalar(c).addScaledVector(N[i], d); N[i].multiplyScalar(c).addScaledVector(wx, -d);
      this.sh[i] = clamp(.40 + .62 * (N[i].y * -.55 + Math.abs(N[i].z) * .72 + N[i].x * .25) + .22 * Math.sin(t * 8.1 - u * 8.4 + .9), .16, 1.12); // 褶子朝下、背光的那面压暗
    }
    const A = this.P, C = this.C, n = this.n, R = ROWS.length, o = V(); for (let i = 0; i <= NU; i++) { const u = i / NU, h = HALF * k * (.42 + .58 * sm(0, .16, u)) * (1 - .16 * u), cup = .20 * h * Math.sin(u * 9 - t * 6), q = THICK * k; for (let j = 0; j < R; j++) { const v = ROWS[j] * 2 - 1, z = cup * (1 - v * v); o.copy(P[i]).addScaledVector(W[i], v * h).addScaledVector(N[i], z); const e = i * R + j, s = this.sh[i] * (1 - .20 * Math.abs(v) ** 3); A.setXYZ(e, o.x + N[i].x * q, o.y + N[i].y * q, o.z + N[i].z * q); A.setXYZ(e + n, o.x - N[i].x * q, o.y - N[i].y * q, o.z - N[i].z * q); C.setXYZ(e, s, s, s); C.setXYZ(e + n, s * .62, s * .60, s * .60); } } A.needsUpdate = C.needsUpdate = true; this.g.computeVertexNormals();
    this.S.forEach((f, i) => { const x = f.u * NU, a = Math.floor(x), b = Math.min(NU, a + 1), c = x - a, h = HALF * k * (1 - .16 * f.u), v = f.v * 2 - 1, p = P[a].clone().lerp(P[b], c), T1 = P[b].clone().sub(P[Math.max(0, b - 1)]).normalize(), l = f.l * k, y = Math.sin(t * 14 + f.q) * .5; p.addScaledVector(W[a], v * h * (f.end ? .8 : .93)); const q = p.clone().addScaledVector(T1, l * (f.end ? .6 : .35)).addScaledVector(W[a], f.end ? y * l * .3 : v * l * .42), e = q.clone().addScaledVector(T1, l * (f.end ? .55 : .5)).addScaledVector(W[a], (f.end ? y * .5 : v * .2 + y * .3) * l); [p, q, q, e].forEach((z, j) => this.L.setXYZ(i * 4 + j, z.x, z.y, z.z)); }); this.L.needsUpdate = true;
  }
  dispose() { this.map.dispose(); this.mat.dispose(); this.knot.dispose(); this.wire.dispose(); }
}
export class Gorge {
  constructor(scene) {
    this.scene = scene; this.root = new T.Group(); this.root.userData.keep = 1; scene.add(this.root); this.u = { s: { value: 0 }, fog: { value: new T.Color(.105, .140, .130) } };
    const mat = cut => new T.ShaderMaterial({ uniforms: { s: this.u.s, fog: this.u.fog, o: { value: 1 }, cut: { value: cut }, dk: { value: cut ? 1 : .55 } }, vertexShader: VS, fragmentShader: FS, transparent: true, side: T.DoubleSide }); this.arch = null; this.mats = [mat(1), mat(0)];
    for (const k of [-1, 1]) { const g = new T.PlaneGeometry(124, 74, 40, 14), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setXYZ(i, k * (27 + 5 * Math.sin(x * .13 + k) * Math.sin(y * .11 + 2) + 7 * clamp((y + 8) / 30)), y - 8, x - 40); } g.computeVertexNormals(); const m = new T.Mesh(g, this.mats[0]); m.renderOrder = -3; m.frustumCulled = false; this.root.add(m); }
    this.flag = new Flag(this.root); this.w = 0;
  }
  // 一座岩桥：中间拱薄、两头厚的一块石头。lo 到 hi 有多厚就画多厚，太厚的只画到看不见为止
  build(q) {
    const H = Math.min(26, (q.hi - q.lo) * TALL), D = (q.b - q.a) * DEEP * .8, g = new T.BoxGeometry(84, H, D, 46, 8, 14), a = g.attributes.position, f = (x, y, z) => Math.sin(x * .33 + z * .5 + q.a) * .55 + Math.sin(x * .81 + y * .9 + q.a * 2) * .32 + Math.sin(z * 1.1 + x * .27) * .4;
    for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const e = Math.abs(x) / 42, low = .5 - y / H, n = f(x, y, z); y += n * .8 - low * 15 * e ** 2.4 + (1 - low) * 3 * e * e; z += f(y, x, z) * 1.1; a.setXYZ(i, x, y + H / 2, z); }
    g.computeVertexNormals(); const m = new T.Mesh(g, this.mats[1]); m.frustumCulled = false; m.renderOrder = -2; m.userData.H = H; this.root.add(m); return m;
  }
  step(dt, s, wind) {
    this.u.s.value = -(s.x * DEEP) % 4096; let near = 0;
    // 只备着眼前这一座
    const q = s.route.slabs.find(q => s.x < q.b + 190) || null; if (q !== this.q) { if (this.arch) { this.root.remove(this.arch); this.arch.geometry.dispose(); } this.q = q; this.arch = q ? this.build(q) : null; }
    if (q) { const m = this.arch, mid = (q.a + q.b) / 2, up = this.over = s.x < q.a - 30 ? s.alt < (q.lo + q.hi) / 2 : this.over ?? true, y = up ? Math.max(5.4, 5.4 + (q.lo - s.alt) * NEAR) : Math.min(-5.6, -5.6 + (q.hi - s.alt) * NEAR) - m.userData.H; m.position.set(0, this.y = s.x < q.a - 60 || this.y == null ? y : damp(this.y, y, 5, dt), (mid - s.x) * DEEP); m.visible = s.x > q.a - 90; near = up ? clamp(1 - Math.abs(s.x - mid) / 74) : 0; }
    this.shade = near; this.w = damp(this.w, wind, 3.4, dt); this.flag.step(dt, this.w);
  }
  dispose() { this.scene.remove(this.root); this.root.traverse(o => o.geometry?.dispose()); this.mats.forEach(m => m.dispose()); this.flag.dispose(); }
}
