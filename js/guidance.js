// 目标取自机器实际阶段或航程。进度独立于主仪表，修得慢也不会提前填满。
export const GUIDE = {
  engine: { meter:'距离',goal:'带着药箱飞过雪山，停在诊所门口。',controls:'爬升攒高度，滑翔让发动机凉下来。虚线是现在收油会滑到哪。',route:'飞越雪山' },
  sub: { meter:'距离', goal:'把两个人和证据带回水面。', controls:'推进能追上目标，悬停更稳。看绿线够不够到下一处。', route:'沿海沟前进' },
  v8: { meter:'车距', goal:'抢在十七号前面冲线。', controls:'直道加速，弯里松油门，留出时间修理。白点是八号，红点是十七号。', route:'赢回冠军', steps:['抢到内线','盯住车距','留足冷却液','抢先冲线','盯住车距','准备超车','最后一圈'] },
  tbm: { meter:'还差', goal:'把两个工友从隧道里带出来。', controls:'推进才能甩开积水。停推好修，水还在往前走。', route:'打通救援通道' },
  fan: { meter:'高度', goal:'甩掉追兵，把两辆救援车投到营地。', controls:'加速能爬高，发动机会变烫。减速降温会掉高度，别碰山脊。', route:'空投救援车' },
  mech: { meter:'离石墩', goal:'把困在毒烟里的十二个人背过断桥。', controls:'撑住，机甲抬起一只脚。看准绿脚印再迈步，腿发烫就落脚。', route:'火海上的断桥' },
  fusion: { meter:'待送电', goal:'给医院供电，带起八个区的供暖泵。', controls:'送电时，街区亮起来。稳环让光退开，也会烫热线圈。', route:'恢复全城供暖' },
  rocket: { meter:'航程', goal:'把载着六个人的空间站推回安全轨道。', controls:'点火靠近，关火稳住船身。两钩锁紧，再带着空间站一起点火。', route:'重返安全轨道' },
};

export const GESTURES = [
  '见到箭头，顺着画圈。要是外圈在缩，等两个圈重合时敲。',
  '按住拖动。换件时，用抓钳点助手递来的零件。',
  '沿焊缝慢慢拖动。要烧红零件就按住。',
  '扫过发红的金属，哪里还烫就往哪里喷。',
  '按住慢慢扫。把异常移到窗中间，亮黄框后停住别松手。',
  '握住把手往外拉，能吸走积油。往里推，能加油。',
];

export function objective(id,d) {
  const item=GUIDE[id];
  if(!item)return null;
  const step=Number.isInteger(d.mile) ? Math.max(1,Math.min(d.mile,item.steps?.length||1)) : 1;
  const fraction=Number.isFinite(d.progress) ? Math.min(1,Math.max(0,d.progress)) : 0;
  if((id==='v8' || d.objective) && Number.isFinite(d.progress)) return {name:d.objective||item.steps?.[step-1]||item.route,at:Math.floor(fraction*100),length:100};
  if(item.steps) return {name:d.objective||item.steps?.[step-1]||item.route, at:step, length:item.steps.length};
  return {name:d.objective||item.route, at:Math.floor(fraction*100+.00001), length:100};
}

// 上一行显示操作后的状态，浅色按钮只写接下来可以做的动作。
const modes = {
  '爬升':'爬升中','滑翔':'滑翔中','送电':'送电中','稳环':'稳环中',
  '点火':'已点火','关火':'已关火','悬停':'悬停中','推进':'推进中',
  '停推':'已停推','加速':'加速中','减速':'减速中',
  '撑住':'已抬腿','落脚':'已落脚','迈步':'已落脚',
};
export function currentMode(flip,held) {
  return flip && modes[flip[held?1:0]] || '';
}

// 只有点了才能改变局面时才引导。强制操作、教程、暂停和严苛模式由原有界面接管。
export function crewAdvice(id, act, held) {
  if (!act || act.stuck || act.busy || act.steer) return '';
  if (act.advice != null) return act.advice;
  const high=act.line!=null && act.v>=act.line;
  if (id==='engine') return high && held ? '滑翔降温' : '';
  if (id==='sub') return '';
  if (id==='v8' && act.exit && act.v<=.66) return held?'出弯加速':'';
  if (id==='v8' && act.oilTurn) return held?'':'左弯减速';
  if (id==='v8') return held ? act.v<=(act.bend?.37:.49)?'已降温':!act.bend&&act.v<=.66?'直道抢速':'' : high?'水温高':act.bend&&act.v>=.55?'入弯减速':'';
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
  if (h.grip.t?.aid) return doseHint(id,d.race?.id) + '。不用就点「收回应急针」。';
  if(id==='v8' && d.act?.busy==='发车')return '绿灯亮起后自动起步。';
  if (d.instruction&&!h.hard&&!h.grip.t&&!d.tip&&!d.hunt&&!d.part&&(id!=='v8'||!d.cards?.length))return d.instruction;
  if (h.one) return '点「'+(h.one.text||h.one)+'」继续。';
  if (id==='v8' && d.act?.busy==='牵引' && !d.cards?.length && !h.grip.t)
    return '维修车正在牵引，等检修提示亮起。';
  if (id==='v8' && d.act?.busy==='牵引' && h.hard)return '按正时记号装复，点火后才能离开维修区。';
  if (d.act?.busy && id!=='v8' && !d.tip && !d.hunt && !d.cards?.length)
    return h.currentScene?.hint || chapter.controls;
  if (d.act?.steer && d.act.guide && !h.hard) return '船偏了，点「'+(d.act.guide<0?'左':'右')+'」回到航道。';
  if (h.hard) return h.currentScene?.hint || chapter.controls;
  if(d.hunt?.hint)return d.hunt.hint;
  if(d.hunt)return d.hunt.what==='core'&&id==='sub'?
    '从左到右扫四只阀芯。哪只卡在半路，就对准它，别松手。':GESTURES[4];
  if(d.part && !d.part.held) return '用机械抓钳点助手递来的'+d.part.name+'。';
  if (d.tip?.waiting && d.tip.text)return d.tip.quietTool ? d.tip.text : d.tip.text+'，再点要修的地方。';
  if (h.grip.t && d.tip?.text) return d.tip.text+'。工具就位后，手可以挪到旁边。';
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

// 橙色加号是可选的救急动作。只在玩家选中气压枪或打开加号时解释。
export function doseHint(id,race) {
  if(id==='v8')return race===2?'左上推，补满机油':'左上推，防过热 5 秒';
  return '左上推，多争取 5 秒';
}

// 故障刚出现或教学刚结束时可能遗留上一件工具的闪光。现用工位优先。
export function keepFlash(asking, {tip, busy, selected, want, scan, lesson}) {
  if(asking===selected)return false;
  if(lesson)return true; // 冻结教学后继续原有计时
  if(scan)return false;
  if(tip)return !busy && !tip.quietTool && asking===tip.tool;
  return !busy && (want<0 || want===asking);
}

// 只撤销明确叫玩家点当前按钮的短句。条件句、原理说明与剧情保留。
export function buttonOrder(text,button){
  if(!text||!button||button.length>6 || /先别|不要|别点|再点|等到|过后/.test(text))return false;
  return text.endsWith('点「'+button+'」！') || text.includes('点'+button) ||
    text.includes('快'+button) || text.includes('点「'+button+'」') ||
    text.endsWith('，'+button+'！') || text===button+'！';
}
