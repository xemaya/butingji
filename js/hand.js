// 咬在零件上的工具：怎么转、夹、压、敲，和焊缝、油滴这些留下的痕迹。
// 不认识任何机器，只吃一份状态。画在哪、多大、朝哪边由机器给（at），点没点中、拧了多少、焊没焊上，都由机器自己算
//
//   const hand = new Hand({ tools, table: TOOLS, cam, on });     每帧 hand.step(dt, 状态)
//   tools   模型，顺序和工具栏一样。工作点在原点，手柄朝 +x
//   table   工具表，每件写明用哪种手势（by），见 js/grip.js。不给就按排第几算：画圈、拖、描线、按住到完、按到刻度线、踩点敲
//
// 动作跟着手势走，不看是第几件。模型里会动的部件放在 userData.mv，有哪个就动哪个，都没有也能用：
//   画圈        h  棘轮芯子，往回空摆时一格一格打滑
//   拖          a b  两片钳口，夹住时合拢
//   描线        glow  喷嘴的颜色，干着活慢慢烧红；有它才带火苗，胶枪、绑带不要给
//   按住到完    n 表针，压力往下掉    t 扳机
//   按到刻度线  t  压杆，一下一下地压；有它才带油滴
//   踩点敲      整件抬起、落下、弹回，不用部件
//
// 新六件（js/gear.js）的部件：led sock f body mid inn hose arc pist oil，见那边的说明。idle 多认几样：spin 套筒转了多少，stroke 活塞在哪（0 推到底，1 拉满），oil 里面的颜色，heat 是真就出橙火，不给就是蓝火，bad 灯变红
//
// 有两样看模型，不看手势：
//   hot + tip   会烧的（热割枪）。拿着就有一小朵引火；weld、spray、held 有一个是真就算在干活，切和烧热都一样：火变长，hot 慢慢烧红，t 压下去。不喷冷气
//   只有 tip    会吹的（冷风枪）。按住喷的时候，冷气从 tip 出来
//
// 工具的位置自己摆的机器，不用 step，每帧只调 hand.idle(dt, { on 拿着没有, tool, weld, spray, held, pull, w })，会动的部分照样动；要自己加粒子，用 hand.muzzle(第几件) 问口子在哪
import { THREE, V, TAU, clamp, lerp, damp, rnd } from './kit.js';
import { ways } from './grip.js';
const WR = 0, PL = 1, WD = 2, CO = 3, OI = 4, HM = 5, FI = 6, PM = 7; // 手势编号，见 ways()。6 是会烧的，描线、按住都用它
const wrap = a => a - TAU * Math.round(a / TAU), ss = k => (k = clamp(k), k * k * (3 - 2 * k));

