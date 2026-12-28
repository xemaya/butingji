// 第三章。每场独立发车，同一难度对手走同一条线。门槛按冲线差，单位米。
export const RACES = [
  { id:1, title:'八缸齐鸣', laps:3, brief:'爸把八号车钥匙递给我，说他还欠这条赛道一圈。', goal:'先拔断线。弯里减速，出弯加速。', ending:'“爸，线头切得这么齐。还有一层紫漆，你看。”', heat:1, pace:.856, hardPace:.863, medals:[20,54,115], hardMedals:[12,37,80] },
  { id:2, title:'沸点', laps:3, brief:'水管破了，我得先压着车速跑。把水泵里的气排干净，咱们再挂六挡追。', goal:'减速让水停喷，焊好再加速。', ending:'“车检台的紫漆怎么跑进了水箱？爸，当年的单子还在吗？”', heat:1.14, pace:.78, hardPace:.785, medals:[15,52,134], hardMedals:[10,36,82] },
  { id:3, title:'死亡左弯', laps:4, brief:'我试了两次。往右拐没事，一往左拐就听见铁磨铁。', goal:'找出油压掉下去的原因，守住左弯。', ending:'“有人把挡片的螺丝孔锉长了。爸，你当年也是在这个弯出事的？”', heat:1.04, pace:.856, hardPace:.868, medals:[12,39,84], hardMedals:[9,26,53] },
  { id:4, title:'移动维修站', laps:4, brief:'有人把气缸盖封死了。想拆开看，得先让维修车拖着咱们走。', goal:'选一圈进站，拆盖换阀，再追回来。', ending:'“封签上这个号我认得。爸，你把车检单翻到背面！”', heat:1.08, pace:.849, hardPace:.857, medals:[12,38,80], hardMedals:[8,21,46], pit:true },
  { id:5, title:'最后五圈', laps:5, brief:'只有冠军能上直播。爸，把那张车检单攥紧了，等我回来。', goal:'减速拔销，加速敲锁，抢先冲线。', ending:'屏幕上，三年前被划掉的名字又亮了起来。父亲伸手接过车钥匙。', heat:1.09, pace:.833, hardPace:.838, medals:[8,32,82], hardMedals:[5,18,51] },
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
    const saved=input?.[race.id], d = saved?.delta, old=last?.[race.id];
    if (Number.isFinite(old?.delta) && old.delta>0 && old.delta<20000)
      out[race.id]={rank:/^[SABC]$/.test(old.rank)?old.rank:podium(raceById(race.id,hard),old.delta),legacy:true};
    // 旧「沸点」跑四圈。保留已经赢过的成绩和手记，不拿四圈的米数压过三圈的新纪录。
    if(race.id===2 && saved?.laps!==race.laps) {
      if(Number.isFinite(d) && d>0 && d<20000)out[2]={rank:podium(raceById(2,hard),d),legacy:true};
      continue;
    }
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
    // 只改本场。重跑其他场次时，原档中的四圈纪录仍保持原样。
    const saved=store.get(key(hard),null);
    store.set(key(hard), {...saved,[race.id]:{...records[race.id],laps:race.laps}});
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
