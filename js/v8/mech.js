// V8 的运转：画出来的曲轴转到哪、每个缸热不热、附件转多快、机器怎么抖。只管看得见的这一份，不改玩法里的数
// 平时画出来的角度就是 G.m.cyc，一度不差。进站停机（G.sim.stopped）时自己惯性滑停，被压缩顶得来回晃两下；重新着车从停的地方起动，追到同一个相位再合上
// 队长往 G.sim 上加的数都可以没有：speed 米/秒、gear 挡位、oil 油压、coolant 冷却液、stopped 停机
import { THREE, TAU, clamp, lerp, damp, mod } from '../kit.js';
import L from './layout.js';
import { G } from './game.js';
const V4 = (a = 0, b = 0, c = 0, d = 0) => ({ value: new THREE.Vector4(a, b, c, d) }), f2 = x => x.toFixed(4), QUARTER = 16 * Math.PI, FULL = L.crank + L.rod + L.crown; // FULL：活塞顶最高到哪
export const FIRE = k => (L.order.indexOf(k) + .5) / 8;           // 第 k 缸在一个循环（曲轴两圈）的哪一刻点火
export const EXH = .35, INT = .65;                                // 排气、进气凸轮的桃子尖：点火后转过 252 度、468 度
export const lift = a => Math.max(0, .165 * Math.cos(TAU * a) - .035); // 桃子尖转过 a 圈时气门压下去多少，最多 .13

