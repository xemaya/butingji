// 着火的峡谷和一座快撑不住的钢桥。桥板逐块受力下沉，烧断的往下掉。桥的坐标 b = 世界 x + 已走的路。
import { THREE, V, TAU, box, cyl, at, mg, mesh, grp, cvTex, clamp, lerp, sm } from '../kit.js';
import { PLANK, RIM, CELL } from './layout.js';
const N1 = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*8.7)*.08;}`;
const FROM = -17, COUNT = Math.round((RIM - FROM) / PLANK), W = 4.9;
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;

// 防滑钢板：斜纹凸点、边上的锈、几道拖痕。整块板 0..1 展开，x 是板宽，y 是桥宽
function plate() {
  const w = 64, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = rng(41); g.fillStyle = '#8d8985'; g.fillRect(0, 0, w, h);
  for (let y = 4; y < h; y += 10) for (let x = 3; x < w; x += 10) { const f = (x + y) / 10 & 1; g.save(); g.translate(x + 3, y); g.rotate(f ? .8 : -.8); g.fillStyle = '#c4beb6'; g.fillRect(-3.4, -.9, 6.8, 1.8); g.fillStyle = 'rgba(20,16,14,.55)'; g.fillRect(-3.4, .9, 6.8, 1); g.restore(); }
  for (let i = 0; i < 46; i++) { const x = R() < .7 ? (R() < .5 ? 0 : w) : R() * w, y = R() * h, r = 8 + R() * 26, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(112,50,22,.62)'); d.addColorStop(1, 'rgba(112,50,22,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.fillStyle = 'rgba(16,12,10,.75)'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); for (const y of [14, h - 14]) { g.fillStyle = '#e2b11e'; g.fillRect(3, y - 7, w - 6, 14); g.fillStyle = '#191715'; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, y + 7); g.lineTo(x + 8, y - 7); g.lineTo(x + 14, y - 7); g.lineTo(x + 6, y + 7); g.fill(); } }
  return cvTex(c, 1, true);
}
const pic = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); return cvTex(c, 1, true); };
export class World {
  constructor(scene, M) {
    this.scene = scene; this.root = grp(); scene.add(this.root); this.deck = grp(); this.root.add(this.deck); this.t = { value: 0 }; this.glow = { value: 1 };
    this.sky(); this.gorge(M); this.bridge(M); this.flames(); this.embers(); this.reset();
  }
  sky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: this.t, g: this.glow }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;uniform float t,g;${N1}
void main(){float y=p.y,x=atan(p.x,-p.z);vec3 c=mix(vec3(.040,.014,.012),vec3(.004,.007,.014),smoothstep(-.05,.62,y));float s=fb(vec2(x*2.2+t*.012,y*4.2-t*.02)),l=fb(vec2(x*1.1-t*.008,y*2.4-t*.012+9.));float f=exp(-max(0.,y+.03)*5.2)*(.55+.75*n(vec2(x*2.6,2.)))*smoothstep(1.7,-1.3,x+.2);c+=vec3(.62,.13,.018)*f*g*(.35+.9*s);c=mix(c,vec3(.060,.022,.014)*(.4+f*2.2),smoothstep(.42,.75,l)*smoothstep(.75,.0,y)*.75);c*=mix(1.,.55,smoothstep(.5,.78,s));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }); const o = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; this.root.add(o);
    // 三层山脊，越远越红。林线上散着火点
    this.ridges = [[-46, 5.6, 0x4a1c10, 7, .12], [-30, 3.0, 0x1d100e, 5, .30], [-19, .4, 0x0d0c0d, 4.4, .62]].map(([z, y, col, amp, par], i) => {
      const R = rng(77 + i * 31), s = new THREE.Shape(), w = 190, pts = []; let h0 = 0; for (let x = -w / 2; x <= w / 2; x += .5) { h0 = Math.sin(x * .13 + i * 2) * .5 + Math.sin(x * .31 + i) * .28 + Math.sin(x * .07 + 1) * .5; const tree = i ? Math.abs(((x * 1.7 + i) % 1)) * (.28 + R() * .75) * (i + 1) * .42 : R() * .14; pts.push([x, y + h0 * amp * .42 + tree]); } s.moveTo(-w / 2, -30); pts.forEach(([a, b]) => s.lineTo(a, b)); s.lineTo(w / 2, -30);
      const o = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: col, fog: false })); o.position.z = z; this.root.add(o);
      const g = [], v = []; for (let k = 0; k < 26; k++) { const [a, b] = pts[R() * pts.length | 0]; g.push(a, b - R() * 1.4, .1); v.push(R() * 9); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); q.setAttribute('k', new THREE.Float32BufferAttribute(v, 1)); const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.t, s: { value: 420 - i * 60 } }, vertexShader: 'attribute float k;uniform float t,s;varying float a;void main(){a=.55+.45*sin(t*(3.+k)+k*7.);vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=s*(.6+.5*fract(k))/-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float k=exp(-r*r*7.)*(1.-r);gl_FragColor=vec4(vec3(1.,.34,.06)*k*a*1.1,1.);}' }); const p = new THREE.Points(q, pm); p.frustumCulled = false; o.add(p); o.userData.par = par; return o; });
  }
  gorge(M) {
    // 谷底的火河，两岸的岩台
    const m = new THREE.ShaderMaterial({ uniforms: { t: this.t }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float t;${N1}
void main(){float a=fb(u*.35+vec2(t*.05,0.)),b=fb(u*.9-vec2(0.,t*.12));float k=smoothstep(.46,.78,a*.6+b*.5);vec3 c=vec3(.035,.016,.013)+vec3(1.5,.36,.05)*k*k*1.3;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }); const f = new THREE.Mesh(new THREE.PlaneGeometry(120, 46), m); f.rotation.x = -TAU / 4; f.position.set(0, -13, -10); this.root.add(f);
    const rock = new THREE.MeshStandardMaterial({ color: 0x574a42, roughness: .95, metalness: 0, bumpMap: M.cast.bumpMap, bumpScale: 2, flatShading: true }), R = rng(5), slab = (x0, x1) => { const g = new THREE.BoxGeometry(x1 - x0, 13, 9, 16, 9, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 6.4) { p.setY(i, 6.5 - R() * .05); continue; } p.setX(i, p.getX(i) + (R() - .5) * 1.1); p.setZ(i, p.getZ(i) + (R() - .5) * 1.0); } g.computeVertexNormals(); const o = mesh(g, rock); o.position.set((x0 + x1) / 2, -6.55, 0); return o; };
    this.shore = slab(RIM + .1, RIM + 30); this.pier = slab(RIM + .1, RIM + 9.2); this.deck.add(this.shore, this.pier); const r2 = mg(Array.from({ length: 18 }, () => { const g = new THREE.DodecahedronGeometry(.18 + R() * .4, 0); g.rotateX(R() * 6); g.rotateZ(R() * 6); g.translate(RIM + 1 + R() * 26, .05, (R() < .5 ? -1 : 1) * (2.6 + R() * 1.8)); return g; })); this.rubble = mesh(r2, rock); this.deck.add(this.rubble);
    // 石墩后面还有下一段桥；对岸有一排接应灯
    this.next = mesh(mg([box(16, .15, W, .02).translate(RIM + 17.2, -.02, 0), ...[-1, 1].flatMap(s => [box(16, .2, .16, .02).translate(RIM + 17.2, -.25, s * (W / 2 - .16)), box(16, .13, .13, .02).translate(RIM + 17.2, -1.36, s * (W / 2 - .16)), ...Array.from({ length: 6 }, (_, i) => at(box(3.2, .085, .085, .01), RIM + 10.6 + i * 2.6, -.8, s * (W / 2 - .16), 0, 0, i % 2 ? .42 : -.42))])]), M.cast); this.deck.add(this.next);
    this.camp = mesh(mg(Array.from({ length: 9 }, (_, i) => at(cyl(.10, .16, 10), RIM + 4 + i * 2.1, 1.5 + (i % 3) * .5, -3.4 - (i % 2)))), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, .9), toneMapped: false }), false); this.deck.add(this.camp);
    // 对岸的绿灯：告诉你往哪走
    this.goal = mesh(mg([-2.5, 2.5].map(z => at(cyl(.09, .16, 12), RIM + .7, 1.75, z))), new THREE.MeshBasicMaterial({ color: new THREE.Color(.1, 1, .45), toneMapped: false }), false); this.deck.add(this.goal, mesh(mg([-2.5, 2.5].map(z => at(cyl(.045, 1.7, 8), RIM + .7, .85, z))), M.dark));
  }
  bridge(M) {
    const rust = M.cast.clone(); rust.color.set(0x7c5a45); rust.metalness = .45; const wood = new THREE.MeshStandardMaterial({ color: 0xd8d0c8, roughness: .62, metalness: .28, map: plate() });
    wood.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hot;varying float vHot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot=hot;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHot;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.9,.30,.03)*vHot*vHot*(.35+1.3*diffuseColor.r);diffuseColor.rgb*=1.-.6*min(1.,vHot);'); };
    const g = box(PLANK - .035, .15, W, .018); this.hot = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1); g.setAttribute('hot', this.hot); this.planks = new THREE.InstancedMesh(g, wood, COUNT); this.planks.castShadow = this.planks.receiveShadow = true; this.planks.frustumCulled = false; this.deck.add(this.planks);
    const L = []; for (let i = 0; i < COUNT; i++) this.planks.setColorAt(i, new THREE.Color().setScalar(.78 + .3 * ((i * 37 % 11) / 11)));
    // 纵梁分段：整段会塌。每段 3.1 米一格桁架
    this.bays = []; const bay = PLANK * 5; for (let b = FROM; b < RIM - .1; b += bay) { const o = grp(), z = W / 2 - .16, parts = []; for (const s of [-1, 1]) { parts.push(box(bay, .20, .16, .02).translate(bay / 2, -.22, s * z), box(bay, .13, .13, .02).translate(bay / 2, -1.36, s * z), box(.11, 1.2, .11, .01).translate(0, -.78, s * z)); const d = Math.hypot(bay / 2, 1.14), a = Math.atan2(1.14, bay / 2); for (const q of [0, 1]) parts.push(at(box(d, .085, .085, .01), bay * (.25 + q * .5), -.79, s * z, 0, 0, q ? a : -a)); if (s < 0) parts.push(box(.055, .92, .055, .01).translate(.02, .50, s * (W / 2 - .06)), box(bay, .05, .05, .01).translate(bay / 2, .93, s * (W / 2 - .06)), box(bay, .035, .035, .01).translate(bay / 2, .52, s * (W / 2 - .06))); else parts.push(box(.07, .16, .07, .01).translate(.02, .06, s * (W / 2 - .06))); parts.push(at(box(.22, .22, .02, .005), bay / 2, -.22, s * (z + .09))); } for (const x of [0, bay / 2]) parts.push(box(.14, .16, W - .4, .02).translate(x, -.22, 0), box(.08, .08, W - .4, .01).translate(x, -1.36, 0));
      const q = mesh(mg(parts), rust); o.add(q); o.position.x = b; this.deck.add(o); this.bays.push(o); }
    // 主缆和吊索
    const sagY = (b, i) => 1.35 + i * .17 + .021 * (b - 1) ** 2; this.strands = Array.from({ length: 4 }, (_, i) => { const P = []; for (let b = FROM - 6; b <= RIM + 3; b += .8) P.push(V(b, sagY(b, i), -(W / 2 + .12) - i * .05)); const o = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 70, .040, 5), M.dark); this.deck.add(o); return o; });
    const C = []; for (let b = FROM; b < RIM; b += bay) { const y = sagY(b, 0); C.push(at(cyl(.016, y + .2, 5), b, y / 2 - .1, -(W / 2 + .12))); } this.cable = mesh(mg(C), M.dark); this.deck.add(this.cable);
    // 每格一道黄线，左上数的就是它
    const ln = []; for (let b = RIM + .3 - CELL * 18; b < RIM - .2; b += CELL) ln.push(box(.07, .02, W - .5, .004).translate(b, .085, 0));
    // 探针照出来的横梁：绿的谁都能踩，蓝的窄、只托前脚，黄的断了一半、只撑一脚
    this.ribs = []; this.ribBox = { F: box(.62, .035, 2.05, .01), H: mg([box(.62, .035, .92, .01).translate(0, 0, -.56), box(.62, .035, .86, .01).translate(.05, 0, .60)]), N: box(.26, .035, 2.05, .01) }; this.ribMat = Object.fromEntries(Object.entries({ F: [.12, 1, .42], H: [1.25, .62, .06], N: [.16, .72, 1.25] }).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: .62, depthWrite: false, toneMapped: false })]));
    // 落脚的地方是一只脚印，不是能点的圆钮
    const foot = pic(256, (g, n) => { g.translate(n / 2, n / 2); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + TAU / 8); g.beginPath(); g.moveTo(42, -27); g.lineTo(98, -19); g.lineTo(110, 0); g.lineTo(98, 19); g.lineTo(42, 27); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 56, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.stroke(); });
    this.pale = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), new THREE.MeshBasicMaterial({ map: foot, transparent: true, opacity: .26, depthWrite: false, toneMapped: false, color: 0xdfe8ea, polygonOffset: true, polygonOffsetFactor: -5 })); this.pale.rotation.x = -TAU / 4; this.pale.renderOrder = 4; this.root.add(this.pale);
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), new THREE.MeshBasicMaterial({ map: foot, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6 })); this.mark.rotation.x = -TAU / 4; this.mark.renderOrder = 5; this.root.add(this.mark);
    // 每只脚下：压得越实，接触阴影越黑越窄；过载时桥板从脚边裂开，裂口里透出火光
    const blob = pic(128, (g, n) => { const d = g.createRadialGradient(n / 2, n / 2, 6, n / 2, n / 2, n / 2); d.addColorStop(0, 'rgba(0,0,0,1)'); d.addColorStop(.5, 'rgba(0,0,0,.72)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, n, n); }), R = rng(63), crack = pic(256, (g, n) => { g.translate(n / 2, n / 2); g.strokeStyle = '#fff'; for (let i = 0; i < 13; i++) { let a = i / 13 * TAU + R() * .3, x = Math.cos(a) * 50, y = Math.sin(a) * 50; g.lineWidth = 6; for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(x, y); a += (R() - .5) * 1.1; x += Math.cos(a) * (10 + R() * 8); y += Math.sin(a) * (10 + R() * 8); g.lineTo(x, y); g.stroke(); g.lineWidth *= .68; } } });
    this.under_ = ['rf', 'lf', 'rr', 'lr'].map(k => { const f = (m, w, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, w), m); o.rotation.x = -TAU / 4; o.renderOrder = z; this.root.add(o); return o; }; return { k, a: f(new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 2.5, 2), b: f(new THREE.MeshBasicMaterial({ map: crack, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5 }), 2.5, 3) }; });
    this.holes = new Map(); this.y = new Float32Array(COUNT); this.vy = new Float32Array(COUNT); this.mx = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
  }
  flames() {
    const n = 46, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); b.translate(0, .5, 0); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); this.fp = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.fk = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('ip', this.fp); g.setAttribute('ik', this.fk); g.instanceCount = n; this.fn = n; const R = rng(9); this.fd = Array.from({ length: n }, (_, i) => ({ b: R(), z: (R() - .5) * (W + .6), s: .8 + R() * 1.5 })); for (let i = 0; i < n; i++) this.fk.array[i] = R() * 20;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.t }, vertexShader: 'attribute vec4 ip;attribute float ik;uniform float t;varying vec2 u;varying float k;void main(){u=uv;k=ik;vec4 q=viewMatrix*vec4(ip.xyz,1.);q.xy+=position.xy*vec2(ip.w*.82,ip.w*1.5);gl_Position=projectionMatrix*q;}', fragmentShader: `varying vec2 u;varying float k;uniform float t;${N1}
