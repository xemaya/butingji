// 第四场　全城的灯
// 四个方向各有一个闸。哪边接上了灯，光就往哪边偏一点；渡鸦的黑缆一直把光往北拽
// 南闸拉手柄，东闸拧螺栓，西闸割开渡鸦焊死的门，北闸要先扶正北边的磁靴。开了以后点一下就能关、再点又开
// 电线只扛得住两路：开第三路，最早开的那路就跳开。两路一起开，电平分。列车起步会往东猛拽一把，车头灯先亮。黑缆什么时候剪由玩家定：一剪断，光往南甩；南边留一片，或者先稳环，都站得住
import { THREE, V, TAU, clamp, lerp, damp, sm, at, cyl, mg } from '../kit.js';
import { Fault } from '../chain.js';
import { GR, IW, TO } from '../gear.js';
import { Shoe } from './faults.js';
import { chip } from './body.js';
import { LOT, axes, deg, polar } from './layout.js';
import { Rail } from './rail.js';
import { BlackCable, raven, JOINT, CUTA } from './raven.js';
import { OldTown, WIN } from './oldtown.js';
import { Ep, track, A } from './ep.js';
import { U } from './glsl.js';
import {repair,inspect} from './service.js';
import {buildHeat,heating,ribbon} from './e4-heating.js';
import { G } from './game.js';
const DIR = { S: [0, -1], E: [1, 0], W: [-1, 0], N: [0, 1] }, CN = { S: '南', E: '东', W: '西', N: '北' }, ANG = { S: deg(-22.5), E: deg(22.5), W: deg(157.5), N: deg(112.5) }, GRR = 4.50, GY = .62;
const K = { load: 5.8, raven: 5.1, swing: 22, still: .36, train: 14.4, warn: 2.6, feed: 1.43, steal: .82, cap: .55, shake: 11, air: 8, sway: 1.4 };
const near = (a, w, h, y, r = 4.18) => ({ at: polar(a, r, y), w, h, n: V(-Math.cos(a) * .72, .72, Math.sin(a) * .72) });

class Gate extends Fault {
  constructor(E, d, steps, o = {}) { const x = axes(ANG[d]); super({ E, d, label: CN[d] + '闸' + (o.what || '卡住了'), x3: x, size: .17, w: 1, steps, ...o }); this.m = E.gates[d]; } look() { return near(this.x3.a, .92, .62, .64); }
  gone() { this.E.unlock(this.d); }
}
class Lever extends Gate { // 南：手柄锈住了，往下拉到底
  constructor(E) { super(E, 'S', [{ k: GR, m: 'pull', d: 112, way: Math.PI / 2, h: '夹住手柄，往下拉', t: [2.4, 5, 9] }], { what: '锈住了' }); this.pos = this.x3.at(GRR - .30, GY + .34); this.tilt = 2.4; } get hr() { return this.m.arm; }
  put(p) { const q = this.done ? 1 : p ? clamp(this.q || 0) : 0; this.hr.rotation.x = lerp(-.25, 1.25, q); } gone() { this.hr.rotation.x = 1.25; A.clang(1); super.gone(); }
}
class Bolt extends Gate { // 东：门让一颗大螺栓顶死，拧松
  constructor(E) { super(E, 'E', [{ k: IW, m: 'turn', n: 3, dir: -1, h: '逆时针画圈，拧松' }], { what: '拧死了' }); this.pos = this.x3.at(GRR - .27, GY + .02); } part() { return this.m.bolt; } on() { this.m.bolt.position.z = .27 + .10 * this.p; } gone() { this.m.bolt.visible = false; A.clang(.8); super.gone(); }
}
class Welded extends Gate { // 西：渡鸦把门焊死了，沿焊缝割开
  constructor(E) { super(E, 'W', [{ k: TO, m: 'trace', v: 24, h: '沿着焊缝割开' }], { what: '被焊死了' }); this.pos = this.x3.at(GRR - .27, GY); this.cutline([[-.26, .17], [-.10, .175], [.06, .17], [.22, .16], [.235, .04], [.23, -.12]].map(([k, y]) => this.x3.at(GRR - .275, GY + y, -k)), .016); }
  hole() { return this.at(this.L.length * .5); } a() { return this.at(this.i); } on(j) { if (j % 2 === 0) G.fx.spark(this.at(j), 2, 1.8, [6, 3, 1]); this.m.weld.scale.setScalar(1); this.m.weldM.color.setRGB(lerp(.30, 1.8, this.p * .5), .22, .16); } gone() { this.m.weld.visible = false; A.clang(1); super.gone(); }
}
class Cable extends Fault { // 黑缆：沿两道红箍中间剪断
  constructor(E) { const x = JOINT; super({ E, label: '黑缆在偷电', x3: x, size: .18, w: 2, fix: 6, steps: [{ k: TO, m: 'trace', v: 15, h: '沿虚线剪断' }], ang: null }); this.pos = x.at(4.74, .92); this.cutline([-.22, -.15, -.07, 0, .07, .15, .22].map(k => x.at(4.74, 1.045 - k * k * 2.4, k)), .013); }
  hole() { return this.at(this.L.length * .5); } a() { return this.at(this.i); } look() { return near(CUTA, .82, .56, .86, 4.5); } on(j) { if (j % 2 === 0) G.fx.spark(this.at(j), 3, 2.4, [7, 1.6, .8]); }
  hint() { return [TO, this.E.risky() ? '会甩到南墙，先稳环' : '沿虚线剪断']; } gone() { this.E.snap(); }
}

