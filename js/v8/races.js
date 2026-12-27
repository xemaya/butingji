// 第三章。每场独立发车，同一难度对手走同一条线。门槛按冲线差，单位米。
export const RACES = [
  { id:1, title:'八缸齐鸣', laps:3, brief:'小野替父复赛。渡鸦说，八号车根本撑不到终点。', goal:'入弯减速，出弯加速，拔断线防串火。', ending:'点火线是被剪断的。断口上有一层紫漆。', heat:1, pace:.843, hardPace:.846, medals:[20,54,115], hardMedals:[12,37,80] },
  { id:2, title:'沸点', laps:4, brief:'水箱破了。飞来的碎片也沾着同样的紫漆。', goal:'减速泄压，趁停喷焊补。', ending:'紫漆来自渡鸦车检台。小野要看父亲的原始车检单。', heat:1.14, pace:.844, hardPace:.845, medals:[15,52,134], hardMedals:[10,36,82] },
  { id:3, title:'死亡左弯', laps:4, brief:'车检单写着油路正常。每到左弯，指针却跌到底。', goal:'查油路，左弯稳油压。', ending:'挡片固定孔被锉长了。父亲当年也在这个弯失控。', heat:1.04, pace:.856, hardPace:.868, medals:[12,39,84], hardMedals:[9,26,53] },
  { id:4, title:'移动维修站', laps:4, brief:'渡鸦封站，小野挂上维修车边拖边修。', goal:'熄火拆盖，点火追车。', ending:'被藏进缸里的渡鸦封签号，对上了父亲的车检单。', heat:1.08, pace:.849, hardPace:.857, medals:[12,38,80], hardMedals:[8,21,46], pit:true },
  { id:5, title:'最后五圈', laps:5, brief:'渡鸦要收回证物。冠军可以在直播席当众申诉。', goal:'减速护带，紫锁一出优先拆。', ending:'小野亮出了封签。裁判重审旧案，父亲的成绩恢复了。', heat:1.09, pace:.833, hardPace:.838, medals:[8,32,82], hardMedals:[5,18,51] },
];
export function raceById(id, hard=false) {
  const r=RACES.find(q=>q.id===Number(id))||RACES[0];
  return hard?{...r, medals:r.hardMedals}:r;
}
export function podium(race, delta) {
  return delta > 0 ? 'CBAS'[race.medals.filter(m => delta >= m).length] : '';
}

// 原版的积分和米数没有换算关系。单场成绩另存，保留八章档案、旧版铜圈与设置。
// 1713 的维修站原地等车，赛制与限速不同，旧纪录只用于继承已赢场次。
const key = hard => 'v8.races.2.' + (hard ? 'h' : 'n');
export function recordsFor(store, hard) {
  const input = store.get(key(hard), null);
  const last = store.get('v8.races.1.'+(hard?'h':'n'),null);
  const out = {};
  for (const race of RACES) {
    const d = input?.[race.id]?.delta, old=last?.[race.id];
    if (Number.isFinite(old?.delta) && old.delta>0 && old.delta<20000)
      out[race.id]={rank:/^[SABC]$/.test(old.rank)?old.rank:podium(raceById(race.id,hard),old.delta),legacy:true};
    if (Number.isFinite(d) && Math.abs(d) < 20000 && (d>0 || (!out[race.id] && input?.[race.id]?.finished === true)))
      out[race.id] = { delta: d, rank: podium(raceById(race.id,hard), d), finished:true };
  }
  return out;
}
export const nextRace = records => RACES.find(r => !records[r.id]?.rank)?.id ?? 5;
export function registerFinish(store, hard, race, delta) {
  const records = recordsFor(store, hard);
  const previous = records[race.id]?.delta ?? null, first=!records[race.id]?.rank;
  const best = (!records[race.id]?.legacy || delta>0) && Number.isFinite(delta) && Math.abs(delta)<20000 && (previous===null || delta > previous);
  if (best) {
    records[race.id] = { delta, rank: podium(raceById(race.id,hard),delta), finished:true };
    store.set(key(hard), records);
    if (first && delta>0 && !recordsFor(store,!hard)[race.id]?.rank)
      store.set('notes.new',{id:'v8',n:race.id});
  }
  return { records, best, previous, complete: RACES.every(r => !!records[r.id]?.rank) };
}

// 老积分永远只读。跑完五场后，主界面的章和决赛翻牌用同一条成绩。
// score 是主界面排序使用的十分之一米；它不参与比赛和评级。
export function chapterScore(store, hard, old) {
  const records=recordsFor(store,hard);
  if (RACES.some(q=>!records[q.id]?.rank))return old;
  return {rank:records[5].rank, score:Math.round((records[5].delta||0)*10)};
}
