// 舱里的人：几何体拼的小人，外面套一圈亮边，推近时收细。开着门自己往载人球走，过一道门两秒多；前面水过黄线就停在门口
// 画法和走法都在这里，什么时候出事由 ep1.js 说了算
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { THREE, V, TAU, clamp, lerp, damp, rnd, at, cyl } from '../kit.js';
import { G, P, COMPS } from './game.js';
import { SILL, LINE, ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import L from './layout.js';

export const CROSS = 2.6, HELD = .3; // 过一道门几秒；走了不到三成时关门，退回来
export const TALL = 1.02; const FLOOR = -.76, Z = .415, OUT = .62; // 脚踩在哪；舱里站多靠前；过门时从船壳前面绕过去，一路看得见
// 能走的通道，和水走的是同一组编号。门口写成舱内坐标，人从 a 的门口出、b 的门口进
const DOOR = [[[.84, -.62], [-.84, -.62]], [[.84, -.62], [-.84, -.62]], [[-.18, -.98], [-.18, .60]], [[.18, -.98], [.18, .60]], [[.86, -.40], [-1.20, .10]], [[.90, -.50], [-1.25, -.70]]];

// ---------- 小人：六头身，每节骨头一块网格，颜色写在顶点上。背心、反光条、手套、靴子、带檐头盔、有眼睛的脸，肘和膝能弯 ----------
const C = { suit: 0xff5a08, seam: 0xc23c02, vest: 0xffb020, strap: 0x23292e, dark: 0x20262b, sole: 0x0d1012, glove: 0x2b3338, skin: 0xe0a27a, lip: 0x9c4a36, brow: 0x3a241a, shine: [1.9, 2.0, 1.8], metal: 0xaab2b4 };
const dye = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const q = Array.isArray(c) ? c : new THREE.Color(c).toArray(), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(q, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const put = (...L) => mergeGeometries(L.map(([g, c]) => dye(g, c)));
const cloth = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: 0, envMapIntensity: .55 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*.24;'); }; return m; }; // 自己亮一点，暗舱里也认得出
const rim = () => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { c: { value: new THREE.Color(2.2, 1.9, 1.1) }, w: { value: .017 } }, vertexShader: 'uniform float w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);p.xyz+=n*w;p.z-=.02;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;out vec4 o;void main(){o=vec4(c,1.);}' });
const cap = (r, h, n = 8) => new THREE.CapsuleGeometry(r, h, n > 7 ? 2 : 1, n), ball = (r, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b), bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 1, r), hull = (r, h) => cyl(r, h, 6), sq = (g, x, y, z) => g.scale(x, y, z);
const UA = .115, FA = .125, TH = .165, SH = .175, HIP = .345, SHY = .245, SHX = .128; // 上臂、前臂连手、大腿、小腿连靴、胯高、肩高、肩宽

