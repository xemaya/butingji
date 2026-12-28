// 眼睛：记下界面这一帧交出来的数据和画出来的手势图，量遮挡、重叠、裁字、出屏。只认识 js/hud.js，不认识任何机器
const NAME = { num: '数字', gas: '油压或氧气', mate: '助手', cards: '故障牌', tip: '提示', mini: '小图', pz: '暂停', rail: '工具栏', act: '临时按钮', eye: '看穿', part: '新零件', pal: '头像', say: '头像的话', ask: '问话' };
const hit = (a, b, g = 0) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > g && Math.min(a.b, b.b) - Math.max(a.t, b.t) > g, inside = (b, x, y, m = 0) => x > b.l - m && x < b.r + m && y > b.t - m && y < b.b + m;
const disc = (p, r, f) => { let n = 0, k = 0; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const x = i / 6 * r, y = j / 6 * r; if (x * x + y * y > r * r) continue; n++; f(p.x + x, p.y + y) && k++; } return k / n; }; // 圆里有百分之几满足 f
const over = (b, f) => { let k = 0; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 4; j++) f(b.l + (b.r - b.l) * i / 10, b.t + (b.b - b.t) * j / 4) && k++; return k / 55; };

const HOW = { turn: '画圈', drag: '拖', trace: '描线', paint: '片区涂抹', hold: '按住', tap: '敲', pump: '拉推' };