export class Hand {
  // on.drop / on.spray / on.strike 是可选的回调，参数是工具头的位置；on.spray(p, dt, d) 在有喇叭口的工具上给的是口子的位置，d 是往哪边喷
  constructor({ tools, table, cam, on = {} }) {
    Object.assign(this, { tools, by: ways(table || tools.map(() => ({}))).map((k, i) => (tools[i].userData.mv || {}).hot ? FI : k), cam, on, bh: 0, bl: 0, a: .42, rel: 0, jaw: .24, ht: 0, pr: 1, trg: 0, oc: 0, r: .6, rv: 0, ring: 9, sw: 0, t: 0, tool: -1, lp: -1, la: 0, p0: 0, dir: 1, tn: 0 }); this.tip = V(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    this.fl = []; this.dp = []; this.fi = []; this.co = []; this.ar = []; this.ext = 0; this.bz = 0; this.bd = 0; this.stk = .5; this.sp = 0; this.pt = 9; tools.forEach((t, i) => { const m = t.userData.mv || {}; if (this.by[i] === WD && m.glow) t.add(this.fl[i] = flame()); if (this.by[i] === OI && m.t) { const d = this.dp[i] = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), oilM()); d.visible = false; t.add(d); } if (m.tip) m.tip.add(m.hot ? this.fi[i] = burner() : this.co[i] = breath()); if (m.arc) m.tip.add(this.ar[i] = arc()); });
  }
  // s：tool 哪一件；at 画在哪 { v 位置, s 大小, a 手柄朝向, tilt 翘起多少, tx 再绕手柄滚多少，可以不给 }，没有就收起来；snap 画圈的咬着，a 就是手柄的角度；p 拧了多少；pull 夹着东西；w 钳口张多大；weld 在描线；spray 按着喷；held 在压油壶；beat 0–1 离该敲的点有多近；swing 落锤
  step(dt, s) {
    const T = this.tools, on = !!s.at; s = { ...s, on }; this.idle(dt, s); for (let i = 0; i < T.length; i++) T[i].visible = on && i === s.tool; if (!on) { this.tool = -1; this.lp = -1; return; }
    const t = T[s.tool], way = this.by[s.tool], q = s.at, first = this.tool !== s.tool; if (first) { this.r = .6; this.rv = 0; this.a = q.a; this.lp = -1; } this.tool = s.tool;
    if (s.snap && !(t.userData.mv || {}).sock) { this.ratchet(q.a, s); this.a = q.a; } else { const back = this.tn > 0 ? .5 * this.dir : 0; this.tn -= dt; this.a = first ? q.a : damp(this.a, wrap(q.a - back - this.a) + this.a, 15, dt); this.lp = -1; }
    let ang = this.a, r = 0; if (way === HM) { r = this.r; ang += Math.sin(this.ring * 120) * .035 * Math.exp(-this.ring * 14); }
    const k = q.s; t.position.copy(q.v); if (s.pull || s.spray) t.position.add(V(rnd(-.004, .004), rnd(-.004, .004), 0)); this.tip.copy(t.position); t.quaternion.copy(this.cam.quaternion).multiply(this.q.setFromEuler(this.e.set(0, 0, ang)));
    if (r) t.position.add(V(1.75 * (1 - Math.cos(r)) - .41 * Math.sin(r), 0, 1.75 * Math.sin(r) + .41 * (1 - Math.cos(r))).multiplyScalar(k).applyQuaternion(t.quaternion)); // 锤子绕着手腕抬，不是绕着锤头转
    t.quaternion.multiply(this.q.setFromEuler(this.e.set(q.tx || 0, r - (q.tilt || 0), 0))); t.scale.setScalar(k);
    if (way === CO && s.spray && this.on.spray) { const z = this.muzzle(s.tool); z ? this.on.spray(z.p, dt, z.d) : this.on.spray(this.tip, dt); } if (way === OI && this.shot) { this.shot = 0; this.on.drop && this.on.drop(this.tip); }
  }
  // 第 i 件的火口、喇叭口现在在哪（p），往哪边喷（d），都是世界坐标。没有口子的给 null
  muzzle(i) { const o = (this.tools[i].userData.mv || {}).tip; if (!o) return null; o.updateWorldMatrix(true, false); return { p: V().setFromMatrixPosition(o.matrixWorld), d: V(1, 0, 0).transformDirection(o.matrixWorld) }; }
  // 新六件自己的动作：灯、套筒、爪子、活塞
  gear(dt, s, now) {
    const T = this.tools[s.tool], cur = s.on && T ? T.userData.mv || {} : null, busy = s.on && (s.pull || s.weld || s.spray || s.held) ? 1 : 0; this.bz = damp(this.bz, busy, 12, dt); this.bd = damp(this.bd, s.bad ? 1 : 0, 16, dt); if (this.last !== (s.on ? s.tool : -1)) { this.last = s.on ? s.tool : -1; this.pt = 0; } this.pt += dt;
    if (cur && cur.led) { const k = (.62 + .20 * Math.sin(this.t * 3.2)) * (1 - this.bz) + 1.5 * this.bz, r = this.bd; cur.led.setRGB(lerp(.07 * k, 1.5, r), lerp(.78 * k, .16, r), lerp(1.0 * k, .04, r)); } // 等着的时候慢慢呼吸，干活时亮，做错了变红
    if (s.spin != null) { const d = s.spin - this.sp; this.sp = s.spin; this.sv = damp(this.sv || 0, clamp(Math.abs(d) / Math.max(dt, .001) * .2), 10, dt); } else this.sv = damp(this.sv || 0, 0, 10, dt);
    this.tools.forEach((t, i) => { const m = t.userData.mv; if (!m) return; const me = s.on && s.tool === i;
      if (m.sock) { m.sock.rotation.x = -this.sp; m.sock.position.x = me ? .018 * this.sv * Math.sin(this.t * 95) : 0; } // 转着的时候一顿一顿地冲
      if (m.f) { this.ext = damp(this.ext, me ? s.pull ? .22 : ss(this.pt / .22) : 0, me && !s.pull ? 26 : 9, dt); const e = this.ext * .62; m.body.position.x = e; m.mid.position.x = e * .5; m.hose.position.x = .60; m.hose.scale.x = 1 + e * .72; m.hose.position.x = (1 - m.hose.scale.x) * .62; const o = me && s.pull ? (s.w || .06) * .9 - .10 : .26; this.fo = damp(this.fo ?? .26, o, s.pull ? 30 : 14, dt); m.f.forEach(q => q.quaternion.setFromAxisAngle(q.userData.ax, this.fo)); }
      if (m.pist) { this.stk = damp(this.stk, me && s.stroke != null ? s.stroke : this.stk, 40, dt); const x = lerp(-.38, .34, this.stk); m.pist.position.x = x; m.oil.scale.x = Math.max(.02, (.4973 + x) / .4973); if (s.oil && me) m.oil.material.u.uTint.value.lerp(s.oil, 1 - Math.exp(-dt * 8)); } });
  }
  // 棘轮：往使劲的方向走，芯子咬着螺栓一起转；往回走，只有手柄空摆，芯子一格一格地打滑
  ratchet(a, s) { if (this.lp >= 0) { const d = wrap(a - this.la); if (s.p > this.lp + 1e-6) this.dir = Math.sign(d) || this.dir; else if (Math.abs(d) > 1e-4) this.rel -= d; } else this.rel = 0; this.lp = s.p; this.la = a; this.tn = .22; }
  // 每件工具自己会动的部分。手里没拿着也继续走，喷嘴慢慢凉、表针慢慢回
  idle(dt, s) {
    this.t += dt; const now = s.on ? this.by[s.tool] : -1, each = (k, f) => this.by.forEach((w, i) => { if (w === k) f(this.tools[i].userData.mv || {}, i); }); each(WR, m => { if (m.h) m.h.rotation.z = Math.round(this.rel / (TAU / 48)) * (TAU / 48); });
    this.jaw = damp(this.jaw, now === PL && s.pull ? s.w || .06 : .24, s.pull ? 30 : 16, dt); each(PL, m => { if (m.a) { m.a.rotation.z = -this.jaw; m.b.rotation.z = this.jaw; } });
    const w = s.weld && now !== FI ? 1 : 0; this.ht = clamp(this.ht + (w ? dt / 1.1 : -dt / 3.6)); each(WD, (m, i) => { if (m.glow) { const h = this.ht; m.glow.setRGB(3.4 * h * h, 1.15 * h * h * h, .22 * h ** 5); } if (this.fl[i]) { const u = this.fl[i].material.uniforms; u.t.value = this.t % 60; u.on.value = damp(u.on.value, w ? 1 : .42, 14, dt); u.len.value = damp(u.len.value, w ? .15 : .13, 12, dt); } });
    const sp = now === CO && s.spray ? 1 : 0; this.pr = clamp(this.pr + (sp ? -dt * .13 : dt * .18), .10, 1); this.trg = damp(this.trg, sp, 22, dt); each(CO, (m, i) => { if (m.n) m.n.rotation.z = lerp(1.92, -1.92, this.pr) + (sp ? rnd(-.05, .05) : 0); if (m.t) m.t.userData.push ? m.t.position.x = 1.3898 + this.trg * .05 : m.t.rotation.z = this.trg * .15; const c = this.co[i]; if (c) { c.visible = this.trg > .02; c.material.uniforms.t.value = this.t % 60; c.material.uniforms.on.value = this.trg; } });
    // 热割枪：引火一直点着，干活时火变长、割嘴烧红、压杆压下去；松开火马上缩回去，割嘴慢慢凉
    const b = now === FI && (s.weld || s.spray || s.held) ? 1 : 0; this.bh = clamp(this.bh + (b ? dt / 1.6 : -dt / 4)); this.bl = damp(this.bl, b, b ? 13 : 9, dt); each(FI, (m, i) => { const h = this.bh; const c = m.arc && !s.heat ? .28 : 1; m.hot.setRGB(2.3 * h * h * c, .46 * h * h * h * c, .05 * h ** 5 * c); if (m.t) m.t.rotation.z = -.085 * this.bl; if (this.fi[i]) { const u = this.fi[i].material.uniforms, a = this.ar[i]; u.t.value = this.t % 60; u.w.value = this.bl; if (a) { const h = s.on && s.tool === i && s.heat; this.fi[i].visible = !b || !!h; a.visible = !!b && !h; a.material.uniforms.t.value = this.t % 60; a.material.uniforms.on.value = this.bl; } } });
    this.gear(dt, s, now);
    if (now === OI && s.held) { const o = this.oc; this.oc += dt / .40; if (Math.floor(this.oc + .5) > Math.floor(o + .5)) this.shot = 1; } else this.oc = this.oc % 1 > .04 ? this.oc + dt / .4 : 0; each(OI, (m, i) => { if (!m.t) return; const h = this.oc % 1, d = this.dp[i], q = h < .5 ? h * 2 : 0; m.t.rotation.z = -.17 * Math.sin(Math.PI * ss(h)); d.visible = q > .05; d.scale.set(q, q * (1 + q * .5), q); d.position.set(0, -.022 * q, 0); });
    // 锤子：等点的时候慢慢抬高蓄力，落下去弹回来
    this.ring += dt; const sw = s.swing || 0; if (sw > this.sw + .3 && now === HM) { this.r = 0; this.rv = 9; this.ring = 0; this.on.strike && this.on.strike(this.tip); } else { const R = .34 + .46 * (s.beat || 0) ** 2, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.rv += ((R - this.r) * 170 - this.rv * 13) * h; this.r += this.rv * h; if (this.r < .02) { this.r = .02; this.rv = Math.abs(this.rv) * .35; } } } this.sw = sw;
  }
}

