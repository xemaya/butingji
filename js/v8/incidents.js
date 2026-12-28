// 距离点只触发路面事件、旧车先天缺陷及剧情。连带损伤必须满足真实的状态条件。
// 同场相同路线，没有定时补怪。下次重试可以预防本次发生的次生故障。
const LAP=2700, SHORT=1500; // 和 sim.js 一致，tools/test/v8-road.mjs 会核对
export const ROAD = {
  // 三缸那根线在发车格上就断了，见 mission.js 的 grid。
  // 最后一格写 omen 的先以隐患出现：from 起看得见，还不影响车况，可以先动手；跑到第一格的里程才真坏。
  1: [
    [LAP+1250, 'Lead', '七缸也断了！就是刀口那根线。', 3, {omen:{from:330,label:'7缸线有刀口',say:'七缸的线也有刀口！还没断，要不要先换？'}}],
    [1640, 'Guard', '', 0, {omen:{from:1000,label:'水箱护网松了',say:'前面弯后有碎石，水箱护网还松着！'}}],
    [1650, 'Core', '碎石把水箱崩裂了！'],
    [3560, 'Mud', '草皮整个糊住水箱了，帮我吸掉！', 0, {omen:{from:2860,label:'水箱挂了草皮',say:'水箱上挂了草皮！趁还薄，先吸掉？'}}],
    [4780, 'Clamp', '水管崩开了！是拧紧，还是撑到终点？', 0, {omen:{from:3620,label:'水管在渗水',say:'水管接头在渗水，趁还没崩开先拧紧？'}}],
    [4990, 'Spring', '油门弹簧掉了，收不了油！', 0, {omen:{from:4170,label:'油门弹簧快脱了',say:'油门弹簧快脱了！最后一弯前换上新的。'}}],
    [5060, 'Header', '排气管漏火了！先烤热再拧。', 1, {omen:{from:4460,label:'排气螺栓松了',say:'碎石把排气螺栓震松了，拧一把，还是冲到终点？'}, spare:true}], // spare：手上还有别的坏处就不来
  ],
  // 挡片从发车就松着，只在左弯里滑。别的活都排在两个左弯之间。
  2: [
    [30, 'Oil', '一进左弯油压就掉。拿X光探针，在左弯里照油底壳！'],
    [540, 'Lube', '', 0, {omen:{from:110,label:'轴承缺油膜',say:'第一个左弯前，先给轴承打点油，能多扛一会儿。'}}],
    [1290, 'Header', '排气管漏火了！先烤热再拧。', 1, {omen:{from:900,label:'排气螺栓松了',say:'排气管螺栓在抖，趁没漏火先拧上。'}}],
    [2130, 'Mud', '草皮整个糊住水箱了！', 0, {omen:{from:1690,label:'水箱挂了草皮',say:'水箱挂了草皮，左弯前吸掉它！'}}],
    [LAP+480, 'Lead', '六缸断火了！', 6, {omen:{from:2640,label:'6缸线有刀口',say:'六缸这根线也让人划过。直道上换掉？'}}],
    [LAP+900, 'Grease', '罩子漏油了，先吸干净再焊。', 0],
    [LAP+2130, 'Clamp', '水管崩开了！', 1, {omen:{from:LAP+1690,label:'水管在渗水',say:'下面那根水管在渗水！'}}],
    [2*LAP+470, 'Belt', '皮带断了，水泵停了！', 0, {omen:{from:LAP+2640,label:'皮带磨毛了',say:'皮带磨毛了，换不换？断了水泵就停。'}}],
    [2*LAP+1290, 'Mud', '泥把水箱糊死了！', 0, {omen:{from:2*LAP+880,label:'水箱溅了泥',say:'泥点溅上来了，别让它糊住水箱！'}}],
    [2*LAP+2130, 'Lube', '', 0, {omen:{from:2*LAP+1690,label:'轴承缺油膜',say:'最后一个左弯。打点油，再全油门过去？'}}],
  ],
  // 弯气门从发车就在敲，见 mission.js。这里只排路上的事，两次接驳的那几百米空着。
  3: [
    [150, 'Knock', '拿探针，边跑边找弯气门？进站能省一截。'],
    [1290, 'Clamp', '水管崩开了，先堵住！', 0, {omen:{from:760,label:'水管在渗水',say:'水管让他敲松了，在渗水！'}}],
    [LAP+1010, 'Mud', '草皮整个糊住水箱了！', 0, {omen:{from:LAP+380,label:'水箱挂了草皮',say:'水箱挂了草皮，趁直道吸掉。'}}],
    [LAP+2120, 'Header', '排气管漏火了！先烤热再拧。', 1, {omen:{from:LAP+1600,label:'排气螺栓松了',say:'排气螺栓也敲松了，还没漏火。'}}],
    [2*LAP+760, 'Lead', '五缸断火了！', 5, {omen:{from:2*LAP+40,label:'5缸线有刀口',say:'五缸的线也让人划过，还没断。'}}],
    [2*LAP+860, 'Fan', '碎胎卷进风扇了！先冻硬，再敲碎。'],
    [2*LAP+1660, 'Mud', '十七号甩来的泥把水箱糊死了！', 0, {omen:{from:2*LAP+1330,label:'水箱溅了泥',say:'十七号甩来一片泥，最后一弯前吸掉！'}}],
    [2*LAP+2140, 'Clamp', '水管崩开了！', 1, {omen:{from:2*LAP+1840,label:'水管在渗水',say:'下面那根水管渗水了，撑得到终点吗？'}}],
  ],
  // 短道，一圈 1500 米：左弯 430–640，右弯 1060–1290。第四圈的锁是正戏，前后留空。
  4: [
    [430, 'Lead', '六缸断火了！', 6, {omen:{from:60,label:'6缸线有刀口',say:'六缸的线又让人划了！还没断，先换？'}}],
    [1080, 'Header', '排气管漏火了！先烤热再拧。', 1, {omen:{from:660,label:'排气螺栓松了',say:'排气螺栓松了，下个弯前拧上。'}}],
    [SHORT+420, 'Belt', '皮带断了，水泵停了！', 0, {omen:{from:SHORT+20,label:'皮带磨毛了',say:'皮带磨毛了，换不换？断了水泵就停。'}}],
    [SHORT+700, 'Fan', '碎胎卷进风扇了！先冻硬，再敲碎。'],
    [2*SHORT+420, 'Clamp', '水管崩开了！', 1, {omen:{from:2*SHORT,label:'水管在渗水',say:'下面那根水管在渗水！'}}],
    [2*SHORT+660, 'Grease', '罩子漏油了，先吸干净再焊。', 0],
    [3*SHORT+40, 'Governor', '渡鸦锁了我的油门！进弯减速，先拔横销。'],
    [4*SHORT-40, 'Mud', '碎胶把水箱糊死了！', 0, {omen:{from:3*SHORT+740,label:'水箱挂了碎胶',say:'锁盒刮下一片碎胶，挂在水箱上了。'}}],
    [4*SHORT+420, 'Lead', '四缸断火了！', 3, {omen:{from:4*SHORT+20,label:'4缸线有刀口',say:'还有一根线划过！趁直道换掉。'}}],
    [4*SHORT+1040, 'Spring', '油门弹簧掉了，收不了油！', 0, {omen:{from:4*SHORT+660,label:'油门弹簧快脱了',say:'油门弹簧快脱了，最后一弯前换上！'}}],
    [4*SHORT+1310, 'Loose', '点火线震松了！压住它，还是七缸冲？'],
  ],
};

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
    const chain = (key, condition, ...entry) => {
      if (condition && !this.once.has(key)) { this.once.add(key); out.push(entry); }
    };
    // 牵引途中不积攒赛道事故，重新点火后才对新的负载作出反应。
    if(s.release && this.id===3) {
      const meters=s.distance-s.release.at;
      chain('shake',s.visits===1&&s.lap<2&&meters>300,'Clamp','震动把接头抖松了，压力在掉！',1);
    }
    // 头一圈开过接驳区还没约拖车，就是打定主意不进站了，路上另有一件小活。
    chain('skip',this.id===3&&s.lap<1&&s.distance>1900&&!s.hook&&!s.visits,'Spring','油门弹簧掉了，收不了油！',0,{at:2640,omen:{from:1900,label:'油门弹簧快脱了',say:'油门弹簧也快脱了，趁直道换上？'}});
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