export class Figure { // 高 .84，放大到一米出头，水过设备线正好没过头顶；压扁一点，不会戳出玻璃。脚在原点，脸朝镜头
  constructor(hat) {
    const o = this.o = new THREE.Group(), m = this.m = cloth(); this.rim = rim(); const bone = (p, x, y, g, shell) => { const q = new THREE.Group(), a = new THREE.Mesh(g, m), b = new THREE.Mesh(shell, this.rim); q.position.set(x, y, 0); a.frustumCulled = b.frustumCulled = false; q.add(b, a); p.add(q); return q; };
    // 身子：连体服、背心两片、三条带子、扣、两道反光条、竖领
    const b = this.body = bone(o, 0, HIP, put([at(cap(.098, .15, 8), 0, .125, 0), C.suit], ...[-1, 1].flatMap(k => [[at(box(.094, .185, .235, .03), k * .054, .150, .004), C.vest], [at(bx(.026, .19, .010), k * .058, .150, .124), C.strap], [at(bx(.034, .10, .20), k * .070, .245, 0, 0, 0, k * -.42), C.vest]]), ...[.105, .185].flatMap(y => [[at(bx(.214, .020, .242), 0, y, .004), C.shine]]), [at(bx(.222, .026, .246), 0, .062, .004), C.strap], [at(bx(.040, .034, .014), 0, .062, .130), C.metal], [at(cyl(.062, .04, 8, .056), 0, .278, 0), C.seam]), at(cap(.120, .13, 8), 0, .135, 0));
    // 头：脸、耳朵、鼻子、嘴、下巴带子；头盔带前檐和一圈边
    this.head = bone(b, 0, .355, put([sq(ball(.088, 10, 7), .96, 1.04, 1), C.skin], ...[-1, 1].map(k => [at(ball(.022, 5, 4), k * .086, -.010, 0), C.skin]), [at(ball(.017, 6, 4), 0, -.016, .090), C.skin], ...[-1, 1].map(k => [at(bx(.014, .075, .10), k * .080, -.035, .016), C.strap]), [at(new THREE.SphereGeometry(.112, 11, 4, 0, TAU, 0, 1.42), 0, .020, 0), hat], [at(cyl(.119, .018, 12), 0, .034, 0), hat], [sq(at(cyl(.098, .014, 12), 0, .032, .062), 1, 1, 1.15), hat], [at(bx(.030, .11, .12), 0, .085, 0), hat], [at(bx(.054, .040, .030), 0, .078, .100), C.dark]), at(ball(.112, 8, 6), 0, .022, 0));
    this.head.scale.z = 1.25; this.eyes = new THREE.Group(); this.eyes.position.set(0, .004, 0); this.head.add(this.eyes); const eye = new THREE.Mesh(put(...[-1, 1].flatMap(k => [[sq(ball(.018, 6, 4), 1, 1.15, .5).translate(k * .034, 0, .079), 0xf6f2e6], [sq(ball(.0105, 5, 3), 1, 1.2, .5).translate(k * .032, -.001, .087), 0x15100d]])), m); eye.frustumCulled = false; this.eyes.add(eye); this.brow = new THREE.Mesh(put(...[-1, 1].map(k => [at(bx(.034, .009, .010), k * .035, .027, .082, 0, 0, k * -.12), C.brow])), m); this.brow.frustumCulled = false; this.head.add(this.brow);
    this.lips = new THREE.Mesh(dye(at(new THREE.TorusGeometry(.024, .005, 3, 5, Math.PI * .8), 0, 0, 0, 0, 0, Math.PI * .1), C.lip), m); this.lips.frustumCulled = false; this.head.add(this.lips); // 弧口朝下是苦着脸，翻过来就是笑
    this.lamp = new THREE.Mesh(ball(.021, 7, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.4, 4.6) })); this.lamp.position.set(0, .078, .116); this.head.add(this.lamp);
    // 胳膊：上臂、护肘；前臂、反光袖口、手套带拇指
    this.arm = [-1, 1].map(k => bone(b, k * SHX, SHY, put([at(cap(.036, UA - .03, 7), 0, -UA / 2, 0), C.suit], [at(bx(.062, .022, .070), 0, -.052, 0), C.shine], [at(ball(.037, 5, 3), 0, -UA, -.004), C.dark]), at(hull(.036, UA + .05), 0, -UA / 2, 0)));
    this.fore = this.arm.map((a, i) => bone(a, 0, -UA, put([at(cap(.031, .05, 7), 0, -.038, 0), C.suit], [at(cyl(.036, .018, 7), 0, -.074, 0), C.shine], [at(box(.056, .060, .058, .02), 0, -.108, 0), C.glove], [at(bx(.022, .046, .024), (i ? -1 : 1) * .034, -.098, .014, 0, 0, (i ? -1 : 1) * .5), C.glove]), at(hull(.036, .142), 0, -.066, 0)));
    // 腿：大腿、护膝；小腿、反光条、靴子
    this.leg = [-1, 1].map(k => bone(o, k * .058, HIP, put([at(cap(.050, TH - .05, 7), 0, -TH / 2, 0), C.dark], [at(sq(ball(.043, 5, 3), 1, 1.1, .8), 0, -TH, .022), C.metal]), at(hull(.050, TH + .04), 0, -TH / 2, 0)));
    this.shin = this.leg.map(l => bone(l, 0, -TH, put([at(cap(.041, SH - .10, 7), 0, -.055, 0), C.dark], [at(cyl(.046, .018, 7), 0, -.080, 0), C.shine], [at(box(.080, .052, .135, .02), 0, -SH + .038, .022), C.glove], [at(bx(.086, .016, .144), 0, -SH + .008, .022), C.sole], [at(cyl(.047, .03, 7), 0, -.112, 0), C.glove]), at(hull(.050, SH), 0, -SH / 2, .008)));
    o.scale.set(1.22, 1.22, .42); this.w = 0; this.lie = 0; this.face = 0; this.up = 0; this.grab = [0, 0]; this.blink = 2; this.hand = 1;
  }
  // 手去够世界里的一点：两节骨头折过去。够不着就朝它伸直
  reach(i, p, k) {
    const c = Math.max(.35, Math.cos(this.o.rotation.y)), s = this.o.scale.x, g = i ? 1 : -1, b = this.body, x = (p.x - this.o.position.x) / s / c - g * SHX, y = (p.y - this.o.position.y) / s - b.position.y - SHY, d = clamp(Math.hypot(x, y), .06, UA + FA - .002), a = Math.atan2(x, -y), u = Math.acos(clamp((UA * UA + d * d - FA * FA) / (2 * UA * d), -1, 1)), v = Math.PI - Math.acos(clamp((UA * UA + FA * FA - d * d) / (2 * UA * FA), -1, 1)), e = x > 0 ? -1 : 1; // 肘往下垂
    const A_ = this.arm[i].rotation, F = this.fore[i].rotation; A_.z = lerp(A_.z, a + e * u, k); A_.x *= 1 - k; F.x *= 1 - k; F.z = lerp(F.z, -e * v, k);
  }
  // go 在走的速度，way 朝哪边走，up 举手拍门，lie 躺倒几成，swim 在游；hold 两只手各扶着哪一点（世界坐标），没有就空着；joy 到了，挥手
  pose(dt, { go = 0, way = 0, up = 0, lie = 0, swim = 0, hold = null, joy = 0, pain = 0 }) {
    this.w += dt * (2 + go * 7); this.lie = damp(this.lie, lie, 9, dt); this.face = damp(this.face, way, 8, dt); this.up = damp(this.up, up, 8, dt); const s = Math.sin(this.w), c = Math.cos(this.w), k = go * (1 - this.lie), t = this.w, L = this.lie, side = this.face * k; this.o.rotation.set(0, this.face * .62, -L * 1.35 - swim * this.face * .5 * k);
    // 侧着走：迈腿画在屏幕这一面，膝盖往前弯；躺着时一条腿蜷着
    [s, -s].forEach((q, i) => { const cq = i ? -c : c, l = this.leg[i].rotation, n = this.shin[i].rotation; l.x = 0; l.z = side * q * .52 + L * (i ? .10 : -.16); n.z = -side * Math.max(0, cq) * .95 - L * (i ? .10 : .0); n.x = 0; });
    this.arm.forEach((a, i) => { const g = i ? 1 : -1, q = i ? s : -s, wave = joy * (i === this.hand ? 1 : .15); a.rotation.x = 0; a.rotation.z = lerp(g * .14 + side * q * .42, g * (2.45 + .22 * Math.sin(t * 5 + i)), Math.max(this.up, wave)) + swim * g * (.9 + .5 * s); this.fore[i].rotation.x = 0; this.fore[i].rotation.z = lerp(side * .55 + g * .06, g * (.45 + .30 * Math.sin(t * 5 + i + 1)), Math.max(this.up, wave)) - g * L * .25; this.grab[i] = damp(this.grab[i], hold && hold[i] ? 1 : 0, 11, dt); if (hold && hold[i]) (this.at ||= [])[i] = hold[i]; });
    this.body.position.y = HIP + Math.abs(c) * .014 * k; this.body.rotation.z = -side * .07; this.head.rotation.z = Math.sin(t * .8) * .06 + side * .05; if (this.at) for (const i of [0, 1]) if (this.grab[i] > .02 && this.at[i]) this.reach(i, this.at[i], this.grab[i]);
    this.blink -= dt; if (this.blink < 0) this.blink = rnd(1.8, 4); this.eyes.scale.y = pain ? .45 : this.blink < .12 ? .12 : 1; this.lips.scale.y = joy ? -.8 : pain ? .7 : .22; this.lips.position.set(0, joy ? -.040 : pain ? -.062 : -.054, .078); this.brow.position.y = pain ? -.006 : this.up > .3 ? .006 : 0;
    const n = clamp(G.near || 0) * (G.cur ? 1 : 0); this.thin = damp(this.thin ?? 0, Math.max(n, this.big || 0), 7, dt); this.rim.uniforms.w.value = lerp(.017, .0042, this.thin); // 推近以后亮边收细
  }
}

