// 这一趟的返修点。火花塞和推杆用机匣内原有的实件，圈收到底的那一敲由阿岚自己完成。
import {V,mod} from './kit.js';
import {G} from './game.js';
import {P} from './engine.js';
import {A} from './engine-audio.js';
import {IW,GR} from './gear.js';
import {Fault} from './chain.js';
import {Plug,Rod,Valve,Seam} from './faults.js';
import {repair,inspect} from './engine-work.js';

const solid=(k,r=2.92,x=0)=>P(k,x,r,1.18);
const done=(...a)=>()=>a.every(f=>f.done);
const clear=()=>!G.cur&&!G.endT&&G.view==='all';
class SoakedPlug extends Plug{
  constructor(k){
    super(k);this.cameraKind='Plug';this.label='3 号塞子泡坏了';
    this.steps[0]={k:GR,m:'pull',d:83,way:0,h:'向右拔掉坏塞子'};
  }
  put(v){
    if(this.st)return super.put(v);
    this.c.wire.visible=!v;
    if(v)this.c.plug.position.copy(this.c.g.worldToLocal(v.clone()));
    else this.c.plug.position.set(0,3.5,.49);
  }
}
class Ignite extends Fault {
  constructor(k){
    super({k,beat:true,cameraKind:'Plug',pos:P(k,0,3.5,.79),label:'点着最后一缸',steps:[
      {k:IW,m:'tap',n:1,h:'圈合拢时，敲一下'},
      {k:IW,m:'turn',dir:1,n:1.5,h:'顺时针，锁紧火花塞'}
    ]});
  }
  part(){return G.e.cyls[this.k].plug;}
  phase(){return mod(this.t*.91,1);}
  down(x,y){
    if(this.st)return super.down(x,y);
    this.touched=true;
    const a=this.phase(),w=Math.min(a,1-a);
    G.knock();
    if(w>(G.hard?.16:.22)){
      A.slip();this.bad=Math.min(2,this.bad+.4);
      G.note(a>.5?'早了，再等等':'晚了，等下一圈',this.hole(),1);return false;
    }
    G.fx.spark(this.hole(),16,3.2);G.hud.buzz(28);A.clang(.94);
    this.beat=false;this.label='锁紧火花塞';this.next(w<.1?4:3);return false;
  }
  draw(o){
    if(this.st)return super.draw(o);
    const p=o.at(this),r=o.mark(p,this),q=this.phase();
    o.p.beat(p.x,p.y,r,1-q,0,1,Math.min(q,1-q)<.12);
  }
}
function job(k,label,ops,model,art,hints){
  return repair(typeof k==='number'?solid(k):k,label,ops,{model,art,hints});
}
export function* stages(e){
  const s=G.sim;
  e.stage='wet';
  const a=e.soak(1);
  e.yell('只剩上面那缸了！先救它旁边的。','alert',()=>!a.touched);
  if(e.first('drain')){
    yield* e.hand(a,5,'点气压枪，再点冒水的缸。');
    e.tell('drain');
  }
  yield done(a);e.arm(1);yield clear;
  yield* e.key('up','点「爬升」，让火传给隔壁。',true);
  yield ()=>e.n>=2;
  yield done(G.add(new SoakedPlug(2)));e.arm(2);
  yield done(job(6,'油滤进水','扳松 气吸','pump',null,['逆时针，打开油滤','向右下拉，抽干泥水']));
  yield done(job(8,'点火器受潮','扳松 气吸 抓拖','cable','coupler',['逆时针，松开盖板','向右下拉，抽干积水','夹住盖板，拖回原位']));
  yield clear;yield ()=>e.n>=3;
  // 进水的线头还在冒火花。先找到漏电的一根，再接住高压线。
  const spark=inspect(V(1.35,.77,1.37),{kind:'magnet',label:'哪根线漏电？',hint:'沿盖板扫一遍线束。',hint2:'对准冒火花的线，别松手。'});
  yield done(spark);yield clear;

  // 飞近雨帘，背后的雨带还在追。手上继续接高压线，左手决定用哪一档过雨。
  e.stage='rain';e.window=true;s.route.rain=[s.x+46,s.x+232];
  e.yell('有雨！爬升抢高度，滑翔少进水。','alert',()=>e.window);
  yield done(job(spark.pos,'高压线打火','焊切 焊焊','cable','coupler',['沿虚线切掉焦皮','沿裂口焊回去']));
  yield done(job(7,'浮子沉底','抓拔 焊焊 抓拖','pump',null,['夹出进水的浮子','顺着裂口焊','夹回化油器']));
  yield ()=>e.wet!=null&&!e.ember&&!e.rescue;
  if(e.wet){
    e.yell('冲过来了！右边吸了水！','alert');
    yield done(job(3,'4 号缸吸进雨水','气吸 焊烤','pipe',null,['向右下拉，抽掉水','按住烤干缸口']));
    yield done(job(solid(3,3.51,.18),'缸盖裂了','冻 焊焊','panel'));
    e.arm(3);
    yield done(job(solid(0,2.04),'分电盖进水','气吸 扳拧','pump'));
  }else{
    e.yell('躲开了！可火苗快没了。','alert');
    yield done(job(solid(3,3.46),'4 号缸积炭','扳松 焊烤 扳拧','bolt'));
    e.arm(3);
    yield done(job(solid(0,3.45),'给火种加油','气打','pump'));
    yield done(job(V(0,-1.23,1.26),'桨轴冻住了','冻 扳敲','wheel',null,['把软冰冻脆','敲碎冰壳']));
  }
  yield clear;
  e.stage='rod';e.yell('听着在响，怎么使不上劲？');
  const rod=G.add(new Rod(Math.random()<.5?1:2,Math.random()<.5?0:1));
  yield done(rod);
  const mist=job(solid(8,3.06),'观察窗进油','气吸 扳拧','panel','glass');
  e.mist=mist;yield done(mist);
  const seal=G.add(new Seam(8));seal.label='9 号窗缝漏气';
  yield done(seal);e.arm(8);
  yield done(G.add(new Plug(7)));e.arm(7);
  e.stage='ice';
  e.yell('雪把进气口封住了！','alert');
  const ice=job(solid(4,2.23),'进气口结冰','焊烤 扳敲','wheel','scrap',['按住，烤松冰壳','敲掉冰壳']);
  e.ice=ice;yield done(ice);
  const frost=job(solid(4,3.12),'冰渣扎进油管','抓拔 焊焊 冻','pipe','hose',['向右拔出冰碴','沿缝焊上','来回喷，给焊口降温']);
  yield done(frost);
  yield done(G.add(new Valve(6,0)));e.arm(6);
  yield done(job(solid(6,3.55,.52),'排气管松了','焊烤 扳拧','pipe','hose'));
  yield done(job(solid(1,1.99),'冻住的油管','气打 扳拧','pipe',null,['向左上推，打进热油','顺时针，拧紧管头']));
  yield clear;
  const probe=inspect(V(-.11,-1.78,1.49),{kind:'bypass',label:'高度表没动静',hint:'扫一遍，找弯管。',hint2:'对准弯管，别松手。'});
  yield done(probe);
  yield done(job(probe.pos,'高度表堵了冰','扳松 气吸','pipe'));
  yield done(job(solid(2,2.37),'汽油泵漏油','冻 焊焊 扳拧','pump','hose'));
  yield clear;yield ()=>e.n>=7;

  // 第一次真的用上工具才选定。点过去看看、松手退回都不会丢掉另一种修法。
  e.stage='choice';e.yell('七缸能冲。想飞高点，就修齐！','alert',()=>!e.route);
  const quick=e.quick=job(solid(1,3.02),'调桨距，先走','冻 扳敲 扳拧','wheel');
  const full=e.full=job(solid(5,3.04),'排水，修齐','气吸 气打','pump',null,['向右下拉，吸出油水','向左上推，注净油']);
  yield ()=>quick.touched||quick.st||full.touched||full.st;
  const rush=!!(quick.touched||quick.st),other=rush?full:quick;
  other.shut=other.dead=other.done=true;other.release();
  e.route=rush?'seven':'nine';e.stage=e.route;
  if(rush){
    yield done(quick);e.pitchFree=true;
    yield done(job(7,'切掉翘起的外壳','焊切 抓拔','rail','scrap'));
    yield done(job(0,'七只缸都红了','冻 气打','pump',null,['来回喷，给缸降温','向左上推，补油']));
  }else{
    yield done(full);e.arm(5);
    yield done(job(solid(4,3.25),'塞子拧不住','抓拖 焊焊','bolt',null,['夹上衬套','沿缝焊牢']));
    yield done(job(8,'雨砸开了外壳','抓拖 焊焊 冻','panel'));
  }
  yield done(job(solid(0,1.83),'锁紧发动机架','扳拧','bolt'));
  yield clear;
  // 雪岭前最后的直道。俯冲有了空速，离树梢就近了。九缸多出来的推力留给最后一段。
  e.stage='ridge';e.ridgeStart=s.x;
  e.yell('前面起风，先拉高！','alert',()=>e.stage==='ridge'&&!s.up);
  yield ()=>s.left<=530;
  e.stage='treetops';e.ridgeEnd=s.x;
  if(rush){
    e.brush=s.clear<102;
    e.yell(e.brush?'擦到树梢了！油门杆脱了！':'机头在抖，油门杆脱了！','panic');
    G.shake=e.brush?15:8;A.burst();
    yield done(job(6,'接回油门杆','抓拖','rail'));
  }else{
    e.yell('雨又追上来了！别让水进气缸！','alert');
    yield done(job(5,'封住进气罩','抓拖 扳拧','panel'));
  }
  yield clear;
  // 在最后一件活之前收油。锁杆、接火的这几秒要让手上有事做。
  e.stage='unload';
  if(s.up)e.yell(rush?'先滑翔，杆子才锁得住！':'滑翔，稳住最后一缸！','alert',()=>s.up,true);
  yield ()=>!s.up;
  e.stage='seat';
  if(rush){
    yield done(job(6,'锁住油门杆','扳拧','bolt'));
  }else{
    e.yell('最后一缸，等圈合上！');
    yield done(G.add(new Ignite(4)));e.arm(4);
  }
  yield clear;
  e.stage='last';
  e.yell('山口到了，拉起来！','alert',()=>!s.up,true);
  yield ()=>s.up&&s.thrust>.38;
  e.stage='pass';e.finalAt=e.t;
  yield ()=>false;
}