export class Ep4 extends Ep {
  constructor(G) {
    super(G, 4); const s = this.s; this.all = 5; s.plan([{ id: LOT.SOUTH, name: '街口', d: 'S' }, { id: LOT.SOUTH2, name: '医院', d: 'S' }, { id: LOT.EAST2, name: '车站', d: 'E' }, { id: LOT.EAST, name: '城东', d: 'E' }, { id: LOT.WEST2, name: '河西', d: 'W' }, { id: LOT.WEST, name: '城西', d: 'W' }, { id: LOT.NORTH2, name: '江北', d: 'N' }, { id: LOT.NORTH, name: '老城', d: 'N' }]);
    s.now = -1; s.pick = () => -1; s.feed = K.feed; s.amb = .07; s.ease = K.still; s.split = dt => this.split(dt); s.dropOf = a => this.dropOf(a); s.peek = S => this.peek(S); s.lean.y = K.raven; s.pull.y = K.raven;
    this.rv = 1; this.tug = K.train; this.swing = 0; this.wob = 0; this.kick = 0; this.tr = 0; this.trains = 0; this.op = { S: 0, E: 0, W: 0, N: 0 }; this.free = { S: 0, E: 0, W: 0, N: 0 }; this.lean = 1; this.wk = 0; this.build();
    this.film = track([[0, V(0, 6.2, 12.6), V(0, .1, -.2)], [1.3, V(.5, 3.4, 3.2), V(.6, -.8, -12)], [2.4, V(1.03, .1, -12.4), V(.6, -9.0, -32)], [3.5, V(.3, -7.4, -28), V(0, -12.4, -47)], [4.8, V(0, -9.0, -46), V(-.3, -12.2, -64)], [6.0, V(-.2, -11.0, -60.5), V(-2.4, -10.2, -73.6)], [7.4, V(-2.4, WIN.y - .7, -68.4), WIN.clone().add(V(0, -.05, 0))], [9.4, V(WIN.x - .28, WIN.y + .06, WIN.z + 2.15), WIN.clone().add(V(.02, -.02, 0))]]); this.filmT = 12.8;
    this.bank=buildHeat(this.root);s.heating=new Float32Array(8);
    this.hooked={}; this.jobs=0;this.hot=0;this.reserve=1;this.overdraw=0;this.charged=0;
    s.warmK=.95;
    const room=this.film;
    this.film=t=>room(Math.min(t,9.4));
    this.end=[{on:()=>{this.skyline=true;},face:'assets/crew/radio.svg',name:'妈妈',text:'宁宁，暖气烫手了。',mood:'joy'}];
  }
  get lit() { return this.s.lots.filter(o => o.on).length; }
  get progress(){
    return this.complete ? 1 : clamp(.55*this.jobs/29+.18*this.lit/8+.27*this.hot/8,0,.985);
  }
  grade(){
    return clamp(1-this.s.hits*.36-this.overdraw*.08-(this.trainSlip?.22:0)-
      (this.reserve<.27?.47:0)-Math.max(0,4-this.s.low)*.024);
  }
  hintGrade(){
    return this.s.hits?'偏向墙壁前，先稳环':this.reserve<.27?'先带动近处的泵，能省下余热':'先把供电接到对面，让光回正';
  }
  brag(){return this.s.hits?'丢过一个区，又接了回来':'八台泵都转了';}
  *clear(f){
    yield ()=>f.done && !G.cur && !G.leave;
    this.jobs++;
    return f;
  }
  *job(k,label,ops,options={}){
    return yield* this.clear(repair(this,k,label,ops,options));
  }
  *pairing(a,b){
    this.pair=[a,b];
    yield ()=>this.pair.some(f=>G.cur===f||f.touched||f.st||f.done);
    const pick=this.pair.find(f=>G.cur===f||f.touched||f.st||f.done);
    this.pair=null;return pick;
  }
  *choose(a,b){
    const item=([k,name,ops,choice,opts])=>Object.assign(repair(this,k,name,ops,opts),{choice});
    const A=item(a),B=item(b),selected=yield* this.pairing(A,B);
    const other=selected===A?B:A;
    other.dead=true;other.gone();
    yield* this.clear(selected);
    return selected===A;
  }
  *send(direction){
    // 未点亮的方向可手动重新开闸。最后一次擦墙后，必须把掉电的区重新接回来。
    while(this.next_(direction)&&!(direction==='N'&&this.next_('N').id===LOT.NORTH&&this.rv)){
      this.supply=direction;
      if(!this.op[direction])this.goal='打开'+CN[direction]+'闸';
      else this.goal=this.s.tight?'送电给'+this.next_(direction).name:'给'+this.next_(direction).name+'送电';
      yield .1;
    }
    this.supply=null;
  }
  *balance(){
    for(const d of 'SENW')if(this.next_(d))yield* this.send(d);
  }
  *flow(){
    const s=this.s,H=G.hud;
    this.goal='停掉渡鸦机房';
    if(this.first('winter')){
      this.skyline=true;
      H.call([{text:H.currentScene.opening,mood:'alert'}],()=>{this.skyline=false;G.ct=1;});
      yield .12;
    }
    this.started=true;
    this.goal='稳住北边的磁靴';
    this.shoe=this.add(new Shoe(2,{cm:8.4,g:.62,keep:4.1,push:0,label:'北边磁靴歪了'}));
    this.yell('机房使劲往北拽，再偏一点就撞墙了！','alert',()=>s.tight||this.shoe.done);
    yield* this.clear(this.shoe);
    this.goal='把磁靴锁在座里';
    yield* this.job(2,'定位栓松了','扳敲 扳拧');
    this.goal='让两道闸都能动';
    yield* this.job(1,'连杆锈死了','焊烤 扳松',{model:'rail'});
    this.goal='先救医院，还是先通水';
    const south=this.add(new Lever(this));
    south.choice='南闸 · 医院';
    const north=repair(this,3,'北闸管道冻住了','焊烤 气吸 气打',{
      model:'pipe',hints:['烤开冻管','抽掉冰水','给北区的泵打压'],onDone:()=>this.unlock('N')});
    north.choice='北闸 · 泵站';
    const first=yield* this.pairing(south,north);
    this.south=first===south;
    this.goal=this.south?'保住手术室':'先让冷却水流回来';
    yield* this.clear(first);
    if(this.south){
      this.goal='先把南边热起来';
      yield* this.job(6,'供暖管里有气','气吸 气打',{model:'pipe'});
      this.hooked.S=true;
      this.yell('手术室有暖气了。北边的水怎么还没来？','alert',()=>north.done);
      this.goal='把北闸的冻管化开';
      yield* this.clear(north);
      yield* this.job(2,'泵轮冻死了','焊烤 气打 扳敲',{model:'wheel',hints:['烤开轮上的冰','往轴里推油','敲开卡住的泵轮']});
      yield* this.job(7,'南线圈烧红了','冻',{model:'wheel'});
      this.hooked.N=true;
    }else{
      this.hooked.N=true;
      this.yell('水回来了！医院那头只剩一排灯了。','alert',()=>south.done);
      this.goal='保住手术室';
      yield* this.job(5,'备用电池撑不住了','抓拔 抓装 扳拧',{model:'socket'});
      yield* this.clear(south);
      yield* this.job(6,'南闸里全是灰','气吸 扳敲');
      this.hooked.S=true;
    }
    yield* this.send('S');yield* this.send('N');
    this.goal='赶在列车开动前接通两岸';
    this.yell('列车一开，光就往东跑。开西闸能拉住它！','alert',()=>this.trains>0);
    const west=this.add(new Welded(this));west.choice='开西闸，拉住光';
    const east=this.add(new Bolt(this));east.choice='开东闸，先发车';
    this.west=(yield* this.pairing(east,west))===west;
    if(this.west){
      yield* this.clear(west);
      yield* this.job(4,'西边保险断了','抓拔 抓装',{model:'socket'});
      this.hooked.W=true;
      this.goal='让车站顶住第一波电流';
      yield* this.job(1,'东闸缓冲管冻住了','焊烤 气吸',{model:'pipe',hints:['化开缓冲管的冰','把管里的水吸出来']});
      yield* this.clear(east);
    }else{
      yield* this.clear(east);
      this.goal='车灯亮，先稳环';
      yield* this.job(0,'东磁靴被扯松了','扳敲 扳拧',{model:'rail'});
      yield* this.clear(west);
      yield* this.job(4,'西闸保险烧断了','抓拔 抓装',{model:'socket'});
      this.hooked.W=true;
    }
    this.goal='稳住东边的支架';
    yield* this.job(1,'东线圈支架裂开了','冻 焊焊',{model:'rail'});
    yield* this.job(0,'导轨压弯了','焊烤 扳敲 冻',{model:'rail'});
    this.hooked.E=true;
    // 第三道闸接进来会弹起最早的一道。趁水泵起转，接上跨江线的回流开关。
    const waiting='WE'.split('').find(d=>this.next_(d)&&!this.op[d]);
    if(waiting){
      this.supply=waiting;
      this.goal='打开'+CN[waiting]+'闸，分散负担';
      yield ()=>this.op[waiting];
      this.supply=null;
    }
    this.goal='接通跨江回路';
    yield* this.job(this.west?0:4,'回流开关被电弧顶开','抓拖 扳拧 气吸',
      {model:'socket',hints:['把开关拖回底座','拧紧压线板','吸走烧焦的碎屑']});
    yield* this.balance();
    this.goal='用探针找出偷电的线';
    this.yell('老城的电去哪了？看那排线！','alert',()=>G.tool===4);
    const check=inspect(this,2,{label:'电在墙里拐了弯',kind:'bypass',hint:'拿探针找那根拐弯的线。',hint2:'别的线都是直的。'});
    yield* this.clear(check);
    this.goal='露出藏在墙后的线';
    yield* this.job(check.pos,'线藏在钢板后','焊切 抓拖',{model:'panel'});
    yield* this.job(3,'冷雾挡住了接头','气吸',{model:'nozzle'});
    yield* this.job(2,'铁箍勒住了黑缆','冻 扳敲',{model:'bolt'});
    yield ()=>!G.cur&&!H.grip.touch;
    if(this.first('blackout')){
      H.call([raven('你动那根线，我这整栋楼就黑了。'),{text:'江对岸的人，已经挨了一夜冻了。',mood:'alert'}],()=>{});
      yield .1;
    }
    this.goal='直接剪，还是先分流';
    this.bypass=yield* this.choose(
      [5,'旁路泵转不动','气吸 气打','开旁路，防反弹',{model:'pump'}],
      [1,'黑缆接头是反扣','扳松','直接剪，防回弹',{model:'bolt'}]);
    if(this.bypass){
      this.goal='把电换到旁路';
      yield* this.job(6,'旁路线没接','抓装 扳拧',{model:'cable'});
      yield* this.job(1,'黑缆接头是反扣','扳松');
    }
    this.goal=this.bypass?'割断黑缆':'稳住环，割断黑缆';
    this.cb=this.add(new Cable(this));
    if(!this.bypass)this.yell('剪断那一刻，光会往南弹！','alert',()=>this.cb.done);
    yield* this.clear(this.cb);
    if(this.first('tower')){
      this.blackout=true;
      H.call([{text:'机房黑了。快，把这根线接回老城！',mood:'alert'}],()=>{
        this.blackout=false;this.blackT=3;G.ct=1;
      });
      yield ()=>!H.calling;
    }
    // 留手把剪断的缆头抽出来。机房熄灯之后接线，老城的灯才能亮。
    this.goal='拉出偷电的缆头';
    yield* this.job(3,'断头带着电','抓拔',{model:'cable'});
    if(!this.bypass){
      this.goal='护住反弹的南墙';
      yield* this.job(6,'南墙被烤红','冻 扳敲',{model:'panel'});
      yield* this.job(7,'监测线扯断了','抓拖 焊焊',{model:'cable'});
    }
    this.goal='把电接回老城';
    yield* this.job(2,'老城线断了','抓拖 焊焊 扳拧',{model:'cable'});
    this.returned=true;
    yield* this.balance();
    this.goal='还剩两台泵';
    this.yell('灯亮了，可暖气管里还是凉的。','alert',()=>this.bridge);
    yield* this.job(3,'变压器进了水','气吸 气打',{model:'pump',hints:['吸干里面的水','灌进绝缘油']});
    yield* this.job(4,'过桥电缆断股','焊切 抓拖 焊焊',{model:'cable'});
    yield* this.job(0,'车站保险发烫','抓装 扳拧 冻',{model:'socket'});
    yield* this.job(5,'桥头的水管有气','扳松 气吸',{model:'pipe'});
    this.goal='两台一起带，还是先转一台';
    this.together=yield* this.choose([0,'并联架错位','冻 抓拖','两台一起转',{model:'rail'}],
        [4,'西泵的旁阀卡死','焊烤 扳松','分开转，少晃动',{model:'pipe'}]);
    if(!this.together){
      yield* this.job(4,'轴承少油','气打 扳拧',{model:'wheel'});
      this.bridge=true;
    }
    this.goal='让老城的泵转起来';
    yield* this.job(2,'最后的泵轴冻住了','焊烤 气打 扳敲',{model:'wheel',hints:['把轴上的冰烤开','打进润滑油','把卡住的轴敲松']});
    yield* this.balance();
    this.prime=true;this.goal='稳环，等四边均匀';
    this.yell('就差这一下了！先把光稳在正中。','alert',()=>s.tight);
    for(;;){
      if(s.left){
        this.aligned=false;this.prime=false;
        yield* this.balance();
        this.prime=true;
      }
      if(this.pulsed&&this.charged>=1&&!s.left)break;
      this.goal=this.pulsed?'暖水正在过桥':this.aligned?'现在送电，带起水泵':'稳环，等四边均匀';
      yield .06;
    }
    this.complete=true;this.lastPump=true;this.bridge=true;
    heating(this);
    A.light(4);G.win();
  }

