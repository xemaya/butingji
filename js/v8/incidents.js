// 距离点只触发路面事件、旧车先天缺陷及剧情。连带损伤必须满足真实的状态条件。
// 同场相同路线，没有定时补怪。下次重试可以预防本次发生的次生故障。
export const ROAD = {
  1: [
    [185, 'Lead', '听，三缸没响！点火线烧断了。', 1],
    [1040, 'Clamp', '上了路肩，水管卡箍震松了！'],
    [1930, 'Header', '排气漏火！先加热，再拧紧。'],
    [2710, 'Mud', '渡鸦轧过泥坑，水箱全是泥！'],
    [3530, 'Spring', '弹簧弹飞了，松不了油门！'],
    [4470, 'Lead', '老化的线束又断了一根！', 6],
    [4820, 'Fan', '轮胎碎片卷进了风扇！'],
    [5820, 'Belt', '碎片割开了皮带，泵停了！'],
    [6850, 'Core', '碎石击穿了水箱接缝！'],
  ],
  2: [
    [180, 'Clamp', '右前轮挨了一下，水管开始漏了！'],
    [1050, 'Fan', '碎胎缠住风扇，温度要上来了！'],
    [1300, 'Lead', '碎片扯掉了五缸的线！', 2],
    [2260, 'Mud', '冲出积水，泥糊住了进风口！'],
    [3210, 'Core', '碎石弹进车头，水箱裂了！'],
    [3900, 'Duct', '接缝堵上了，罩子里还漏水！', 2],
    [5860, 'Spring', '热得回位弹簧脱开了！'],
    [6590, 'Belt', '老皮带断了，水泵不转了！'],
    [7670, 'Grease', '罩子震裂，油洒在排气管旁！'],
    [7750, 'Header', '螺栓卡住了。先吸油再加热！'],
    [9780, 'Core', '颠簸震裂了补缝！停喷再焊。'],
  ],
  3: [
    [200, 'Header', '压过路肩，排气管松了！', 1],
    [590, 'Oil', '一进左弯油压就掉，用探针查油路！'],
    [1690, 'Lead', '飞石打断了七缸的点火线！', 3],
    [2600, 'Mud', '水箱糊住了，先把泥吸走。'],
    [3650, 'Grease', '罩子破了！漏的机油越多，左弯越难过。'],
    [4260, 'Belt', '碎石打断了水泵皮带！'],
    [5320, 'Core', '碎石把水箱也崩开了！'],
    [6460, 'Spring', '油门回不来了！'],
    [7160, 'Clamp', '管接头松了，水在往外喷！', 1],
    [8320, 'Fan', '轮胎碎片卷进风扇了！'],
    [9050, 'Lead', '最后一次冲刺，点火线烧断了！', 4],
  ],
  4: [
    [220, 'Lead', '一缸断火，先把点火线换了！', 0],
    [970, 'Clamp', '维修站还在前面，先止漏！'],
    [3210, 'Mud', '渡鸦把土带上赛道，清掉进风口！'],
    [4810, 'Bearing', '敲击传到曲轴，轴承开始干磨。'],
    [6180, 'Header', '排气管上的封条是假的！螺栓松了。',1],
    [7500, 'Fan', '碎胎咬住风扇，先冻硬再敲！'],
    [8470, 'Lead', '二缸断火了，先隔断火花！',4],
    [9650, 'Core', '最后一段路肩撞裂了水箱！'],
  ],
  5: [
    [180, 'Lead', '六缸断火！把第一条直道抢回来！', 6],
    [740, 'Fan', '碎胎卷进风扇，能冻住它吗？'],
    [1530, 'Header', '排气管震开了！', 1],
    [2490, 'Grease', '罩子渗油，先吸干净！'],
    [3290, 'Oil', '油压在左弯掉了，还记得怎么查吗？'],
    [4410, 'Clamp', '接头被路肩颠松了！', 1],
    [5040, 'Mud', '冲过泥坑，进风口被堵住了！'],
    [5800, 'Belt', '泵不转了，拿新皮带来！'],
    [6880, 'Lead', '点火线又烧了，出弯靠你了！', 3],
    [7760, 'Spring', '弹簧掉了，没法减速了！'],
    [8190, 'Core', '路肩把水箱震开了！'],
    [9340, 'Duct', '水管暗漏！减速降压，再用探针。', 4],
    [10150, 'Governor', '渡鸦在远程限速！减速拔销，再加速敲锁！'],
    [11210, 'Fan', '碎胎又卷进来了！'],
    [11660, 'Lead', '七缸断火！不修就少一缸冲刺。', 3],
    [12640, 'Belt', '泵停了！修，还是直接冲线？'],
  ],
};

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
    while (this.i < road.length && road[this.i][0] <= s.distance) {
      const [, fault, reason, arg] = road[this.i++];
      out.push([fault, reason, arg]);
    }
    if (s.stopped || s.finished) return [];
    if (s.still>0) return out;
    const chain = (key, condition, ...entry) => {
      if (condition && !this.once.has(key)) { this.once.add(key); out.push(entry); }
    };
    // 牵引途中不积攒赛道事故，重新点火后才对新的负载作出反应。
    if(s.release && this.id===4) {
      const meters=s.distance-s.release.at;
      chain('release',meters>135,'Lead','点火线接触不良！减速隔开电弧。',2);
      chain('shake',meters>725,'Clamp','震动把接头抖松了，压力在掉！',1);
    }
    chain('arc',s.arc>=1,'Arc','火花串到另一排了！先拔掉断线。');
    if (s.loaded) {
      chain('strain',s.strain>=1,'Belt','张紧轮拉断了皮带，引擎限功率！','overload');
    }
    if (this.id === 2 || this.id === 5) {
      this.seal = e.leak > 0 && s.T > .78 ? this.seal + dt : Math.max(0, this.seal - 2 * dt);
      chain('burst', this.seal > 4.2, 'Core', '漏水又过热，水箱接缝也裂了！');
      chain('pump', s.beltStress >= 7, 'Duct', '泵停太久，里面的管子漏了！', 1);
    }
    if(this.id===1 || this.id===4 || this.id===5)
      chain('exhaust',s.missed>=8,'Header','缺火太久，排气管开始漏火！',1);
    chain('heat', s.hotSeconds > 5, 'Lead', '红区跑太久，点火线烧坏了！', 7);
    chain('oil', s.oilStress >= 3, 'Bearing', '油压太低，轴承已经干磨了！');
    if (s.coolant > .95) this.lowTank = false;
    if (!this.lowTank && s.coolant < .72 && !e.leak) {
      this.lowTank = true;
      out.push(['Refill', '漏堵住了，别忘了补冷却液。']);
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
