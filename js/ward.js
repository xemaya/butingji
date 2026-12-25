// 接诊：挑一台机器，选工况，开工。机器清单在 machines.js；这里不认识任何一台具体的机器
import { clamp, lerp } from './kit.js';
import { MACHINES } from './machines.js';
import { RANK, LEVEL } from './words.js';
import { A } from './audio.js';
const el = id => document.getElementById(id), K = 'CBAS', SEG = h => h ? 'h' : 'n';
export const store = { get(k, d) { try { const v = localStorage.getItem('butingji.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.' + k, JSON.stringify(v)); } catch (e) { } } };
export const W = {
  list: MACHINES.filter(m => !m.page), i: 0, hard: false, recs: {}, fr: null,
  init(ui) {
    this.ui = ui; this.hard = !!store.get('hard', false); const D = el('deck'), T = el('tabs'), stop = e => e.stopPropagation(); for (const q of [D, T, el('grid')]) q.addEventListener('touchmove', stop, { passive: true }); // 整页禁止滚动，这三处放行
    D.addEventListener('scroll', () => { if (this.sf) return; this.sf = requestAnimationFrame(() => { this.sf = 0; this.glide(); }); }, { passive: true });
    D.addEventListener('click', e => { if (this.dg) return; const c = e.target.closest('.mc'); if (c && +c.dataset.i !== this.i) this.to(+c.dataset.i); }); T.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { A.sel(); this.to(+b.dataset.i); } });
    D.addEventListener('pointerdown', () => { this.aim = null; }); this.drag(D);
    let wt = 0; D.addEventListener('wheel', e => { if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; e.preventDefault(); const t = performance.now(); if (t - wt < 220 || Math.abs(e.deltaY) < 8) return; wt = t; this.to(this.i + Math.sign(e.deltaY)); }, { passive: false });
    const H = el('hard'); H.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const h = b.dataset.h === '1'; if (h === this.hard) return; this.hard = h; store.set('hard', h); A.sel(); this.ui.buzz(8); this.panel(); this.marks(); });
    H.addEventListener('keydown', e => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); const b = H.children[this.hard ? 0 : 1]; b.click(); b.focus(); });
    el('all').addEventListener('click', () => this.board(true)); el('b-x').addEventListener('click', () => this.board(false)); el('grid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; A.sel(); this.board(false); this.to(+b.dataset.i, true); });
    el('w-go').addEventListener('click', () => { A.start(); A.stamp(); this.ui.begin(this.list[this.i], this.hard); });
    addEventListener('keydown', e => { if (this.ui.app.dataset.s !== 'ward' || this.ui.cutting) return; const b = !el('board').hidden; if (e.key === 'Escape') b ? this.board(false) : this.ui.home(); else if (!b && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) this.to(this.i + (e.key === 'ArrowRight' ? 1 : -1)); });
    addEventListener('resize', () => this.ui.app.dataset.s === 'ward' && this.fit()); addEventListener('message', e => this.mail(e)); this.probe();
  },
  // 独立页面的机器，文件在才列出来
  async probe() { const ok = await Promise.all(MACHINES.map(m => !m.page || fetch(m.page).then(r => r.ok, () => false))), cur = this.list[this.i]; this.list = MACHINES.filter((m, i) => ok[i]); const last = store.get('machine', ''); this.i = Math.max(0, this.list.findIndex(m => m.id === (this.touched ? cur.id : last))); this.build(); this.ui.offer(); },
  // ---- 成绩 ----
  key: m => m.page ? 'best.' + m.id : 'best', // 发动机沿用最早的键，玩家以前的成绩还在
  rec(m) { return this.recs[m.id] || (this.recs[m.id] = store.get(this.key(m), {})); },
  save(m, hard, rank, score) { const r = this.rec(m), s = SEG(hard), o = r[s]; r[s] = { score: Math.max(score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(rank) ? o.rank : rank }; store.set(this.key(m), r); return { first: !o, top: !o || score > o.score }; },
  next(h = this.hard) { const L = this.list, s = SEG(h); return L.find(m => !this.rec(m)[s]) || L.reduce((a, m) => { const p = this.rec(m)[s], q = this.rec(a)[s]; return K.indexOf(p.rank) < K.indexOf(q.rank) || (p.rank === q.rank && p.score < q.score) ? m : a; }); }, // 先修没修过的，都修过了就补成绩最差的
  // ---- 画面 ----
  build() {
    const L = this.list, pad = i => String(i + 1).padStart(2, '0'); el('w-n').textContent = L.length > 1 ? `共 ${L.length} 台` : '';
    el('deck').innerHTML = L.map((m, i) => `<div class="mc" data-i="${i}"><div class="ph"><span>${pad(i)}</span></div><img alt="" draggable="false"><i class="lv l${m.level}">${LEVEL[m.level]}</i><em hidden>建议先修</em><div class="tx"><b>${m.name}</b><p>${m.complaint}</p><small>大约 ${m.minutes} 分钟</small></div></div>`).join(''); this.cards = [...el('deck').children];
    this.cards.forEach(c => { const g = c.querySelector('img'); g.addEventListener('load', () => c.classList.add('ok')); g.addEventListener('error', () => g.remove()); });
    el('tabs').innerHTML = L.map((m, i) => `<button type="button" role="tab" data-i="${i}">${m.name}</button>`).join(''); this.tabs = [...el('tabs').children]; this.marks(); this.fit();
  },
  marks() { const nx = this.next(); this.cards && this.cards.forEach((c, i) => c.querySelector('em').hidden = this.list.length < 2 || this.list[i] !== nx); },
  show() { el('board').hidden = true; this.aim = null; this.i = clamp(this.i, 0, this.list.length - 1); this.marks(); this.fit(); },
  // 放得下就全摆在中间，放不下就左右滑
  fit() {
    const D = el('deck'); if (!D.clientWidth || !this.cards || !this.cards.length) return; D.classList.remove('still'); const w = this.cards[0].offsetWidth, g = parseFloat(getComputedStyle(D).columnGap) || 0, n = this.cards.length; this.pitch = w + g; this.still = n * w + (n - 1) * g <= D.clientWidth - 32; D.classList.toggle('still', this.still); D.style.setProperty('--pad', `${Math.max(16, (D.clientWidth - w) / 2)}px`); if (this.still) D.scrollLeft = 0;
    const T = el('tabs'), a = el('all'); a.hidden = true; T.parentNode.classList.remove('more'); const more = T.scrollWidth > T.clientWidth + 1; a.hidden = !more; T.parentNode.classList.toggle('more', more); a.textContent = `全部 ${n} 台`; this.jump(); this.sel(this.i, true); this.cards.forEach(c => c.q = null); this.glide();
  },
  jump(soft) { if (!this.still) el('deck').scrollTo({ left: this.i * this.pitch, behavior: soft ? 'smooth' : 'instant' }); },
  to(i, far) { i = clamp(i, 0, this.list.length - 1); const d = Math.abs(i - this.i); this.touched = true; if (this.still) { this.sel(i); return; } if (i === this.i) return; if (far || d > 2) { this.i = i; this.jump(); this.sel(i, true); store.set('machine', this.list[i].id); } else { this.aim = i; this.sel(i); el('deck').scrollTo({ left: i * this.pitch, behavior: 'smooth' }); } }, // 先认定这台，再滑过去；没滑到就点开工也不会开错
  glide() { if (this.still || !this.pitch) return; const x = el('deck').scrollLeft / this.pitch, i = clamp(Math.round(x), 0, this.list.length - 1); this.cards.forEach((c, k) => { const d = Math.min(1, Math.abs(k - x)), q = Math.round(d * 40) / 40; if (c.q !== q) { c.q = q; c.style.setProperty('--d', q); } }); if (this.aim != null) { if (i !== this.aim) return; this.aim = null; } if (i !== this.i) { this.touched = true; this.ui.buzz(6); this.sel(i); } else this.near(); },
  sel(i, first) {
    this.i = i; this.cards.forEach((c, k) => { c.classList.toggle('on', k === i); if (this.still) c.style.setProperty('--d', k === i ? 0 : .8); }); this.tabs.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; }); const T = el('tabs'), b = this.tabs[i]; T.scrollTo({ left: b.offsetLeft - (T.clientWidth - b.offsetWidth) / 2, behavior: first ? 'instant' : 'smooth' });
    if (!first) store.set('machine', this.list[i].id); this.panel(); this.near(first);
  },
  // 鼠标按住拖动翻页。手指走浏览器自己的滑动，不经过这里
  drag(D) {
    let p = null; const end = e => {
      if (!p || e.pointerId !== p.id) return; const q = p, dx = e.clientX - q.x; p = null; if (!q.on) return; setTimeout(() => { this.dg = 0; }); D.classList.remove('drag'); const v = performance.now() - q.t < 90 ? q.v : 0, go = Math.abs(dx) > 44 || Math.abs(v) > .35 ? -Math.sign(Math.abs(v) > .35 ? v : dx) : 0;
      if (this.still) { D.style.transform = ''; if (go) { A.sel(); this.to(q.i + go); } return; }
      const w = Math.round((q.s - dx) / this.pitch), i = clamp(Math.abs(w - q.i) > 1 ? w : q.i + go, 0, this.list.length - 1); this.aim = i; if (i !== this.i) this.sel(i); D.scrollTo({ left: i * this.pitch, behavior: 'smooth' }); clearTimeout(this.dt); this.dt = setTimeout(() => D.classList.remove('free'), 520); // 滑到位了再打开吸附，不然会一下跳过去
    };
    D.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; p = { id: e.pointerId, x: e.clientX, s: D.scrollLeft, i: this.i, v: 0, t: 0, lx: e.clientX }; });
    D.addEventListener('pointermove', e => {
      if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, t = performance.now(); if (!p.on) { if (Math.abs(dx) < 5) return; p.on = this.dg = 1; D.setPointerCapture(p.id); clearTimeout(this.dt); D.classList.add('drag'); D.classList.toggle('free', !this.still); }
      if (t > p.t) p.v = lerp((e.clientX - p.lx) / Math.max(1, t - (p.t || t - 16)), p.v, .4); p.t = t; p.lx = e.clientX; if (this.still) D.style.transform = `translateX(${(Math.sign(dx) * 46 * (1 - Math.exp(-Math.abs(dx) / 130))).toFixed(1)}px)`; else D.scrollLeft = p.s - dx;
    });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) D.addEventListener(k, end);
  },
  // 大图只取眼前这张和左右各一张，停稳了才取
  near(now) { clearTimeout(this.nt); this.nt = setTimeout(() => { for (let k = this.i - 1; k <= this.i + 1; k++) { const c = this.cards[k], g = c && c.querySelector('img'); if (g && !g.getAttribute('src')) g.src = this.list[k].card; } }, now ? 0 : 140); },
  panel() {
    const m = this.list[this.i], r = this.rec(m)[SEG(this.hard)], H = el('hard'); el('best').innerHTML = r ? `<small>最好成绩</small><b>${RANK[r.rank]}</b><span>${r.score} 分</span>` : `<small>${this.hard ? '严苛' : '标准'}工况</small><b class="no">还没修过</b>`; H.classList.toggle('on', this.hard); [...H.children].forEach((b, i) => { const c = !!i === this.hard; b.setAttribute('aria-checked', c); b.tabIndex = c ? 0 : -1; });
    el('w-go').lastElementChild.textContent = this.hard ? '没有提示，恶化更快' : '全程有提示';
  },
  board(v) {
    const b = el('board'); b.hidden = !v; if (!v) { this.tabs[this.i].focus({ preventScroll: true }); return; } A.sel(); const nx = this.next(); el('grid').innerHTML = this.list.map((m, i) => { const r = this.rec(m)[SEG(this.hard)]; return `<button type="button" class="l${m.level}${i === this.i ? ' on' : ''}" data-i="${i}"><b>${m.name}</b><small>${r ? RANK[r.rank] : m === nx ? '建议先修' : '还没修过'}</small></button>`; }).join(''); el('grid').children[this.i].focus();
  },
  // ---- 独立页面 ----
  open(m, hard) { const f = this.fr = document.createElement('iframe'); f.id = 'page'; f.title = m.name; f.allow = 'autoplay; fullscreen'; f.src = `${m.page}#full-${hard ? 1 : 0}`; f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch (e) { } }); this.fm = m; this.ui.app.append(f); this.guard(f); },
  guard(f) { // 下载慢或失败时给条退路：四秒还没进游戏就出现「回接诊」，进了游戏自动收走
    const b = this.gb = document.createElement('button'), t0 = performance.now(); b.type = 'button'; b.id = 'page-x'; b.textContent = '回接诊'; b.hidden = true; b.addEventListener('click', () => { A.sel(); this.leave(''); }); this.ui.app.append(b);
    const iv = this.gt = setInterval(() => { const t = performance.now() - t0; let ok = false; try { ok = !!f.contentWindow.JH; } catch (e) { ok = t > 3e4; } if (ok) { clearInterval(iv); b.remove(); } else if (t > 4000) b.hidden = false; }, 250);
  },
  leave(s) { if (this.leaving) return; this.leaving = 1; this.ui.back(() => { this.leaving = 0; this.close(); }, s); },
  close() { clearInterval(this.gt); if (this.gb) { this.gb.remove(); this.gb = null; } if (this.fr) { this.fr.remove(); this.fr = null; } },
  mail(e) { // 只认这个 iframe 发来的：{ from, type: 'done' | 'exit', caseId, hard, rank, score }
    const d = e.data, m = this.fm; if (!this.fr || e.source !== this.fr.contentWindow || !d || d.from !== m.id || (d.type !== 'done' && d.type !== 'exit') || this.leaving) return; let s = ''; if (d.type === 'done' && Object.hasOwn(RANK, d.rank) && Number.isFinite(d.score)) { const q = this.save(m, !!d.hard, d.rank, Math.max(0, Math.round(d.score))); s = `${m.name}出院：${RANK[d.rank]}${q.top && !q.first ? '，新纪录' : ''}`; }
    this.leave(s);
  },
};
