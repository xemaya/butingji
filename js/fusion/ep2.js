// 07-2 热失控。先保墙还是先拉正磁靴、先处理哪处漏磁后果、现在开还是多守一圈，都由手势决定。
import { V, clamp } from '../kit.js';
import { A, track } from './ep.js';
import { LOT } from './layout.js';
import { repair, inspect, point } from './service.js';
import { Heat } from './e2-heat.js';
import { FAN, DRUM, LINE } from './e2-parts.js';
import { LooseShoe, RemoveTile, Insert, Insulate, Patch, Collar, Belt, Lift, Guard, TestFan, Bleed } from './e2-work.js';

const both=(a,b)=>()=>a.done&&b.done;
const add=(pos,x,y,z)=>pos.clone().add(V(x,y,z));
export class Ep2 extends Heat {
  constructor(G){
    super(G);
    this.free=()=>!G.cur&&!G.hud.grip.touch&&!G.leave;
    this.film=track([
      [0,V(-2.33,2.36,7.25),LINE],
      [1.1,V(-2.98,1.96,4.73),LINE],
      [1.84,V(-2.76,2.08,5.15),LINE],
      [2.74,V(.2,5.8,12.6),V(1.7,.56,.2)],
      [3.56,V(2.31,4.2,9.75),V(6.59,1.65,1.32)],
      [4.55,V(3.7,5.55,6.95),this.vent.clone().add(V(0,.56,0))],
      [5.88,V(3.84,6.6,-4.5),V(-1,-6,-48)],
      [7.16,V(1.7,4.42,-21),V(-6,-9,-57)],
      [8.46,V(-1.9,-.28,-37),V(-7,-8,-69)],
      [10.26,V(-3.3,-1.2,-52),V(1,-8.81,-82)]
    ]);
    this.filmT=10.26;
    this.end=[{text:'听，暖气管里有水声了！这回总算能睡个暖和觉了。',mood:'joy'}];
  }
  select(route){
    if(this.route)return;
    this.route=route;this.scoreTag=null;
    this.goal=route==='tile'?'先换裂砖':'先扶正磁靴';
  }
  branch(choice){
    if(this.choice)return;
    this.choice=choice;this.scoreTag=null;
    const f=choice==='jam'?this.keepWall:this.jam;
    f.dead=true;f.release?.();
    if(choice==='cool')this.coolLap=this.cycle;
  }
  shown(f){
    if(f.dead)return false;
    if(this.route==='shoe'&&f===this.tile&&!this.canPull)return false;
    if(this.route==='tile'&&f===this.shoe&&!this.canAlign)return false;
    if(this.choice&&f===this.keepWall&&this.choice!=='cool')return false;
    if(this.choice&&f===this.jam&&this.choice!=='jam')return false;
    return true;
  }
  view(T) {
    if(this.skyline)return T;
    // 留出前排隔热砖和后墙检查孔，尤其是 270 高横屏。
    const G=this.G,b=G.hud.box.solid;
    const short=G.h<330;
    const rect={l:G.w*.135,r:G.w*.865,t:b[1].b+14,b:b[3].t-(short?8:12)};
    return G.fit(rect,V(0,.39,-.06),5.55,short?2.59:2.73,V(.016,.45,1));
  }
  *flow(){
    const G=this.G,H=G.hud;
    this.goal='保住炉墙';
    if(this.first('open')){
      this.skyline=true;
      H.call([{text:H.currentScene.opening,mood:'alert'}],()=>{this.skyline=false;G.go(.57);});
      yield ()=>!H.calling;
    }
    yield ()=>G.ct>.95;
    this.cine=false;
    yield* this.front();
    yield* this.twins();
    yield* this.fanWork();
    yield* this.relief();
    yield* this.transfer();
    G.win();
  }

