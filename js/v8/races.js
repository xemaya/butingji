import {capped} from './feats.js';
// 第三章。两车都按自己的里程前进，过线差以米计。
export const RACES = [
  {id:1,title:'重返赛道',laps:2,brief:'八号车回来了。刚过车检，第三缸就不响了。',goal:'赶在十七号前冲线。收油止喷水，再焊水箱。',ending:'“爸，你看这口子。钳子剪的，还沾着紫漆。”',heat:1.07,pace:0.755,hardPace:.765,medals:[10, 75, 140],hardMedals:[8, 60, 120]},
  {id:2,title:'死亡左弯',laps:3,brief:'右弯好好的，一往左拐油压就往下掉。爸，你那年就是在这儿出去的？',goal:'用探针找出滑动的挡片，抢先越过终点。',ending:'螺丝孔被锉长了。小野抹开油，凹槽里还留着车检台的紫漆。',heat:1.04,pace:0.875,hardPace:0.89,medals:[10, 80, 150],hardMedals:[8, 60, 120]},
  {id:3,title:'移动维修站',laps:3,brief:'渡鸦把维修区封了。别急，弯后有辆拖车，咱们边跑边修。',goal:'点拖钩约车，再减速挂上。点火脱钩，自己冲过终点。',ending:'旧封签底下刻着一个 K。“爸，你把那张单子翻过来。”',heat:1.08,pace:0.77,hardPace:0.775,medals:[10, 90, 170],hardMedals:[8, 60, 145],pit:true},
  {id:4,title:'最后五圈',laps:5,brief:'只有冠军能上直播。爸，把那张车检单攥紧了，等我回来。',goal:'解除限速锁，赢过十七号，替父亲翻案。',ending:'父亲的名字重新亮在大屏上。电台里传来他的声音。“下一场，让我开。”',heat:1.09,pace:0.79,hardPace:0.82,medals:[10, 80, 140],hardMedals:[8, 50, 110]},
];
export function raceById(id, hard=false) {
  const r=RACES.find(q=>q.id===Number(id))||RACES[0];
  return hard?{...r, medals:r.hardMedals}:r;
}
export function podium(race,delta,feat=true){
  if(!feat && delta>=race.medals[2])return 'A';
  return delta>0?'CBAS'[race.medals.filter(m=>delta>=m).length]:'';
}

// 旧首战与沸点合并。只继承通关与旧章印，不把不同赛制的米数当成新纪录。
const sources=[[],[1,2],[3],[4],[5]];
const key=(hard,version=3)=>'v8.races.'+version+'.'+(hard?'h':'n');
const valid=n=>Number.isFinite(n)&&Math.abs(n)<20000;
export function recordsFor(store,hard){
  const saves=store.get(key(hard),null);
  const previous=[2,1].map(v=>store.get(key(hard,v),null));
  const out={};
  for(const {id} of RACES){
    const race=raceById(id,hard), row=saves?.[id], d=row?.delta;
    if(valid(d) && d>0){
      out[id]={delta:d,rank:podium(race,d),finished:true};
      continue;
    }
    const old=previous.flatMap(dict=>sources[id].map(n=>dict?.[n]))
      .filter(q=>valid(q?.delta)&&q.delta>0);
    if(old.length){
      const grade=Math.max(...old.map(q=>/^[SABC]$/.test(q.rank)?'CBAS'.indexOf(q.rank):0));
      out[id]={legacy:true,rank:'CBAS'[grade]};
    }else if(valid(d)&&row.finished===true)out[id]={delta:d,rank:'',finished:true};
  }
  return capped(store,hard,out);
}
export const nextRace=records=>RACES.find(q=>!records[q.id]?.rank)?.id??RACES.length;

export function registerFinish(store, hard, race, delta) {
  const records=recordsFor(store,hard),prior=records[race.id];
  const previous=prior?.delta??null,first=!prior?.rank;
  const best=valid(delta)&&(!prior?.legacy||delta>0)&&(previous===null||delta>previous);
  if(best){
    records[race.id]={delta,rank:podium(race,delta),finished:true};
    store.set(key(hard),{...store.get(key(hard),null),[race.id]:{...records[race.id],laps:race.laps}});
    if(first&&delta>0&&!recordsFor(store,!hard)[race.id]?.rank)
      store.set('notes.new',{id:'v8',n:race.id,edition:3});
  }
  return {records:capped(store,hard,records),best,previous,complete:RACES.every(r=>!!records[r.id]?.rank)};
}
export function chapterScore(store,hard,old){
  const records=recordsFor(store,hard);
  if(RACES.some(q=>!records[q.id]?.rank))return old;
  const final=records[RACES.length];
  if(final.legacy&&old)return old;
  return {rank:final.rank,score:Math.round((final.delta||0)*10)};
}
