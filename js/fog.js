// 挡视线的：汽、油雾、二氧化碳、烟、积水。从坏处慢慢漫开，盖住坏处；拿气压枪往回一拉，整片吸走；来由没了自己散。
// 不认识任何机器：什么颜色、多浓、从哪冒、什么时候长都由机器给。先照 js/chain.js 接好 wire。
//
//   const fog = new Fog(scene, { face: 看全机时朝向镜头的方向, … });      一台机器有两种就建两个
//   开局    fog.clear()
//   每步    fog.step(dt, 该不该长, 哪几处会被盖住)       不该长的时候自己散；续命针停住的五秒 dt 给 0
//           fog.pull(真实的 dt, 可以拉吗)                往回拉的手势：手里是气压枪、没咬着东西、没在用探针时给真。拉到底整片没了，几秒里不再长
//           if (G.held && 手里是气压枪) fog.wipe(x, y, dt)   正吸着的那处，雾也跟着散
//   每帧    if (fog.air && 正在修) fog.gun(dt, tools, parts); else 照常画手里的工具      画之前 fog.draw()
//   点坏处  hud 的 find 里 fog.ready() 是真就先返回 null，等抬手：拉就是吸，点才是点。所以 at(x, y) 里要补一次：fog.ready() 时自己找一遍，找到了 hud.hit(t)
//   问      fog.of(f) 这处被盖住几成，0 到 1；超过 .6 就别画圈了     fog.any 有没有     fog.air 正在拉（k 拉了几成），没拉是 null
//   提醒    if (fog.thick(最该先修的那处)) 小机器人说一句;     刚盖住的那一下返回真，气压枪跟着闪
//   画      draw 里 fog.mark(p, 看得见的几处)      hud.frame 的 fog: fog.look(看得见的几处)，界面不用，自动测试看它
//
// 可以改的（括号里是不写时的数，V8 的蒸汽就是这一套）：
//   col [.40,.43,.44] 颜色   thick .52 一张最浓盖住几成   lump 1.5 明暗起伏多大，水面写小   flow [.05,-.11] 花纹往哪流：第二个数负的往上，烟往上，重的气往下
//   size 1 一片多大（机器的一个单位比 V8 小就写小）   wide 1.25 tall .8 往横里、竖里摊多开，积水 tall 写 .2   up .14 整体抬高多少
//   grow .42 每秒浓几成   late .4 坏了多久开始长   gap .75 一张比一张晚几秒   fade .45 来由没了以后每秒散几成   dry 6 吸掉以后几秒才再长
//   face 朝向：一个方向，或者 f => 方向   from f => 从哪冒，不写就是 f.hole()   depth () => 离镜头多远画，要在机器前面、工具后面   n 5 每处几张   max 30 一共最多几张
//   near .40 镜头推近以后缩到几成，只盖住中间那一块
import { THREE, V, TAU, clamp, lerp, damp, rnd } from './kit.js';
import { PU } from './gear.js';
import { host, axis, put, OIL } from './chain.js';

