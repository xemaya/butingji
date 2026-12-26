// 六段航程，第一次听阿岚讲清来由，重玩直接校钟。选中 X 光探针才靠近盖板。
import { G } from './game.js';
import { S as A } from './audio.js';
import { Nut, Pin, Dust, Cup, Cart, Block, Jam, Seam, Stop, Counter, Flux, Ring, Prime, Catch } from './faults.js';

const idle = () => !G.faults.length && !G.cur && !G.leave && !G.rv;
const say = (s, m) => G.yell(s, m),
  one = K => G.add(new K());
const photo = 'assets/engine/chart.webp';

export function* mission() {
  const hard = G.hard,
    s = G.sim;
  G.leg = 1;
  if (!G.ui.told.open) {
    G.hud.call(
      [
        { who: 'partner', text: '林姐上船了。' },
        { who: 'partner', text: '师傅画的航线要穿过礁带。', img: photo, mood: 'alert' },
        { who: 'partner', text: '渡鸦动过航海钟！', mood: 'alert' },
        { who: 'partner', text: '钟差一拍，船就撞礁。', mood: 'panic' },
        { who: 'mate', text: '远辰号在等校时。' },
      ],
      () => {}
    );
    G.ui.tell('open');
    yield 0.1;
  }
  G.steer = true;
  if (!hard && !G.ui.told.course) {
    s.delta = 0.84;
    yield 0.85;
    G.hud.lesson({ text: '左手点稳舵，右手可以接着修', done: () => s.err < 0.15, after: '船回正了。看到箭头，点放舵' });
    yield () => !G.hud.les;
    G.ui.tell('course');
  }
  yield 1.1;
  one(Nut);
  say('左轴松了。');
  yield idle;
  yield 1.15;
  one(Dust);
  say('关窗！先吸走水。', 'panic');
  yield idle;
  yield 1.2;
  one(Pin);
  say('跟高声，敲三拍。');
  yield idle;
  yield 1.38;
  s.waveHit(0.72);
  one(Cup);
  say('右轴烫手！');
  yield idle;
  yield 1.3;

  // 水退，盐留在齿间。冻脆敲净后仍然慢，探针里真正停住的轮才是根因。
  G.leg = 2;
  s.narrows(385);
  one(Cart);
  say('发条绷断了！', 'panic');
  yield idle;
  yield 1.5;
  one(Block);
  s.waveHit(-0.65);
  say('右轴上全是盐。');
  yield idle;
  yield 1.45;
  say('还慢。听里面！');
  const odd = Math.floor(Math.random() * 4);
  G.add(new Jam(odd));
  yield idle;
  yield 1.15;
  say('碎屑刮干了油！');
  one(Cup);
  yield idle;
  yield 1.25;
  say('前面就是礁缝。', 'joy');
  yield 1.55;

  // 罗盘砸裂钟桥。修好后，拨齿改听相反的低声。
  G.leg = 3;
  yield () => hard || G.time >= 30;
  one(Seam);
  s.waveHit(0.66);
  say('罗盘砸在钟上了！', 'panic');
  yield 2.25;
  one(Dust);
  yield idle;
  yield 1.1;
  one(Stop);
  say('右轴锈住了。先加热。');
  yield idle;
  yield 1.18;
  one(Counter);
  say('快了！换低声敲。');
  yield idle;
  yield 1.45;
  one(Flux);
  say('油封开裂了。');
  yield idle;
  yield 1.32;

  // 三处一起来，右手接着修，左手择机换舵。
  G.leg = 4;
  s.narrows(255);
  s.waveHit(-0.92);
  A.rocks();
  say('左边有礁！', 'panic');
  one(Nut);
  yield 1.48;
  one(Cup);
  yield 1.56;
  one(Pin);
  yield idle;
  yield 1.65;
  say('浪打回来，轴又卡了！');
  s.waveHit(0.88);
  one(Stop);
  yield 1.45;
  one(Cart);
  yield 1.75;
  one(Seam);
  yield idle;
  yield 1.69;

  one(Catch);
  say('卡簧压在摆轮下！', 'panic');
  yield idle;
  yield 1.48;
  // 两声低响，离合轮里的旧销被人套了铜圈。顺着假拍查到它，拔掉，机芯骤停。
  G.leg = 5;
  G.finale = true;
  s.narrows();
  say('只够过一条船！', 'panic');
  A.rocks();
  yield 2.1;
  say('怎么有两声答？', 'panic');
  G.add(new Ring((odd + 1 + Math.floor(Math.random() * 3)) % 4));
  yield idle;
  say('没声了！快上弦。', 'panic');
  one(Prime);
  yield idle;
  // 第六段由上弦完成那一下触发，冲击扳手留在原地接回高、低、高。
  G.steer = false;
  s.delta = 0;
  s.recover(22);
  A.clearWater();
  yield 1.15;
  say('过去了！', 'joy');
  yield 1.75;
  G.win();
}
