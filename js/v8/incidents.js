// 距离点只触发路面事件、旧车先天缺陷及剧情。连带损伤必须满足真实的状态条件。
// 同场相同路线，没有定时补怪。下次重试可以预防本次发生的次生故障。
import * as r1 from './e1-road.js';
import * as r2 from './e2-road.js';
import * as r3 from './e3-road.js';
import * as r4 from './e4-road.js';
const routes=[null,r1,r2,r3,r4];
export const ROAD = {1:r1.road,2:r2.road,3:r3.road,4:r4.road};
export const GRAVEL={a:2700+1480,b:2700+1615};
// 一次事故有一次后果。维修及时，就不会发生后果，事件不会改派到别的部件。
export class Consequences {
  constructor(id) {
    this.id = id;
    this.i = 0;
    this.once = new Set();
    this.seal = 0;
    this.lowTank = false;
  }
  due(s, e, dt) {
    const out = [], road = ROAD[this.id];
    while (this.i < road.length && (road[this.i][4]?.omen?.from ?? road[this.i][0]) <= s.distance) {
      const [at, fault, reason, arg, o] = road[this.i++];
      out.push([fault, reason, arg, o?.omen ? {...o, at} : o]);
    }
    // 第二圈又过那段碎石。收着油过去就没事，给着油会把碎片卷进风扇。
    if (this.id===1 && !this.once.has('gravel') && s.distance>=GRAVEL.b) {
      this.once.add('gravel');
      if(s.thr>.5)out.push(['Fan','碎片卷进风扇了！先冻硬，再敲碎。']);
    }
    if (s.stopped || s.finished) return [];
    if (s.still>0) return out;
    routes[this.id].consequences?.(this,s,e,dt,out);
    const chain = (key, condition, ...entry) => {
      if (condition && !this.once.has(key)) { this.once.add(key); out.push(entry); }
    };
    chain('arc',s.arc>=1,'Arc','火花串到另一排了！先拔掉断线。');
    if (s.loaded) {
      chain('strain',s.strain>=1,'Belt','皮带绷断了！水泵也停了！','overload');
    }
    chain('heat', this.id===3 && s.hotSeconds > 8, 'Lead', '红区跑太久，点火线烧坏了！', 7);
    chain('oil', this.id>2 && s.oilStress >= 3, 'Bearing', '油压太低，轴承已经干磨了！');
    // 每磨掉一格，就给一次抢回来的机会。放着不修也能跑，只是再磨就没了。
    if (this.id===2 && s.wear>=1 && !this.once.has('wear'+Math.floor(s.wear))) {
      this.once.add('wear'+Math.floor(s.wear));
      out.push(['Bearing','轴承磨掉一格了！降温换油，能抢回来。']);
    }
    if (s.coolant > .95) this.lowTank = false;
    if (!this.lowTank && s.coolant < (this.id===1?.94:.72) && !e.leak) {
      this.lowTank = true;
      out.push(['Refill', '水不漏了！再给水箱添点儿水。']);
    }
    return out;
  }
}

// 每次合圈只给一次落锤机会。回弹时连续按会占掉下一次机会，
// 停一拍就能继续，已经锁紧的齿数不倒退。时间只用故障自身的节拍。
export function strike(part,beats,phase) {
  const time=beats+1-phase, nearest=Math.floor(time+.5);
  const ready=time-(part.pressedAt??-2)>=.45;
  part.pressedAt=time;
  if(part.triedBeat===nearest)return 'again';
  part.triedBeat=nearest;
  return ready?'ready':'rebound';
}

// 收圈后的容错仍算这一拍。短暂停在落点，过了判定窗才弹到下一圈的外缘。
export function impactRing(beats,phase,window) {
  if(beats===0)return Math.min(1,phase);
  return phase>1-window?0:Math.min(1,phase/(1-window));
}
