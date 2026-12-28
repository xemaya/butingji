import * as stage1 from './engine1.js';
import * as stage2 from './engine2.js';
import * as stage3 from './engine3.js';
import * as stage4 from './engine4.js';
// 星形发动机四场，教给 play.js 的那只手。只在本地用，不发布
//   import { drive } from './engine.js';   drive(player, { way, think }); await player.game(540);
// 右手照旧由 play.js 修东西；左手是另一根手指，只管「爬升 / 滑翔」，右手正拖着也照按。两只手都发真的触摸事件，不改游戏状态
//   way   'rule'  照定稿第一种打法        'alt'   照定稿第二种打法
//         'push'  只顾推进：一直爬升      'safe'  只顾保守：一直滑翔      'flip' 乱切档：一秒四一换      三种都照样修东西
//         'keys'  键照规则按，一处不修    'idle'  一下都不碰              'radio' 第二场：照渡鸦气象台的话按
//   think 每一步动手前多想几秒，手慢的人写 1
export function drive(p, { way = 'rule', think = 0 } = {}) {
  const w = p.w, h = p.hud, G = () => w.JH.G, E = () => G().ep, own = f => f.bind(p), base = { story: own(p.story), spot: own(p.spot), fix: own(p.fix), work: own(p.work), step: own(p.step), tool: own(p.tool) };
  p.drove = way; const DT = 1 / 60, seen = new Map(), L = { finger: null, wait: 0, n: 0, busy: 0, dropped: 0, log: [] }; p.left = L;
  const id = () => E()?.id || 0, live = () => h.on && h.host.live() && !h.calling && !h.paused, idle = way === 'idle';

  // ---- 左手想按哪一档：真是爬升，假是滑翔，null 不动。只看圈有多烫、虚线碰不碰山、图上画着的雨和岩石 ----
  const aim = () => {
    const e = E(), s = G().sim, x = s.x, up = s.up; if (way === 'push') return true; if (way === 'safe') return false; if (way === 'flip') return Math.floor(p.time / 1.4) % 2 === 0;
    const own = PLAN[id()]?.(e, s, way); if (own !== undefined) return own; if (e.press === 'up') return true; if (e.press === 'down') return false;
    if (up) return s.heat > .76 || s.since > 6 && s.glide(9999).hit == null ? false : null; return s.heat < .36 && s.spare() < 20 ? true : null;
  };
  const PLAN = {
    1(e, s) { const n = e.lit.filter(Boolean).length + e.dry.filter(Boolean).length, R = s.route.rain; if (e.rain) return s.eta < 1.6 ? undefined : false; if (R && s.x < R[0] && s.x > R[0] - 60) return false; if (n < (way === 'alt' ? 4 : 2) && e.press !== 'up') return false; if (!s.up && e.ready && s.heat < .6 && n >= (way === 'alt' ? 4 : 2) && s.spare() < 24) return true; return undefined; },
    // 按看得见的风往下一座桥推：滑到桥口会在多高，低了就爬，高了就收。留着烟看得远，封住了只看得见眼前。alt 从中间那座桥顶上翻过去
    2(e, s) {
      if (way === 'radio') return s.x > 2030; const see = e.leak ? 154 : 52, b = s.route.slabs.find(q => q.b > s.x), over = way === 'alt' && b && b.hi < 500 && !e.leak; if (!b) return s.glide(9999).hit === 'ground' && s.glide(9999).x < s.len;
      let y = s.alt, low = 1e9, at = null; for (let x = s.x + 10; x <= b.b; x += 10) { const q = s.route.winds.find(q => x > q.a && x < q.b), w = q && s.x > q.a - see ? s.gust(x) : 0; y += (w - s.sinking) * 10 / s.speed; low = Math.min(low, y - s.ground(x)); if (at == null && x >= b.a) at = y; } at ??= y;
      const want = over ? b.hi + 26 : way === 'alt' && s.x < 900 ? b.lo - 30 : (s.ground(b.a) + b.lo) / 2; if (s.up) return at > want + 8 || s.heat > .78 ? false : null; return (low < 20 || at < (over ? b.hi + 10 : way === 'alt' && s.x < 900 ? 170 : s.ground(b.a) + 26)) && (s.heat < .42 || low < 6 && s.heat < .7) ? true : e.press === 'up' && s.heat < .75 ? true : null;
    },
  };
  // 第三场：烧红了，rule 收油去拔，alt 头一只不救、趁它没炸多爬一截。歪着少爬，离雪坡还远就先收油
  PLAN[3] = (e, s) => { const m = s.spare(), h = e.hot, skip = way === 'alt' && e.lost < 2; if (!e.live) return null; if (h) { if (m < 2.5) return s.heat < .75; return skip ? s.heat < .8 : false; } if (s.up && e.bal && e.skew > .5 && m > 3) return false; if (!s.up && e.bal && m > 4) return null; if (!s.up && s.heat < .38 && m < 22) return true; if (s.up && m >= 99) return false; return undefined; };
  // 第四场：rule 爬高了再停，停到快贴山才走；alt 早停早走，修好一件就回去，多飞几轮。跑道上等光圈压住白线再收油
  PLAN[4] = (e, s) => {
    const f = e.end; if (f) { if (!f.live) return null; if (f.press === 'up') return true; if (f.s.up) return f.err > -6 - 14 * think && f.err < 40 ? false : null; return null; }
    if (e.dead) { if (e.want || e.light) return null; return e.done > 3 || e.hang <= (way === 'alt' ? 6 : 3) || way === 'alt' && e.done > (e.was ??= e.done) ? true : null; } e.was = undefined;
    if (e.done > 3) return undefined; if (s.up) return s.heat > .78 ? false : null; return s.heat < .45 && e.hang < 20 ? true : undefined;
  };
  p.plans = PLAN;
  const press = () => {
    const f = L.finger; if (f) { if ((f.left -= DT) > 0) return; f.to.dispatchEvent(new w.PointerEvent('pointerup', { ...f.e, buttons: 0 })); L.finger = null; return; }
    if (idle || !live() || h.stuck || h.one || h.palBusy || h.pid != null) { L.wait = 0; return; } const les = h.les, want = les ? les.target : aim(); if (want == null || want === !!h.held) { L.wait = 0; return; }
    if ((L.wait += DT) < (.42 + (les ? .4 : 0) + think * .6) * p.slow * (way === 'flip' ? .1 : 1)) return; L.wait = 0; const r = p.look.rect(h.e.pal.querySelector('.ring')), x = (r.l + r.r) / 2, y = (r.t + r.b) / 2, to = w.document.elementFromPoint(x, y); if (!h.e.pal.contains(to)) { p.look.worst('左下的键被遮住'); return; }
    const dead = E().dead, e = { pointerId: 8, pointerType: 'touch', isPrimary: false, button: 0, buttons: 1, bubbles: true, cancelable: true, clientX: x, clientY: y }, was = h.held, bit = h.grip.t, st = bit?.st, q = bit?.p; to.dispatchEvent(new w.PointerEvent('pointerdown', e)); L.finger = { to, e, left: .07 }; L.n++;
    L.log.push(`${G().time.toFixed(1)}s ${Math.round(G().sim.x)}米 离地${Math.round(G().sim.clear)} 点${want ? '爬升' : '滑翔'}${E().press ? '（催）' : ''}`);
    if (p.thumb.on && bit && !dead) { L.busy++; if (h.grip.t !== bit || bit.st !== st || bit.p < q - .001) { L.dropped++; p.look.worst('换档时手上的活掉了'); } } if (h.held === was && !p.thumb.on && !bit) p.look.worst('点左下的键没反应');
  };
  p.dull = { now: 0, most: 0, at: 0 }; const bored = () => { const g = G(), q = p.dull, e = E(); if (!e || !live() || g.state !== 'play' || g.over || h.les || e.film || e.stop || g.cur || g.sim.haste > 1.5 || g.sim.still > 0 || g.open_().length || e.press || g.scan || e.asks || e.up) { q.now = 0; return; } if ((q.now += DT) > q.most) { q.most = q.now; q.at = Math.round(g.sim.x); } };
  p.step = async (n = 1) => { for (let i = 0; i < n; i++) { await base.step(1); press(); bored(); const q = p.watcher?.(); if (q) await q; } };
  p.near = () => false; p.rising = async () => false;

  // ---- 右手 ----
  const pause = async () => { await p.step(4); return true; };
  p.story = async () => { if (idle) return pause(); if (h.les) return pause(); const e = E(); if (e?.film && !h.calling) return (await FILM[id()]?.(e.film)) ?? pause(); if (h.calling || h.one || p.look.d.hunt) return base.story(); return false; };
  const FILM = {}; p.films = FILM;
  const quiet = f => { const q = G().scr(f.a()); return { t: f, x: q.x, y: q.y, r: 20 }; }; // 不画圈、但点得中的那处
  const PICK = { 2: S => { const e = E(); return way === 'alt' && e.leak && !e.leak.shut && !S.some(s => /Case|Flange/.test(s.t.constructor.name)) && G().sim.x > 300 ? quiet(e.leak) : undefined; } }; p.picks = PICK;
  // 第三场的标记不是坏处的圈：红的先拔；歪了，有蓝加号就装，没有就拆绿框；平了、手里有两只，成对装回去。keep 修到一半不换主意
  PICK[3] = () => { const e = E(); if (!e.live || e.up) return null; const F = k => { const f = G().faults.find(f => f.slot && !f.done && !f.shut && f.k === k); return f ? quiet(f) : null; }; if (e.hot) return way === 'alt' && e.lost < 2 ? null : F(e.hot.k); if (e.pair.length) return F(e.pair[Math.floor(p.time / 9) % e.pair.length]) || F(e.pair[0]); return undefined; }; // 哪一场要自己挑先修哪处，就写在这里
  PICK[4] = () => { const e = E(), l = e.latch; if (!l || l.shut || l.done || e.end) return undefined; return e.hang >= (way === 'alt' ? 7 : 12) || e.wear > .45 || G().sim.x > 1400 && e.hang >= 5 || way === 'push' || way === 'safe' || way === 'flip' ? quiet(l) : null; };
  // 夹住药箱，拖进竹篮
  FILM[4] = async f => {
    if (f.phase !== 'parcel' || f.age < .9 || f.delivered != null || f.rebound) return pause(); if (h.tool !== 1) await p.tool(1); if (think) await p.sec(think); const { box, bin, k } = f.marks, T = p.thumb, to = { x: bin.x + 6, y: bin.y - 24 * k }; T.down(box.x + 5, box.y + 4); await p.step(6);
    for (let i = 1; i <= 34; i++) { const u = i / 34; T.move(box.x + 5 + (to.x - box.x) * u, box.y + 4 + (to.y - box.y) * u - Math.sin(Math.PI * u) * 22); await p.step(); } T.up(); await p.sec(.3); return true;
  };
  p.spot = () => { if (idle || way === 'keys' || G().over || G().state !== 'play') return null; const S = (p.look.d.spots || []).filter(s => p.clear(s)); return PICK[id()]?.(S) ?? S.find(s => s.top) ?? S[0] ?? null; };
  const no = async () => false; if (idle || way === 'keys') p.card = p.blank = p.hunt = p.shoot = no;
  // 不画圈的那处（留着的烟、旧零件），play.js 不认得，自己点
  p.fix = async s => { const t = s.t, h = p.hud; if (!p.look.t && t.quiet) { const k = p.need(t); if (h.tool !== k) { await p.sec(.4 * p.slow); await p.tool(k); } if (t.want && !h.got) { if (h.pt) await p.grab(); if (!h.got) return false; } await p.until(() => h.host.ready(), 2); if (t.done || t.shut) return false; const q = G().scr(t.a()); await p.tap(q.x + 4, q.y - 4); await p.sec(.35); if (!p.look.t) return false; } return base.fix(s); };
  p.work = async t => { if (think && seen.get(t) !== t.st) { seen.set(t, t.st); await p.sec(think * (.7 + Math.random() * .6)); if (p.look.t !== t || t.done) return; } return base.work(t); };
  p.tool = async k => { if (think) await p.sec(think * .6); return base.tool(k); };
  const setup=[null,stage1,stage2,stage3,stage4][id()]?.setup;
  if(setup)setup(p,{PLAN,PICK,FILM,h,G,E,base,way,think,quiet,pause,L});
  return p;
}