export class Walker {
  constructor(i, k, root) { Object.assign(this, { i, k, from: k, to: -1, link: -1, t: 0, state: 'wait', stun: 0, wet: 0, rest: .4, safe: false, waits: false, seat: i ? .20 : -.20, way: 1, next: null, crossed: 0, tight: 9, pace: 1 }); // pace 腿伤了走得慢几成
    this.fig = new Figure(i ? 0xffd21a : 0xf4f2e8); root.add(this.fig.o); this.fig.o.position.copy(this.home(k)); }
  home(k) { return k === CREW ? P(k, -.55 + this.i * .62, -.78, .62) : P(k, this.seat, FLOOR, Z); }
  get going() { return this.to >= 0; } get mid() { return this.going && this.t >= HELD && this.t < .72; } // 正在门洞里
  // 往载人球走，水过了黄线的舱绕开；哪条都不通，就在最近的门口等
  route(jam) {
    const s = G.sim, D = [9e9, 9e9, 9e9, 9e9, 0], E = []; L.links.forEach(([a, b], i) => { if (!jam.has(i)) E.push([a, b, i], [b, a, i]); }); for (let n = 0; n < 5; n++) for (const [a, b] of E) { const w = 1 + s.lv[b] + (s.lv[b] > SILL ? 20 : 0); if (D[b] + w < D[a]) D[a] = D[b] + w; }
    let o = null, c = 9e8; for (const [a, b, i] of E) if (a === this.k) { const w = D[b] + 1 + s.lv[b] + (s.lv[b] > SILL ? 20 : 0); if (w < c) { c = w; o = { b, i }; } } return o && { to: o.b, link: o.i, ok: s.lv[o.b] <= SILL };
  }
  // jam 走不通的通道；返回这一步出了什么事：'in' 进了下一个舱，'safe' 到了，'lost' 没撑住
  step(gd, jam, hold) {
    const s = G.sim; if (this.safe || this.state === 'lost') return ''; let ev = ''; this.next = this.going ? { to: this.to, link: this.link, ok: true } : this.route(jam);
    if (this.stun > 0) this.stun -= gd; const stuck = this.stun > 0 || this.state === 'pin', lv = s.lv[this.k], v = lv < .3 ? 1 : lerp(1, .76, clamp((lv - .3) / .3));
    if (this.going) {
      if (s.shut && this.t < HELD) { this.t -= gd * 1.2; if (this.t <= 0) { this.to = -1; this.t = 0; this.rest = .3; } } else { this.t += gd / CROSS / this.pace * v; if (this.t >= .5 && this.k !== this.to) { this.k = this.to; this.crossed++; } if (this.t >= 1) { this.from = this.k; this.to = -1; this.t = 0; this.rest = .25; ev = this.k === CREW ? 'safe' : 'in'; if (ev === 'safe') this.safe = true; } }
    } else if (!stuck && !this.waits && !s.shut && (this.rest -= gd) <= 0 && this.next && this.next.ok) { this.from = this.k; this.to = this.next.to; this.link = this.next.link; this.t = 0; }
    const deep = !this.safe && s.lv[this.k] > LINE; this.wet = deep ? this.wet + gd * (this.going ? .5 : 1) : Math.max(0, this.wet - gd * 2); this.tight = Math.min(this.tight, hold - this.wet); if (this.wet >= hold) { this.state = 'lost'; ev = 'lost'; } return ev;
  }
  path() { const d = DOOR[this.link], f = L.links[this.link][0] === this.from, a = P(this.from, ...d[f ? 0 : 1], OUT), b = P(this.to, ...d[f ? 1 : 0], OUT); return [this.home(this.from), a, b, this.home(this.to)]; }
  draw(dt) {
    const f = this.fig, o = f.o, p = o.position, lv = G.sim.lv[this.k]; o.visible = this.state !== 'out'; let go = 0, way = 0, up = 0;
    if (this.going) { const [a, b, c, d] = this.path(), t = this.t, q = t < .32 ? a.clone().lerp(b, t / .32) : t < .68 ? b.clone().lerp(c, (t - .32) / .36) : c.clone().lerp(d, (t - .68) / .32); way = Math.sign(q.x - p.x) || this.way; if (Math.abs(d.x - a.x) < .6) way *= .2; p.copy(q); go = 1; this.way = way; }
    else { p.lerp(this.home(this.k).add(V(-.62 * f.lie, .06 * f.lie, 0)), 1 - Math.exp(-9 * dt)); /* 躺着往左挪，整个人留在窗里 */ if (this.safe) { way = 0; up = 0; } else if (this.waits && this.stun <= 0) { way = -1; up = .5; } else if (this.stun <= 0 && this.state !== 'pin') { up = G.sim.shut || this.next && !this.next.ok ? .6 : 0; const n = this.next; way = n ? Math.sign(DOOR[n.link][L.links[n.link][0] === this.k ? 0 : 1][0]) * .5 : 0; } }
    f.pose(dt, { go, way, up: this.state === 'pin' ? .8 : up, lie: this.state === 'pin' ? .92 : this.stun > .25 ? 1 : 0, swim: go && lv > .5 ? 1 : 0, hold: go && f.lie < .3 ? this.hands(p, way) : null, joy: this.safe && this.joy ? 1 : 0, pain: this.state === 'pin' || this.stun > 0 || this.wet > 0 }); const w = this.wet > 0 ? .5 + .5 * Math.sin(G.now * 14) : 0, q = lerp(1, .5, f.thin * (1 - w)); f.rim.uniforms.c.value.setRGB(2.2 * q, lerp(1.9, .25, w) * q, lerp(1.1, .1, w) * q);
    if (!this.safe && lv > LINE - .06 && Math.random() < dt * 14) G.fx.bubbles(this.top(), 2, .6);
  }
  // 过门时手扶哪：横着走扶两边的窗框，过去一只手接一只手；上下爬抓梯子
  hands(p, way) {
    const l = L.links[this.link], a = COMPS[this.from], b = COMPS[this.to], H = [null, null]; if (l[2] === 'v') { for (const i of [0, 1]) H[i] = V(p.x + (i ? .10 : -.10), Math.round((p.y + .86 - i * .17) / .34) * .34 + i * .17, 0); return H; }
    const d = Math.sign(b.c[0] - a.c[0]), Y = p.y + .60; for (const [c, g] of [[a, d], [b, -d]]) { const r = c.ri + .10, y = clamp(Y, c.c[1] - r * .8, c.c[1] + r * .8), x = c.c[0] + g * Math.sqrt(r * r - (y - c.c[1]) ** 2), q = (x - p.x) * d; if (q > .40 || q < -.34) continue; const lead = d > 0 ? 1 : 0, i = q > -.02 ? lead : 1 - lead; if (!H[i]) H[i] = V(x, y, 0); } return H;
  }
  top() { const o = this.fig.o; return this.fig.lie > .5 ? o.position.clone().add(V(.55, .30, 0)) : o.position.clone().add(V(0, TALL, 0)); }
  gate() { const n = this.next; if (!n) return null; const d = DOOR[n.link], f = L.links[n.link][0] === this.k; return [P(this.k, ...d[f ? 0 : 1], Z), P(n.to, ...d[f ? 1 : 0], Z)]; } // 要过的那道门，两边的门口
}