// 几层套在一起的壳，沿 +x：[第几层, [[走到哪 0–1, 半径]]]
function shells(S, m = 10) {
  const P = [], N = [], K = [], I = []; for (const [k, L] of S) { const b = P.length / 3; for (const [x, r] of L) for (let i = 0; i <= m; i++) { const a = i / m * TAU; P.push(x, Math.cos(a) * r, Math.sin(a) * r); N.push(.15, Math.cos(a), Math.sin(a)); K.push(k); } for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < m; i++) { const q = b + j * (m + 1) + i; I.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
}
// 焊枪的火苗：一层蓝的外焰，一根白的内芯
function flame() {
  const g = shells([[0, [[0, .030], [.12, .052], [.35, .050], [.7, .026], [1, 0]]], [1, [[0, .022], [.12, .024], [.34, .014], [.52, 0]]]]);
  const f = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: .4 }, len: { value: .13 } }, vertexShader: 'attribute float k;varying float K,F,X;uniform float t,len;void main(){vec3 p=position;X=p.x;K=k;float w=(sin(t*47.+p.x*9.)+sin(t*31.-p.x*6.))*.5;p.yz*=1.+.14*w*p.x;p.x*=len*(1.+.08*w)*1.6;vec4 m=modelViewMatrix*vec4(p,1.);F=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float K,F,X;uniform float on;void main(){vec3 c=K<.5?vec3(.03,.34,.95)*pow(max(F,0.),1.5)*(1.-X)*(1.-X)*1.8:vec3(2.6,4.4,5.6)*max(F,0.)*smoothstep(.54,.26,X);gl_FragColor=vec4(c*on,1.);}' }));
  f.position.set(.074, .004, .012); f.rotation.set(0, -.16, Math.PI + .05, 'ZYX'); f.renderOrder = 7; f.frustumCulled = false; return f;
}
// 焊割枪的蓝火：切和焊都用它。细、直、发白，根上一圈蓝
function arc() {
  const g = shells([[0, [[0, .050], [.15, .066], [.45, .050], [.8, .020], [1, 0]]], [1, [[0, .026], [.3, .024], [.7, .010], [.86, 0]]]], 14);
  const f = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: 0 } }, vertexShader: 'attribute float k;varying float K,F,X;uniform float t,on;void main(){vec3 p=position;X=p.x;K=k;float w=(sin(t*61.+p.x*11.)+sin(t*37.-p.x*7.))*.5;p.yz*=1.+.12*w*p.x;p.x*=.27*(1.+.05*w)*mix(.35,1.,on);vec4 m=modelViewMatrix*vec4(p,1.);F=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float K,F,X;uniform float on;void main(){float e=smoothstep(0.,.7,F);vec3 c=K<.5?vec3(.08,.55,2.3)*e*(1.-X*X)*1.9:vec3(3.6,5.2,6.6)*e*smoothstep(.9,.5,X);gl_FragColor=vec4(c*on,1.);}' }));
  f.renderOrder = 7; f.frustumCulled = false; f.visible = false; return f;
}
// 热割枪的火：w 是 0 只有一小朵蓝的引火，是 1 就伸长，蓝芯外面裹一圈橙。挂在火口上，+x 往外；蓝芯的尖正好够到工作点
function burner() {
  const R = (r0, r1, h) => x => x < h ? lerp(r0, r1, ss(x / h)) : r1 * Math.cos((x - h) / (1 - h) * Math.PI / 2) ** 1.4, S = [[R(.026, .050, .30), .31], [R(.022, .025, .22), .165]], P = [], N = [], K = [], I = [], n = 18, m = 16; // 边上要淡出去，法线得顺着真的弧度，不能省
  S.forEach(([r, L], k) => { const b = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const x = j / n, a = i / m * TAU, d = (r(Math.min(1, x + .01)) - r(Math.max(0, x - .01))) / (.02 * L), q = Math.hypot(d, 1); P.push(x, Math.cos(a) * r(x), Math.sin(a) * r(x)); N.push(-d / q, Math.cos(a) / q, Math.sin(a) / q); K.push(k); if (j < n && i < m) { const c = b + j * (m + 1) + i; I.push(c, c + m + 1, c + 1, c + 1, c + m + 1, c + m + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const f = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, w: { value: 0 } },
    vertexShader: 'attribute float k;varying float K,F,X,A;uniform float t,w;void main(){vec3 p=position;X=p.x;K=k;A=p.y*60.;float f=(sin(t*47.+p.x*9.)+sin(t*31.-p.x*6.))*.5;p.yz*=mix(.46,1.,w)*(1.+.14*f*p.x);p.yz+=vec2(sin(t*23.-p.x*5.),cos(t*19.-p.x*4.))*.011*p.x*p.x*w;p.x*=(k<.5?mix(.075,.31,w):mix(.055,.165,w))*(1.+.07*f);vec4 m=modelViewMatrix*vec4(p,1.);F=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying float K,F,X,A;uniform float t,w;void main(){float x=clamp(X,0.,1.),e=smoothstep(0.,.42,F),s=.86+.14*sin(x*21.-t*41.+A)*sin(x*9.-t*17.-A*.6);vec3 c;if(K<.5){vec3 o=mix(vec3(2.5,.80,.10),vec3(1.7,.30,.03),x);float r=mix(1.,.30,smoothstep(.25,.95,F)*smoothstep(1.,.45,x));c=mix(vec3(.05,.24,1.05)*mix(1.,.5,w),o*r,smoothstep(.03,.26,x)*w)*e*(1.-smoothstep(.45,1.,x))*s*mix(.8,1.,w);}else c=mix(vec3(.9,2.3,5.2),vec3(.06,.42,3.2),smoothstep(.05,.75,x))*e*(1.-smoothstep(.5,1.,x))*mix(.8,1.,w);gl_FragColor=vec4(c,1.);}' }));
  f.renderOrder = 7; f.frustumCulled = false; return f;
}
// 冷风枪吹出来的冷气：两层发白的雾，一丝一丝往外跑，出口最密，散到零件上就没了
function breath() {
  const f = new THREE.Mesh(shells([[0, [[0, .165], [.25, .180], [.6, .215], [1, .27]]], [1, [[0, .085], [.4, .105], [1, .165]]]], 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, on: { value: 0 } },
    vertexShader: 'varying float F,X;varying vec3 Q;uniform float on;void main(){vec3 p=position;X=p.x;Q=vec3(normalize(p.yz+1e-5)*2.4,length(p.yz)*9.);p.x=p.x*.52*mix(.4,1.,on)-.03;vec4 m=modelViewMatrix*vec4(p,1.);F=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying float F,X;varying vec3 Q;uniform float t,on;float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float x=clamp(X,0.,1.);vec3 q=vec3(Q.x*.8,Q.y*.8+Q.z*.5,x*3.4-t*7.);float v=n(q+40.)*.62+n(q*2.3+9.)*.38,a=smoothstep(.22,.80,v)*smoothstep(0.,.6,F)*smoothstep(0.,.10,x)*(1.-x)*on*.72;gl_FragColor=vec4(vec3(.66,.84,.95)*a,a*.8);}' }));
  f.renderOrder = 7; f.frustumCulled = false; f.visible = false; return f;
}
let om; const oilM = () => om || (om = new THREE.MeshStandardMaterial({ color: 0x2a1405, roughness: .07, metalness: 0, envMapIntensity: 1.5 }));

