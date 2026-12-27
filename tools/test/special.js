// Oil（油路）和 Timing（正时）的测试：用法写在 special.html 开头。每一行：做了什么、过没过、数字
import { Player } from './play.js';
const Q = new URLSearchParams(location.search), el = id => document.getElementById(id), box = el('box'), TAU = Math.PI * 2, IW = 0, GR = 1, XR = 4;
const breathe = () => new Promise(r => setTimeout(r, 30)), rows = []; let group = '', errs = [];
const say = (name, ok, note = '') => { rows.push({ group, name, ok: !!ok, note: String(note) }); el('now').textContent = `${group}　${name}`; };
const report = window.report = () => rows.map((r, i) => `${!i || rows[i - 1].group !== r.group ? `\n## ${r.group}\n` : ''}${r.ok ? '过　' : '不过'} ${r.name}${r.note ? '：' + r.note : ''}`).join('\n') + `\n\n${document.title}`;
const paint = () => { const G = [...new Set(rows.map(r => r.group))]; el('out').innerHTML = G.map(g => `<table><tr><th colspan="3">${g}</th></tr>${rows.filter(r => r.group === g).map(r => `<tr><td>${r.name}</td><td class="${r.ok ? 'ok' : 'no'}">${r.ok ? '过' : '不过'}</td><td>${r.note}</td></tr>`).join('')}</table>`).join(''); };

async function open([w, h]) {
  box.replaceChildren(); box.style.width = w + 'px'; box.style.height = h + 'px'; const f = document.createElement('iframe'); f.src = '../../v8.html?phone#full-0';
  f.addEventListener('load',()=>{
    const d=f.contentDocument, tag=d.createElement('script'); tag.type='module';
    tag.textContent=`import {Oil,Timing} from './js/v8/special.js';
      import * as faults from './js/v8/faults.js';
      window.SP={Oil,Timing,faults};`;d.head.append(tag);
  }); box.append(f); errs = []; let doc = null;
  for (let i = 0; i < 1300; i++) { // 四十秒
    const c = f.contentWindow; try { if (c.document !== doc) { doc = c.document; c.addEventListener('error', e => errs.push(e.message || '没载入：' + (e.target.src || e.target.href || '')), true); c.addEventListener('unhandledrejection', e => errs.push(String(e.reason))); if (!c.seen) { c.seen = 1; const o = c.console.error; c.console.error = (...a) => { errs.push(a.join(' ').slice(0, 200)); o.apply(c.console, a); }; } } if (c.JH && c.SP && c.JH.G.hud && c.document.getElementById('boot')?.classList.contains('ok')) return c; } catch (e) { } await breathe();
  } return null;
}

// 一只拇指，加上这里要用的几个动作。没有剧情、没有别的坏处，车速和水温都按住不动，只看这一处
class Hand extends Player {
  constructor(w, side) {
    super(w, { side }); const G = this.G = w.JH.G; if (w.rig) return; w.rig = 1; const fr = w.JH.frame; w.JH.frame = (a, b) => { if (G.state === 'play') { G.sim.d = 60; G.sim.T = .5; w.drive && w.drive(G.sim, a); } fr(a, b); };
  }
  // 开一局，把这一处加进去。drive 替队长每帧给 G.sim 填数
  async stage(k, arg, drive, hard) {
    const { G, w } = this; this.thumb.up(); w.drive = null; for (const t of ['grid1','ravenGrid1','shift','part','hold']) w.JH.UI.told[t] = 1; G.hard = !!hard; this.hud.host.again(); G.run = (function* () { for (;;) yield 1; })(); G.hush = true; G.grid=0; G.damage.due=()=>[]; G.sim.step=()=>{}; this.t0 = 0; await this.sec(1.7);
    this.n0 = this.count(); const f = this.f = new w.SP[k](...arg); w.drive = drive ? (s, dt) => drive(s, this.t0 += dt, f) : null; G.add(f); this.junk = new Set(); this.gone = 0; f.g.traverse(o => this.mind(o)); f.mark && f.mark.traverse(o => this.mind(o)); await this.sec(.8); return f;
  }
  mind(o) { for (const x of [o.geometry, o.material]) if (x && !this.junk.has(x)) { this.junk.add(x); x.addEventListener('dispose', () => { this.gone++; }); } }
  count() { let n = 0; this.w.JH.scene.traverse(() => n++); return n; }
  at() { return this.G.scr(this.f.a()); }
  async hitIt(dx = 0, dy = 0) { await this.until(() => this.hud.host.ready(), 2); const q = this.at(); await this.tap(q.x + dx, q.y + dy); await this.sec(.6); }
  get bit() { return this.look.t === this.f; }
  async bite() { for (let i = 0; i < 3 && !this.bit; i++) { await this.until(() => this.hud.host.ready(), 2); if (this.hud.tool !== this.need(this.f)) await this.tool(this.need(this.f)); await this.hitIt(); } return this.bit; }
  async seek() { await this.tool(XR); await this.until(() => this.look.d.hunt, 3); await this.hunt(); await this.sec(.8); return this.f.st === 1; }
  // 画圈：转几圈，一秒几圈，正数顺时针
  async spin(n, v = 1.2, stop) { const c = this.home(), T = this.thumb; let a = -1; T.down(c.x + 36 * Math.cos(a), c.y + 36 * Math.sin(a)); for (let i = 0; i < Math.abs(n) * 60 / v && !(stop && stop()); i++) { a += Math.sign(n) * v * TAU / 60; T.move(c.x + 36 * Math.cos(a), c.y + 36 * Math.sin(a)); await this.step(); } }
  async drag(l, stop) { const c = this.home(), T = this.thumb, W = this.w.innerWidth, x = Math.min(Math.max(c.x - l / 2, 24), W - 24 - l); T.down(x, c.y); for (let i = 1; i <= 40 && !(stop && stop()); i++) { T.move(x + l * i / 40, c.y); await this.step(); } }
  // 不管细节，照着界面修到好：和整局测试里的走法一样
  async auto(max = 60) {
    const f = this.f, h = this.hud, L = this.look, t0 = this.time; let none = 0; while (!f.done && this.time - t0 < max) {
      if (await this.story()) continue; if (L.t && !L.t.done) { await this.fix({ t: L.t }); continue; } const s = h.host.ready() ? this.spot() : null; if (s) { none = 0; await this.fix(s); continue; }
      await this.step(6); if (!h.host.ready() || L.t) continue; none++; if (none % 24 === 6) { await this.card(); const k = this.asked(); if (k >= 0 && !this.spot()) { await this.sec(.4); await this.tool(k); await this.sec(.9); } } else if (none % 24 === 16) await this.blank();
    } return f.done;
  }
  // 自己加的东西都没了：场景里的个数和加之前一样，用过的形状和材质都释放了，借的机位还了，凸轮轮转角还了
  clean() { const G = this.G, f = this.f, n = this.count(), a = []; if (n !== this.n0) a.push(`场景里多了 ${n - this.n0} 个`); if (this.gone < this.junk.size) a.push(`${this.junk.size - this.gone} 份没释放`); if (G.shots.duct && G.shots.duct.by) a.push('机位没还'); if (G.body.n.sprN.children[0].rotation.x || G.body.n.sprN.children[0].children.length) a.push('凸轮轮没还原'); if (G.faults.includes(f)) a.push('还留在故障表里'); return a.join('，'); }
}

// 队长每帧会给的数，在这里假装一下
const press = (s, f) => { s.oil = (s.oil ?? 1) + ((1 - .9 * f.clog) - (s.oil ?? 1)) * .06; };
const ROAD = { straight: (s, t, f) => { s.left = 0; press(s, f); }, left: (s, t, f) => { s.left = 1; press(s, f); }, mix: (s, t, f) => { s.left = t % 4.5 > 2 ? 1 : 0; press(s, f); } }, PIT = s => { s.stopped = true; };
const LIST = [
  ['油路：直道上修', 'Oil', [], ROAD.straight, p => p.auto()],
  ['油路：左弯里修', 'Oil', [], ROAD.left, p => p.auto()],
  ['油路：左弯直道来回换', 'Oil', [], ROAD.mix, p => p.auto()],
  ['油路：没给 left、oil', 'Oil', [], null, p => p.auto()],
  ['油路：拿错工具', 'Oil', [], ROAD.mix, async (p, f, ok) => {
    await p.tool(IW); await p.hitIt(); ok('没找到之前，拿扳手点不动它', !p.bit && f.st === 0); ok('找得到挡片', await p.seek()); await p.tool(IW); await p.hitIt(); ok('该用抓钳时拿扳手：不咬，只推近', !p.bit && f.st === 1 && p.G.cur === f); ok('换成抓钳咬得住', await p.bite());
    await p.drag(150, () => f.st > 1); p.thumb.up(); await p.sec(.3); ok('拖回原位', f.st === 2); await p.hitIt(); ok('该用扳手时拿抓钳：不咬', !p.bit && f.st === 2); return p.auto(); }],
  ['油路：找的时候换了别的工具', 'Oil', [], ROAD.mix, async (p, f, ok) => { await p.tool(XR); await p.sec(1); const v = p.G.view; await p.tool(GR); await p.sec(1); ok('换别的工具就退回全景，不卡在里面', v === 'duct' && p.G.view === 'all', `${v} → ${p.G.view}`); return p.auto(); }],
  ['油路：拖到一半松手', 'Oil', [], ROAD.left, async (p, f, ok) => {
    await p.seek(); await p.bite(); await p.drag(60); const u = f.u; p.thumb.up(); await p.sec(.8); ok('松手它自己溜回去', f.st === 1 && f.u > u + .1, `${u.toFixed(2)} → ${f.u.toFixed(2)}`); ok('还咬着', p.bit); await p.drag(150, () => f.st > 1); p.thumb.up(); await p.sec(.3); ok('再拖一次就到位', f.st === 2);
    await p.bite(); await p.spin(1); p.thumb.up(); const q = f.p; await p.sec(1); ok('拧到一半松手，进度留着', q > .2 && q < 1 && f.p === q, q.toFixed(2)); return p.auto(); }],
  ['油路：修到一半退回全景', 'Oil', [], ROAD.mix, async (p, f, ok) => { await p.seek(); await p.bite(); await p.blank(); if (p.G.cur) await p.blank(); await p.sec(1.2); ok('退得出来', !p.G.cur && p.G.view === 'all'); ok('全景里看得到圈', !!p.spot()); ok('全景里点得中', p.G.find(p.at().x, p.at().y) === f); return p.auto(); }],
  ['油路：找之前重开', 'Oil', [], ROAD.mix, async p => { await p.tool(XR); await p.sec(1); p.hud.host.again(); await p.step(3); return true; }, 1],
  ['油路：修到一半重开', 'Oil', [], ROAD.left, async p => { await p.seek(); await p.bite(); await p.drag(60); p.hud.host.again(); await p.step(3); return true; }, 1],
  ['油路：严苛', 'Oil', [], ROAD.mix, p => p.auto(), 0, 1],
  ['正时：停机时修', 'Timing', [4], PIT, p => p.auto()],
  ['正时：没给 stopped，机器还在转', 'Timing', [3], null, p => p.auto()],
  ['正时：往另一边跳的', 'Timing', [-3], PIT, p => p.auto()],
  ['正时：拿错工具', 'Timing', [4], PIT, async (p, f, ok) => { for (const k of [GR, XR]) { await p.tool(k); await p.hitIt(); ok(`拿${k === GR ? '抓钳' : '探针'}点：不咬，可以推近看`, !p.bit && f.r === 4 && p.G.cur === f); } return p.auto(); }],
  ['正时：转过头再转回来', 'Timing', [3], PIT, async (p, f, ok) => { await p.bite(); await p.spin(3, 2.5, () => f.r < -.9); const r = f.r; p.thumb.up(); await p.sec(.5); ok('甩快了会转过头', f.st === 0 && r < 0, `差 ${r.toFixed(1)} 齿`); ok('箭头和提示跟着反过来', f.s.dir === -1 && /逆/.test(f.hint()[1])); await p.spin(-3, .8, () => f.st); ok('转回来对得上', f.st === 1); p.thumb.up(); return p.auto(); }],
  ['正时：一直往反方向转', 'Timing', [4], PIT, async (p, f, ok) => { await p.bite(); await p.spin(-4, 1, () => f.st); ok('转一整圈也对得上', f.st === 1); p.thumb.up(); return p.auto(); }],
  ['正时：转到一半松手', 'Timing', [4], PIT, async (p, f, ok) => { await p.bite(); await p.spin(1, .7, () => f.r < 2.4); p.thumb.up(); await p.sec(.6); ok('松手落进最近的一齿', Math.abs(f.r - Math.round(f.r)) < .02 && f.r > .5, `还差 ${f.r.toFixed(2)} 齿`); ok('还咬着', p.bit); return p.auto(); }],
  ['正时：敲错节奏', 'Timing', [3], PIT, async (p, f, ok) => { await p.bite(); await p.spin(3, .9, () => f.st); p.thumb.up(); await p.sec(.4); for (let i = 0; i < 3; i++) { await p.until(() => f.q1 < .55 && f.q1 > .45, 3); await p.tap(p.home().x, p.home().y); await p.sec(.2); } ok('敲错三下：不算数，也不倒退', f.st === 1 && f.taps === 0 && f.miss === 3, `敲中 ${f.taps}，敲错 ${f.miss}`); return p.auto(); }],
  ['正时：乱敲一气', 'Timing', [3], PIT, async (p, f, ok) => { await p.bite(); await p.spin(3, .9, () => f.st); p.thumb.up(); await p.sec(.3); for (let i = 0; i < 30 && !f.done; i++) { await p.tap(p.home().x, p.home().y); await p.step(3); } ok('一圈最多算一下', f.taps <= f.beats + 1, `敲中 ${f.taps}，敲错 ${f.miss}`); return p.auto(); }],
  ['正时：敲到一半退回全景', 'Timing', [3], PIT, async (p, f, ok) => { await p.bite(); await p.spin(3, .9, () => f.st); p.thumb.up(); await p.until(() => f.q1 < .06, 3); await p.tap(p.home().x, p.home().y); const n = f.taps; await p.tool(GR); /* 敲的时候点哪都算敲，换一件工具才松开 */ await p.blank(); if (p.G.cur) await p.blank(); await p.sec(1.2); ok('敲过的留着', n === 1 && f.taps === 1); ok('全景里看得到圈', !!p.spot()); ok('全景里点得中', p.G.find(p.at().x, p.at().y) === f); return p.auto(); }],
  ['正时：转到一半重开', 'Timing', [4], PIT, async p => { await p.bite(); await p.spin(1, .7, () => p.f.r < 2.4); p.hud.host.again(); await p.step(3); return true; }, 1],
  ['正时：严苛', 'Timing', [4], PIT, p => p.auto(), 0, 1],
];

const tris = f => { let n = 0; const add = o => { if (o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }; f.g.traverse(add); f.mark && f.mark.traverse(add); return n; };
// 位置：全景里和别的故障隔多远，热区多大，真的画一遍有没有错
async function place(p, w) {
  const F = w.SP.faults, G = p.G, make = []; for (const n in F) if (typeof F[n] === 'function' && /^class/.test(String(F[n]))) for (const i of [0, 1]) try { const x = new F[n](i); if (x.steps && x.view === 'all' && x.a) make.push([n, x.a()]); } catch (e) { }
  let sum = 0; for (const [k, arg] of [['Oil', []], ['Timing', [4]]]) {
    const f = await p.stage(k, arg, k === 'Oil' ? ROAD.left : PIT); sum += tris(f); const D = make.map(([n, a]) => [n, G.gap(f.a(), a)]).sort((a, b) => a[1] - b[1]); say(`${k} 全景里最近的故障`, true, D.slice(0, 3).map(d => `${d[0]} ${Math.round(d[1])}`).join('，') + ' 像素（剧情里两处同时出现要隔 56）');
    const geo = w.JH.r.info.memory, r = w.JH.r.render; w.JH.r.render = p.render; await p.step(3); const a = geo.geometries; await p.step(60); say(`${k} 真的画出来，一秒里没有新建形状`, geo.geometries === a, `${a} → ${geo.geometries}`); if (k === 'Oil') { await p.tool(XR); await p.sec(1); p.thumb.down(w.innerWidth / 2, w.innerHeight * .64); await p.step(20); p.thumb.up(); } await p.step(3); w.JH.r.render = r; f.gone();
  }
  for (const [k, arg] of [['Oil', []], ['Timing', [4]]]) { const f = await p.stage(k, arg, PIT); if (k === 'Oil') { f.x.hit(); f.find(); await p.sec(1); G.go('all'); await p.sec(1); } const q = p.at(), n = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => G.find(q.x + 24 * Math.cos(i * TAU / 8), q.y + 24 * Math.sin(i * TAU / 8)) === f).length, B = G.hud.box.solid.filter((b, i) => i !== 6 && q.x > b.l - 22 && q.x < b.r + 22 && q.y > b.t - 22 && q.y < b.b + 22); say(`${k} 全景里的圈：四周 24 像素都点得中，离界面 22 像素以上`, n === 8 && !B.length && G.view === 'all', `${Math.round(q.x)},${Math.round(q.y)}，八个方向点中 ${n} 个`); f.gone(); }
  say('两处一共多少三角形', sum <= 6000, `${Math.round(sum)}，上限 6000`);
}

async function run(q = {}) {
  rows.length = 0; document.title = '在测'; window.DONE = false; const S = (q.size || '750x270,650x390,844x390').split(',').map(s => s.split('x').map(Number)), side = q.side ? [+q.side] : [1, -1], t0 = performance.now();
  for (const z of S) {
    group = z.join('×'); const w = await open(z); if (!w) { say('打得开', false, errs[0] || '四十秒没准备好'); continue; }
    for (const d of side) {
      group = `${z.join('×')} ${d > 0 ? '右手' : '左手'}`; const p = new Hand(w, d); try { if (!q.only && d === side[0]) await place(p, w); } catch (e) { say('量位置', false, String(e.stack || e).slice(0, 300)); }
      for (const [name, k, arg, drive, f, cut, hard] of LIST) {
        if (q.only && !name.includes(q.only)) continue; const n = errs.length, bad = []; let ok = false, t = 0; try { const x = await p.stage(k, arg, drive, hard); t = p.time; ok = await f(p, x, (s, v, note) => { if (!v) bad.push(s + (note ? `（${note}）` : '')); }); t = p.time - t; p.thumb.up(); if (!cut) await p.sec(1.6); } catch (e) { bad.push(String(e.stack || e).slice(0, 240)); }
        const c = p.clean(); if (!ok) bad.push(`没修好，停在第 ${p.f.st + 1} 步`); if (c) bad.push(c); if (errs.length > n) bad.push(...errs.slice(n, n + 2)); if (p.hud.on && !cut && p.G.cur) bad.push('修好以后镜头没退回去'); say(name, !bad.length, bad.join('；') || (cut ? '清干净了' : `用了 ${t.toFixed(1)} 秒`)); await breathe();
      }
      const K = p.look.kinds, pc = v => Math.round(v * 100) + '%'; for (const k of ['Oil', 'Timing']) { const r = K[k]; if (r) say(`${k} 没被手和界面挡住`, r.hand < .005 && r.tip < .005 && r.ui < .005 && !r.stuck, `零件被手挡 ${pc(r.hand)}，提示被手挡 ${pc(r.tip)}，零件被界面挡 ${pc(r.ui)}${r.at ? `（${r.at}）` : ''}`); }
      if (p.look.eyes) for (const [k, e] of Object.entries(p.look.eyes)) say('X光屏没被手挡住', e.z / e.n < .1 && e.w / e.n < .2, `坏处 ${pc(e.z / e.n)}，整屏 ${pc(e.w / e.n)}，${e.how}`); const B = Object.entries(p.look.bad); say('没有重叠、裁字、出屏，坏处不被压', !B.length, B.map(([k, o]) => `${k}${o.where ? `（${o.where}）` : ''} ${o.n} 次`).join('；')); p.free(true); paint();
    }
  }
  box.replaceChildren(); box.style.width = box.style.height = 0; const n = rows.filter(r => !r.ok).length; document.title = n ? `${n} 处不过` : '全部通过'; el('now').textContent = `${document.title}，用了 ${Math.round((performance.now() - t0) / 1000)} 秒`; paint(); window.DONE = true; return report();
}
window.run = run; if (Q.has('go')) run(Object.fromEntries(Q));
