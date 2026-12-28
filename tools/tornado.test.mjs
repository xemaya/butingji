import test from 'node:test';
import assert from 'node:assert/strict';
import {Score} from '../js/score.js';
import {FrostPatch,thermalProfile} from '../js/frost.js';
import {RACES,recordsFor,chapterScore,nextRace,registerFinish} from '../js/v8/races.js';
import {entries,latestEntry} from '../js/field-notes.js';
import {TITLE} from '../js/words.js';
import {readFileSync} from 'node:fs';

test('四场首战兼容两个来源，旧米数不篡改，重打可以产生自己的新纪录',()=>{
  for(const seed of [1,2]){
    const db=new Map([['v8.races.2.n',{[seed]:{rank:'B',delta:71},3:{rank:'S',delta:95},4:{rank:'A',delta:25},5:{rank:'A',delta:94}}],['notes.new',{id:'v8',n:5}]]);
    const before=structuredClone(db.get('v8.races.2.n'));
    assert.equal(latestEntry(k=>db.get(k)).n,4);
    assert.equal(nextRace(recordsFor(db,false)),4);
    assert.equal(entries(k=>db.get(k),'v8').length,4);
    assert.equal(chapterScore(db,false,null).rank,'A');
    assert.equal(chapterScore(db,true,null),null);
    assert.equal(registerFinish(db,false,RACES[3],-7).best,false);
    assert.equal(registerFinish(db,false,RACES[3],12).previous,null);
    assert.equal(chapterScore(db,false,null).score,120);
    assert.deepEqual(db.get('v8.races.2.n'),before);
  }
});
test('首屏沿用包名，四场直达，演示只保留返回键',()=>{
  assert.equal(TITLE,'飓风急修');
  for(const f of ['home.html','index.html','tools/android/res/values/values.xml'])assert.ok(readFileSync(f,'utf8').includes(TITLE));
  const menu=readFileSync('home.html','utf8');
  assert.match(menu,/data-reel="exit"/);
  assert.doesNotMatch(menu,/reel-menu|data-reel="(resume|restart)"/);
  const desk=readFileSync('js/desk.js','utf8');
  assert.match(desk,/role="switch" aria-label="严苛难度"/);
  assert.doesNotMatch(desk,/confirmHard|hard\.read|live-caption|全屏演示/);
  assert.doesNotMatch(readFileSync('js/desk.js','utf8'),/desk-grid|选择关卡/);
  assert.deepEqual(RACES.map(r=>r.title),['八号车归来','未公开事故','赛道急修','冠军争夺战']);
});
test('音乐旋钮控制各场景，实际操作时仍有音乐，暂停归零',()=>{
  const prefs={},s=new Score(null,(k,v)=>prefs[k]??v);
  s.scene='play';const v=s.gain();
  assert.ok(v>.5);
  s.scene='work';assert.ok(s.gain()>=v*.85);
  s.scene='instruction';assert.ok(s.gain()>=v*.85);
  s.scene='listen';assert.ok(s.gain()>.30&&s.gain()<v);
  prefs.musicLevel=0;assert.equal(s.gain(),0);
  prefs.musicLevel=100;s.scene='paused';assert.equal(s.gain(),0);
});
test('冷却遮罩跟着实际部位变化，轴孔和未发热的区域不计入面积',()=>{
  const patch=label=>new FrostPatch(.66,thermalProfile({label,s:{}},null,50));
  const ring=patch('轴承干磨'),pipe=patch('排气管'),blade=patch('叶片'),fins=patch('气缸');
  assert.equal(new Set([ring,pipe,blade,fins].map(q=>q.samples.length)).size,4);
  assert.ok(!ring.samples.some(v=>Math.hypot(v.x,v.y)<.15));
  ring.stroke(.01,0);assert.equal(ring.progress,0);
  pipe.position(-.84,.47);pipe.stroke(.21,0);const p=pipe.progress;
  pipe.stroke(-.21,0);assert.equal(pipe.progress,p);
  for(const q of [ring,pipe,blade,fins]){
    for(let j=0;j<9;j++){q.position(-1,-.6+j*.15);q.stroke(2,0);}
    assert.equal(q.progress,1);
    q.sync(.25);assert.ok(q.progress===.25 && q.count<q.ice.length*.3);
  }
});
test('沿真实焊道建立热区，喷头和计量共用坐标',()=>{
  const p=(x,y)=>({x,y,clone(){return this;}});
  const q=thermalProfile({steps:[{m:'trace'}],s:{},a:()=>p(55,106),st:1,L:[p(20,100),p(65,112),p(115,104)]},v=>v,50);
  assert.equal(q.type,'seam');assert.deepEqual(q.offset,{x:12.5,y:0});
  const patch=new FrostPatch(.66,q);
  assert.ok(patch.samples.every(s=>Math.abs(s.y)<.33));
});