  *front(){
    const G=this.G;
    this.setPhase('front','先修哪一处',.018);
    this.tile=this.add(new RemoveTile(this));
    this.shoe=this.add(new LooseShoe(this));
    this.scoreTag=[[this.tile,'换裂砖',-34],[this.shoe,'扶磁靴',34]];
    G.fx.spark(this.tile.pos,19,2.8,[7,2,.3]);A.arc();
    yield ()=>this.route;
    if(this.route==='tile'){
      yield ()=>this.tile.done;
      this.goal='补好水管';
      const tube=repair(this,point(4,3.89,.715),'砖后水管裂了','焊焊 冻',{
        model:'pipe',art:'hose',cause:'砖一揭开，背后的水管在冒汽',
        hints:['沿裂口焊牢','来回涂，冷却焊缝']});
      this.yell('别急着盖！后面的水管还在漏。','alert',()=>tube.done);
      yield ()=>tube.done;
      this.protection=1;
      this.install=this.add(new Insert(this));this.goal='换上新砖';this.value=.08;
      yield ()=>this.install.done;
      const net=repair(this,point(1,4,.88),'护网烧破了','焊切 抓拖',{
        model:'rail',cause:'白斑从松动的磁靴上甩出了火星',
        hints:['割掉烧焦的边','拉回护网']});
      this.goal='补回护网';this.value=.119;
      yield ()=>net.done;
      this.canAlign=true;this.goal='扶正磁靴';
      yield ()=>this.shoe.done;
    }else{
      yield ()=>this.shoe.done;
      this.goal='给裂砖降温';this.value=.07;
      const guard=this.add(new Insulate(this));
      this.yell('它不甩火星了。左边的砖可还在冒烟！','alert',()=>guard.done);
      yield ()=>guard.done;
      const patch=this.add(new Patch(this));
      this.goal='补住砖角';this.value=.125;
      yield ()=>patch.done;
      this.canPull=true;this.goal='换掉裂砖';
      yield ()=>this.tile.done;
      this.install=this.add(new Insert(this,false));
      yield ()=>this.install.done;
    }
    this.setPhase('seal','封住砖缝',.177);
    const seal=repair(this,4,'砖缝还冒烟','焊切 抓装',{
      model:'rail',cause:'旧胶条烧焦了',
      hints:['切掉旧胶条','压入新胶条']});
    const rail=repair(this,1,'导轨刮起皮','焊烤 扳敲 气打',{
      model:'rail',cause:'磁靴滑开时擦伤导轨',
      hints:['把翘边烤软','敲平毛边','向左上推，打入润滑油']});
    rail.steps[2].oil='new';this.goal='修导轨和砖缝';
    yield both(seal,rail);
    this.coolingPipe=repair(this,point(7,3.56,.97),'冷却管喷汽','气吸 焊焊',{
      art:'hose',model:'pipe',cause:'冷管接头受热裂开',
      hints:['向右下拉，吸走白汽','沿管口焊住']});
    this.goal='堵住喷汽口';this.value=.241;
    yield ()=>this.coolingPipe.done&&this.free();
  }

