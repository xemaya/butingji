// 一趟飞行。生成器：产出数字就等几秒，产出函数就等到它为真
// 写死的十五处按顺序来，每处都有来由；中间冒出来的由风吹哪边定（numbers 在 engine-sim.js，坏哪种在下面的 worse）
import { mod } from './kit.js';
import { A } from './engine-audio.js';
import { G } from './game.js';
import { WARN, side } from './engine-sim.js';
import { LOWER } from './engine-parts.js';
import { KIND, Rod, Core, Gears, Hoop, Crack, Gate } from './faults.js';

const S = 'assets/story/', E = 'assets/engine/', pick = L => L[Math.floor(Math.random() * L.length)], ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8], OF = { Flood: LOWER }, GAP = 56, MOST = 3;
const count = n => G.count[n] || 0, half = s => ALL.filter(k => side(k) === s), over = f => () => f.done, clear = () => () => !G.open_().length, within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); };
// 这种毛病能放在哪几个缸：同一种一场最多三次；一个缸一次只坏一处；离别的坏处够远，手指点得开；不和上回同一个缸
const room = (n, L = OF[n] || ALL) => { const o = G.open_(), was = G.at[n], q = L.filter(k => !o.some(f => f.k === k)).map(k => [k, G.apart(k, n)]), a = q.filter(([, d]) => d >= GAP); return (a.length ? a : []).map(([k]) => k).filter((k, _, M) => M.length < 2 || k !== was); };
export const make = (n, L) => { const R = room(n, L); if (!R.length) return null; const k = pick(R); G.count[n] = count(n) + 1; G.at[n] = k; G.last = n; return G.add(new KIND[n](k)); };
const TOOL = { Union: 0, Wet: 5, Plug: 0, Fire: 3, Seam: 2, Flood: 5, Valve: 3 };
// 冒出来的：吹着的那边进水，没风那边过了红线坏接头、窗缝、气门；一种满三次就换一种，也不和上一处用同一件工具起头
export const worse = ev => { const s = G.sim; if (ev === 'fire') return make('Fire', half(s.lee)); if (ev === 'wet') return count('Wet') < MOST ? make('Wet', half(s.side)) : null; const L = ['Union', 'Seam', 'Valve'].filter(n => count(n) < MOST && room(n, half(s.lee)).length), M = L.filter(n => TOOL[n] !== TOOL[G.last]), q = M.length ? M : L; return q.length ? make(pick(q), half(s.lee)) : null; };
export const CRY = { Union: '接头又松了！', Wet: '雨又打进来了！', Fire: '又烧起来了！', Seam: '窗缝又裂了！', Valve: '气门又粘住了！', Plug: '又一个火花塞！', Flood: '漏的油又流下来了！' };

