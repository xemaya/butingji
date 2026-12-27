// 目标取自机器实际阶段或航程。进度独立于主仪表，修得慢也不会提前填满。
export const GUIDE = {
  engine: { meter:'高度', goal:'修好发动机，别让飞机撞上山脊。', controls:'哪边的气缸发红，就给哪边吹风。换边会掉高度。', steps:['恢复点火','灭火补窗','清掉积油','查找弯杆','穿过雷暴','修复曲轴','飞越山脊'] },
  sub: { meter:'距压溃', goal:'堵住渗水，抛掉压载铁，浮出水面。', controls:'关门能挡水。漏点堵好就开门抽水，让老周换气。', steps:['堵住进水','恢复供电','重开水泵','查找漏气','隔水灭火','恢复换气','抛压载铁','堵漏出水'] },
  v8: { meter:'领先', goal:'五场各自计时。就算被超，也能追回来。', controls:'过弯减速降温，出弯加速。白点是小野，红点是对手。', steps:['控制水温','拧紧卡箍','稳住引擎','清掉泥沙','恢复水泵','寻找暗漏','接回四缸','最后一圈'] },
  tbm: { meter:'地面', goal:'在地面塌陷前，打通通往避难舱的路。', controls:'压力低就点推进，压力高就点排土。指针留在中间。', route:'打通隧道' },
  fan: { meter:'距失速', goal:'守住飞行速度，靠剩下的引擎穿过风暴。', controls:'速度低就加速。温度逼近红线时减速，降温再加速。', route:'飞出风暴' },
  loco: { meter:'火距', goal:'别让山火追上车尾，安全过桥。', controls:'放汽降压，蓄汽提速。过坡顶后要放空，等车滑过去。', steps:['甩开山火','润滑车轴','稳住锅炉','爬上山坡','放空滑行','冲过大桥'] },
  clock: { meter:'距礁石', goal:'把船留在航道内，修准航海钟。', controls:'船始终向前。轻点左或右微调，按住持续转向。另一只手修钟。', route:'穿过礁带' },
  rocket: { meter:'燃料', goal:'在燃料耗尽前把火箭送入轨道。', controls:'喷管发红就降温，阀门结霜就省油。熄火后优先修点火口。', route:'进入轨道' },
};

export const GESTURES = [
  '顺着箭头画圈。出现收缩的圆环时，合圈就敲。',
  '按住拖动。换件时，用抓钳点助手递来的新零件。',
  '沿焊缝慢慢拖动。要烧红零件就按住。',
  '来回涂满虚线内的区域。漏掉的地方可以补涂。',
  '按住滑动，把异常移到小窗中央，停到黄框走满。',
  '向右下拉能吸走，向左上推能打入。清雾直接拉。',
];

export function objective(id,d) {
  const item=GUIDE[id];
  if(!item)return null;
  const step=Number.isInteger(d.mile) ? Math.max(1,Math.min(d.mile,item.steps?.length||1)) : 1;
  const fraction=Number.isFinite(d.progress) ? Math.min(1,Math.max(0,d.progress)) : 0;
  if((id==='v8' || d.objective) && Number.isFinite(d.progress)) return {name:d.objective||item.steps[step-1],at:Math.floor(fraction*100),length:100};
  if(item.steps) return {name:d.objective||item.steps[step-1], at:step, length:item.steps.length};
  return {name:d.objective||item.route, at:Math.floor(fraction*100+.00001), length:100};
}

// 只有点了才能改变局面时才引导。强制操作、教程、暂停和严苛模式由原有界面接管。
export function crewAdvice(id, act, held) {
  if (!act || act.stuck || act.busy || act.steer) return '';
  if (act.advice != null) return act.advice;
  const high=act.line!=null && act.v>=act.line;
  if (id==='engine') return high ? held?'左侧过热':'右侧过热' : '';
  if (id==='sub') return act.want ? held ? (act.v>=.68?'需换气':'抽水') : '挡住水' : '';
  if (id==='v8' && act.exit && act.v<=.66) return held?'出弯加速':'';
  if (id==='v8' && act.oilTurn) return held?'':'左弯减速';
  if (id==='v8') return held ? act.v<=(act.bend?.37:.49)?'已降温':!act.bend&&act.v<=.66?'直道抢速':'' : high?'水温高':act.bend&&act.v>=.55?'入弯减速':'';
  if (id==='rocket') return held ? act.v<=.58?'已降温':'' : high?'喷管热':'';
  if (id==='tbm') return act.want ? held ? '压力低':'压力高' : '';
  if (id==='fan') return act.want ? held ? '可加速' : act.index?'降转速':'温度高' : '';
  if (id==='loco') return act.want ? held ? '压力低':act.dump?'过坡顶':'压力高' : '';
  return '';
}

// 取当下最相关的一条。练习和暂停都不改变真实关卡的输入、用时和失误。
export function nextAction(h,d) {
  const id=h.log.id, chapter=GUIDE[id];
  if(!d||!chapter)return '';
  if (h.les) return h.les.st?h.les.after:h.les.text;
  if(id==='v8' && d.act?.busy==='发车')return '绿灯亮起后自动起步。';
  if (d.instruction&&!h.hard&&(id!=='v8'||!d.cards?.length))return d.instruction;
  if (h.one) return '点「'+(h.one.text||h.one)+'」继续。';
  if (id==='v8' && d.act?.busy==='牵引' && !d.cards?.length && !h.grip.t)
    return '维修车正在牵引，等检修提示亮起。';
  if (id==='v8' && d.act?.busy==='牵引' && h.hard)return '按正时记号装复，点火后才能离开维修区。';
  if (d.act?.busy && id!=='v8')return d.act.busy+'，等它完成。';
  if (d.act?.steer && d.act.guide && !h.hard) return '船偏了，点「'+(d.act.guide<0?'左':'右')+'」回到航道。';
  if (h.hard) return h.currentScene?.hint || chapter.controls;
  if(d.hunt)return GESTURES[4];
  if(d.part && !d.part.held) return '用机械抓钳点助手递来的'+d.part.name+'。';
  if (d.tip?.waiting && d.tip.text)return d.tip.text+'，再点要修的地方。';
  if (h.grip.t && d.tip?.text) return d.tip.text+'。咬住后，手指可以挪到旁边。';
  if (h.grip.t && h.tool>=0) return GESTURES[h.tool];
  if (d.fog?.at?.some(f=>f.v>.6) && !d.spots?.length) return '拿气压枪，直接向右下拉，吸走遮挡。';
  const spot=d.spots?.find(s=>s.top)??d.spots?.[0];
  const card=d.cards?.find(c=>c.t===spot?.t) ?? d.cards?.find(c=>c.t?.blind && c.t?.x);
  if (!spot && card?.t?.blind) return '选 X 光探针，按住屏幕慢慢扫，找到藏起来的故障。';
  if(spot?.t && !spot.t.done && !spot.t.dead){
    const need=[].concat(h.host.need(spot.t));
    const k=need.find(n=>Number.isInteger(n) && h.o.tools[n]);
    if(k!=null){
      const part=card?.text ? '「'+card.text+'」的亮圈' : '亮圈';
      if(need.includes(h.tool)) return '点'+part+'。'+(d.tip?.text || '看箭头做动作。');
      return '先选'+h.o.tools[k].name+'，再点'+part+'。';
    }
  }
  return h.currentScene?.hint || chapter.controls;
}