export class Fog {
  constructor(scene, o = {}) {
    Object.assign(this, { col: [.40, .43, .44], thickness: o.thick ?? .52, lump: 1.5, flow: [.05, -.11], size: 1, wide: 1.25, tall: .8, up: .14, grow: .42, late: .4, gap: .75, fade: .45, dry: 6, face: V(0, 0, 1), from: f => f.hole(), depth: () => host.G.cur ? Math.max(.3, (host.G.dist || 5) - .30) : 3.4, n: 5, max: 30, near: .40 }, o); delete this.thick;
    const M = this.max, g = this.g = new THREE.InstancedBufferGeometry(), at = (n, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(M * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.P = at('ip', 4); this.Q = at('iq', 3);
    this.u = { t: { value: 0 }, z: { value: 3 }, c: { value: new THREE.Vector4(...this.col, this.lump) }, w: { value: new THREE.Vector2(...this.flow) } }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec4 ip;attribute vec3 iq;uniform float z;varying vec2 u;varying vec3 k;void main(){u=position.xy;k=iq;vec4 p=viewMatrix*vec4(ip.xyz,1.);p.xy+=position.xy*ip.w;gl_Position=projectionMatrix*p;vec4 q=projectionMatrix*vec4(0.,0.,-z,1.);gl_Position.z=q.z/q.w*gl_Position.w;}', // 远近一律当成 z：只有手里的工具在它前面
      fragmentShader: 'varying vec2 u;varying vec3 k;uniform float t;uniform vec4 c;uniform vec2 w;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float r=length(u);if(r>1.)discard;vec2 p=u*1.25+k.y*17.+w*t;float a=n(p)*.65+n(p*2.1+3.)*.35,b=n(p*1.1+vec2(.25,.35))*.65+n(p*2.1+vec2(3.4,3.5))*.35;float s=smoothstep(1.,.18,r+(.5-a)*.55)*smoothstep(1.,.72,r);gl_FragColor=vec4(c.rgb*(.86+(a-b)*c.w+u.y*.14),s*k.x);}' });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; scene.add(this.m); this.clear();
  }
  clear() { this.L = new Map(); this.g.instanceCount = 0; this.any = this.big = false; this.air = null; this.warn = false; this.pulled = 0; }
  // 一处坏的几张：第一张盖住坏处，其余往四周长
  make(f) { const N = this.n, z = this.size, n = (typeof this.face === 'function' ? this.face(f) : this.face).clone().normalize(), R = V(0, 1, 0).cross(n).normalize(), a0 = rnd(TAU); return { t: 0, R, U: n.clone().cross(R), S: Array.from({ length: N }, (_, i) => { const a = a0 + i / (N - 1) * TAU, d = i ? rnd(.52, .74) : 0; return { x: Math.cos(a) * d * this.wide * z, y: (Math.sin(a) * d * this.tall + (i ? this.up : Math.min(.04, this.up))) * z, r: (i ? rnd(.80, 1.02) : .88) * z, a: 0, dry: 0, sd: rnd(), px: 0, py: 0 }; }) }; }
  step(dt, hot, F) {
    this.u.t.value = host.G.now % 600; this.any = this.big = false; if (hot) for (const f of F) if (!this.L.has(f)) this.L.set(f, this.make(f));
    for (const [f, c] of this.L) { const live = hot && F.includes(f); if (live) c.t += dt; let n = 0; c.S.forEach((s, i) => { s.dry = Math.max(0, s.dry - dt); if (live && dt && !s.dry && c.t > this.late + i * this.gap) s.a = Math.min(1, s.a + dt * this.grow); else s.a = Math.max(0, s.a - dt * (live ? 1.2 : this.fade)); s.px = damp(s.px, 0, 1.2, dt); s.py = damp(s.py, 0, 1.2, dt); n += s.a; }); if (n > .05) this.any = true; if(n>.35) this.big=true; if (!live && n <= 0) this.L.delete(f); }
  }
  // 每张现在画在哪、多大。推近以后只留手上这处的
  each(fn) { const G = host.G, q = G.near || 0, z = lerp(1, this.near, q); for (const [f, c] of this.L) { const o = f.done ? c.o : c.o = this.from(f); if (!o) continue; const w = !G.cur || G.cur === f ? 1 : 1 - q; for (const s of c.S) if (s.a > .01) fn(s, V().copy(o).addScaledVector(c.R, (s.x + s.px) * z).addScaledVector(c.U, (s.y + s.py) * z), s.r * (.72 + .28 * s.a) * z, s.a * w, f); } }
  draw() { let i = 0; this.each((s, p, r, a) => { if (i >= this.max || a < .01) return; this.P.array.set([p.x, p.y, p.z, r], i * 4); this.Q.array.set([a * this.thickness, s.sd, 0], i * 3); i++; }); this.g.instanceCount = i; this.m.visible = i > 0; this.P.needsUpdate = this.Q.needsUpdate = true; this.u.z.value = this.depth(); }
  // 屏幕上这一点有多浓，0 到 1；of(f) 是坏处那一点
  at(x, y) { if (!this.any) return 0; let k = 1; this.each((s, p, r, a) => { const q = host.G.scr(p), d = Math.hypot(q.x - x, q.y - y) / (r * q.k); if (d < 1) k *= 1 - a * .62 * clamp((1 - d) * 1.9); }); return 1 - k; }
  of(f) { if (!this.L.has(f)) return 0; const s = host.G.scr(f.a()); return this.at(s.x, s.y); }
  // 往回拉了 d，一共拉到 k：所有的一起变薄，往坏处中间缩。gone 是拉到底
  suck(d, k) { if (d <= 0) return; const q = d / Math.max(.02, 1 - k + d); for (const [, c] of this.L) for (const s of c.S) { s.a *= 1 - q; s.px = lerp(s.px, -s.x * .7, d * 1.6); s.py = lerp(s.py, -s.y * .7, d * 1.6); } }
  gone() { for (const [, c] of this.L) for (const s of c.S) { s.a = 0; s.dry = this.dry; s.px = s.py = 0; } }
  // 在 x y 吸：碰着的几张马上变薄，顺着手的方向飘开
  wipe(x, y, dt, dx = 0, dy = 0) { let n = 0; this.each((s, p, r) => { const q = host.G.scr(p), l = r * q.k * .62 + 24, d = Math.hypot(q.x - x, q.y - y); if (d > l) return; s.a = Math.max(0, s.a - dt * 8 * (1.25 - d / l)); s.dry = this.dry; s.px += dx / q.k * .35; s.py -= dy / q.k * .35; n++; }); return n; }