void main(){vec2 p=u;float y=p.y;p.x+=(fb(vec2(p.x*2.+k,y*2.2-t*1.7))-.5)*.62*y;float w=.40*(1.-y)*(1.-.25*y)+.03;float d=abs(p.x-.5)/w;float q=fb(vec2(p.x*4.+k*3.,y*3.-t*2.3));float a=smoothstep(1.,.15,d)*smoothstep(1.,.35,y+(q-.5)*.9)*smoothstep(0.,.22,y);vec3 c=mix(vec3(1.35,.22,.02),vec3(2.3,1.25,.34),smoothstep(.35,.95,a*(1.25-y)));gl_FragColor=vec4(c*a*.85,1.);
#include <colorspace_fragment>
}` }); this.fire = new THREE.Mesh(g, m); this.fire.frustumCulled = false; this.root.add(this.fire);
    this.light = new THREE.PointLight(0xff6a1e, 60, 15, 1.7); this.light.position.set(-6, 2.2, 1.5); this.root.add(this.light); this.under = new THREE.DirectionalLight(0xff5a1c, 1.5); this.under.position.set(-3, -5, 2.4); this.root.add(this.under, this.under.target);
  }
  embers() {
    const n = 240, p = new Float32Array(n * 3), k = new Float32Array(n), R = rng(21); for (let i = 0; i < n; i++) { p.set([(R() - .5) * 26, R() * 11, (R() - .75) * 13], i * 3); k[i] = R(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1)); this.go = { value: 0 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.t, x: this.go, px: { value: 1 } }, vertexShader: 'attribute float k;uniform float t,x,px;varying float a;void main(){vec3 p=position;p.y=mod(p.y+t*(.5+k*1.1),11.)-3.;p.x=mod(p.x+t*(.7+k*.8)-x+sin(t*1.3+k*40.)*.35+13.,26.)-13.;p.z+=sin(t+k*30.)*.3;a=(.35+.65*sin(t*(5.+k*9.)+k*50.)*.5+.4)*smoothstep(8.,5.,p.y);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=px*(12.+20.*k*k)/-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(2.2,.72,.12)*exp(-r*r*3.4)*(1.-r)*a,1.);}' }); this.ash = new THREE.Points(g, m); this.ash.frustumCulled = false; this.root.add(this.ash); this.px = m.uniforms.px;
  }
  reset(ep = 1) {
    this.holes.clear(); this.y.fill(0); this.vy.fill(0); this.gone = 0; this.drop = new Map(); this.bays.forEach(o => { o.position.y = 0; o.rotation.set(0, 0, 0); o.visible = true; o.userData.v = 0; o.userData.cut = 0; }); this.cable.visible = true; this.strands.forEach(o => { o.visible = true; o.position.y = 0; o.rotation.z = 0; o.userData.v = 0; o.userData.off = 0; });
    this.pier.visible = this.next.visible = ep < 4; this.shore.visible = this.rubble.visible = this.camp.visible = ep === 4; this.ridges.forEach(o => { o.rotation.y = 0; }); this.yaw = ep === 3 ? .62 : 0; this.ribs.forEach(r => r.o.removeFromParent()); this.ribs.length = 0;
  }
  // 人都过去了，身后那段桥整个坠下去，从远到近
  fallAll() { for (let i = 0; i < COUNT; i++) { const b = FROM + (i + .5) * PLANK; if (b < RIM - .05 && !this.drop.has(i)) this.drop.set(i, { y: 0, v: -.2 - (COUNT - i) * .10, r: 0, w: (i % 2 ? 1 : -1) * (.6 + i % 3 * .4) }); } this.bays.forEach(o => { o.userData.cut = 1; }); this.strands.forEach(o => { o.userData.off = 1; }); this.cable.visible = false; }
  mend(b) { const i = this.index(b); for (const j of [i, i + 1, i - 1]) this.drop.delete(j); }
  // 横梁显影
  rib(m) { if (this.ribs.some(r => r.m === m)) return; const o = new THREE.Mesh(this.ribBox[m.kind], this.ribMat[m.kind]); o.position.set(m.b, .12, .95); o.renderOrder = 4; this.deck.add(o); this.ribs.push({ m, o, kind: m.kind }); }
  part(n) { const o = this.strands[n]; if (o) o.userData.off = 1; }
  // 桥头断口：从 e 到岸边的桥板掉下去
  chasm(e) { for (let i = 0; i < COUNT; i++) { const b = FROM + (i + .5) * PLANK; if (b > e && b < RIM && !this.drop.has(i)) this.drop.set(i, { y: 0, v: -.4 - (i % 3) * .5, r: 0, w: (i % 2 ? 1 : -1) * 1.4 }); } this.bays.forEach(o => { if (o.position.x + PLANK * 5 > e + .4) o.userData.cut = 1; }); }
  index(b) { return Math.floor((b - FROM) / PLANK); }
  snap(b) { return FROM + (Math.floor((b - FROM) / PLANK) + .5) * PLANK; }
  height(b) { const i = this.index(b); return b > RIM ? 0 : this.y[clamp(i, 0, COUNT - 1)] || 0; }
  punch(b) { const i = this.index(b); for (const j of [i, i + 1]) if (j >= 0 && j < COUNT && !this.drop.has(j)) this.drop.set(j, { y: 0, v: -.6, r: 0, w: (j - i ? 1 : -1) * 1.6 }); }
  // s: travel loads feet burn(火线的 b) sag(整桥下垂) mark
  step(dt, s) {
    this.t.value += dt; this.go.value = s.travel; this.deck.position.x = -s.travel; this.ridges.forEach(o => { const a = this.yaw || 0, d = Math.abs(o.userData.z0 ??= o.position.z); o.rotation.y = a; o.position.x = -s.travel * o.userData.par - Math.sin(a) * d; o.position.z = -Math.cos(a) * d; });
    const L = []; for (const k in s.feet) { const f = s.feet[k]; if (f.y < .12) L.push([f.x + s.travel, s.loads[k]]); }
    // 每块桥板自己有弹性，脚踩上去往下沉，走开以后弹回来
    for (let i = 0; i < COUNT; i++) { const b = FROM + (i + .5) * PLANK, D = this.drop.get(i); let want = -(s.sag || 0) * Math.exp(-(((b - s.travel) / 7) ** 2)); for (const [x, w] of L) { const d = (b - x) / 1.25; want -= w * w * 1.75 * Math.exp(-d * d); } if (b > RIM - .8) want *= .3; const a = (want - this.y[i]) * 95 - this.vy[i] * 9; this.vy[i] += a * dt; this.y[i] += this.vy[i] * dt; let y = this.y[i], r = 0; const hot = clamp((s.burn + 2.2 - b) / 2.6); this.hot.array[i] = Math.max(hot * (.75 + .25 * Math.sin(this.t.value * 5 + i * 2)), 0); if (!D && b < s.burn - 3.2 - (i * 7 % 5) * .35) this.drop.set(i, { y: 0, v: 0, r: 0, w: (i % 2 ? 1 : -1) * 1.2 }); if (D) { D.v -= 9 * dt; D.y += D.v * dt; D.r += D.w * dt; y += D.y; r = D.r; if (D.y < -16) y = -99; } this.q.setFromEuler(this.e.set(r * .4, 0, r)); this.planks.setMatrixAt(i, this.mx.compose(X.set(b, y - .075, 0), this.q, ONE)); }
    this.planks.instanceMatrix.needsUpdate = true; this.hot.needsUpdate = true;
    for (const r of this.ribs) { r.o.visible = !r.m.broken; if (r.kind !== r.m.kind) { r.kind = r.m.kind; r.o.geometry = this.ribBox[r.kind]; r.o.material = this.ribMat[r.kind]; } r.o.position.y = this.height(r.m.b) + .10; }
    for (const o of this.strands) if (o.userData.off && o.visible) { o.userData.v -= 6 * dt; o.position.y += o.userData.v * dt; o.rotation.z -= .12 * dt; if (o.position.y < -14) o.visible = false; }
    this.pale.visible = s.ghost != null; if (s.ghost != null) this.pale.position.set(s.ghost - s.travel, this.height(s.ghost) + .025, 1.62);
    this.bays.forEach((o, i) => { const mid = o.position.x + PLANK * 2.5, j = clamp(this.index(mid), 0, COUNT - 1); if (o.userData.cut || mid < s.burn - 5.4 - (i % 2) * .8) { o.userData.v -= 7 * dt; o.position.y += o.userData.v * dt; o.rotation.z += (i % 2 ? .5 : -.4) * dt; o.visible = o.position.y > -18; } else o.position.y = this.y[j] * .55; });
    const face = s.burn - s.travel; for (let i = 0; i < this.fn; i++) { const d = this.fd[i], x = face - d.b * 9.5 + .5; this.fp.setXYZW(i, x, -.2 - (i % 4 === 0 ? 1.4 : 0) + (x < face - 3 ? -.5 : 0), d.z, d.s * (1 - .25 * Math.sin(this.t.value * 2 + i))); } this.fp.needsUpdate = true; this.light.position.set(Math.min(-3.6, face + .6), 1.9, 2.0); this.light.intensity = 54 + 16 * Math.sin(this.t.value * 11) * Math.sin(this.t.value * 7.3);
    const m = s.mark; this.mark.visible = !!m; if (m) { this.mark.position.set(m.x, m.y + .03, m.z); this.mark.material.color.setRGB(...(m.ok ? [.10, 1, .40] : m.dim ? [.62, .68, .70] : [1, .42, .06])); this.mark.material.opacity = m.ok ? .95 : .62; }
    for (const u of this.under_) { const f = s.feet[u.k], h = clamp(f.y / 1.2), y = this.height(f.x + s.travel), w = clamp(s.loads[u.k] * 2.4), v = s.strain?.[u.k] || 0; u.a.visible = f.y > -.2; u.a.position.set(f.x, y + .012, f.z); u.a.scale.setScalar(1.25 - .30 * w + .25 * h); u.a.material.opacity = (.42 + .5 * w) * (1 - .55 * h); u.b.visible = v > .6 && h < .1; u.b.position.set(f.x, y + .02, f.z); u.b.material.color.setRGB(1.5, .40 + .2 * Math.sin(this.t.value * 14), .05).multiplyScalar(clamp((v - .6) / .32)); }
  }
}
const X = V(), ONE = V(1, 1, 1);
