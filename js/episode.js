// 每个机器页有自己的模块环境。选场、失败与重来都使用同一个场次编号。
const active = new Map();
export function episode(id) {
  if (active.has(id)) return active.get(id);
  const n=Number(new URLSearchParams(globalThis.location?.search || '').get('episode'));
  return Number.isInteger(n) && n>=1 && n<=4 ? n : 1;
}
export function setEpisode(id, number) {
  if (!Number.isInteger(number) || number<1 || number>4) throw new RangeError('无此场次');
  active.set(id,number);
}

const key=(id,hard)=>'stories.1.'+id+(hard?'.h':'.n');
const order='CBAS';
const good=r=>r && typeof r.rank==='string' && /^[SABC]$/.test(r.rank) && Number.isSafeInteger(r.score) && r.score>=0;
export function readEpisodes(store,id,hard=false) {
  const raw=store.get(key(id,hard),{}), records={};
  for(let n=1;n<=4;n++) if(good(raw?.[n])) records[n]={rank:raw[n].rank,score:raw[n].score};
  return records;
}
export function suggested(records) {
  for(let n=1;n<=4;n++)if(!good(records[n]))return n;
  return 1;
}
// 老版整机关的分数不等同于四场成绩。结算和主界面都从同一份场次存档还原。
function aggregate(records) {
  const all=Object.values(records);
  return {score:all.reduce((a,c)=>a+c.score,0),
    rank:order[Math.floor(all.reduce((a,c)=>a+order.indexOf(c.rank),0)/all.length)]};
}
export function episodeScore(store,id,hard=false) {
  const records=readEpisodes(store,id,hard);
  return Object.keys(records).length===4 ? aggregate(records) : null;
}
export function finishEpisode(store,id,hard,n,rank,score){
  const records=readEpisodes(store,id,hard);
  if(!good({rank,score}) || !Number.isInteger(n) || n<1 || n>4)return null;
  const old=records[n], best=!!old && score>old.score;
  records[n]={rank:old&&order.indexOf(old.rank)>order.indexOf(rank)?old.rank:rank,
    score:Math.max(score,old?.score||0)};
  store.set(key(id,hard),records);
  if(!old&&!readEpisodes(store,id,!hard)[n])store.set('notes.new',{id,n});
  const complete=Object.keys(records).length===4;
  // 每场有自己的最高分。四场齐全才产生本章评级，以四场最高评级的平均档位取整。
  return {records,best,complete,completedNow:complete&&!old,played:n,
    next:complete?(old&&n<4?n+1:null):suggested(records),
    ...aggregate(records)};
}