  get anyOpen() { return this.op.S || this.op.E || this.op.W || this.op.N; }
  unlock(d) { this.free[d] = 1; if (this.openN < 2) this.open(d); G.hud.buzz(26); A.tn(196, .3, .2, 'triangle', 392); if (this.s.tight && !G.hard) this.say('闸开了，点「送电」。', () => !this.s.tight); }
  get openN() { return Array.from('SEWN').filter(d=>this.op[d]&&this.next_(d)).length; }
  open(d) { this.op[d] = this.no_ = (this.no_ || 0) + 1; }
  // 开第三路：最早开的那路跳开
  spill() { let o = null; for (const d of 'SEWN') if (this.op[d] && this.next_(d) && (!o || this.op[d] < this.op[o])) o = d; if (o) { this.op[o] = 0; A.clang(.7); G.note('只能开两路', polar(ANG[o], GRR, 1.2), 2); } }
  toggle(d) { if (this.op[d]) this.op[d] = 0; else { if (this.openN >= 2) this.spill(); this.open(d); } A.click(1); A.tn(this.op[d] ? 220 : 330, .14, .2, 'triangle', this.op[d] ? 330 : 180); G.hud.buzz(16); G.log.push([+G.time.toFixed(1), CN[d] + (this.op[d] ? '开' : '关')]); }
  at(x, y) { const q = (this.tg || []).filter(q => Math.abs(x - q.x) < q.w / 2 + 5 && Math.abs(y - q.y) < 26).sort((a, b) => Math.abs(y - a.y) - Math.abs(y - b.y))[0]; if (q) { if (!this.next_(q.d)) { G.note(CN[q.d] + '边都亮了', polar(ANG[q.d], GRR, 1.2), 2); return true; } this.toggle(q.d); return true; } return false; }
  next_(d) { return this.s.lots.find(o => o.d === d && !o.on) || null; }
  // 电平分给开着的闸。老城那片，黑缆不断就亮不满
  split(dt) {
    const s = this.s, L = []; for (const d of 'SEWN') if (this.op[d]) { const o = this.next_(d); if (o && !(o.id === LOT.NORTH && !this.returned && o.v >= K.cap)) L.push(o); } s.now = L.length ? s.lots.indexOf(L[0]) : -1; this.live_ = L; if (s.tight || s.dead || !L.length) { s.flowing = 0; return; }
    const r = s.pace * (this.rv ? K.steal : 1) / L.length; s.flowing = r; for (const o of L) { o.v += r * dt; if (o.id === LOT.NORTH && !this.returned) o.v = Math.min(o.v, K.cap); if (o.v >= 1) s.light(o); }
  }
  dropOf(a) { const O = this.s.order, d = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? Math.cos(a) > 0 ? 'E' : 'W' : Math.sin(a) > 0 ? 'N' : 'S'; return O.slice().reverse().find(o => o.d === d) || null; }
  onLit(o) {
    if (!this.next_(o.d)) this.op[o.d]=0;
    if(o.name==='车站'&&!this.trains)this.due=this.t+1;
  }
  onGraze(a, o) { this.swing *= .3; this.kick = 0; this.wob = 0; this.air = 4; this.primeLoad=0;this.pulsed=false;this.aligned=false;this.charged=0;if(o){this.open(o.d);} if(this.tr){this.trainSlip=true;this.tr=0;} }
  flip(on) {
    if(this.prime){
      if(!on && this.aligned && !this.s.left){
        this.pulsed=true;
        A.tn(132,.46,.34,'triangle',296);
      }else if(on&&this.pulsed){
        this.overdraw++;
        this.pulsed=false;this.aligned=false;this.charged=0;
      }
    }
    const n = G.now - (this.fl_ ?? -9); this.fl_ = G.now; if (n < 1.6) this.wob = Math.min(30, this.wob + K.shake * (1.3 - n / 1.6)); }
  // 灯、黑缆、列车各拽多少
  loads(rv = this.rv) { let x = 0, y = rv * K.raven; for (const o of this.s.lots) { const w = (o.on ? 1 : o.v * .8) * K.load; x += DIR[o.d][0] * w; y += DIR[o.d][1] * w; } return { x, y }; }
  risky() { if(this.bypass)return false; const q = this.loads(0), k = this.s.tight ? K.still : 1; return (Math.hypot(q.x, q.y - K.swing) * k) > 22; }
  peek(S) { const k = this.s.tight ? K.still : 1; if (!this.bypass && this.cb && !this.cb.done && G.cur === this.cb) { const q = this.loads(0); S.lean = { x: q.x * k, y: (q.y - K.swing) * k }; } else if (this.tr === 1) S.lean.x += K.train * k;
    else if (!this.s.tight && this.s.flowing) for (const o of this.live_ || []) { const v = Math.min(1 - o.v, this.s.flowing * 5) * .8 * K.load * .7; S.lean.x += DIR[o.d][0] * v; S.lean.y += DIR[o.d][1] * v; }
  }
  snap() { const s = this.s; this.rv = 0; this.snapT = 0; this.swing=this.bypass?-3:-K.swing; s.lean.y -= 2; A.burst(); A.nz(1.6, 500, .8, .5, 120); for (let i = 0; i < 6; i++) A.dark(i); G.kickCam = 3; G.hud.buzz([80, 40, 160]); G.fx.spark(JOINT.at(4.74, .95), 60, 5, [7, 1.8, .8]); }
  step(dt) {
    const s=this.s;
    heating(this);
    if(this.started){
      // 储热罐降到冰点，供暖泵就会冻住。已经转起来的泵会减缓降温。
      this.reserve-=dt*(1-.38*this.hot/8)/(G.hard?221:260);
      if(this.reserve<=0){G.lose('frost');return;}
      if(this.reserve<.24&&!this.lastWarn){
        this.lastWarn=true;this.yell('管子快冻住了，得让水跑起来！','panic');
      }
    }
    if(this.prime){
      // 泵轴解冻以后，先前积存的热水会沿旁路流掉。一直不带泵，管子会冻回去。
      this.preheat=(this.preheat||0)+(this.pulsed?0:dt);
      if(this.preheat>17&&!this.hotWarn){
        this.hotWarn=true;
        this.yell('刚化开的冰又结上了！把光稳住，赶快送电！','panic',()=>this.pulsed);
      }
      if(this.preheat>=28){G.lose('frozen');return;}
      if(!this.pulsed){
        if(!s.tight)this.primeLoad=(this.together?15:9)*Math.cos(this.t*1.9);
        else this.primeLoad=damp(this.primeLoad||0,0,3,dt);
        this.alignT=s.tight&&Math.hypot(s.lean.x,s.lean.y)<1.5?(this.alignT||0)+dt:0;
        this.aligned=this.alignT>.48;
      }else{
        this.primeLoad=(this.together?14.4:6.4)*Math.sin(this.charged*Math.PI*4)*(1-this.charged);
        this.charged=clamp(this.charged+dt*.37);
        if(this.charged>.24)this.bridge=true;
      }
    }
    if (!this.rv) { this.snapT += dt; this.swing = damp(this.swing, 0, this.snapT < 1.1 ? .25 : 1.5, dt); }
    // 一直送电不歇，光越晃越开；稳环一会儿就收住。和前三场同一个道理：送电往外鼓，稳环退圆
    this.air = s.tight ? Math.max(0, (this.air || 0) - dt * 6) : (this.air || 0) + (s.flowing>0 ? dt : -Math.min(dt,this.air||0)); const lim = Math.min(22, Math.max(0, this.air - K.air) * K.sway); if (this.wob < lim) this.wob = Math.min(lim, this.wob + dt * 3);
    this.wob *= Math.exp(-dt * .42); this.wp = (this.wp || 0) + dt * 1.7;
    // 列车：先亮头灯，再起步
    const busy = this.cb && (G.cur === this.cb && !this.cb.done || !this.rv && this.snapT < 3.2 || s.heat > .4); // 正在剪缆、刚剪完、线圈还烫，列车等一等
    if (this.due && this.t > this.due && !this.tr && !busy && s.left) { this.tr = 1; this.trT = 0; this.due = 0; this.trains++; A.tn(392, .5, .18, 'triangle', 0); A.tn(494, .5, .14, 'triangle', 0); if (this.first('train')) this.yell('列车要开，光会偏东！', 'alert', () => this.tr !== 1); }
    if (this.tr) { this.trT += dt; if (this.tr === 1 && this.trT > K.warn) { this.tr = 2; this.trT = 0; A.nz(2.4, 300, .8, .4, 900); } if (this.tr === 2) { const t = this.trT; this.kick = K.train*(this.west?.42:1) * sm(0, .5, t) * (1 - sm(1.8, 2.8, t)); if (t > 6) { this.tr = 0; } } }
    const q = this.loads(); s.pull.x = q.x + (this.primeLoad||0) + this.kick + this.wob * Math.cos(this.wp); s.pull.y = q.y + this.swing + this.wob * Math.sin(this.wp); if (this.tr === 2 && this.trT < 1 || !this.rv && this.snapT < 1.2) { s.lean.x = damp(s.lean.x, s.pull.x * (s.tight ? K.still : 1), 2.4, dt); s.lean.y = damp(s.lean.y, s.pull.y * (s.tight ? K.still : 1), 2.4, dt); }
  }
  why(w) { return w==='frozen'?'水没流起来，泵轴又冻住了':w==='frost'?'水管冻住了，热水过不了江':null; } reading(w) { return { frozen:'先稳环。等光回到中央再送电，别急着切回来。',frost:'先接通医院或北边泵站，让热水流起来。', wall: !this.rv && this.snapT < 4 ? '剪断黑缆，光会往南甩。先稳环再剪。' : this.tr === 2 ? '车头灯一亮就稳环，等列车开走。' : '一边亮多了光会撞墙，对面也开。', coil: '稳环太久，线圈会烧断；光退开就送电。' }[w]; }
  adv() {
    const s=this.s;
    if(this.prime&&!this.pulsed)return s.tight ? (this.aligned?{t:'启动水泵',want:1}:{t:'等光稳住',want:0}):{t:'先稳住光',want:1};
    if(this.pulsed)return {t:'',want:0};
    if(this.supply&&this.op[this.supply]&&s.tight)return {t:'送电给'+CN[this.supply]+'边',want:1};
    if(this.channel&&s.tight)return {t:'送电散热',want:1};
    if(this.shoe&&!this.shoe.done&&!s.tight&&s.gap<7.5)return {t:'腾出空隙',want:1};
 if (s.heat > .68 && s.tight) return null; if (!s.tight && this.cb && G.cur === this.cb && this.risky()) return { t: '会甩出去', want: 1 }; if (!s.tight && this.tr === 1 && Math.hypot(this.loads().x + K.train, s.lean.y) > 19) return { t: '快碰墙', want: 1 }; if (s.tight && !this.anyOpen) return { t: '', want: 0 }; if (s.tight && s.gap > 11 && !G.cur && G.idleT <= 0 && this.live_ && this.live_.length) { this.stay = (this.stay || 0) + 1 / 60; return this.stay > 2 ? { t: '灯停着', want: this.stay > 4 } : { t: '', want: 0 }; } this.stay = 0; return null; }
  top() {
    if(this.prime&&this.preheat>10)return {main:this.hot,measure:'供暖',unit:'/ 8 区',bar:clamp(1-this.preheat/28),
      low:true,rateLabel:'冻住前 '+Math.ceil(28-this.preheat)+' 秒',rate:0};
    return {main:this.hot,measure:'供暖',unit:'/ 8 区',bar:this.reserve,low:this.reserve<.23,
      rateLabel:'余热 '+Math.ceil(100*this.reserve)+'%',rate:0};
  }
  view(T) { const s = G.hud.box.solid, low = G.h < 330; return G.fit({ l: G.w * .10, r: G.w * .90, t: s[1].b + (low ? 36 : 34), b: s[3].t + (low ? 46 : 50) }, V(0, .02, -.18), 4.9, low ? 1.92 : 2.1, V(.02 * Math.sin(G.now * .21), low ? .38 : .41, 1)); }
  // ---- 画 ----
  draw(p) {
    // 一个闸一块牌：闸的名字，一只拨动开关，底下两格是这边的两片灯。开：钮在右、填满、写“开”；关：钮在左、空心、写“关”
    this.tg = []; if (G.cur || G.ct < .7 || this.channel || G.hud.calling) return;
    ribbon(this,p); if(this.pair||!this.supply)return; const g = p.g, s = this.s, w = 88, h = 38, fnt = k => { g.font = `900 ${k}px "Noto Sans SC",sans-serif`; }; for (const d of 'SEWN') {
      if (!this.free[d]||!this.next_(d)||d!==this.supply)continue; const q = G.scr(axes(ANG[d]).at(GRR, GY + .52)), L = s.lots.filter(o => o.d === d), on = !!this.op[d], all = L.every(o => o.on), stuck = d === 'N' && this.rv && L[1].v >= K.cap && !L[1].on, x = q.x - w / 2, y = q.y - h / 2; this.tg.push({ d, x: q.x, y: q.y, w });
      g.fillStyle = 'rgba(8,16,22,.94)'; g.beginPath(); g.roundRect(x, y, w, h, 7); g.fill(); g.strokeStyle = stuck ? '#ff7a4a' : on && !all ? '#ffcf6b' : '#76858e'; g.lineWidth = on && !all ? 2.4 : 1.4; g.stroke(); g.textBaseline = 'middle';
      if (all) { g.textAlign = 'center'; fnt(14); g.fillStyle = '#ffe9b4'; g.fillText(CN[d] + '边亮了', q.x, q.y + 1); g.textBaseline = 'alphabetic'; continue; }
      g.textAlign = 'left'; fnt(15); g.fillStyle = on ? '#fff1c9' : '#c3ced4'; g.fillText(CN[d] + '闸', x + 7, y + 14.5);
      const sx = x + 41, sy = y + 5, sw = 40, sh = 19, r = sh / 2; g.beginPath(); g.roundRect(sx, sy, sw, sh, r); if (on) { g.fillStyle = '#ffc24a'; g.fill(); } g.strokeStyle = on ? '#ffe7ab' : '#93a2ab'; g.lineWidth = 1.6; g.stroke();
      g.beginPath(); g.arc(on ? sx + sw - r : sx + r, sy + r, r - 3, 0, TAU); g.fillStyle = on ? '#fffaf0' : '#93a2ab'; g.fill(); g.textAlign = 'center'; fnt(12); g.fillStyle = on ? '#2a1a02' : '#c3ced4'; g.fillText(on ? '开' : '关', on ? sx + 13.5 : sx + sw - 13.5, sy + r + .8); g.textBaseline = 'alphabetic';
      const bw = (w - 14 - 4) / 2; L.forEach((o, i) => { const bx = x + 7 + i * (bw + 4), by = y + h - 9.5, v = o.on ? 1 : o.v; g.fillStyle = '#222d35'; g.fillRect(bx, by, bw, 5); g.fillStyle = o.on ? '#ffcf6b' : '#d79b3f'; g.fillRect(bx, by, bw * v, 5); if (stuck && i) { g.strokeStyle = '#ff7a4a'; g.lineWidth = 1.2; g.strokeRect(bx, by, bw, 5); } });
    }
    if (this.tr === 1) { const q = G.scr(V(15.6, -2.6, -36)), t = '列车要开', W = 78, x = clamp(q.x, 60, G.w - 228), y = Math.max(q.y, G.h < 330 ? 74 : 84); g.fillStyle = 'rgba(8,16,22,.92)'; g.beginPath(); g.roundRect(x - W / 2, y - 13, W, 26, 5); g.fill(); g.fillStyle = '#ffe2a0'; g.font = '900 14px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); g.textBaseline = 'alphabetic'; g.fillStyle = '#ffcf6b'; g.fillRect(x - W / 2, y + 11, W * (1 - this.trT / K.warn), 3); }
  }
  // 小图外圈四边：哪边亮了几片，箭头是谁在拽
  miniOver(g, ui) { const X = 33, Y = 33; for (const d of 'SEWN') { const n = this.s.lots.filter(o => o.d === d).reduce((a, o) => a + (o.on ? 1 : o.v), 0), [x, y] = DIR[d], a = Math.atan2(y, x); if (n < .06) continue; g.beginPath(); g.arc(X, Y, 28.5, -a - .20 * n - .06, -a + .20 * n + .06); g.strokeStyle = '#ffcf6b'; g.lineWidth = 4; g.stroke(); } if (this.rv) { const a = CUTA, x = X + Math.cos(a) * 28.5, y = Y - Math.sin(a) * 28.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 5); g.strokeStyle = '#ff4a34'; g.lineWidth = 4; g.stroke(); g.beginPath(); g.arc(x, y, 3.4, 0, TAU); g.fillStyle = '#ff4a34'; g.fill(); } void ui; }
  // ---- 模型 ----
  build() {
    const K_ = G.body.K, M = (g, m, o) => { const q = new THREE.Mesh(g, m); m.userData.keep = Object.values(K_).includes(m); o.add(q); return q; }; this.gates = {};
    for (const d of 'SEWN') {
      const x = axes(ANG[d]), o = new THREE.Group(); o.applyMatrix4(new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(GRR, GY))); this.root.add(o); const q = this.gates[d] = { o };
      M(mg([chip(.78, .62, .40, .02).translate(0, .02, -.02), chip(.86, .06, .50, .015).translate(0, -.30, 0), chip(.86, .05, .48, .012).translate(0, .35, -.02)]), K_.iron, o); M(mg([-.36, .36].flatMap(a => [-.22, .26].map(b => at(cyl(.022, .03, 6), a, b, .19, TAU / 4)))), K_.bright, o); q.lampM = new THREE.MeshBasicMaterial({ color: 0 }); M(mg([at(cyl(.045, .04, 16), .28, .26, .20, TAU / 4)]), q.lampM, o);
      const door = q.door = new THREE.Group(); door.position.set(-.27, 0, .19); o.add(door); M(chip(.56, .40, .045, .012).translate(.27, -.02, 0), K_.steel, door); M(mg([at(cyl(.024, .34, 10), .0, -.02, .02)]), K_.lead, door); q.barM = new THREE.MeshBasicMaterial({ color: 0 }); M(mg([-.10, 0, .10].map(k => chip(.34, .035, .02, .004).translate(0, k - .02, .17))), q.barM, o);
      if (d === 'S') { const arm = q.arm = new THREE.Group(); arm.position.set(0, .10, .24); o.add(arm); M(mg([at(cyl(.030, .40, 12), -.13, .20, 0), at(cyl(.030, .40, 12), .13, .20, 0), at(cyl(.055, .10, 14), -.13, 0, 0, 0, 0, TAU / 4), at(cyl(.055, .10, 14), .13, 0, 0, 0, 0, TAU / 4)]), K_.steel, arm); M(at(cyl(.042, .36, 16), 0, .40, 0, 0, 0, TAU / 4), K_.amber, arm); arm.rotation.x = -.25; }
      if (d === 'E') { M(chip(.70, .11, .05, .01).translate(0, -.02, .235), K_.iron, o); q.bolt = M(mg([at(new THREE.CylinderGeometry(.075, .082, .08, 6), 0, 0, 0, TAU / 4), at(cyl(.10, .02, 22), 0, 0, -.045, TAU / 4)]), K_.bright, o); q.bolt.position.set(0, -.02, .27); }
      if (d === 'W') { q.weldM = new THREE.MeshStandardMaterial({ color: 0x8a8580, metalness: .7, roughness: .45 }); const L = [[-.26, .17], [-.10, .175], [.06, .17], [.22, .16], [.235, .04], [.23, -.12]], b = []; for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < 8; k++) b.push(at(new THREE.SphereGeometry(.021, 8, 6), lerp(L[i][0], L[i + 1][0], k / 8), lerp(L[i][1], L[i + 1][1], k / 8), .262)); q.weld = M(mg(b), q.weldM, o); M(chip(.20, .13, .02, .004).translate(-.12, -.06, .225), new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, .05, .03) }), o); }
    }
    this.rail = new Rail(); this.rail.x = 17.4; this.root.add(this.rail.root); this.cable = new BlackCable(K_); this.root.add(this.cable.root); this.old = new OldTown(); this.root.add(this.old.root);
    const jm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .16, .09) }), X = JOINT; for (const r of [4.60, 4.90]) { const q = new THREE.Mesh(at(cyl(.158, .05, 24), 0, 0, 0, TAU / 4), jm); q.applyMatrix4(new THREE.Matrix4().makeBasis(X.t.clone().negate(), V(0, 1, 0), X.n).setPosition(X.at(r, .885 + (r - 4.6) * .06))); this.root.add(q); (this.hoops ||= []).push(q); }
  }
  frame(dt) {
    this.bank(this,dt);
    if(this.blackout)this.blackT=(this.blackT||0)+dt;
    const s = this.s, t = U.uT.value; for (const d of 'SEWN') { const q = this.gates[d], on = this.op[d] && !!this.next_(d), all = this.free[d] && !this.next_(d), run = on && !s.tight && !s.dead; q.door.rotation.y = damp(q.door.rotation.y, this.free[d] ? -1.9 : 0, 6, dt); const k = run ? 1 + .4 * Math.sin(t * 14) : on ? .35 : all ? .8 : 0; q.lampM.color.setRGB(.06 + 2.2 * k, .05 + 1.4 * k, .04 + .4 * k); q.barM.color.setRGB(.03 + 2.6 * k, .025 + 1.5 * k, .02 + .5 * k); if (!this.free[d]) q.lampM.color.setRGB(.9, .10, .05); }
    const R = this.rail, L = s.lots, st = L[2].on ? 1 : L[2].v; if (this.tr === 2) { this.tv = Math.min(17, (this.tv || 0) + dt * 6.5); R.x -= this.tv * dt; if (R.x < -60) { R.x = 62; this.tv = 0; } } else { this.tv = 0; if (R.x !== 17.4) R.x = this.trains < 2 ? Math.max(17.4, (R.x < 17 ? 62 : R.x) - 9 * dt) : R.x; } R.frame(dt, st, L[2].on ? 1 : .2, this.tr ? 1 : 0);
    if (!this.rv) { const k = this.snapT+(this.blackT||0), z = this.cable.near; z.position.set(1.6 * k * k, -3.0 * k * k, -5 * k * k); z.visible = k < 2.2; this.cable.u.uRv.value = Math.max(0, 1 - k * 3); this.hoops[1].visible = k < .1; G.city.rk = clamp(1 - (k - .35) / 2.1); this.cable.red.color.setRGB(.10, .02, .015); }
    this.old.frame(Math.min(1, s.show[LOT.NORTH]), this.wk);
  }
  after(t, dt) { if (G.state !== 'win') return; const s = this.s; s.amb = 1; this.rv = 0; this.snapT = (this.snapT || 0) + dt; s.pull.x = s.pull.y = 0; this.wk=sm(8.8,11.8,t); if (t > 7.0 && !this.chime) { this.chime = 1; A.light(4); } if (t > this.filmT) this.wk = 1; }
  gone() { this.cable.dispose(); }
}
