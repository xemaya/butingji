// 开场、教学和喊话。哪一段出哪件事在 flight.js，这里只管说什么、教什么

import { S as A } from './audio.js';
import L from './layout.js';

import { TUNE } from './sim.js';
import { G } from './game.js';
const S = 'assets/rocket/story/', PIC = { photo: 'assets/story/door.webp', city: S + 'city.webp', key: S + 'igniter.webp', fire: S + 'burn.webp' };

// 来电五句，第一次才放；再教一遍降温和省油：先看着喷喉红过线，点降温，看红退下去、燃料往下跳、阀上起霜，再点回来
export function* opening() {
  const H = G.hard, T = G.ui.told, s = G.sim, first = !H && !T.gas; G.shy = first;
  if (!T.open) {
    G.hud.call([{ who: 'partner', text: '校时收到了。我在火箭上。', mood: 'calm', img: PIC.photo }, { who: 'partner', text: '鸦牌要让火箭坠进城里！', mood: 'alert', img: PIC.city }, { who: 'partner', text: '我拆了点火器上的遥控。', mood: 'calm', img: PIC.key }, { who: 'partner', text: '自动点火也失灵了。', mood: 'panic', img: PIC.fire }, { who: 'partner', text: '徒弟，你修。我管降温。', mood: 'alert', img: PIC.fire }], () => { });
    G.ui.tell('open'); yield .1;
  } else { yield .9; G.yell('火别灭，看你的了！'); }
  yield 1;
  if (first) {
    G.say('省油飞得远，喷管会越来越红。', 'alert'); const T0 = s.T.slice(); let k = 0; yield d => { k += d / 3; [.70, .87, .74].forEach((v, i) => { s.T[i] = T0[i] + (v - T0[i]) * Math.min(1, k); }); return k >= 1.1; };
    const f0 = s.fuel; G.hud.lesson({ text: '喷管发红，点「降温」', done: () => s.hot < .66 && s.fuel < f0 - 5, after: '阀门结霜了，点「省油」' }); yield () => !G.hud.les; G.ui.tell('gas'); G.shy = false; yield 1.2;
  }
}

// 到了哪件事，谁说什么
const say = (t, m = 'alert') => { if (!G.hard) G.say(t, m); }, yell = (t, m = 'panic') => G.yell(t, m), pn = () => { const f = G.has('Pump'); return L.pname[f ? f.z : 0]; };
export function on(k) {
  const T = G.ui.told, first = n => !G.hard && !T[n] && (G.ui.tell(n), true);
  if (k === 'leak') { yell('起飞震松了接头！'); if (first('fix')) G.later(2.6, () => { if (G.has('Leak') && !G.cur) say('点扳手，再点亮圈。'); }); }
  else if (k === 'ice') { yell('推力在掉！'); if (first('ice')) G.later(2.6, () => { const f = G.has('Ice'); if (f && !f.p) say('用火烤，别烤太久。'); }); }
  else if (k === 'pump') { yell(pn() + '在抖，外面看不出来！'); if (first('probe')) G.later(2.6, () => { if (!G.close && G.has('Pump')) { say('拿X光探针，在泵上找一找。'); G.hud.flash(4, 'ask'); } }); }
  else if (k === 'tube') yell('是那半片打断的！');
  else if (k === 'block') {
    yell('降温失灵，冷却管堵了！'); A.choke(); G.jolt(.8);
    if (!G.hard) {
      G.later(.65,()=>{if(G.has('Clog')?.blind) {say('用探针找出堵点。'); G.hud.flash(4,'ask');}});
      G.later(4.5,()=>{if (G.has('Clog') && G.sim.hot>.91 && !G.cur && G.tool!==4 && first('cold'))say('喷管太红，先用液氮降温。');});
    }
  }
  else if (k === 'clear') { yell('通了！又能降温了。', 'joy'); A.valve(true); }
  else if (k === 'seam') yell('刚才烧太红了！');
  else if (k === 'tilt') { const key = () => G.hud.once('关火', () => G.shut()); G.jolt(1.2); A.alarm(); if (first('tilt') || G.hard && !T.tilt) { G.ui.tell('tilt'); G.later(.7, () => { if (G.state !== 'play') return; G.cancel(); G.hud.call([{ who: 'partner', text: '火偏了！那半片卡在点火口！', mood: 'panic' }, { who: 'partner', text: '要拿出来，就得先关火。', mood: 'alert' }, { who: 'partner', text: '再用你的焊割枪点着。', mood: 'alert' }], key); }); } else { yell('得关火，把那半片拿出来！'); G.later(.5, key); } }
  else if (k === 'lit') yell('着了！往上走！', 'joy');
  else if (k === 'jam') yell('解冻！温度稳住，省油冲刺！');
  else if (k === 'leak2') yell('点火震松了接头！');
  else if (k === 'tube2') yell('快到了，撑住！');
}
// 跟着换档来的坏处，师傅按来由喊：m 是随机来的那时候在哪一档
export function cry(f, m) {
  if (G.sayT < 1.2 && m !== 'jam') return; const n = f.constructor.name, z = f.z;
  if (m === 'jam') yell(L.vname[z] + '阀打不开了！'); else if (n === 'Ice') yell(L.vname[z] + '推力在掉！', 'alert'); else if (n === 'Seam') yell(`太红了，${L.zname[z]}裂了！`); else if (n === 'Hole') { yell(G.sim.burns >= TUNE.burns - 1 ? '再烧穿一次，喷管就没了！' : L.zname[z] + '烧穿了，拿钢板盖上！'); A.alarm(); } else if (n === 'Tube') yell('烧得太红了！'); else if (n === 'Leak') yell('接头冻得缩了！'); else if (n === 'Press') yell('油少了，压不上去！');
}
