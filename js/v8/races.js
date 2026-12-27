// 第三章。每场独立发车，同一难度对手走同一条线。门槛按冲线差，单位米。
export const RACES = [
  { id: 1, title: '八缸齐鸣', laps: 3, brief: '八号车回来了。听，少了一拍。', goal: '接回点火线，抢先冲线。', heat: 1, pace: .845, medals: [18, 64, 120], hardMedals:[15, 50, 102] },
  { id: 2, title: '沸点', laps: 4, brief: '前车甩起的碎石砸进了水箱。', goal: '先堵漏，弯里降温。', heat: 1.14, pace: .836, medals: [20, 88, 190], hardMedals:[16, 61, 142] },
  { id: 3, title: '死亡左弯', laps: 4, brief: '左弯油压骤降，直道又恢复了。', goal: '查油路，左弯稳油压。', heat: 1.04, pace: .849, medals: [15, 65, 140], hardMedals:[13, 47, 96] },
  { id: 4, title: '维修区的秘密', laps: 3, brief: '缸里有异响。两车必须各进站一次。', goal: '进站拆盖，校准正时。', heat: 1, pace: .89, medals: [35, 165, 360], hardMedals:[24, 90, 200], pit: true },
  { id: 5, title: '最后五圈', laps: 5, brief: '只有冠军能进鸦牌厂。渡鸦擅长弯道，直道是我们的机会。', goal: '抢先冲线，带伤也算赢。', heat: 1.09, pace: .817, medals: [12, 70, 150], hardMedals:[10, 36, 78] },
];
export function raceById(id, hard=false) {
  const r=RACES.find(q=>q.id===Number(id))||RACES[0];
  return hard?{...r, medals:r.hardMedals}:r;
}
export function podium(race, delta) {
  return delta > 0 ? 'CBAS'[race.medals.filter(m => delta >= m).length] : '';
}

// 原版的积分和米数没有换算关系。单场成绩另存，保留八章档案、旧版铜圈与设置。
const key = hard => 'v8.races.1.' + (hard ? 'h' : 'n');
export function recordsFor(store, hard) {
  const input = store.get(key(hard), null);
  const out = {};
  for (const race of RACES) {
    const d = input?.[race.id]?.delta;
    if (Number.isFinite(d) && Math.abs(d) < 20000 && (d>0 || input?.[race.id]?.finished === true))
      out[race.id] = { delta: d, rank: podium(raceById(race.id,hard), d), finished:true };
  }
  return out;
}
export const nextRace = records => RACES.find(r => !records[r.id]?.rank)?.id ?? 5;
export function registerFinish(store, hard, race, delta) {
  const records = recordsFor(store, hard);
  const previous = records[race.id]?.delta ?? null;
  const best = Number.isFinite(delta) && Math.abs(delta)<20000 && (previous===null || delta > previous);
  if (best) {
    records[race.id] = { delta, rank: podium(raceById(race.id,hard),delta), finished:true };
    store.set(key(hard), records);
  }
  return { records, best, previous, complete: RACES.every(r => !!records[r.id]?.rank) };
}

// 老积分永远只读。跑完五场后，主界面的章和决赛翻牌用同一条成绩。
// score 是主界面排序使用的十分之一米；它不参与比赛和评级。
export function chapterScore(store, hard, old) {
  const records=recordsFor(store,hard);
  if (RACES.some(q=>!records[q.id]?.rank))return old;
  return {rank:records[5].rank, score:Math.round(records[5].delta*10)};
}