// 油滴挂在壁上：先停住，再慢慢往下淌，越淌越小。跟着自己贴的那个零件走
export class Drops {
  constructor(scene, n = 40) { this.L = []; this.n = n; const m = this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), oilM(), n); m.frustumCulled = false; m.visible = false; m.userData.keep = 1; scene.add(m); this.o = new THREE.Object3D(); }
  add(on, p, s = .028) { if (this.L.length >= this.n) this.L.shift(); this.L.push({ on, p: on.worldToLocal(p.clone()), s, t: 0, w: rnd(.15, .6), v: rnd(.10, .26), life: rnd(2.2, 4) }); }
  step(dt) { const L = this.L, o = this.o, w = V(); for (let i = L.length; i--;) { const d = L[i]; d.t += dt; if (d.t > d.life || !d.on.parent) L.splice(i, 1); } this.m.visible = L.length > 0; this.m.count = L.length; L.forEach((d, i) => { const g = d.t > d.w ? d.v * (.55 + .45 * Math.sin(d.t * 5 + d.w * 20)) : 0; w.copy(d.p); d.on.localToWorld(w); w.y -= g * dt; o.position.copy(w); d.on.worldToLocal(w); d.p.copy(w); const k = d.s * Math.min(1, d.t * 14) * (1 - .75 * (d.t / d.life) ** 2); o.scale.set(k * .8, k * (1 + g * 3.2), k * .55); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
  clear() { this.L.length = 0; this.m.visible = false; }
}

// 焊缝：刚落下的焊点白亮，几秒里从黄到暗红，凉透了留一层回火色。一道缝一次绘制
export class Beads {
  constructor(r = .036) { this.t = { value: 0 }; this.g = new THREE.SphereGeometry(r, 8, 6); this.m = new THREE.MeshStandardMaterial({ color: 0x9aa2a6, metalness: 1, roughness: .34 }); const t = this.t; this.m.onBeforeCompile = s => { s.uniforms.uT = t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB;varying float vA;uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=uT-aB;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat hB=exp(-max(vA,0.)*.75),cB=smoothstep(.45,.02,hB);diffuseColor.rgb*=mix(vec3(.28,.20,.17),mix(vec3(.95,.72,.42),vec3(.52,.58,.86),smoothstep(.02,.0,hB)),cB);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(7.,3.4*hB,1.5*hB*hB*hB)*hB*hB;'); }; }
  // 开一道新缝：on 贴在哪个零件上，n 最多多少个焊点
  open(on, n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', this.g.attributes.position); g.setAttribute('normal', this.g.attributes.normal); g.setIndex(this.g.index); const b = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aB', b); const m = new THREE.InstancedMesh(g, this.m, n); m.count = 0; m.frustumCulled = false; m.userData.keep = 1; on.add(m); return m; }
  add(m, x, y, z) { const i = m.count; if (i >= m.instanceMatrix.count) return; const o = this.o || (this.o = new THREE.Object3D()); o.position.set(x, y, z); o.rotation.z = rnd(TAU); o.scale.set(rnd(.95, 1.15), rnd(.85, 1), rnd(.42, .56)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.count = i + 1; m.geometry.attributes.aB.setX(i, this.t.value); m.geometry.attributes.aB.needsUpdate = m.instanceMatrix.needsUpdate = true; }
  step(dt) { this.t.value += dt; }
}