// ================= 着色器里加的几段（接在 body.js 的材质里） =================
// uT 活塞顶多高，uF 火光，uC 每缸还热不热，uD 每缸是不是又冷又湿。四个分量是近的一排 1 3 5 7 缸
export const GL = {
  // 缸体：接在算好 bt（离曲轴多远）、bd（离四个缸心多远）的那一段后面
  block: `vec4 bw=smoothstep(.435,.408,bd)*step(bt,1.905)*smoothstep(${f2(L.deck - 1.08)},${f2(L.deck - .96)},bt),bh4=vec4(bt)-uT;float bin=dot(bw,vec4(1.));
    float ks=dot(bw,smoothstep(-.60,-.42,bh4)*smoothstep(.17,-.03,bh4)),cb=bin*smoothstep(${f2(FULL - .085)},${f2(FULL - .050)},bt),st=texture2D(dt,vec2(bo*2.6+vO.x*1.7,bt*.33)).b,wd=dot(bw,uD);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.36,.29)*(.7+.6*st),cb*.85);diffuseColor.rgb*=(1.-.66*ks)*(1.-.45*wd);
    roughnessFactor=mix(roughnessFactor,mix(.15+.30*st,.72,cb),bin*.75);
    totalEmissiveRadiance+=vec3(1.05,.20,.028)*dot(bw*step(uT,vec4(bt)),uC)*(.16+.95*smoothstep(1.0,1.9,bt)*smoothstep(1.0,1.9,bt))*(.40+diffuseColor.rgb);`,
  // 缸盖：燃烧室有余温；没火的那个冷下来，糊一层湿黑
  head: () => `{vec4 bq=vec4(${L.near.map(f2).join()}),bd=sqrt((vO.x-bq)*(vO.x-bq)+(vO.z-${f2(L.half)})*(vO.z-${f2(L.half)}));float up=smoothstep(.22,.03,vO.y),hot=dot(smoothstep(.46,.26,bd),uC)*up,cd=dot(smoothstep(.47,.40,bd),uD)*up;
    diffuseColor.rgb*=1.-.62*cd;roughnessFactor=mix(roughnessFactor,.16,cd*.8);totalEmissiveRadiance+=vec3(1.35,.30,.040)*hot*(.22+diffuseColor.rgb*1.5);}`,
  // 活塞：每只的颜色里带三个数，r 热、g 湿、b 正在烧。顶上中间积炭，外圈亮；裙部往下是缸筒的影子
  pist: `{float pr=length(vO.xz),tp=smoothstep(.235,.262,vO.y),st=.5+.5*sin(vO.x*15.+sin(vO.z*13.)*1.5)*sin(vO.z*17.+sin(vO.x*11.)*1.3);
    float cb=tp*smoothstep(.39,.24,pr+st*.09);diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.36,.25)*(.75+.5*st),cb*(1.-vI.g));roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.55),cb);metalnessFactor*=1.-.45*cb;
    float wt=tp*vI.g*(.90+.10*smoothstep(.30,.60,st));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.055,.066,.090),wt);roughnessFactor=mix(roughnessFactor,.14+.20*st,wt);metalnessFactor*=1.-wt;
    float ld=1.-smoothstep(.366,.384,pr);diffuseColor.rgb*=1.-.55*ld*(1.-tp)*step(.09,vO.y);diffuseColor.rgb*=1.-.50*smoothstep(.09,-.17,vO.y);
    totalEmissiveRadiance+=tp*(vec3(1.10,.24,.030)*vI.r*.42*smoothstep(.42,.05,pr)+vec3(2.2,1.0,.34)*vI.b*.55)*(.35+diffuseColor.rgb);}`,
  // 曲轴、连杆：连杆 vI.r 是 1，曲轴是 0。伸进活塞里的那头暗；没油的时候大头先干再红
  rod: `{float up=vI.r*smoothstep(${f2(L.rod * .66)},${f2(L.rod * .93)},vO.y),jr=vI.r*smoothstep(.215,.11,length(vO.yz));diffuseColor.rgb*=1.-.62*up;
    roughnessFactor=mix(roughnessFactor*.86,max(roughnessFactor,.62),uJ);diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.80,.76,.72),vec3(.22,.13,.09),jr),uJ);metalnessFactor*=1.-.85*uJ*jr;totalEmissiveRadiance+=vec3(1.7,.17,.012)*vI.g*jr;}`,
  // 排气管：两根支管各接两个缸，各亮各的；排气门一开，一股热往下走。uR 两根支管热几成、湿冷几成；uQ 那股热走到哪、多强
  exh: `{float rb=smoothstep(-.10,.55,vO.x),rd=smoothstep(-.62,-.30,vO.y),hr=mix(uR.x,uR.y,rb),cr=mix(uR.z,uR.w,rb)*rd,po=${f2(1.98 * Math.cos(L.lean * Math.PI / 180) - .55 * Math.sin(L.lean * Math.PI / 180))}-vO.y,p0=mix(uQ.x,uQ.z,rb),ps=mix(uQ.y,uQ.w,rb)*rd;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.52,.56),cr);roughnessFactor=mix(roughnessFactor,.62,cr);
    totalEmissiveRadiance+=vec3(1.1,.14,.012)*(hr*hr*.20*smoothstep(.95,.0,po)*rd+ps*exp(-(po-p0)*(po-p0)*7.)*.55)*(.30+diffuseColor.r);}`
};
// 顶点里加的：进气门跟着凸轮开合；节气门的蝶阀和拉臂跟着油门转
const vert = (m, un, decl, code) => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + decl).replace('vO=position;', 'vO=position;' + code); }; return m; };

// 哪些点会动：缸盖上 1–4 是第几缸的进气门；缸体上 1 近排蝶阀、2 远排蝶阀、3 拉臂。转轴在哪、关严是几度，都从模型自己的摆放里读
const HUB = { uPa: V4(), uPb: V4(), shut: [0, 0, 0] };
export function mark(j, name, g) {
  const v = new Uint8Array(g.attributes.position.count); let o = 0;
  for (const q of j.nodes[name].p) for (const t of q.t || [null]) { const n = j.prims[q.g].n; let k = 0;
    if (t && name === 'head' && q.m === 'valve') k = 1 + L.near.reduce((b, x, i) => Math.abs(x - t[3]) < Math.abs(L.near[b] - t[3]) ? i : b, 0);
    if (t && name === 'block' && q.t.length === 8) {
      if (q.m === 'brass' && Math.abs(t[9]) > .3) { k = t[11] > 0 ? 1 : 2; HUB.uPa.value.setComponent(k * 2 - 2, t[7]); HUB.uPa.value.setComponent(k * 2 - 1, t[11]); HUB.shut[k - 1] = (t[11] > 0 ? 1 : -1) * .10 - Math.atan2(t[9], t[5]); }
      else if (q.m === 'blk' && Math.abs(t[11]) < .01 && t[7] > 1.3) { k = 3; HUB.uPb.value.set(t[7], t[11], 0, 0); HUB.shut[2] = .66; } }
    if (k) v.fill(k, o, o + n); o += n; }
  g.setAttribute('aN', new THREE.BufferAttribute(v, 1)); return g;
}