  // ---- 往回一拉，整片吸走：在哪拉都行，走一百二十像素，最快三分之一秒 ----
  ready() { return host.G.hud.tool === PU && !host.grip.t && (this.big || !!this.air && !this.air.end); } // 开始一拉后认到行程末端；不因雾已变薄而中断
  pull(dt, ok = true) {
    const { G, A, grip } = host, h = G.hud, p = h.p; let b = this.air;
    if (ok && this.ready() && grip.touch && !p.done && !(b && b.end)) { if (!b) b = { x0: p.x, y0: p.y, k: 0, w: 0 }; const a = axis(), w = clamp(((p.x - b.x0) * a.x + (p.y - b.y0) * a.y) / 120), k0 = b.k; b.w = Math.max(b.w, w); b.k = Math.min(b.w, b.k + dt * 3); if (b.k > 0) h.idle = 0;
      if(!G.hard && !b.nudged && w<=0 && (p.x-b.x0)*a.x+(p.y-b.y0)*a.y < -43) {
        b.nudged=1; h.buzz(12); if(h.sayT<=0) h.say('反了。向右下拉。','alert');
      } this.air = b; if (Math.floor(b.k * 8) > Math.floor(k0 * 8)) { A.toolTick(7, b.k); h.buzz(6); } this.suck(b.k - k0, b.k); if (b.k >= 1) { b.end = .25; p.done = true; this.gone(); A.toolDone(7, 4); h.buzz([12, 22, 28]); this.pulled++; } }
    else if (b) { b.end = (b.end ?? 0) - dt; if (b.end <= 0) this.air = null; }
  }
  // 手里的气压枪：枪嘴在雾里，手指拉着后面的把手。parts 是 js/hand.js 的 Hand，px 画多大（模型一个单位几像素）
  gun(dt, tools, parts, D = Math.min(3, (host.G.dist || 5) * .55), px = 78) { const a = this.air, P = host.pump; tools.forEach((t, i) => t.visible = i === PU); parts.idle(dt, { on: true, tool: PU, stroke: a.k, oil: OIL.air, held: a.k > 0 && a.k < 1 }); put(tools[PU], a.x0 - Math.cos(P) * 168, a.y0 - Math.sin(P) * 168, D, -P, .3, px); }
  // 刚把 f 盖住的那一下返回真，气压枪闪一下。严苛不提醒
  thick(f) { const k = f && !host.grip.t ? this.of(f) : 0; if (k < .3) this.warn = false; else if (k > .55 && !this.warn && !host.G.hard) { this.warn = true; host.G.hud.flash(PU, 'ask'); return true; } return false; }
  mark(p, L) { if (!this.ready() || this.air) return; const G = host.G, q = L.map(x => [this.of(x), G.scr(x.a())]).sort((a, b) => b[0] - a[0])[0]; if (q && q[0] > .5) p.arrow(q[1].x, q[1].y, 4, host.pump); } // 拿起气压枪以后，最浓的那处上面一个箭头：往这边拉
  look(L) { return this.any && L.length ? { tool: PU, way: host.pump, at: L.map(x => ({ v: this.of(x), ...host.G.scr(x.a()) })) } : null; }
}
