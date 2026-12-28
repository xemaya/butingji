import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MACHINES } from '../js/machines.js';
import { CHAPTERS, relic, portrait } from '../js/shift.js';
import { FrameBudget, resting, skipIdle } from '../js/pace.js';
import { Sim as Rocket, blank as cleanRocket } from '../js/rocket/sim.js';
import { Sim as Clock } from '../js/clock/sim.js';
import { Sim as Boat, blank as cleanBoat, CREW } from '../js/sub/sim.js';

test('故事、同一套工具、八个离线入口和纪念章逐个对应',()=>{
  assert.deepEqual(MACHINES.map(x=>x.id),Object.keys(CHAPTERS));
  assert.equal(MACHINES.length,8);
  for(const m of MACHINES){
    const caseData=CHAPTERS[m.id];
    for(const file of [m.still,m.page,portrait(caseData),relic(m.id)])assert.ok(fs.existsSync(file),file);
    assert.ok(fs.readFileSync(relic(m.id),'utf8').includes('>'+caseData.code+'</text>'));
    const page=fs.readFileSync(m.page,'utf8');
    assert.doesNotMatch(page,/https?:\/\/(cdn|fonts)[.]/);
    const entry=m.id==='engine'?'js/main.js':'js/'+m.id+'/main.js';
    const tools=entry.replace('main.js','tools.js');
    const sources=fs.readFileSync(entry,'utf8')+(fs.existsSync(tools)?fs.readFileSync(tools,'utf8'):'');
    assert.match(sources,/gear[.]js/);
    assert.match(sources,/buildGear/);
  }
});

test('画面调节只在有余量时改变。菜单、暂停和拖动不改分辨率',()=>{
 const b=new FrameBudget(true,.82);
 for(let i=0;i<150;i++)assert.equal(b.sample(.047,true,true),.82);
 for(let i=0;i<100;i++)assert.equal(b.sample(.041,false,false),.82);
 const lower=b.sample(.04,false,true);assert.ok(lower<.82 && lower>=.6);
 // A quality step needs a 2s cooldown and three 1.8s windows. Six such steps take about 45s.
 for(let i=0;i<1200;i++)b.sample(.01,false,true);
 assert.ok(b.scale>lower && b.scale<1);
 for(let i=0;i<3600;i++)b.sample(.01,false,true);
 assert.equal(b.scale,1);
 const still={state:'menu'},moving={state:'play'};
 assert.ok(resting(still)&&skipIdle(still,10));
 assert.equal(skipIdle(moving,10),false);
 assert.equal(resting({...still,show:{active:true}}),false);
});

test('航海钟向左修正时，标准档不会在回正前再扣一次擦礁距离',()=>{
  const demo=hard=>{
    const s=new Clock(hard);
    s.x=1.42; s.locate(); s.steer(-1); s.rub=3.699;
    s.step(1/60,[]);
    return s;
  };
  const easy=demo(false),hard=demo(true);
  assert.equal(easy.scuffs,0);
  assert.ok(easy.rub<3.699 && easy.delta<.89);
  assert.equal(hard.scuffs,1);
});

test('火箭只有复燃、温度合适、故障清空时才有冲刺',()=>{
 const run=(lit,n,cool=0)=>{
  const s=new Rocket(false);
  Object.assign(s,{v:.61,lit,cool,T:[.56,.56,.56],t:100,quiet:true});
  const e=cleanRocket();e.n=n;
  for(let i=0;i<120;i++) s.step(1/60,e);
  return s;
 };
 const steady=run(99,0);
 assert.equal(steady.drive,1);assert.ok(steady.v>run(0,0).v);
 assert.equal(run(0,0).drive,0);assert.equal(run(99,1).drive,0);assert.equal(run(99,0,1).drive,0);
});

test('深潜器推进时漏口耗尽安全距离，悬停能抽水，修好漏口会延长航程',()=>{
  for (const hard of [false,true]) {
    const s=new Boat(hard), e=cleanBoat();
    const run=n=>{for(let i=0;i<n*60;i++)s.step(1/60,e);};
    e.leak[0]=.044;
    const initial=s.left(e);
    assert.ok(s.set(true));
    assert.ok(!s.set(true));
    run(5);const wet=s.danger;
    assert.ok(s.left(e)<initial && wet>.4 && s.push>.9);
    s.set(false);run(3);
    assert.ok(s.danger<wet && s.push<.1 && s.pumpEff>0);
    const available=s.left(e);e.leak[0]=0;
    assert.ok(s.left(e)>available);
    s.set(true);run(5);assert.ok(s.lv[CREW]===0);
  }
});
test('上浮过程中悬停也耗电，推进能上浮但压差更大，破舱带来实际负重',()=>{
  const s=new Boat(false),e=cleanBoat();
  s.lift();const u=s.up,at=u.h;
  for(let i=0;i<120;i++)s.step(1/60,e);
  const charge=u.bat;
  assert.ok(charge<1 && u.h>at-3 && s.push===0);
  s.set(true);for(let i=0;i<180;i++)s.step(1/60,e);
  assert.ok(u.bat<charge && u.h<at-10 && u.gas[CREW]>0);
  const clear=s.rise;u.broken[1]=true;assert.ok(s.rise<clear);
});
test('满载机车持续漏汽会失去牵引力，堵住后停止恶化但不返还距离',async()=>{
  const {Sim}=await import('../js/loco/sim.js');
  const s=new Sim(false,4);
  s.enter(1);
  const advance=(duration,leak)=>{for(let i=0;i<duration*60;i++)s.step(1/60,leak?1.65:0,leak);};
  advance(9,.018);assert.equal(s.steamLoss,0);
  const traction=s.traction;
  advance(18,.018);assert.ok(s.steamLoss>.7 && s.traction<traction);
  const before=s.v;
  advance(1,0);assert.equal(s.steamLoss,0);assert.ok(s.v<=before);
  advance(115,.018);assert.equal(s.v,0);
});
