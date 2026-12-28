import { NOTES, entries, notebook, latestEntry } from '../js/field-notes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {episodeScore,readEpisodes,finishEpisode,suggested,episode,setEpisode} from '../js/episode.js';
import {CHAPTERS,portrait,relic} from '../js/shift.js';
import {scripts,sceneOf} from '../js/stories.js';
import {MACHINES} from '../js/machines.js';
import {RACES,registerFinish,recordsFor,chapterScore} from '../js/v8/races.js';
function memory(){
  const data=new Map();
  return {get:(k,d)=>data.get(k)??d,set:(k,v)=>data.set(k,structuredClone(v))};
}
test('八章八个人物，32 个场次都有可操作目标、结局和相应图像',()=>{
  assert.deepEqual(Object.keys(CHAPTERS),MACHINES.map(x=>x.id));
  const list=Object.values(CHAPTERS);
  for(const prop of ['name','face','role','code','title'])assert.equal(new Set(list.map(c=>c[prop])).size,8);
  const scenes=[];
  for(const {id} of MACHINES){
    const c=CHAPTERS[id];
    assert.match(c.hook,/渡鸦/);
    assert.ok(existsSync(portrait(c))&&existsSync(relic(id)),id);
    if(id==='v8'){scenes.push(...RACES);continue;}
    assert.equal(scripts[id].length,4);
    for(let k=1;k<=4;k++){
      const s=sceneOf(id,k);
      assert.ok(s.hint&&s.id===k);
      scenes.push(s);
    }
    assert.equal(sceneOf(id,0),null);
    assert.equal(sceneOf(id,5),null);
  }
  assert.equal(scenes.length,32);
  for(const {title,brief,goal,ending} of scenes){
    assert.ok(title&&brief&&goal&&ending);
    assert.doesNotMatch(brief+goal+ending,/还没做好|待定|占位|下一章再/);
  }
});
test('重试的场次不串章，选错编号不会覆写',()=>{
  setEpisode('sub',2);setEpisode('rocket',4);
  for(const bad of [1.2,0,5,'1',NaN])assert.throws(()=>setEpisode('sub',bad));
  assert.equal(episode('sub'),2);
  assert.equal(episode('rocket'),4);
  assert.equal(episode('tbm'),1);
});
test('旧单局成绩仍在，不会替四场故事盖章。可跳选，标准与严苛分开',()=>{
  const s=memory(),id='engine';
  s.set('best',{n:{rank:'S',score:200000}});
  assert.equal(episodeScore(s,id),null);
  for(const k of [4,1,2]){
    const run=finishEpisode(s,id,false,k,'A',100*k);
    assert.equal(run.complete,false);
    assert.equal(run.next,k===4?1:k+1);
    assert.equal(episodeScore(s,id),null);
  }
  assert.equal(finishEpisode(s,id,true,3,'S',600).complete,false);
  assert.equal(suggested(readEpisodes(s,id,false)),3);
  const last=finishEpisode(s,id,false,3,'S',300);
  assert.equal(last.completedNow,true);
  assert.equal(last.next,null);
  assert.deepEqual(episodeScore(s,id),{rank:'A',score:1000});
  assert.equal(episodeScore(s,id,true),null);
  const replay=finishEpisode(s,id,false,1,'C',101);
  assert.equal(replay.completedNow,false);
  assert.ok(replay.best);
  assert.deepEqual(readEpisodes(s,id)[1],{rank:'A',score:101});
  assert.equal(s.get('best').n.score,200000);
});
test('损坏场次不阻塞续玩，非法成绩不覆盖存档',()=>{
  const s=memory(),r={rank:'B',score:7};
  s.set('stories.1.sub.n',{1:r,2:{rank:['A'],score:3},3:{rank:'B',score:-1},4:r,5:r});
  assert.deepEqual(readEpisodes(s,'sub'),{1:r,4:r});
  assert.equal(suggested(readEpisodes(s,'sub')),2);
  for(const [n,q,v] of [[false,'A',1],[1,'B',Infinity],[5,'A',5],[1,'',6],[1,'S',-1]])
    assert.equal(finishEpisode(s,'sub',false,n,q,v),null);
  assert.deepEqual(readEpisodes(s,'sub'),{1:r,4:r});
});
test('1713 站外白得的米数不进新赛制榜。旧胜场仍可续玩',()=>{
  const s=memory();
  s.set('v8.races.1.n',{4:{rank:'S',delta:330.4}});
  assert.deepEqual(recordsFor(s,false)[3],{rank:'S',legacy:true});
  assert.equal(chapterScore(s,false,null),null);
  assert.equal(registerFinish(s,false,RACES[2],-70).best,false);
  assert.equal(registerFinish(s,false,RACES[2],21).best,true);
  assert.equal(recordsFor(s,false)[3].delta,21);
  assert.equal(s.get('v8.races.1.n')[4].delta,330.4);
  assert.equal(recordsFor(s,true)[3],undefined);
});

test('手记按两种难度的胜场解锁，既不剧透，也不从一场捏造全章进度',()=>{
  const s=memory(),get=s.get;
  for(const {id} of MACHINES){
    const list=entries(get,id), count=4;
    assert.equal(list.length,count);
    assert.ok(existsSync('assets/crew/plate-'+id+'.svg'));
    for(let n=0;n<count;n++){
      assert.equal(list[n].open,false);
      assert.equal(notebook(get,id,n).includes(NOTES[id][n][1]),false);
    }
    if(id==='v8')registerFinish(s,true,RACES[3],30);
    else finishEpisode(s,id,true,4,'B',100);
    assert.equal(entries(get,id).filter(e=>e.open).length,1);
    assert.ok(notebook(get,id).includes(NOTES[id][3][1]));
    assert.equal(episodeScore(s,id,true),null);
  }
});
test('新手记定位最近一次真正解锁，重玩或换难度不会重复亮点',()=>{
  const s=memory();
  s.set('notes.new',{id:'fusion',n:4});
  assert.equal(latestEntry(s.get),null);
  finishEpisode(s,'fusion',false,3,'A',10711);
  assert.deepEqual(latestEntry(s.get),{id:'fusion',n:3});
  s.set('notes.new',null);
  finishEpisode(s,'fusion',true,3,'S',12050);
  assert.equal(latestEntry(s.get),null);
  registerFinish(s,false,RACES[3],-15);
  assert.equal(latestEntry(s.get),null);
  registerFinish(s,false,RACES[3],15);
  assert.deepEqual(latestEntry(s.get),{id:'v8',n:4});
  s.set('notes.new',null);
  registerFinish(s,false,RACES[3],68);
  assert.equal(latestEntry(s.get),null);
});

test('V8 米数和技巧同时够才给 S，较短的合格一局可以把原来的 A 提到 S',async()=>{
  const {keepFeat}=await import('../js/v8/feats.js');
  const s=memory(),race=RACES[2],n=race.id,line=race.medals[2];
  assert.equal(registerFinish(s,false,race,line+42).records[n].rank,'A');
  assert.equal(recordsFor(s,false)[n].rank,'A');
  keepFeat(s,false,n,true);
  const replay=registerFinish(s,false,race,line);
  assert.equal(replay.best,false);
  assert.equal(replay.records[n].rank,'S');
  assert.equal(recordsFor(s,false)[n].delta,line+42);
  assert.equal(registerFinish(s,true,race,line+42).records[n].rank,'A');
});
