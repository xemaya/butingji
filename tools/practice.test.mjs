import test from 'node:test';
import assert from 'node:assert/strict';
import {Rehearsal} from '../js/practice.js';
import {currentMode,GUIDE, objective, crewAdvice, nextAction} from '../js/guidance.js';
import {CHAPTERS, storyTarget} from '../js/shift.js';
import {MACHINES} from '../js/machines.js';

const step=(p,n)=>{for(let i=0;i<n;i++)p.tick(1/60);};
const make=(tool,action)=>{
  const p=new Rehearsal();
  p.select(tool,action);
  if(tool!==4){
    p.down(125,23);p.up();
    assert.equal(p.armed,false);
    const c=p.center();
    p.down(c.x,c.y);p.up();
    assert.ok(p.armed);
  }
  return p;
};
test('新机独立记分，旧关不代替新关通关，八环故事不跳章',()=>{
  assert.deepEqual(MACHINES.map(m=>m.id),['engine','sub','v8','tbm','fan','mech','fusion','rocket']);
  assert.deepEqual(Object.keys(GUIDE),Object.keys(CHAPTERS));
  const earned=new Set(['engine','sub','v8','vault','cipher','loco','clock','rocket']);
  const rows=MACHINES.map(m=>({...m,n:earned.has(m.id)?{rank:'A'}:null}));
  assert.equal(storyTarget(rows,'cipher'),3);
  rows[3].n={rank:'B'};
  assert.equal(storyTarget(rows,'vault'),4);
  rows[4].n={rank:'S'};
  assert.equal(storyTarget(rows,'loco'),5);
  rows[5].h={rank:'A'};
  assert.equal(storyTarget(rows,'clock'),6);
  for(const m of MACHINES){
    assert.ok(GUIDE[m.id].controls && GUIDE[m.id].goal);
    const state=objective(m.id,{mile:1,progress:.2});
    assert.ok(state.name&&state.at>0&&state.at<=state.length);
  }
  assert.equal(objective('v8',{mile:8}).name,'最后一圈');
  assert.equal(objective('rocket',{progress:.762}).at,76);
});
test('控制提示与高温、换边和放空互斥，暂停能指出下一件工具',()=>{
  assert.equal(crewAdvice('engine',{line:.8,v:.85},true),'滑翔降温');
  assert.equal(crewAdvice('engine',{line:.8,v:.85},false),'');
  assert.equal(crewAdvice('loco',{want:true,busy:'放空中'},true),'');
  assert.equal(crewAdvice('rocket',{stuck:true,v:.94},false),'');
  assert.equal(crewAdvice('v8',{v:.48},true),'已降温');
  assert.equal(crewAdvice('v8',{v:.48,bend:true},true),'');
  assert.equal(crewAdvice('v8',{v:.62,bend:false},true),'直道抢速');
  assert.equal(crewAdvice('v8',{v:.36,oilTurn:true},true),'');
  const h={log:{id:'v8'},grip:{},tool:-1,host:{need:()=>0},o:{tools:[{name:'冲击扳手'}]}},t={};
  assert.match(nextAction(h,{spots:[{t,top:true}],cards:[{t,text:'水管喷水'}]}),/冲击扳手.*水管喷水/);
  assert.match(nextAction(h,{part:{name:'新件',held:false}}),/助手递来的/);
});
test('实操练习沿用画圈和定时敲击，反转与过早敲击不能完成',()=>{
  const p=make(0,'turn');
  p.down(29,0);
  for(let i=1;i<=35;i++){p.pointer(29*Math.cos(-i*.25),29*Math.sin(-i*.25));step(p,2);}
  p.up();assert.equal(p.progress,0);
  p.down(29,0);
  for(let i=1;i<=35;i++){p.pointer(29*Math.cos(i*.25),29*Math.sin(i*.25));step(p,2);}
  p.up();assert.ok(p.done);
  const t=make(0,'tap');
  step(t,29);t.down(0,0);t.up();assert.equal(t.hits,1);
  step(t,31);t.down(25,1);t.up();step(t,60);t.down(40,-20);t.up();
  assert.ok(t.done);
});
test('取出与装回方向不同，焊割、加热、冷却各有手势',()=>{
  for(const [tool,mode,dx] of [[1,'drag',102],[1,'fit',-102],[2,'trace',133]]){
    const p=make(tool,mode);
    p.down(-dx/2,0);p.pointer(dx/2,0);p.up();assert.ok(p.done,mode);
  }
  {
    const p=make(2,'heat');
    p.down(-42,0);step(p,12);p.up();const v=p.progress;
    step(p,25);assert.equal(p.progress,v);
    p.down(0,3);step(p,80);p.up();assert.ok(p.done);
  }
});
test('探测停稳、吸和打，不按错方向给奖励',()=>{
  const p=make(4);p.down(-44,0);step(p,60);assert.equal(p.progress,0);
  p.pointer(45,0);step(p,50);p.up();assert.ok(p.done);
  for(const [mode,mul] of [['pull',1],['push',-1]]){
    const t=make(5,mode);
    t.down(0,0);t.pointer(-90*mul,-48*mul);step(t,30);t.up();assert.equal(t.progress,0);
    t.down(-46*mul,-26*mul);t.pointer(46*mul,26*mul);step(t,30);t.up();assert.ok(t.done,mode);
  }
});

test('液氮只计新增覆盖。干按、轻微抖动与沿中线重复都无法完成，抬手能继续',()=>{
  const t=make(3,'paint');
  t.down(0,0);step(t,180);
  for(let i=0;i<80;i++)t.pointer(i%3,0);
  step(t,60);assert.equal(t.progress,0);
  t.pointer(-51,0);t.pointer(51,0);t.up();
  const part=t.progress;
  assert.ok(part>.33&&part<.92);
  t.down(51,0);t.pointer(-51,0);t.pointer(51,0);t.up();step(t,120);
  assert.equal(t.progress,part);
  t.down(46,19);t.pointer(-46,19);t.up();assert.ok(t.progress>part);
  t.down(-46,-18);t.pointer(46,-18);t.up();assert.ok(t.done);
});
test('离开零件也能用相同的涂抹手势，低帧大步移动能扫出连续霜痕',()=>{
  const t=make(3,'paint');
  t.down(130,-15);
  for(const [x,y]of [[-46,-18],[46,-18],[46,18],[-46,18],[-46,0],[46,0]])t.pointer(130+x,-15+y);
  t.up();assert.ok(t.done);
});

test('主角旁的状态和按钮动作互补，松手与按下不颠倒',()=>{
  for(const [a,b,off,on] of [
    ['滑翔','爬升','滑翔中','爬升中'],['悬停','推进','悬停中','推进中'],
    ['推进','停推','推进中','已停推'],['送电','稳环','送电中','稳环中'],
    ['关火','点火','已关火','已点火'],['加速','减速','加速中','减速中'],
    ['迈步','撑住','已落脚','已抬腿'],
  ]){
    assert.equal(currentMode([a,b],false),off);
    assert.equal(currentMode([a,b],true),on);
  }
  assert.equal(currentMode(undefined,false),'');
});