  *twins(){
    this.setPhase('split','找漏磁的钢片',.293);
    this.split=true;
    this.yell('怎么又多出一团？墙里有东西把光分开了！','alert',()=>this.channel?.x?.held);
    const probe=inspect(this,point(3,3.77,1.04),{kind:'magnet',label:'白斑分成两团',
      hint:'拿探针，找跑偏的磁力线。',hint2:'看到弯出去的亮线，停住。'});
    yield ()=>probe.done&&!this.G.hud.grip.touch;
    this.magnetic=repair(this,probe.pos,'屏蔽片裂了','焊切 冻 扳敲',{
      model:'panel',cause:'磁力线从裂口钻了出去',
      hints:['沿缝切开衬板','来回涂，冻缩旧片','敲出旧片']});
    this.row=repair(this,point(7,3.84,.68),'一排砖松了','扳敲 扳拧',{
      model:'rail',cause:'多出来的白斑又烤了一圈',
      hints:['敲平砖面','顺时针压紧整排砖']});
    this.goal='补钢片或护砖';
    this.scoreTag=[[this.magnetic,'补钢片',32],[this.row,'保住砖',-33]];
    yield ()=>this.magnetic.touched||this.row.touched;
    this.priority=this.magnetic.touched?'field':'row';this.scoreTag=null;
    if(this.priority==='row')this.pressure=clamp(this.pressure-.09);
    yield ()=>this.magnetic.done;
    const patch=repair(this,probe.pos,'装回屏蔽片','抓装 焊焊',{
      model:'panel',cause:'钢片不合上，两团光就合不到一起',
      hints:['沿槽装进新片','焊牢两边']});
    this.value=.36;this.goal='合拢两团光';
    yield ()=>patch.done;
    this.joined=true;this.split=false;A.coil(true);
    if(!this.row.done)this.goal='压住松砖';
    yield ()=>this.row.done&&this.free();
    this.yell('两团并到一块儿了。得把这股热放出去！','alert');
  }
  *fanWork(){
    this.setPhase('vent','打开排热口',.43);
    const collar=this.collar=this.add(new Collar(this));
    yield ()=>collar.done;
    this.goal='取下风机护网';
    const guard=this.add(new Guard(this));yield ()=>guard.done;
    this.hub=repair(this,add(FAN,0,0,.152),'风机转不动','气吸 气打',{
      model:'pump',cause:'轴承里的油烧干了',
      hints:['向右下拉，吸走油渣','向左上推，打进新油'],onDone:()=>{this.oiled=true;}});
    this.hub.steps[1].oil='new';
    this.goal='换掉轴承旧油';yield ()=>this.hub.done;
    this.value=.49;this.goal='修好排热风机';
    const blade=repair(this,add(FAN,.18,.14,.18),'叶片刮壳','焊烤 扳敲',{
      model:'rail',cause:'风机叶片被烤弯了',hints:['烤软弯处','敲直叶片'],onDone:()=>{this.bladeTrue=true;}});
    yield ()=>blade.done;
    const belt=this.add(new Belt(this));
    this.goal='换上新皮带';this.value=.531;
    yield ()=>belt.done;
    this.goal='试转风机';
    this.testing=this.add(new TestFan(this));yield ()=>this.testing.done;
    this.winch=repair(this,add(DRUM,0,0,.16),'绞盘卡死了','冻 扳敲 气打',{
      model:'wheel',cause:'卷筒受热顶住了外壳',
      hints:['冷却卷筒','敲松轮轴','向左上推，打进新油']});
    this.winch.steps[2].oil='new';
    this.goal='松开绞盘';this.value=.583;
    yield ()=>this.winch.done&&this.free()&&this.G.ct>.95;
  }
  *relief(){
    this.setPhase('gate','现在开或守砖',.624);
    this.jam=this.add(new Lift(this,true));
    this.keepWall=repair(this,4,'砖又红了','冻',{
      model:'panel',cause:'守到下一圈，先保住薄墙',hints:['来回涂，护住发红的砖']});
    this.scoreTag=[[this.jam,'现在开',-34],[this.keepWall,'再守一圈',-34]];
    yield ()=>this.choice||this.keepWall.touched;
    if(!this.choice)this.branch('cool');
    if(this.choice==='jam'){
      this.goal='敲平盖沿';yield ()=>this.jam.done;
      const coil=repair(this,point(7,3.85,.82),'出口线圈发烫','冻 扳拧',{
        model:'wheel',cause:'一口气泄出来的热全落在这里',hints:['来回涂，压住热量','拧紧线圈座']});
      this.goal='稳住排热口';this.pressure=clamp(this.pressure+.1);
      yield ()=>coil.done;
    }else{
      this.goal='护住这块砖';yield ()=>this.keepWall.done;
      this.pressure=clamp(this.pressure-.17);
      const frame=repair(this,point(7,3.87,.76),'支架烤裂了','焊焊 冻 扳敲',{
        model:'rail',cause:'多守了一圈，排热口支架顶不住了',
        hints:['沿裂缝补焊','来回涂，冷却支架','敲平座脚']});
      this.goal='扶好开盖支架';yield ()=>frame.done;
    }
    this.readyGate=true;this.open=0;
    this.goal='白斑到线再拉';this.value=.701;
    this.launch=this.add(new Lift(this));
    this.yell('盯着那道白线，白斑进去就拉！','alert',()=>this.exhausted);
    yield ()=>this.launch.done&&this.free();yield .58;
  }
  *transfer(){
    this.setPhase('steam','疏通烟道',.748);
    const soot=repair(this,add(DRUM,.27,-.024,.026),'烟道积灰','气吸 气打',{
      model:'pipe',cause:'烟道被冷灰堵住',
      hints:['向右下拉，吸走积灰','向左上推，把热气吹过去']});
    yield ()=>soot.done;
    const grate=repair(this,add(FAN,0,0,.2),'穹顶滤网堵了','焊切 抓拖',{
      model:'rail',cause:'积灰把滤网糊死了',hints:['沿着框切开','拖开堵死的滤网']});
    this.goal='打开穹顶滤网';this.value=.796;
    yield ()=>grate.done;
    this.jet=4.1;A.burst();
    this.lineLive=true;
    this.goal='找过江管漏点';this.value=.826;
    const fault=inspect(this,add(LINE,0,0,.27),{kind:'leak',label:'过江管冒气泡',
      hint:'用探针找漏点。',hint2:'看哪根管子在冒气泡，停在那儿。'});
    yield ()=>fault.done&&!this.G.hud.grip.touch;
    this.goal='堵住管道漏点';
    const leak=repair(this,fault.pos,'接缝冻裂了','焊焊 冻',{
      model:'pipe',art:'hose',cause:'积水结冰，把管道撑开了',
      hints:['沿裂口补焊','来回涂凉焊缝']});
    yield ()=>leak.done;
    this.goal='疏通过江管';this.value=.871;
    this.pipe=repair(this,add(LINE,-.221,.17,.22),'过江管冻堵了','焊烤 气吸 气打',{
      model:'pipe',cause:'江北的回水已经结冰',hints:['烤化冰塞','向右下拉，抽掉冰水','向左上推，给管内打压']});
    this.yell('站里有电了，江北的泵怎么还不转？','alert',()=>this.pipe.done);
    yield ()=>this.pipe.done&&this.free();
    this.pressurized=true;this.delivery=.82;
    this.goal='给暖水泵排气';this.value=.904;
    const bleed=this.add(new Bleed(this));yield ()=>bleed.done;
    this.setPhase('close','稳环合盖',.94);
    if(!this.s.tight)this.yell('光还顶着盖子，先稳环！','alert',()=>this.s.tight);
    yield ()=>this.s.tight;
    const seal=repair(this,this.mouth,'排热盖合不严','扳敲 扳拧',{
      model:'bolt',cause:'盖沿没有对正',hints:['把盖子敲进槽里','顺时针锁紧排热盖']});
    this.closing=seal;this.goal='扣紧排热盖';
    yield ()=>seal.done&&(this.s.tight||this.running);
    this.open=0;this.closed=true;this.ready=true;this.goal='送电开泵';this.value=.975;
    this.yell('水路通了！现在给泵送电！','alert',()=>this.running);
    yield ()=>this.running;
    this.goal='暖流过江';this.delivery=1;this.jet=4.4;A.light(3);
    yield ()=>this.free();yield .54;
  }
  after(t,dt){
    this.jet=Math.max(0,this.jet-dt);
    if(!this.running)return;
    if(t<2.46)this.jet=4.4;
    t-=2.46;
    const s=this.s;
    s.feed=3.5;
    const order=[LOT.WEST2,LOT.WEST,LOT.SOUTH,LOT.SOUTH2,LOT.EAST2,LOT.NORTH,LOT.NORTH2];
    order.forEach((v,i)=>s.heating[v]=clamp((t-i*.45-1.48)/.75));
    s.heating[LOT.WEST2]=1;
    // 沿江几台近处屋顶出气阀先后开启，冷空气中白汽留在镜头里。
    if(t>3.22)for(const [i,[x,y,z]] of [[-9,-5,-46],[11,-4,-45],[-4.5,-6.7,-75],[7,-6,-70],[-8,-6,-80],[2.6,-7,-77]].entries()){
      if(t<3.22+i*.47||Math.random()>dt*16)continue;
      this.G.fx.add({x,y,z,vx:-.46,vy:1.78,vz:0,s0:.33,s1:1.95,life:2.46,dr:.75,c:[.61,.71,.84],a:.37});
    }
  }
}
