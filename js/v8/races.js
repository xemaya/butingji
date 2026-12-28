import {capped} from './feats.js';
// 第三章。两车都按自己的里程前进，过线差以米计。
export const RACES = [
  {id:1,title:'八号车归来',laps:4,base:.973,brief:'大屏上，爸爸的名字被划掉了。发车灯一灭，八号车却只咳了两声。',goal:'追上十七号，抢先冲线。',ending:'八号车抢先冲过终点。点火线断口上，还沾着车检台的紫漆。',heat:1.07,pace:0.755,hardPace:.765,medals:[10, 75, 140],hardMedals:[8, 60, 120]},
  {id:2,title:'未公开事故',laps:4,base:1.016,brief:'一段没公开的录像里，爸爸的车一进左弯就断油。今天，同一个弯，油压又掉到了底。',goal:'找出左弯断油的原因，赢过十七号。',ending:'最后一个左弯，八号车没再断油。小野一脚油门，甩开了十七号。',heat:1.04,pace:0.875,hardPace:0.89,medals:[10, 80, 150],hardMedals:[8, 60, 120]},
  {id:3,title:'赛道急修',laps:4,base:1.02,brief:'车里咣咣直响，自己的维修区却被贴了封条。十七号还在加速。',goal:'边跑边修，靠自己的动力率先冲线。',ending:'八号车率先冲线。耳机里，爸爸的嗓子都喊哑了。',heat:1.08,pace:0.77,hardPace:0.775,medals:[10, 90, 170],hardMedals:[8, 60, 145],pit:true},
  {id:4,title:'冠军争夺战',laps:7,base:1.038,brief:'决赛最后一圈，十七号死守内道。八号车突然少了一缸。',goal:'赢下决赛，把冠军抢回来。',ending:'冠军回来了。爸爸笑了一声。“下一场，让我开。”',heat:1.09,pace:0.79,hardPace:0.82,medals:[10, 60, 95],hardMedals:[4, 10, 24]},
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
    if(row?.laps && row.laps!==race.laps && valid(d) && d>0){
      // 旧四场的完赛保留。不同圈数的米数不参加新的纪录比较。
      out[id]={legacy:true,rank:/^[SABC]$/.test(row.rank)?row.rank:'A'};
      continue;
    }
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
    const item={delta,rank:podium(race,delta),finished:true};
    records[race.id]=capped(store,hard,{[race.id]:item})[race.id];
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
