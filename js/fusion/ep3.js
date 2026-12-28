// 第三场　黑启动
// 环灭了，只剩中间那只大飞轮还在转，剩下的转数就是全部的电
// 右手点窗外选一处。左手还是那一个键：送电，电去选中的那处；稳环，电沿着环上的线走，蓝光走到哪断了，哪就是断处
// 泵站亮了，稳环不容易烫。车站亮了，列车滑进站，还一股电给飞轮。医院靠备用灯撑着，得赶在灭掉以前
// 三处都亮、线都接上，稳环按住不放：全城一暗，蓝光把环合上
import { THREE, V, TAU, clamp, lerp, damp, at, cyl, mg } from '../kit.js';
import { Fault, Weld, WELD, qt } from '../chain.js';
import { Xray, shell, inner, plate } from '../xray.js';
import { GR, IW, XR } from '../gear.js';
import { chip } from './body.js';
import { LOT, axes, deg, polar } from './layout.js';
import { HOSPITAL } from './city.js';
import { Rail } from './rail.js';
import { BlackCable, raven, CUTA } from './raven.js';
import { Ep, track, A } from './ep.js';
import { U } from './glsl.js';
import { G } from './game.js';
const LR = 4.42, LY = .68, HALF = .062;                                  // 环上那圈接线：半径、高度；断口留多宽（弧度）
const K = { rev: 38, base: .27, out: .80, in: .50, flip: 1.1, mash: 2.2, back: 14, low: 6, bat: 38, run: 1.15, shut: 2.3 };
const A0 = deg(157.5), B0 = deg(-22.5), C0 = deg(67.5), TRAY = deg(19); // 左后、右前两处看得见的断口；正后偏右一段在盖子里
const glowM = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) });
const near = (a, w, h, y) => ({ at: polar(a, 4.18, y), w, h, n: V(-Math.cos(a) * .72, .72, Math.sin(a) * .72) });

// ---- 看得见的断头：夹回来，焊牢 ----
class Cut extends Weld {
  constructor(E, side, a, label) {
    const x = axes(a), m = side > 0 ? 1 : -1; super({ E, side, label, x3: x, size: .16, w: 1.4, fix: 7, steps: [{ k: GR, m: 'fit', h: '把断头拖回接口', t: [3, 6, 11] }, { ...WELD, v: 26, h: '顺着接口焊，别快' }] }, [-.21, -.13, -.04, .05, .13, .21].map((k, i) => x.at(LR - .115, LY + (i % 2 ? .035 : -.02), k)), 1, .016);
    this.pos = x.at(LR, LY); this.off = x.t.clone().multiplyScalar(-.46 * m).add(V(0, .20, 0)).addScaledVector(x.n, .26); this.end = E.ends[side > 0 ? 0 : 1]; this.put(null);
  }
  hole() { return this.st ? super.hole() : this.pos.clone(); } a() { return this.st ? super.a() : this.jaw ? this.jaw.clone() : this.pos.clone().add(this.off); }
  put(p) { if (this.st) return; const q = p || this.pos.clone().add(this.off); this.end.position.copy(q); this.end.rotation.z = p ? 0 : .34; } up() { super.up(); if (!this.st) { this.jaw = null; this.put(null); } }
  look() { return near(this.x3.a, 1.05, .70, .66); }
  left(i) { super.left(i); if (i === 0) { this.end.position.copy(this.pos); this.end.rotation.z = 0; this.split(); A.clang(.9); G.fx.spark(this.pos, 20, 3, [2, 4, 7]); } } gone() { super.gone(); A.seat(); }
}
// ---- 盖子里的：外面看不出来，探针找到，拧紧 ----
class Inside extends Fault {
  constructor(E, k) {
    const x = axes(C0 + k * TRAY * .8); super({ E, blind: 1, label: '右后不通', x3: x, pos: x.at(LR, LY), size: .15, w: 1.8, fix: 8, steps: [{ k: XR, m: 'scan', h: '' }, { k: IW, m: 'turn', n: 2.4, h: '顺时针画圈，拧紧' }] });
    this.x = new Xray(this, { kind: 'joint', pos: this.pos, half: .30, keep: .30, near: .5, pts: Array.from({ length: 9 }, (_, i) => polar(C0 + TRAY * (1 - i / 4), LR, LY)), hint: '蓝光进了盖子没出来，用探针找。', hint2: '找歪着冒火花的那一颗。', beat: v => { A.tn(90 + 60 * v, .10, .08 + .5 * v, 'sawtooth', 50, 0, 0, 1); A.nz(.04, 1200, 2, .1 + .3 * v); } });
  }
  part() { return this.E.loose; } look() { return near(this.x3.a, .95, .62, .66); } hint() { return this.blind ? [XR, '沿着盖子滑，亮了停住'] : super.hint(); }
  gone() { this.x.shut = 1; A.clang(.9); }
  upd(dt) { if (this.x.upd(dt)) { this.blind = 0; this.next(qt(this.x.tw, [6, 11, 18])); G.aim(this); } if (this.done) { if (this.x.o <= 0) this.dead = true; return; } super.upd(dt); }
}

