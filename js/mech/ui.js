// 左上：桥还能扛多少。右上：俯视的四只脚，哪条腿吃劲一眼看见。左下：撑住、落脚、迈步。
import { TAU, clamp, lerp } from '../kit.js';
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { TOOLS, GR, PU } from './tools.js';
import { shots, draw, tip, marks } from '../chain.js';
import { G } from './game.js';
import { grip } from './bite.js';
import { ending } from './story.js';
const W = 104, H = 62, POS = { rf: [79, 45], lf: [79, 17], rr: [25, 45], lr: [25, 17] };
const heat = v => v < .06 ? '#5cc6e8' : v < .60 ? '#54d69a' : v < .84 ? '#ffc04a' : '#ff5a3c';
export const home = link('mech', { start(hard, best) { UI.best = best || 0; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) });
export const UI = {
  best: 0, told: store.get('mech.told', {}), tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('mech.told', this.told); },
  init(icons) {
    if (home.inside) G.host.next = () => { const hard = G.hard; G.menu(); home.send('next', { hard }); }; this.flip = ['落脚', '撑住'];
    G.hud = new Hud({ app: document.getElementById('app'), cv: document.getElementById('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })), unit: '格', mini: [W, H], host: G.host, parts: GR, partner: { name: '石叔', flip: this.flip, face: Object.fromEntries(['calm', 'alert', 'panic', 'joy'].map(k => [k, 'assets/crew/shi-' + k + '.webp'])) } }); A.mute = G.hud.mute;
    for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (window.JH_BOT || G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true });
  },
  go(hard) { if (G.show.active) G.show.stop(); if (!window.JH_BOT) A.start(); G.start(hard); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } G.menu(); home.send('exit'); },
  result() {
    if (G.state === 'lost') { G.hud.fail({ pod: '舱滑出护栏，掉下去了', sunk: '后脚又踩穿，机甲卡死了', slip: '踏空太多次，桥塌了', buckle: '腿撑得太久，把缆压断了', idle: '腿一直没抬起来，桥烧断了', burn: G.sim.ep === 4 && !G.sim.gone ? '一直拖着坏腿，桥先断了' : '桥烧断了，差几步没走完' }[G.why] || '桥塌了', Math.round(G.sim.ratio * 100)); return; }
    const k = 'evac.end.' + G.ep + (G.ep === 4 && G.late ? 'l' : ''), done = () => { const { rank, score, note } = G.res; A.stamp(); G.hud.win({ rank, score, note, next: false }); home.send('done', { hard: !!G.hard, rank, score }); }; if (this.told[k]) done(); else G.hud.call(G.ep === 4 ? ending[G.late ? '4late' : 4] : ending[G.ep], () => { this.tell(k); done(); });
  },
  goal() {
    if(G.objective)return G.objective;
    const s = G.sim, f = G.first(), up = s.k > .5; if (s.leaving) return '踏上对岸'; if (s.jam) return '焊好垫梁'; if (s.phase === 'stuck' || s.phase === 'sunk') return '把脚拔出来'; if (s.moving && !f) return '往前迈步';
    if (s.ep === 2) return f?.again ? '重搭断梁' : f?.scan && f === (G.cur || f) && s.over < .5 ? '照清横梁' : up ? s.lead === 'rr' ? '给后脚找好梁' : '给前脚找落点' : s.lead === 'rr' ? '该迈后脚了' : '该迈前脚了';
    if (s.ep === 3) return s.strap[0] + s.strap[1] >= 2 ? '走到石墩上' : up ? s.lead === 'rf' ? '趁松收扣带' : '快迈过左脚' : s.lead === 'rf' ? '抬右脚收带子' : '先迈左脚';
    if (s.ep === 4) return s.cross ? up ? '看准对岸落脚' : '最后一步' : G.cur?.shed ? '卸掉坏腿' : s.atEdge && !s.gone ? '卸掉坏腿' : s.gone ? '三条腿往前走' : s.good > 0 ? `还能走 ${s.good} 步` : '修它，还是卸它';
    if (s.ready) return up ? '看准落脚点' : '抬腿迈步'; if (f?.lock) return f.s.k === 2 ? '烧红锁销' : up ? '拔出锁销' : '先抬起腿'; return f ? '修好机甲' : '稳住机身';
  },
  button() {
    if(G.lockKey&&G.sim.phase==='stand')return {v:0,on:false,stuck:G.lockKey};
    const s = G.sim, step = s.ready ? '迈步' : '落脚'; if (this.flip[0] !== step) { this.flip[0] = step; G.hud.palText(); } if (s.leaving) return { v: 0, line: 1, busy: '上岸中', on: 0 };
    const busy = s.jam ? '脚陷住了' : { lift: '抬腿中', lower: '落脚中', swing: '迈步中', walk: '跟上中', stuck: '拔脚中', sunk: '下陷中' }[s.phase] || '', up = s.phase === 'raised', top = G.first(), sure = s.solid && s.known; let advice = '';
    if (up) advice = s.ready ? s.swayOn || s.ep === 2 || s.cross ? sure ? '踩得实' : '' : s.ep === 3 && s.lead === 'lf' && s.strap[0]+s.strap[1]<2 ? '舱在滑' : '' : s.over > .62 ? '快撑不住' : '';
    else if (s.phase === 'stand' && s.over < .35) { const f = G.cur || top, other = G.faults.some(q => !q.lock && !q.lift && !q.opt && !q.scan && !q.done); if (s.ep === 1 && s.ready && !other) advice = '可以走了'; else if (f?.blocked && (!other || G.cur === f) && !(f.sideways && s.lead !== 'rf')) advice = f.sideways ? '抬右脚' : f.shed ? '抬空再切' : '锁销受力'; else if (s.ep > 1 && s.gone && !other) advice = '可以走了'; }
    if(s.ep===4&&!busy&&!G.cur&&!s.ashore){
      if(!G.episode.test&&!up)advice='抬脚试梁';
      else if(s.ready&&!up)advice='准备迈步';
      else if(s.ready&&up&&s.solid)advice=s.cross?'现在跨':'落点稳';
    }
    return { v: s.over, line: .66, busy, advice, on: up, want: up && (s.ready ? sure && !!advice : s.over > .62), returnCue: true };
  },
  frame(dt) {
    if (G.over) { G.hud.frame(dt, {}); return; } const s = G.sim, bit = grip.t, top = G.first(), hide = G.cutscene || s.phase === 'swing' || s.leaving || s.phase === 'stuck' || s.phase === 'sunk' || G.pre > 0, F = G.faults.filter(f => !f.blind&&!f.dead&&!f.done && (!G.cur || G.cur === f));
    const spots = bit || hide && !G.cur ? [] : F.map(f => { const a = G.scr(!G.cur && f.mid ? f.mid() : f.a()); return { t: f, x: a.x, y: a.y, r: G.cur ? marks.R(a, f) : 20, top: f === top && !this.loaded(f) && !(f.shed && !G.cur && G.gain(f) < 1), }; }), aid = shots.look(G.port);
    G.hud.frame(dt, {
      instruction: G.instruct || (s.phase !== 'raised' || !s.ready || s.solid && s.known ? '' : s.ep === 2 ? s.known ? s.heavy ? '后脚踩绿梁，黄的只撑一回' : '等脚印荡到亮梁上' : '还没照过，看不清' : s.cross ? '等桥荡过去，脚印变绿' : '桥在晃，等脚印变绿'), main: s.ep===4&&s.ashore ? Number(G.rig.clips[0])+Number(G.rig.clips[1]):s.left, record: Math.round(s.ratio * 100), recordMeter: '主缆承力', recordUnit: '%', measure: s.ashore ? '托架锁紧' : s.ep === 4 ? '离对岸' : '离石墩', unit:s.ashore?'/ 2 边':'格',mile:s.ashore?0:1, progress: G.progress(), objective: this.goal(), rate: 0, bar: 1 - s.left / s.P0, low: false, drop: false, mini: g => this.mini(g), act: this.button(),
      cards: hide ? [] : G.faults.filter(f => !f.done).map(f => ({ text: f.label, w: G.gain(f), t: f })), spots, tip: this.tip(bit), shots: shots.pips(), aid, fog: null, hunt: G.episode.channel?.x?.on?G.episode.channel.x.look:null, part: null,
      draw: p => { this.legs(p.g);
        G.script.draw?.(p,G);if(G.episode.channel?.x?.on)G.episode.channel.x.draw(p); if (aid && G.tool === PU && !bit && !shots.still) shots.draw(p); if (!G.leave) draw(p, bit); },
    });
  },
  // 腿还压着：只突出左下的撑住，锁销和抓钳先不亮
  loaded(f) { return !!f?.blocked; },
  // 锁销还吃着劲：手势提示换成“先撑住”，免得一边叫拔一边拔不动
  tip(bit) { const t = tip(bit), f = t?.target || bit || G.cur; if (this.loaded(f) || !G.cur && this.loaded(G.first())) return !G.cur && !bit ? null : { ...(t || { key: 'loaded' }), tool: [].concat(f.need())[0], target: f, quietTool: true, waiting: true, text: G.sim.phase === 'lift' && !f.sideways ? '等脚离地' : f.wait || '先点撑住，抬空再拔' }; return t; },
  // 脚边的承重弧：抬腿以后才显，三条腿一条条变红
  legs(g) { const s = G.sim; if (s.k < .25 || s.leaving || s.moving && s.phase !== 'swing') return; const a = clamp((s.k - .25) * 2); for (const k in POS) { if (k === s.lead || k === 'rr' && s.gone) continue; const f = s.feet[k], p = G.scr(VEC.set(f.x, 1.02, f.z + .3)), v = s.strain(k), r = clamp(p.k * .30, 9, 26); if (p.x < 0 || p.x > G.w) continue; g.globalAlpha = a; g.lineCap = 'butt'; g.lineWidth = 7; g.strokeStyle = 'rgba(9,15,17,.8)'; g.beginPath(); g.arc(p.x, p.y, r, -TAU * .62, TAU * .12); g.stroke(); g.lineWidth = 4; g.strokeStyle = heat(v); g.beginPath(); g.arc(p.x, p.y, r, -TAU * .62, -TAU * .62 + TAU * .74 * v); g.stroke(); } g.globalAlpha = 1; g.lineCap = 'round'; const m = s.mark; if (m) this.path(g, m); },
  // 抬着的脚到脚印，一串往前跑的虚线。颜色和「迈步」一起变
  path(g, m) { const s = G.sim, a = G.scr(VEC.set(s.feet[s.lead].x, s.feet[s.lead].y, s.feet[s.lead].z)), b = G.scr(VEC.set(m.b - s.travel, .1, s.feet[s.lead].z)), c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - (b.x - a.x) * .22 }; for (const [w, col] of [[5, 'rgba(8,14,15,.7)'], [2.6, m.ok ? '#3dff8c' : m.dim ? '#a9b4b6' : '#ffb03a']]) { g.lineWidth = w; g.strokeStyle = col; g.setLineDash([7, 7]); g.lineDashOffset = -G.now * 34; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(c.x, c.y, b.x, b.y); g.stroke(); } g.setLineDash([]); },
  mini(g) {
    const s = G.sim, dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }; g.fillStyle = 'rgba(10,18,20,.84)'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill();
    g.fillStyle = '#d79020'; g.beginPath(); g.roundRect(31, 22, 42, 18, 5); g.fill(); const pd = s.pod || 0; g.fillStyle = pd > 2 ? '#ff5a3c' : pd > 1.2 ? '#ffc04a' : '#efe6d2'; g.beginPath(); g.roundRect(36, 25 + pd * 5, 24, 12, 6); g.fill(); if (s.ep === 3) { g.fillStyle = 'rgba(255,90,60,.8)'; for (let x = 32; x < 66; x += 5) g.fillRect(x, 53, 3, 1.6); }
    for (let i = 0; i < 4; i++) { const x = 40 + i * 8; g.strokeStyle = i < s.cables ? '#cfd8d8' : '#ff5a3c'; g.lineWidth = i < s.cables ? 2.4 : 1.4; g.beginPath(); if (i < s.cables) { g.moveTo(x, 4); g.lineTo(x, 13); } else { g.moveTo(x, 4); g.lineTo(x - 2, 7); g.moveTo(x + 2, 10); g.lineTo(x, 13); } g.stroke(); } g.fillStyle = '#d79020'; g.beginPath(); g.moveTo(75, 26); g.lineTo(82, 31); g.lineTo(75, 36); g.fill();
    // 三只脚围成的三角，重心点必须落在里面
    if (s.k > .3 && !s.leaving) { g.globalAlpha = .28; g.fillStyle = heat(Math.max(.3, s.over)); g.beginPath(); for (const k of ['lf', 'rf', 'rr', 'lr']) if (k !== s.lead && !(k === 'rr' && s.gone)) g.lineTo(...POS[k]); g.closePath(); g.fill(); g.globalAlpha = 1; }
    for (const k in POS) { const [x, y] = POS[k], v = s.strain(k), up = k === s.lead && s.k > .5, lost = k === 'rr' && s.gone; if (lost) { g.strokeStyle = '#ff5a3c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); continue; } if (k === s.lead && !up) { g.fillStyle = '#5cc6e8'; g.beginPath(); g.moveTo(x + 11, y - 4); g.lineTo(x + 16, y); g.lineTo(x + 11, y + 4); g.fill(); } g.lineWidth = 3.4; g.strokeStyle = '#33434a'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.stroke(); if (up) { g.setLineDash([3, 3]); g.strokeStyle = '#5cc6e8'; g.stroke(); g.setLineDash([]); } else { g.strokeStyle = heat(v); g.beginPath(); g.arc(x, y, 9, -TAU / 4, -TAU / 4 + TAU * v); g.stroke(); dot(x, y, 2 + 3.2 * v, heat(v)); } if (k === 'rf' && G.locks.length || k === 'rr' && s.limp && s.good <= 0) { g.fillStyle = '#ff5a3c'; g.fillRect(x - 3.5, y - 2, 7, 5.5); g.strokeStyle = '#ff5a3c'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y - 2, 2.6, Math.PI, 0); g.stroke(); } }
    const [lx, lz] = SIDE[s.lead], x = 52 - 8 * lx * s.k, y = 31 - 6.5 * lz * s.k; dot(x, y, 4.2, '#10191b'); dot(x, y, 2.8, '#fff7dc');
  },
};
import { SIDE } from './layout.js';
import { V } from '../kit.js'; const VEC = V();