export class Look {
  constructor(win) {
    const h = this.hud = win.JH.G.hud, me = this; this.w = win; this.d = {}; this.pen = {}; this.bad = {}; this.kinds = {}; this.still = this.age = 0; this.n = 0; this.wide = true; // wide：镜头在全景。推近以后别处的坏点不在画面里是正常的，不查
    this.undo = []; const wrap = (o, k, f) => { const own = Object.hasOwn(o, k), m = o[k]; if (!m) return; o[k] = (...a) => f(m, o, a); this.undo.push(() => { if (own) o[k] = m; else delete o[k]; }); };
    for (const [k, v] of [['home', true], ['bite', false], ['see', false], ['at', false]]) wrap(h.host, k, (m, o, a) => { const r = m.apply(o, a); if (k !== 'at' || r) me.wide = v; return r; });
    wrap(h, 'frame', (m, o, [dt, d]) => { me.d = d; me.part = null; m.call(o, dt, d); });
    for (const k of ['mark', 'gauge', 'turn', 'arrow', 'path', 'level', 'beat']) wrap(h.pen, k, (m, o, a) => { me.pen[k] = a; if (k === 'path') me.part = a[0][0]; else if (k !== 'level') me.part ||= { x: a[0], y: a[1] }; m.apply(o, a); }); // part：手上这处的圈画在哪，就当零件在那里
  }
  get t() { return this.hud.grip.t; } get mode() { return this.hud.grip.mode; }
  kind(t) { return t.constructor.name; }
  rec(t) { const r = this.kinds[this.kind(t)] ||= { n: 0, m: 0, hand: 0, tip: 0, ui: 0, stuck: 0, how: [] }, k = this.hud.o.tools[this.hud.tool], s = k && t === this.t && k.name + HOW[this.mode]; if (s && !r.how.includes(s)) r.how.push(s); return r; } // n 修好几次，m 按着时量了几次
  worst(k, v = 1, where = '') { const o = this.bad[k] ||= { v: 0, n: 0, where }; o.n++; if (v > o.v) { o.v = v; o.where = where; } }
  rect(e) { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }
  seen(e) { if (!e || !e.offsetWidth || e.classList.contains('off') || e.classList.contains('gone')) return false; const s = this.w.getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .15; }
  boxes() { // 现在看得见的界面，一块一个矩形；e 是有字的，要查裁字
    const E = this.hud.e, o = []; for (const k in NAME) { const e = E[k]; if (!this.seen(e)) continue; if (k === 'cards') for (const c of e.children) this.seen(c) && c.textContent && o.push({ n: '故障牌', b: this.rect(c), e: c }); else if (k === 'mate') { const p = e.querySelector('p'); this.seen(p) && o.push({ n: '助手的话', b: this.rect(p), e: p }); o.push({ n: '助手', b: this.rect(e.querySelector('.h-face')) }); } else o.push({ n: NAME[k], b: this.rect(e), e: k === 'mini' ? null : e }); } return o;
  }
  // 每走几帧量一次。thumb 是那根拇指；镜头停稳、咬住或松开过了 0.7 秒才量
  check(thumb, dt) {
    const h = this.hud, t = this.t, key = t || 'all'; if (key !== this.key || !h.host.ready()) this.still = 0; if (key !== this.key) { this.key = key; this.age = 0; if (t) this.wide = false; } this.still += dt; this.age += dt; if (!h.on || h.paused || h.calling || h.les || this.d.seeing) { this.still = 0; return; } this.n++; const W = h.W, H = h.H, B = this.boxes();
    for (const { n, b, e } of B) { if (b.l < -1 || b.t < -1 || b.r > W + 1 || b.b > H + 1 && n !== '工具栏') this.worst('出屏：' + n); if (e && e.scrollWidth > e.clientWidth + 2 && this.w.getComputedStyle(e).overflow !== 'visible') this.worst('裁字：' + n, 1, e.textContent); }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (!(B[i].n === '助手的话' && B[j].n === '助手') && !(B[i].n === '头像' && B[j].n === '头像的话') && hit(B[i].b, B[j].b, 1)) this.worst(`重叠：${B[i].n}和${B[j].n}`, 1, (B[i].e || B[j].e)?.textContent.slice(0, 16));
    { const l = this.d.hunt; if (l && l.see && l.q && H < 600 && thumb.on) { const e = this.eyes ||= {}, k = e[l.what || l.kind] ||= { n: 0, z: 0, w: 0 }; k.n++; k.how = `${l.kind} 手 ${Math.round(thumb.x)},${Math.round(thumb.y)} 屏 ${Math.round(l.q.x)},${Math.round(l.q.y)}`; k.z += disc(l.see, 18, (x, y) => thumb.covers(x, y)); k.w += over({ l: l.q.x - l.w, r: l.q.x + l.w, t: l.q.y - l.h, b: l.q.y + l.h }, (x, y) => thumb.covers(x, y)); } } // 拿探针找到坏处的那一刻，屏里坏的那处、整块屏被手挡住多少
    if (this.still < .3 || this.age < .7) return;
    if (t && !t.done && this.part) {
      const p = this.part, k = this.rec(t), ui = disc(p, 34, (x, y) => B.some(q => inside(q.b, x, y))); if (ui > k.ui) { k.ui = ui; k.at = B.filter(q => disc(p, 34, (x, y) => inside(q.b, x, y))).map(q => q.n).join('、') + ` ${Math.round(p.x)},${Math.round(p.y)}`; } if (p.x < 34 || p.y < 20 || p.x > W - 34 || p.y > H - 20) this.worst('零件出屏', 1, `${this.kind(t)} ${Math.round(p.x)},${Math.round(p.y)}`);
      if (H < 600 && thumb.on && !h.grip.wait && thumb.since > .1) { // 高度 600 以上是电脑，用鼠标，不量手
        k.m++; k.hand = Math.max(k.hand, disc(p, 34, (x, y) => thumb.covers(x, y))); if (this.seen(h.e.tip)) k.tip = Math.max(k.tip, over(this.rect(h.e.tip), (x, y) => thumb.covers(x, y))); }
    } else if (!t && this.wide && !this.w.JH.G.cur && !this.d.notes) for (const s of this.d.spots || []) { const q = B.find(q => inside(q.b, s.x, s.y, 10)); if (q) this.worst('坏处被压：' + q.n, 1, this.kind(s.t)); if (s.x < 10 || s.y < 10 || s.x > W - 10 || s.y > H - 10) this.worst('坏处出屏', 1, this.kind(s.t)); }
  }
}