const R0 = L.damperR - .010, PULL = { pump: .262, alt: .160, tpul: .152 }; // 皮带绕的几个轮子的半径，和 body.js 里那一圈一样
export class Mech {
  constructor(b, belt) { // belt：皮带一圈多长
    this.b = b; this.turn = 9 * TAU * R0 / belt; this.T = new Float32Array(8); this.W = new Float32Array(8); this.v = new Float32Array(8).fill(.8); this.lp = new Float32Array(8);
    this.u = { uC: V4(), uD: V4(), uR: V4(), uQ: V4(), uN: V4(), uTh: V4(), uJ: { value: 0 }, uPa: HUB.uPa, uPb: HUB.uPb }; this.reset();
  }
  heads(m, un) { return vert(m, { uN: un }, 'attribute float aN;uniform vec4 uN;', 'if(aN>.5)transformed-=vec3(0.,.9759,-.2182)*uN[int(aN-.5)];'); }
  plates(m) { return vert(m, { uTh: this.u.uTh, uPa: HUB.uPa, uPb: HUB.uPb }, 'attribute float aN;uniform vec4 uTh,uPa,uPb;', 'if(aN>.5){float a=aN<1.5?uTh.x:aN<2.5?uTh.y:uTh.z,c=cos(a),s=sin(a);vec2 h=aN<1.5?uPa.xy:aN<2.5?uPa.zw:uPb.xy,q=transformed.yz-h;transformed.yz=h+vec2(c*q.x-s*q.y,s*q.x+c*q.y);}'); }
  reset() { this.T.fill(.55); this.W.fill(0); this.lp.fill(0); this.v.fill(.8); this.sync(); this.belt = this.acc = this.fan = this.fw = 0; this.grip = 1; this.w = 0; this.rock = this.rv = this.jy = 0; this.big = 0; this.th = .5; this.jh = 0; this.gear = null; this.halt = this.rest = this.lag = false; }
  sync() { const c = G.m ? G.m.cyc : 0; this.m0 = this.cyc = c; this.ang = mod(c, 1) * 2 * TAU; this.err = this.ct = 0; this.run = this.lag = false; }
  get still() { return this.halt && this.rest; } // 停稳了
  fire(k, v) { this.v[k] = v; } // 玩法那边说这一缸这一下有多大劲，0 是没点着。闪在哪一刻由画出来的角度定

  // 这一帧画出来的曲轴往前走多少（单位：一个循环，曲轴两圈）
  advance(dC, gd, stop) {
    if (stop) { if (!this.halt) { this.halt = true; this.rest = false; }
      if (this.rest || gd <= 0) return 0; const s = Math.sin(QUARTER * this.cyc); this.w += (-(2.2 + 7 * Math.exp(-14 * Math.abs(this.w))) * this.w - 1.8 * s) * gd; // 摩擦，加上气缸里的压缩：每转四分之一圈要翻一个坎，翻不过去就被顶回来
      if (Math.abs(this.w) < .004 && Math.abs(s) < .03) { this.w = 0; this.rest = true; return 0; } return this.w * gd; }
    if (this.halt) { this.halt = false; this.run = true; this.ct = .55; this.w = 0; this.rv += .10; }
    if (!this.run || gd <= 0) return dC; const wm = dC / gd;
    if (this.ct > 0) { this.w = damp(this.w, .24 * (1 - .65 * Math.sin(QUARTER * this.cyc)), 10, gd); const a = this.w * gd; if ((this.ct -= gd) <= 0) this.err = mod(G.m.cyc - this.cyc - a + .35, 1) - .35; return a; } // 起动机先一顿一顿地带半秒
    if (Math.abs(this.err) < .002 && Math.abs(this.w - wm) < .03) { this.run = false; return dC + this.err; } // 点着以后往上窜一下，再落回来，把差的那点相位补平
    this.w = damp(this.w, clamp(wm + 1.1 * this.err, 0, wm * 1.6 + .1), 6, gd); const a = Math.max(0, this.w * gd); this.err += dC - a; return a;
  }