export class Ep3 extends Ep {
  constructor(G) {
    super(G, 3); const s = this.s; this.all = 3; s.plan([{ id: LOT.WEST2, name: '泵站', tip: '稳环不烫' }, { id: LOT.SOUTH2, name: '医院' }, { id: LOT.EAST2, name: '车站', tip: '还你电' }]); this.at3 = [V(-15.4, -1.4, -38), V(HOSPITAL.x + .6, -3.2, HOSPITAL.z + 1.4), V(17.6, -1.0, -35.4)];
    s.now = -1; s.pick = () => -1; s.feed = .52; s.amb = .30; s.warmK = 1.25; this.rev = K.rev; this.bat = K.bat; this.reach = [0, 0]; this.dark = 0; this.ring = 0; this.fit = [0, 0, 0]; this.seen = [0, 0]; s.lotK = i => this.hosp(); this.build(); this.reading_ = '先点窗外选一处，再送电。';
    this.film = track([[0, V(0, 6.2, 12.6), V(0, .1, -.2)], [1.5, V(.2, 4.0, 7.6), V(.6, .2, -3)], [3.2, V(.1, 2.5, 1.0), polar(CUTA, 4.7, .8)], [4.8, V(.5, 2.7, -4.4), V(4.6, -4.4, -22)], [6.6, V(2.0, 1.3, -10.5), V(9.0, -4.5, -70)]]); this.filmT = 6.6;
    this.end = [{ text: '这根黑缆不是我们的。它通到那栋楼！', mood: 'alert' }];
  }
  *flow() {
    const G = this.G, s = this.s, H = G.hud; this.goal = '';
    if (this.first('open')) { yield .9; H.call([raven('签了合同，今晚就给你们送电。')], () => { }); yield .5; this.out(); yield 1.7; H.call([{ text: '听，还有东西在转。', mood: 'alert' }], () => { }); yield .2; } else { yield .8; this.out(); yield .9; }
    this.go = 1; this.goal = '选一处送电'; if (this.first('one')) this.yell('只剩飞轮这点电，先给谁？', 'alert', () => s.now >= 0);
    yield () => s.order.length || s.tight; yield .4; if (!s.tight && this.first('two')) this.yell('线断了，稳环看看断在哪。', 'alert', () => s.tight);
    yield () => { this.goal = this.wired ? '三处都要亮' : s.left ? '送电，接好断线' : '接好断线'; this.done = this.fit[0] + this.fit[1] + this.fit[2]; return this.wired && !s.left; };
    this.ready = 1; this.kept = this.rev; this.goal = '稳环，合上光环'; if (this.first('three')) this.yell('都通了。稳环，电全压上去！', 'alert', () => s.tight);
    yield () => this.ring >= 1; yield .9; G.win();
  }
  get wired() { return this.fit[0] && this.fit[1] && this.fit[2]; }
  hosp() { const o = this.s.lots[1]; if (this.s.dead) return 0; return o.on ? 1 : Math.max(o.v, .10 + .74 * clamp(this.bat / K.bat)); }
  // 环灭的那一下
  out() { const s = this.s; if (this.dark) return; this.dark = 1; s.live = 0; s.amb = .10; s.wheel = 1; for (let i = 0; i < 5; i++) A.dark(i); A.burst(); G.kickCam = 2.4; G.hud.buzz([80, 40, 120]); G.fx.spark(polar(A0, LR, LY), 40, 4); G.fx.spark(polar(B0, LR, LY), 40, 4); this.cuts = [this.make(1, A0, '左后线断了'), this.make(-1, B0, '右前线断了')]; this.hid = new Inside(this, (Math.random() < .5 ? -1 : 1) * (.35 + .5 * Math.random())); this.placeLoose(); }
  make(side, a, l) { return new Cut(this, side, a, l); }
  // 走到头的蓝光照出一处断口，才算找着
  show(i) { if (this.seen[i]) return; this.seen[i] = 1; const f = this.add(this.cuts[i]); A.arc(1); G.fx.spark(f.pos, 26, 3, [2.4, 4.4, 8]); } hide() { if (this.hidOn) return; this.hidOn = 1; this.add(this.hid); if (this.first('four')) this.yell('蓝光进了盖子，没出来。', 'alert', () => !this.hid.blind); }
  shown() { return true; }
  pickLine(i) { const s = this.s, o = s.lots[i]; if (!this.go || !o) return; if (o.on) { G.note(o.name + '亮着', this.at3[i], 2); return; } if (s.now === i) return; s.now = i; A.sel(); A.tn(220, .12, .2, 'triangle', 330); G.hud.buzz(14); U.uKick.value = .8; G.log.push([+G.time.toFixed(1), 'line', o.name]); if (s.tight && !this.toldSend) { this.toldSend = 1; if (!G.hard) this.say('线接好了，点「送电」。', () => !s.tight); } }
  at(x, y) {
    for (const [i, q] of (this.tags || []).entries()) if (q && Math.abs(x - q.x) < q.w / 2 + 6 && Math.abs(y - q.y) < 26) { this.pickLine(i); return true; }
    if (this.dark) for (const i of [0, 1]) if (!this.seen[i]) { const c = G.scr(this.cuts[i].a()); if (Math.hypot(c.x - x, c.y - y) < 34) { this.show(i); return true; } } return false;
  }
  flip() { if (!this.dark || this.ring >= 1) return; const n = this.G.now - (this.fl_ ?? -9); this.fl_ = this.G.now; this.rev = Math.max(.4, this.rev - (n < 1.6 ? K.mash : K.flip)); this.dip = 1; this.kick = 1; }
  onLit(o) {
    if (o.name === '泵站') { this.s.warmK = .42; this.say('有凉水了，稳环不容易烫。', null, 'joy'); A.nz(1.1, 500, .8, .3, 900); }
    if (o.name === '车站') { this.come = 1; this.say('列车进站了，电还回来了！', null, 'joy'); } if (o.name === '医院') this.say('医院接上了。', null, 'joy');
  }
  step(dt) {
    const s = this.s; if (!this.dark) { s.spin = 3.3; return; } const h = this.hard ? 1.15 : 1, o = s.cur, use = s.tight ? K.in : o && !o.on ? K.out : 0; let d = (K.base + Math.max(0, this.t - 75) * .02 + use) * h; if (this.go !== 1) d = .2;
    if (this.back > 0) { const k = Math.min(this.back, dt * 5.4); this.back -= k; this.rev += k; } if (this.rev < K.low && !this.lowT) { this.lowT = 1; A.alarm(); if (!s.lots[2].on && !this.hard) this.yell('转不动了，快给车站！', 'panic', () => s.lots[2].on); else this.yell('飞轮快停了！', 'panic', () => this.rev > K.low + 3); } if (this.rev > K.low + 4) this.lowT = 0;
    if (this.rev < K.low && !s.lots[2].on) d *= .5; if (!(this.ring > 0)) this.rev -= d * dt; s.spin = .22 + this.rev * .105; if (this.rev <= 0) { this.rev = 0; G.lose('wheel'); return; }
    if (this.go && !s.lots[1].on && !(s.now === 1 && !s.tight)) { const b = this.bat; this.bat -= dt * h; if (b >= 10 && this.bat < 10) { A.alarm(); this.yell('医院快黑了！', 'panic', () => s.lots[1].on || s.now === 1 && !s.tight); } if (this.bat <= 0) { this.bat = 0; G.lose('hospital'); return; } }
    if (this.come) { this.tt = (this.tt || 0) + dt; if (this.tt > .5 && !this.paid) { this.paid = 1; this.back = K.back; A.nz(2.2, 900, .8, .4, 300); } }
    // 蓝光沿着线走。左边：左后。右边：先过盖子，再到右前
    this.fit = [this.cuts[0].done ? 1 : 0, this.hid.done ? 1 : 0, this.cuts[1].done ? 1 : 0]; const U_ = a => Math.abs(a - Math.PI / 2) / Math.PI, stop = [this.fit[0] ? 1 : U_(A0) - .012, !this.fit[1] ? U_(this.hid.x3.a) : !this.fit[2] ? U_(B0) - .012 : 1];
    for (const i of [0, 1]) { const w = this.reach[i]; this.reach[i] = s.tight ? Math.min(stop[i], w + dt * K.run) : Math.max(0, w - dt * 3.2); if (s.tight && this.reach[i] >= stop[i] - 1e-4 && stop[i] < 1) { this.stuck = i; const p = i ? this.fit[1] ? polar(B0, LR, LY) : polar(C0 + TRAY * 1.05, LR, LY + .1) : polar(A0, LR, LY); if (Math.random() < dt * 14) { G.fx.spark(p, 4, 2.4, [2.4, 4.4, 8]); G.fx.pop(p, .3, [1.2, 2.2, 4]); } if (i && !this.fit[1]) this.hide(); else this.show(i); } }
    // 最后一下：按住稳环，蓝光把环合上
    const full = this.ready && s.tight && this.reach[0] >= 1 && this.reach[1] >= 1; if (this.ring < 1) { this.ring = clamp(this.ring + (full ? dt / K.shut : -dt * .8)); s.dim = damp(s.dim, full ? .12 : 1, full ? 5 : 2, dt); if (full) { if (!this.press) { this.press = 1; A.nz(2.4, 160, .8, .6, 1400); A.tn(55, 2.4, .4, 'sawtooth', 220); } this.rev = Math.max(1, this.rev - dt * 6); s.heat = Math.min(s.heat, .7); } else this.press = 0; if (this.ring >= 1) this.close(); }
    U.uSw.value = this.ring > .02 ? this.ring : 1; s.live = this.ring > .02 ? 1 : 0;
  }
  close() { const s = this.s; s.live = 1; s.wheel = 0; s.amb = .62; s.dim = 1; s.warmK = 0; this.goal = '亮起来了'; U.uKick.value = 1; G.kickCam = 2.6; G.hud.buzz([60, 30, 140]); A.burst(); A.win && A.light(4); for (let i = 0; i < 10; i++) G.fx.pop(polar(i / 10 * TAU, 3, .1), 1.2, [1.2, 2.4, 5]); this.cable.root.visible = true; }
  onGraze() { }
  picked() { if (this.hidOn && this.hid.blind && !G.cur) G.go(.45); }
  // 拿起探针，镜头自己靠近那只盖子
  get hunting() { return this.hidOn && this.hid.blind && G.hud.tool === XR && !G.cur; }
  // 这一场要看窗外那三处，全景抬高一点：环往下挪，前沿让给工具栏
  wide(T) { const s = G.hud.box.solid, low = G.h < 330; return G.fit({ l: G.w * .10, r: G.w * .90, t: s[1].b + (low ? 56 : 60), b: s[3].t + (low ? 78 : 70) }, V(0, .02, -.18), 4.9, low ? 1.95 : 2.1, V(0, low ? .34 : .36, 1)); }
  view(T) { if (!this.hunting) { if (this.wasH) { this.wasH = 0; G.go(.4); } return this.wide(T); } this.wasH = 1; const low = G.h < 320, B = G.hud.box.bite, s = near(C0, 1.72, .62, .60), q = G.fit({ ...B, b: B.b - (low ? 8 : 0) }, s.at, s.w, s.h, s.n); if (low) q.y -= 45; return q; } // 矮屏往上挪：手指在探针窗下面六十来个像素，起手不能碰到工具栏
  grade() { return clamp((this.kept - 6) / 13); } brag() { return `合环前还剩 ${Math.round(this.kept)} 圈`; }
  why(w) { return { wheel: '飞轮停了，全城黑了', hospital: '医院的备用灯灭了' }[w]; } reading(w) { return { wheel: '车站能还你一股电，别给太晚。', hospital: '医院只能撑三十几秒。', coil: '稳环太久，线圈会烧断；看清断在哪就送电。' }[w]; }
  adv() { const s = this.s; if (s.live > .5) return { t: '', want: 0 }; if (s.tight && s.cur && !s.cur.on && this.tidyT > 2.2) return { t: '灯停着', want: 0 }; return { t: '', want: 0 }; }
  top() { const s = this.s; return { rateLabel: this.ring > 0 || !this.go ? '' : s.tight ? '停着' : s.cur && !s.cur.on ? '正在亮' : '' }; }
  hunt() { const x = this.hidOn && this.hid.x; return x && x.on && !x.found ? x.look : null; }
  // ---- 画 ----
  draw(p) {
    if (this.hidOn && (!this.hid.done || this.hid.x.o > 0)) { const x = this.hid.x; if (x.on) x.draw(p); else x.frame(p); }
    this.tags = []; if (G.cur || !this.go || this.hunting || this.ring > 0) return; if (G.ct < .7) return; const g = p.g, s = this.s, B = G.hud.box, low = G.h < 330, w = low ? 74 : 84, h = 38, y = low ? 70 : 86, X = this.at3.map(v => G.scr(v)), mid = G.w / 2, gap = w + (low ? 12 : 20); this.order_ = [0, 1, 2];
    s.lots.forEach((o, i) => {
      const x = clamp(X[i].x, mid + (i - 1) * gap * 1.02 - 6, mid + (i - 1) * gap * 1.02 + 6), on = s.now === i && !o.on; this.tags[i] = o.on ? null : { x, y, w }; const bad = i === 1 && !o.on && this.bat < 10; if (o.on) return;
      { const q = X[i], y1 = y + h / 2; if (q.y > y1 + 4) { g.beginPath(); g.moveTo(clamp(q.x, x - w / 2 + 8, x + w / 2 - 8), y1); g.lineTo(q.x, q.y); g.strokeStyle = on ? '#ffe2a0' : 'rgba(200,215,222,.75)'; g.lineWidth = 1.6; g.stroke(); } else if (Math.abs(q.x - x) > w / 2) { g.beginPath(); g.moveTo(x + Math.sign(q.x - x) * w / 2, y); g.lineTo(q.x, q.y); g.strokeStyle = on ? '#ffe2a0' : 'rgba(200,215,222,.75)'; g.lineWidth = 1.6; g.stroke(); } g.beginPath(); g.arc(q.x, q.y, 3.4, 0, TAU); g.fillStyle = on ? '#ffe2a0' : '#d5dfe4'; g.fill(); }
      g.fillStyle = on ? '#fff1c9' : bad ? 'rgba(120,30,18,.94)' : 'rgba(8,16,22,.90)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 6); g.fill(); if (o.v > 0) { g.save(); g.clip(); g.fillStyle = on ? '#ffc558' : 'rgba(255,207,107,.38)'; g.fillRect(x - w / 2, y - h / 2, w * o.v, h); g.restore(); } g.strokeStyle = on ? '#fff' : bad ? '#ff8a66' : '#9fb0ba'; g.lineWidth = on ? 2.4 : 1.4; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 6); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#1a1206' : '#fff4dc'; g.font = '900 15px "Noto Sans SC",sans-serif'; g.fillText(o.name, x, y - 7.5); g.font = '700 12px "Noto Sans SC",sans-serif'; g.fillStyle = on ? '#4a3510' : bad ? '#ffd9cc' : '#c4d0d6'; g.fillText(i === 1 ? `还能撑${Math.ceil(this.bat)}秒` : o.tip, x, y + 9.5); g.textBaseline = 'alphabetic';
    });
    { const q = G.scr(V(0, .05, 1.45)); q.y = Math.min(q.y, B.solid[3].t - 19); const low_ = this.rev < K.low + 2; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 17px "Noto Sans SC",sans-serif'; const t = `飞轮剩${Math.ceil(this.rev)}圈`, W = g.measureText(t).width + 18; g.fillStyle = low_ ? 'rgba(150,36,20,.95)' : 'rgba(8,16,22,.88)'; g.beginPath(); g.roundRect(q.x - W / 2, q.y - 14, W, 28, 5); g.fill(); g.fillStyle = this.back > 0 ? '#8dffcf' : '#fff4dc'; g.fillText(t, q.x, q.y + 1); g.textBaseline = 'alphabetic'; }
  }
  mini(g, ui) {
    const s = this.s, X = 33, Y = 33, r = 25; ui.plate(g); if (s.live > .5 && !(this.ring > 0 && this.ring < 1)) { ui.mini(g); return; } const arc = (a, b, c, w, d) => { g.beginPath(); g.arc(X, Y, r, -Math.max(a, b), -Math.min(a, b)); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(d || []); g.stroke(); g.setLineDash([]); }, H = Math.PI / 2, P = (a, q = r) => [X + Math.cos(a) * q, Y - Math.sin(a) * q];
    arc(0, TAU, '#3b4a55', 4); arc(H, H + Math.PI * this.reach[0], '#8fdcff', 4); arc(H, H - Math.PI * this.reach[1], '#8fdcff', 4); if (this.ring > 0) { arc(H, H + Math.PI * this.ring, '#fff', 3); arc(H, H - Math.PI * this.ring, '#fff', 3); }
    if (this.dark) [[A0, this.fit[0], this.seen[0]], [B0, this.fit[2], this.seen[1]]].forEach(([a, ok, on]) => { if (ok || !on) return; const q = P(a); g.beginPath(); g.arc(q[0], q[1], 6.4, 0, TAU); g.fillStyle = '#0b1218'; g.fill(); g.beginPath(); for (const k of [-1, 1]) { g.moveTo(q[0] - 3.6, q[1] - 3.6 * k); g.lineTo(q[0] + 3.6, q[1] + 3.6 * k); } g.strokeStyle = '#ff8a5a'; g.lineWidth = 2.6; g.stroke(); });
    if (this.hidOn && !this.fit[1]) { arc(C0 - TRAY, C0 + TRAY, '#ff8a5a', 7, [3, 2]); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = this.rev < K.low + 2 ? '#ff9a72' : '#fff4dc'; g.font = '900 17px "Noto Sans SC",sans-serif'; g.fillText(String(Math.ceil(this.rev)), X, Y - 3); g.font = '700 10px "Noto Sans SC",sans-serif'; g.fillText('圈', X, Y + 11); g.textBaseline = 'alphabetic'; ui.power(g, !s.dead && !!s.src); ui.lots(g, s.lots);
  }
  // ---- 模型 ----
  build() {
    const K_ = G.body.K, add = (g, m, o = this.root) => { const q = new THREE.Mesh(g, m); m.userData.keep = Object.values(K_).includes(m); q.frustumCulled = false; o.add(q); return q; }, set = (a, r = LR, y = LY) => { const x = axes(a); return new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(r, y)); }, put = (g, a, m, r, y) => add(g.applyMatrix4(set(a, r, y)), m);
    // 一圈接线，分左右两半，都从正后方往前走。uv.x 是走了几成；断口那里留空
    this.wires = [1, -1].map((s, i) => { const P = []; for (let k = 0; k <= 60; k++) P.push(polar(Math.PI / 2 + s * k / 60 * Math.PI, LR, LY)); const u = { ...U, uR: { value: 0 }, uB: { value: new THREE.Vector2(Math.abs((i ? B0 : A0) - Math.PI / 2) / Math.PI, HALF / Math.PI * 1.5) }, uB0: { value: 1 } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying float u;varying vec3 vN,vE,w;void main(){u=uv.x;w=position;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-v.xyz);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float u;varying vec3 vN,vE,w;uniform float uR,uB0,uT,uCity,uP;uniform vec2 uB;void main(){if(uB0>.5&&abs(u-uB.x)<uB.y)discard;float r=abs(dot(normalize(vN),normalize(vE))),on=smoothstep(uR+.006,uR-.012,u)*step(.004,uR),f=fract(u*15.-uT*2.2),h=pow(f,4.);vec3 c=vec3(.16,.075,.035)*(.25+.75*r)*(.55+.6*uCity)+vec3(.40,.30,.22)*pow(r,9.)*.55;c+=on*(vec3(.16,.62,1.5)*(.5+.6*r)+vec3(1.1,2.2,3.0)*h*r);c+=on*vec3(2.4,3.2,3.8)*smoothstep(.022,.0,uR-u);gl_FragColor=vec4(c,1.);}' }); m.uniforms.uB = u.uB; const q = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 200, .072, 10), m); return q; });
    const gl = this.halos = [1, -1].map((s, i) => { const P = []; for (let k = 0; k <= 60; k++) P.push(polar(Math.PI / 2 + s * k / 60 * Math.PI, LR, LY)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uR: this.wires[i].material.uniforms.uR }, vertexShader: 'varying float u;varying vec3 vN,vE;void main(){u=uv.x;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-v.xyz);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float u;varying vec3 vN,vE;uniform float uR;void main(){float r=abs(dot(normalize(vN),normalize(vE))),on=smoothstep(uR+.006,uR-.012,u)*step(.004,uR);gl_FragColor=vec4(vec3(.10,.42,1.05)*pow(r,2.6)*on*(.55+1.6*smoothstep(.05,0.,uR-u)),1.);}' }); const q = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 200, .22, 10), m); q.renderOrder = 5; return q; }); void gl;
    // 托架：一格一只
    for (let i = 0; i < 32; i++) { const a = (i + .5) / 32 * TAU; if (Math.abs(a - A0) < .1 || Math.abs(a - (B0 + TAU)) < .1 || Math.abs(a - C0) < TRAY * 1.1) continue; put(mg([chip(.05, .16, .20, .008).translate(0, -.06, 0), at(cyl(.092, .045, 14), 0, 0, 0, 0, 0, TAU / 4)]), a, K_.iron); }
    // 两处断口：一边固定的铜接头，一边带着短线的活头
    this.ends = [[1, A0], [-1, B0]].map(([s, a]) => { const m = s > 0 ? 1 : -1, W = HALF * LR; put(mg([at(cyl(.105, .16, 18), W * 1.35 * m, 0, 0, 0, 0, TAU / 4)]), a, K_.copper); put(mg([chip(.70, .05, .30, .01).translate(0, -.17, 0), chip(.05, .14, .22, .008).translate(-.26, -.1, 0), chip(.05, .14, .22, .008).translate(.26, -.1, 0)]), a, K_.iron); const g = new THREE.Group(); g.applyMatrix4(set(a)); g.scale.setScalar(1); add(mg([at(cyl(.112, .40, 20), 0, 0, 0, 0, 0, TAU / 4)]), K_.copper, g); add(mg([-.13, .13].map(x => at(cyl(.124, .05, 20), x, 0, 0, 0, 0, TAU / 4))), K_.bright, g); add(at(cyl(.074, .20, 12), -m * .28, 0, 0, 0, 0, TAU / 4), K_.black, g); this.root.add(g); g.userData.home = g.position.clone(); return g; });
    // 盖子和里面一排接头
    const cover = K_.steel.clone(); cover.onBeforeCompile = K_.steel.onBeforeCompile; cover.customProgramCacheKey = K_.steel.customProgramCacheKey; shell(cover); const trim = K_.iron.clone(); trim.onBeforeCompile = K_.iron.onBeforeCompile; trim.customProgramCacheKey = K_.iron.customProgramCacheKey; shell(trim); const C = [], D = [], n = 9; for (let i = 0; i < n; i++) { const a = C0 + (i - (n - 1) / 2) / (n / 2) * TRAY, w = TRAY * 2 / n * LR * 1.02; C.push(chip(w, .30, .34, .02).applyMatrix4(set(a, LR, LY - .01))); if (i % 2 === 0) D.push(chip(.05, .34, .38, .008).applyMatrix4(set(a, LR, LY - .01)), at(cyl(.024, .03, 6), 0, .16, .08).applyMatrix4(set(a, LR, LY)), at(cyl(.024, .03, 6), 0, .16, -.08).applyMatrix4(set(a, LR, LY))); } add(mg(C), cover); add(mg(D), trim);
    this.inn = new THREE.Group(); this.root.add(this.inn); const std = (c, m = .7, r = .4) => inner(new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), [.30, .30, .28]), cu = std(0xc87a45), st = std(0xb8c2c8), bk = std(0x20262b, .2, .7); { const P = []; for (let k = 0; k <= 16; k++) P.push(polar(C0 + TRAY * 1.05 * (1 - k / 8), LR, LY - .02)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 60, .045, 8), bk, this.inn); }
    this.good = []; const J = () => mg([chip(.17, .10, .10, .012), at(cyl(.030, .06, 6), 0, .075, .0)]); this.J = J; this.cu = cu; this.st = st; const pl = plate(3.6, 1.5); pl.applyMatrix4(set(C0, LR + .18, LY)); this.inn.add(pl);
    // 水塔：泵站那片的记号，高得过前面的线圈
    { const o = V(-15.4, -13, -38), leg = []; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; leg.push(at(cyl(.11, 10.5, 6), o.x + Math.cos(a) * 1.0, o.y + 5.2, o.z + Math.sin(a) * 1.0)); } add(mg([...leg, at(new THREE.SphereGeometry(1.7, 24, 14), o.x, o.y + 11.6, o.z), at(cyl(1.72, .9, 24), o.x, o.y + 11.2, o.z)]), new THREE.MeshBasicMaterial({ color: 0x18242c })); this.tower = add(mg([at(new THREE.TorusGeometry(1.78, .09, 6, 36), o.x, o.y + 11.7, o.z, TAU / 4), at(new THREE.TorusGeometry(1.78, .09, 6, 36), o.x, o.y + 10.8, o.z, TAU / 4), at(new THREE.SphereGeometry(.2, 10, 8), o.x, o.y + 13.5, o.z)]), glowM([.05, .1, .12])); }
    this.rail = new Rail(); this.root.add(this.rail.root); this.cable = new BlackCable(K_); this.cable.root.visible = false; this.root.add(this.cable.root);
  }
  // 盖子里每隔一段一只接头，其中一只歪着
  placeLoose() {
    const bad = this.hid.x3.a, N = 7, put = (g, m, a, t = 0) => { const x = axes(a), q = new THREE.Mesh(g, m), M = new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(LR, LY + .01)); q.applyMatrix4(M); if (t) q.rotateZ(t); this.inn.add(q); return q; };
    for (let i = 0; i < N; i++) { const a = C0 + (i / (N - 1) * 2 - 1) * TRAY * .92; if (Math.abs(a - bad) < .075) continue; put(mg([chip(.19, .15, .12, .014)]), this.cu, a); put(at(new THREE.CylinderGeometry(.042, .046, .05, 6), 0, 0, .085, TAU / 4), this.st, a); }
    this.tilt = put(mg([chip(.19, .15, .12, .014)]), this.cu, bad, .42); this.tilt.position.y += .05; const g = new THREE.Group(), x = axes(bad); g.applyMatrix4(new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(LR - .10, LY + .02))); g.add(new THREE.Mesh(at(new THREE.CylinderGeometry(.052, .058, .06, 6), 0, 0, 0, TAU / 4), this.st)); this.inn.add(g); this.loose = g.children[0]; this.looseG = g;
  }
  frame(dt) {
    const s = this.s, w = this.wires; [0, 1].forEach(i => { w[i].material.uniforms.uR.value = this.reach[i]; w[i].material.uniforms.uB0.value = this.fit[i ? 2 : 0] || this.cuts && this.cuts[i].st > 0 ? 0 : 1; if (!this.dark) { this.ends[i].position.copy(this.ends[i].userData.home); w[i].material.uniforms.uB0.value = 0; } });
    const x = this.hid && this.hid.x; this.inn.visible = !!(x && x.win); if (this.tilt && this.hid.st === 1) { const k = this.hid.p; this.looseG.position.y = LY + .02 + .03 * (1 - k); } if (this.tilt && x && !this.hid.done && this.inn.visible && Math.random() < dt * 16) G.fx.spark(this.hid.pos, 2, 1.2, [6, 3, 1]);
    { const k = s.lots[0].on ? 1 : s.lots[0].v * .6; this.tower.material.color.setRGB(.06 + .5 * k, .12 + 2.1 * k, .15 + 2.8 * k); }
    // 列车：等在桥上，车站一亮就滑进站
    const st = s.lots[2], R = this.rail; if (this.come) { const to = 17.4, d = R.x - to; R.x = Math.max(to, R.x - Math.min(16, 1.2 + d * 1.15) * dt); } else R.x = 38; R.frame(dt, st.on ? 1 : st.v * .7, this.come ? 1 : .22, this.come ? clamp((R.x - 17.4) / 4) : .15);
    if (!G.paused && this.come && R.x > 19 && Math.random() < dt * 30) G.fx.spark(V(R.x + 2, -4.6, -35.8), 2, 3, [7, 4, 1.4]);
  }
  after(t, dt) { const s = this.s; s.live = 1; s.amb = .62; if (G.state === 'lost') { s.live = 0; s.amb = 0; s.spin = Math.max(0, (s.spin || 0) - dt * 1.2); } this.reach = this.reach.map(v => Math.max(0, v - dt)); U.uSw.value = 1; }
  gone() { this.cable.dispose(); }
}