export function* mission() {
  const H = G.hard, s = G.sim, e = G.e, T = G.ui.told, first = k => !H && !T[k], say = (t, m = 'panic') => G.yell(t, m), mate = (t, m = 'alert') => { if (!H) G.say(t, m); }, teach = (k, t) => { if (!first(k)) return false; mate(t); G.ui.tell(k); return true; };
  const next = function* (n, L) { if (!H && count(n) >= MOST) return null; let t = 0; yield d => G.open_().length < G.cap && (room(n, L).length || (t += d) > 5); return make(n, L) || make(n); };
  const lull = function* (sec, n = 1) { yield within(H ? 6 : 40, () => G.open_().length < n); yield sec; };

  G.mile = 1;
  // 一、单缸。第一次先接电话，再试一次换边
  G.hush = true; s.breed = false; G.cap = 1;
  if (!T.open) {
    G.shy = true; [S + 'door', E + 'crate', E + 'label'].forEach(u => { new Image().src = u + '.webp'; }); G.hud.call([
      { who: 'mate', text: '师傅失踪后，你值了三年夜班。', mood: 'calm', img: S + 'door.webp' }, { who: 'partner', text: '急诊室吗？有只箱子寄给你。', mood: 'calm', img: E + 'crate.webp' }, { who: 'mate', text: '箱子上是师傅的字！', mood: 'panic', img: E + 'label.webp' },
      { who: 'partner', text: '昨天刚大修，缸却一个个熄火！', mood: 'alert', on: () => { G.sput = 6; } }, { who: 'partner', text: '前面是山，停了就过不去！', mood: 'panic', on: () => { G.sput = -1; G.strike(); G.ridge = 1; } }], () => { G.sput = -1; G.ridge = 0; }); G.ui.tell('open'); yield .1; G.shy = false;
  } else { yield .9; say('前面是山，看你的了！', 'alert'); yield 1.2; }
  if (first('wind')) {
    const a1 = s.alt; G.shy = true; /* 教完以前键先收着，免得玩家自己点了又被叫去反着点 */ yield .4; say('雨太大，只能侧着飞！', 'alert'); s.T[1] = .62; yield 1.8; mate('风只吹一边，另一边会烫。'); yield 1.2; G.rush = .06; yield within(5, () => s.T[1] > WARN + .01); G.rush = 0; G.shy = false; const a0 = s.alt;
    G.hud.lesson({ text: '右边过热，点「吹右边」', done: () => s.side === 1 && s.T[1] < .68 && s.alt < a0 - 15, after: '换边会掉高度。点「吹左边」' }); yield () => !G.hud.les; G.ui.tell('wind'); G.tween(s, 'alt', a1, .7); yield .9; G.low = s.alt;
  }
  make('Union', [2]); if (!teach('fix', '点扳手，再点漏油的地方。')) say('昨天没拧紧！'); yield clear(); yield 2;
  make('Wet', half(s.side)); if (!teach('blow', '气压枪往左上推，吹干它。')) say('雨打进来了！'); yield clear(); yield 2;
  { const f = make('Plug', [6]); say('新换的火花塞炸了！'); if (first('plug')) { yield 1.6; if (!f.done) mate('先拧下来，再换新的。'); yield () => f.st > 0 || f.done; if (!f.done && !G.got) mate('用抓钳点助手递来的新件。'); G.ui.tell('plug'); } yield clear(); yield 2.2; }

  G.mile = 2;
  // 二、没风那边着火
  G.hush = false; s.breed = true; { const l = s.lee; make('Fire', half(l)); say('没风那边烧起来了！'); if (first('fire')) { yield 1.6; teach('fire', '点液氮枪，来回涂满火区。'); } yield clear(); yield 1.4; }
  G.cap = H ? 3 : 2; yield* next('Seam'); say('窗缝烧裂了！'); if (first('seam')) { yield 1.8; teach('seam', '沿缝焊好，换液氮枪涂满。'); } yield H ? 4 : 8; yield* next('Union'); yield 3; if (H) yield* next('Plug'); yield* lull(3);

  G.mile = 3;
  // 三、漏的油流到最底下
  { const f = yield* next('Flood'); if (f) G.whoosh(f.k), say('漏的油流到底下了！'); } yield H ? 3 : 6; if (yield* next('Valve')) say('气门粘住了！'); if (first('ice')) { yield 1.8; teach('ice', '涂满冻脆，再敲三下。'); } yield H ? 3 : 7; yield* next('Wet', half(s.side)); yield* lull(4); yield within(25, clear()); yield 1.5;

  G.mile = 4;
  // 四、找不出毛病：九个缸都好好的，还是掉
  yield clear(); G.hush = true; { let k; do k = pick(ALL); while (k === G.rodk); G.rodk = k; const r = G.add(new Rod(k, Math.random() < .5 ? 0 : 1)); yield .6; say('九个缸都在响，还是没劲！'); yield over(r); yield .5; mate('推杆是软铁，有人换过零件！', 'panic'); yield 3; }

  G.mile = 5;
  // 五、雷暴正中：最多三处一起
  G.hush = false; G.cap = H ? 4 : 3; G.strike(); say('雷暴中间了，抓稳！'); yield 1.4; if (H || G.time < 185) { if (yield* next('Plug')) yield 1.2, say('又一个火花塞！'); yield H ? 3 : 5; } // 手慢的人到这里已经三分多钟了，后面少修一两处
  yield* next('Seam'); G.strike(); yield H ? 3 : 6; if (H || G.time < 190) { yield* next('Flood'); yield H ? 3 : 6; } if (H || G.time < 225) yield* next('Valve'); if (H) { yield 3; yield* next('Seam'); yield 3; yield* next('Valve'); } yield* lull(3); yield within(30, clear());

  G.mile = 6;
  // 六、停机
  yield clear(); G.hush = true; yield 1; G.strike(); A.burst(); G.shake = 12; const c = G.add(new Core()); yield .7; say('还在抖，哪儿还裂着？'); yield over(c); yield .5; say('曲轴裂了？那得停下来焊！'); G.go('open', 1); yield .5; yield* G.lid(true); yield .3;
  const g = G.add(new Gears()); mate('一抽，九个缸全停。'); yield 2; if (!g.done && !G.cur) say('准备好了就抽，我撑着！', 'alert'); yield over(g); yield 1.3; say('我往下冲，让风把桨吹转！'); G.go('crank', 1.2); yield 1.1;
  G.calm = true; G.strike(); const h = G.add(new Hoop()), n0 = G.now, ok = over(h); yield () => { if (G.calm && !h.done && !G.held && G.now - n0 > 14) { G.calm = false; say('快夹出来，要撞山了！', 'panic'); } return ok(); }; yield () => !G.rv; G.calm = false; // 最多静十四秒，之后照样往下掉
  yield over(G.add(new Crack(c.i))); yield .35; G.go('open', .8); G.tween(e, 'gearOut', .44, .8); yield .8; const w = G.add(new Gate()); mate('黄点到顶上就敲。'); yield over(w); yield .2; G.revive(); yield .8; say('九个缸都回来了！', 'joy'); yield* G.lid(false); G.go('all', 1); yield 1.8;

  G.mile = 7;
  // 七、翻山
  G.hush = false; G.strike(); { const l = s.lee; make('Fire', half(l)); yield 1; say('山脊到了，再给我一口气！'); } yield H ? 2.5 : 4; if (H || G.time < 270) yield* next('Union'); yield clear(); G.hush = true; yield 1.2; G.win();
}
