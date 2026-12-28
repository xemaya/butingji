// 第一场　偏心
// 右边一只磁靴歪了，光贴过去，拉不动。街口就快亮了：多送两秒，街口先亮，缝更窄；马上稳环，手能下，街口得等
// 然后左后、右后一起歪：一边缝窄鼓得慢，一边缝宽鼓得快。先救哪边都行，另一边会被挤过去一截。三片都亮、三只都正，才算完
import { V } from '../kit.js';
import { Shoe } from './faults.js';
import { LOT } from './layout.js';
import { Ep, track, A } from './ep.js';
import { HOSPITAL } from './city.js';
const G0 = V(HOSPITAL.x - 1, HOSPITAL.y + 1.1, HOSPITAL.z + 2.4);
export class Ep1 extends Ep {
  constructor(G) {
    super(G, 1); this.all = 3; this.s.plan([{ id: LOT.SOUTH, name: '街口', v: .46 }, { id: LOT.EAST2, name: '后街' }, { id: LOT.SOUTH2, name: '医院' }]);
    this.film = track([[0, V(0, 6.2, 12.6), V(0, .1, -.2)], [1.3, V(.5, 3.4, 3.0), V(.6, -.8, -11)], [1.85, V(.85, 1.9, -6.0), V(.9, -.6, -20)], [2.35, V(1.03, .6, -12.4), V(.5, -8.5, -30)], [3.2, V(.2, -7.6, -27), V(.1, -13.2, -42)], [3.95, V(0, -11.4, -36.4), V(.2, -13.4, -47)], [4.55, V(.3, -12.5, -40.6), V(3.0, -13.2, -44.4)], [5.1, V(2.3, -12.9, -41.3), G0.clone().add(V(0, .4, .2))], [6.4, V(6.6, -13.1, -39.8), G0.clone().add(V(.2, 1.1, 0))]]); this.filmT = 6.1;
    this.end = [{ text: '刚才停电，那栋楼怎么一直亮着？', mood: 'alert', on: () => { this.look = 1; } }];
  }
  *flow() {
    const G = this.G, s = this.s, H = G.hud; this.goal = '保住医院'; yield .5;
    if (this.first('open')) { H.call([{ text: '渡鸦断了外线。手术还没做完，先保住医院！', mood:'alert' }], () => { }); yield .2; }
    this.goal = '扶正右边磁靴'; const a = this.add(new Shoe(0, { cm: 13.6, g: .86, keep: 8.4 })); if (this.first('one')) this.yell('右边磁靴歪了，光贴过去了！', 'alert', () => s.tight || a.done); yield .7;
    yield* this.teach('tight', true, '点「稳环」，光会退开', () => !a.done && (G.cur === a && G.fl >= 1 && G.now - (a.bt || 0) > .5 || s.gap < 4.4));
    yield () => a.done; this.done = 1; this.goal = '把灯点亮'; yield .5;
    yield* this.teach('send', false, '点「送电」，灯才会亮');
    let t = 0; yield d => (t += d) > 1.5 && (!s.tight || t > 3.5);
    this.goal = '扶正后面磁靴'; const b = this.add(new Shoe(3, { cm: 12.6, g: .55, keep: 10.2, push: 3.4 })); yield .3; const c = this.add(new Shoe(1, { cm: 7.4, g: 1.9, keep: 6, push: 2.6 })); if (this.first('two')) this.yell('左后、右后磁靴一起歪了！', 'alert', () => b.st || c.st || G.cur);
    yield () => { this.done = 1 + b.done + c.done; return b.done && c.done; }; this.goal = '把灯点亮'; yield () => !s.left && !s.tight; yield .5; G.win();
  }
  after(t) { if (t > this.filmT - 1.6 && !this.lit_) { this.lit_ = 1; A.light(4); } }
  // 最后一眼：从医院门口抬头，看见江对岸那栋楼
  glance(t) { const k = Math.min(1, t / 1.8), e = k * k * (3 - 2 * k); return { p: V(6.6, -13.1, -39.8).lerp(V(6.9, -13.0, -40.0), e), l: G0.clone().add(V(.2, 1.1, 0)).lerp(V(10.0, 2.0, -84), e) }; }
}
