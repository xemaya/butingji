// 气用完之前救出小野。栓按下来的次序固定，谁来带动它们随局势变。
import { G } from './game.js';
import { N } from './layout.js';
import { S as A } from './audio.js';
import { Ring, Clock, Pawl, Vent, Pane, Back, Crack, Leak, Jam, Damper, Dry, Copper } from './faults.js';

const left = (n = 0) => () => G.faults.filter(f => !f.done && !f.main).length <= n;
const over = f => () => f.done;
const roll = to => G.add(new Ring(to));

export function* mission() {
  const H = G.hard, s = G.sim, ui = G.ui;
  const say = (k, text, mood = 'alert') => { if (!H) G.once(k, text, mood); };
  const room = () => G.roomy() && (H || G.time >= 30);
  const call = (tag, lines) => G.hud.call(lines, () => ui.tell(tag));

  // 一、上场。钟声给节拍，连续退栓也能给下一根蓄力。
  if (!ui.told.call) {
    call('call', [
      { text: '我进厂了。账本在金库里。' },
      { text: '刚拿到账本，门就锁了！', mood: 'panic' },
      { text: '小野，留着气。我们开门。', who: 'mate' },
    ]);
    yield .1;
  }
  yield 1.1;
  const a = roll(2);
  say('tool', '摇把接上，给发条蓄力。');
  yield () => s.out >= .84;
  say('rest', '听到咔嗒，松手连退。');
  yield over(a);
  yield 1.45;

  // 二、机芯里有一只停钟。再慢，另两只也要停。
  const c = G.add(new Clock(0));
  say('clock', '钟停了！快给它上弦。');
  if (H) {
    yield 1.6; G.add(new Damper()); yield left();
  } else {
    yield over(c); yield 1.35;
    const d = G.add(new Damper());
    say('damp', '缓冲缸漏光了。');
    yield over(d); yield 1;
  }

  // 三、门里的人配合送风；卡栓后，木槌每敲准一记，发条便再退一根。
  yield () => !G.cur;
  s.sealed = G.fanOn = true;
  s.breath = .82;
  if (!H && !ui.told.vent) {
    G.hud.lesson({ text: '按住小野，送进新风', done: () => s.breath < .38, after: '松手，门就不抖了' });
    yield () => !G.hud.les;
    ui.tell('vent');
  } else say('wind', '我还能开风扇！');
  yield H ? .6 : 1.7;
  G.stop = 3.12;
  const b = roll(6);
  if (H) G.add(new Leak());
  yield () => G.push > .10;
  G.host.loose(false);
  G.add(new Jam('rod'));
  say('jam', '咬死了，听哪边在响。');
  yield 3.3;
  yield room;
  G.add(H ? new Clock(2) : new Leak());
  say('pipe', '有人从外面砸管子！', 'panic');
  yield over(b); yield left(); yield 1.6;

  // 四、外面有人落下了第二道栓，先救棘爪还是先恢复通风？
  G.fire(); A.shoot();
  say('catch', '外面有人！他又锁了一道！', 'panic');
  G.add(new Pawl());
  yield H ? .9 : 2.3;
  const r = roll(8);
  yield 2.6; yield room; G.add(new Vent());
  if (H) { yield 2; G.add(new Leak()); yield 4; G.add(new Clock(0)); yield 2; G.add(new Damper()); }
  yield () => r.done && left()();
  yield 1.25;

  // 五、风扇底下的管线被连根扯断。手上先沿缝封好，再借听筒听搭档的回应。
  // 门内的敲击从均匀的钟声变成短短长。没有额外定时等待，最后一拍到了便放人。
  const pipe = G.add(new Leak());
  say('snag', '风管扯断了，听不清！', 'panic');
  yield over(pipe); yield 1.5;
  const listen = G.add(new Jam('echo'));
  say('hear', '这边听得见吗？');
  yield over(listen);
  say('echo', '接着我的拍子敲。');
  yield () => !G.has('Echo');
  yield 1.25;
  say('hit', '听见了！我把门撑住！', 'joy');
  yield 1.2;

  // 六、补好又裂，得找出震源。切换到听筒时，手稳的一拍才会把杂音压掉。
  if (!G.has('Crack')) { s.cracks = 1; G.glass(); }
  say('crack', '又在砸，玻璃裂了！');
  yield 1.5; yield room; G.add(new Dry());
  if (H) { yield 2; G.add(new Clock(1)); }
  yield left();
  yield 1.2;
  G.jolt = .85; A.crack(); s.cracks = 1; G.add(new Jam('fan'));
  say('again', '我没碰它，怎么又裂了？');
  if (!H) { yield 4.5; yield room; G.add(new Clock(2)); }
  yield () => !G.has('Jam') && !G.has('Fan');
  yield .4; G.glass(); yield left();
  G.inspection = true;
  yield () => !G.cur && !G.hud.held;
  yield .65;

  // 七、看穿。三只钟里有一只逆走。拿掉铜圈，三根栓跟着复位。
  G.findClock();
  yield () => G.spied;
  const copper = G.add(new Copper(G.oddIndex));
  say('ring', '轴上卡着一只铜圈！');
  yield over(copper);
  for (let i = 0; i < 3; i++) { yield .37; G.runTo(Math.min(11, Math.floor(s.out) + 1)); }
  yield .75;
  if (!ui.told.clue) {
    call('clue', [{ text: '第四个字母，E。', who: 'mate' }, { text: '账本里也是这种记号。' }]);
    yield .1;
  }
  G.inspection = false;
  yield .9;

  // 八、摘下玻璃后手必须稳。装回去保险，也可以趁余力连退。
  yield left();
  G.add(new Pane());
  say('pane', '玻璃后面还卡着齿。');
  if (H) { yield 2.5; G.add(new Leak()); }
  yield () => G.has('Tooth');
  yield () => !G.has('Tooth');
  yield .6; G.add(new Back());
  const z = roll(N);
  say('last', '装回去，还是趁现在？');
  yield over(z);
  yield .45;
  G.win();
}