  step(dt) {
    const m = G.m, s = G.sim || {}, b = this.b, U = this.u, gd = dt * (G.slow ?? 1), play = G.state === 'play' || G.state === 'win', stop = play && !!s.stopped, dead = G.deadset, dC = m.cyc - this.m0; this.m0 = m.cyc;
    if (dC < 0 || dC > .3) { const h = this.halt; this.sync(); this.halt = h && stop; } // 换了一局，或者测试里直接拨了角度
    else {
      const c0 = this.cyc, a = this.advance(dC, gd, stop), own = this.halt || this.lag, c1 = own ? c0 + a : m.cyc; this.lag = this.halt || this.run; this.cyc = c1; this.ang = mod(c1, 1) * 2 * TAU; if (gd > 0 && !stop && !own) this.w = a / gd;
      if (a > 0 && !stop) for (let j = 0; j < 8; j++) { const p = (j + .5) / 8; if (Math.floor(c0 - p) !== Math.floor(c1 - p)) this.ignite(L.order[j], dead); }
      if (own && !this.lag) this.cyc = m.cyc; // 追上了：相位已经一样，差的是整圈
      // ---- 皮带带着的：同一根皮带，轮子越小转得越快。皮带断了水泵不会马上停，自己滑一会儿 ----
      const g = m.snap ? 0 : 1 - m.slack * .55; this.grip = damp(this.grip, g, m.snap ? 1.5 : 9, gd); this.belt += a * 2 * g; this.acc += a * 2 * this.grip;
      const fw = b.p.wrap ? 0 : Math.max(0, this.w) * 1.6; this.fw = b.p.wrap ? 0 : damp(this.fw, fw, stop ? 1.1 : 3, gd); if (stop && this.fw < .02) this.fw = 0; this.fan += this.fw * gd * TAU; // 风扇是曲轴的八成，叶子重，停得慢
    }
    const n = b.n, C = this.cyc, run = !stop; n.crank.rotation.x = n.damper.rotation.x = this.ang; n.sprN.rotation.x = n.sprF.rotation.x = this.ang / 2; if (n.sprN.userData.hold != null) n.sprN.children[0].rotation.x = n.sprN.userData.hold - this.ang / 2; /* 正时那处坏的时候，轮面由它摆，不跟着轴转 */ const r = this.acc * TAU * R0; n.pump.rotation.x = r / PULL.pump; n.alt.rotation.x = r / PULL.alt; n.tpul.rotation.x = r / PULL.tpul; b.bt.offset.x = mod(this.belt * this.turn, 1);
    // ---- 每个缸的冷热：点得着的一直有余温；不着的凉下来，油没烧掉，湿漉漉的。只认牌子上写明的坏缸，藏着要找的那种不露馅 ----
    const cool = clamp(s.coolant ?? 1), row = this.row = m.lever > .5; let wet = 0; for (const f of G.faults || []) if (f.cyl && !f.done) wet |= 1 << f.cyl(); for (let k = 0; k < 8; k++) { const d = !!dead && dead.has(k), t = stop || d ? 0 : .30 + .70 * this.v[k]; this.T[k] = damp(this.T[k], t, t > this.T[k] ? 1.7 : stop ? .16 : .8, gd); this.W[k] = damp(this.W[k], d && (!row || k > 3 || wet >> k & 1) ? 1 : 0, d ? 1.2 : 2.2, gd); this.lp[k] *= Math.exp(-gd * 5.5); }
    const hot = 1 + .7 * (1 - cool); for (let i = 0; i < 4; i++) { const f = FIRE(i); U.uC.value.setComponent(i, this.T[i] * hot * (m.open > .1 ? .35 : 1)); U.uD.value.setComponent(i, this.W[i]); U.uN.value.setComponent(i, lift(C - f - INT) * clamp(1 - m.open * 8)); }
    // ---- 两根支管：1 3 缸一根，5 7 缸一根。排气门一开就往下送一股热，少一个缸就少一股 ----
    for (let e = 0; e < 2; e++) { let p = 0, q = 0; for (let i = e * 2; i < e * 2 + 2; i++) { const a = mod(C - FIRE(i) - (EXH - .216), 1), h = this.T[i] * Math.exp(-a * 6) * (run ? 1 : 0); if (h > q) { q = h; p = a; } } U.uQ.value.setComponent(e * 2, p * 7); U.uQ.value.setComponent(e * 2 + 1, q); U.uR.value.setComponent(e, (this.T[e * 2] + this.T[e * 2 + 1]) / 2); U.uR.value.setComponent(e + 2, this.W[e * 2] * this.W[e * 2 + 1] + .35 * Math.abs(this.W[e * 2] - this.W[e * 2 + 1])); }
    // ---- 节气门、油压 ----
    this.th = damp(this.th, stop ? .02 : play ? clamp(s.thr ?? .6) : .55, 9, gd); const o = lerp(.14, 1.40, this.th); U.uTh.value.set(HUB.shut[0] - o, HUB.shut[1] - o, HUB.shut[2] - o, 0);
    const dry = clamp((.5 - (s.oil ?? 1)) / .4); U.uJ.value = dry; this.jh = damp(this.jh, run ? dry * dry : 0, dry && run ? .5 : .35, gd);
    this.shake(gd, s, stop, dry);
  }
  // 画出来的曲轴转到这一缸的上止点：点着了闪一下，机器往反方向顿一下；没点着就少这一下，从喇叭口喷一口没烧掉的油雾。黑烟在黑车舱里看不见，所以是灰白的
  ignite(k, dead) {
    const v = this.v[k], b = this.b; if (v > 0) { b.fl[k] = this.lp[k] = v; this.rv -= .050 * v; return; }
    b.fl[k] = 0; if (dead && dead.has(k)) this.rv += .075; if (dead && dead.has(k) && !(this.row && k < 4) && b.fx) { const o = this.sm ||= { vx: .9, vy: .8, vz: 0, w: 0, s0: .10, s1: .60, life: 1.25, a: .85, c: [1.35, 1.40, 1.52] }; o.vx = .9; b.fx.smoke(b.mouth[k], 1, .9, o); o.vx = .35; b.fx.smoke(b.mouth[k], 1, .9, o); } // 松油门滑行时八个缸都不喷油，那不是坏，不冒；整排断油停掉的也不冒
  }
  // 机器在四个胶墩上抖：绕曲轴轻轻摆，车身和水箱不跟着动。推近修的时候收小，免得对不准
  shake(gd, s, stop, dry) {
    const g = s.gear; if (this.gear != null && g != null && g !== this.gear) this.rv += g > this.gear ? .16 : -.16; if (g != null) this.gear = g; // 换挡：往一边墩一下
    this.big = damp(this.big, G.state === 'play' && G.view === 'all' ? 1 : .22, 5, gd); const O = 25, h = gd > .02 ? 2 : 1, e = Math.min(gd, .06) / h; for (let i = 0; i < h; i++) { this.rv += (-O * O * this.rock - 2 * .12 * O * this.rv) * e; this.rock += this.rv * e; }
    this.rock = clamp(this.rock, -.0085, .0085); const t = G.now || 0, road = clamp((s.speed ?? 0) / 70) * (stop ? 0 : 1), y = (Math.sin(t * 71) * .6 + Math.sin(t * 113 + 1) * .4) * (.0009 * road + .0010 * dry * (stop ? 0 : 1)), R = this.b.root, a = this.rock * this.big; this.jy = y * this.big;
    R.rotation.x = a; R.position.y = this.jy; const c = Math.cos(a), z = Math.sin(a); for (const [o, p] of this.fix ||= [this.b.car, this.b.core, this.b.n.cap, this.b.n.mud].map(o => [o, o.position.clone()])) { o.rotation.x = -a; o.position.y = p.y * c + p.z * z - this.jy; o.position.z = p.z * c - p.y * z; }
  }
}
