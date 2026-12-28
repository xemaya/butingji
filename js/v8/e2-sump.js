// 三次看进同一个油底壳。第一次跟着挡片找堵点，第二次从检修口捞出，最后修好长孔再卡回原座。
import {V, clamp} from '../kit.js';
import {qt} from '../chain.js';
import {GR} from './tools.js';
import {G} from './game.js';
import {Oil as Sump} from './special.js';

export const inRight = s => !s.corner.left && s.bend>.30;
const rightFace=V(-.25,.20,.95).normalize();
export class Oil extends Sump {
  constructor(job){
    super();
    this.job=job;
    this.aimSpec={r:.31,p:.069,s:.18,d:rightFace};
    if(job==='look'){
      this.label='左弯查油压';
      this.steps=this.steps.slice(0,1);
      this.x.ask=1e6; // 只有左弯里找得到。叫人拿探针的时机由路况决定。
      this.x.hint2='在左弯里跟着橙色铁片。';
      return;
    }
    this.view='all';
    this.blind=0;
    this.x.found=true;
    // 捞取时沿检修长孔往车尾掀开半格，让最矮横屏上另一个手指也够得到轴承。
    this.access=.46;
    this.pos.x+=this.access;
    this.look.x+=this.access;
    if(job==='catch'){
      this.label='右弯捞挡片';
      this.steps=[{k:GR,m:'pull',d:80,way:-.24,h:'向右拉，捞出挡片'}];
      this.fix=.65;
    }else{
      this.label='挡片装回槽';
      this.steps[1].h='把挡片拖到虚线框';
      this.steps[2].h='顺时针拧紧，别让它滑走';
      this.st=1;
    }
  }
  place(){
    super.place();
    if(!this.access||!this.g)return;
    this.g.position.x+=this.access*this.sc;
    this.x.pos.x+=this.access*this.sc;
    this.g.updateMatrixWorld();
  }
  // 动态油面仍用原挡片的遮盖面积。进了油泵的阻力由 ep2.affect 统一映射。
  fx(){}
  find(){
    G.foundAt=G.sim.distance;
    this.unshot();
    this.blind=0;
    this.next(qt(this.x.tw,[5,9,15]));
    this.raceEntry.fixed=Math.round(G.sim.distance);
    G.go('all',.54);
    G.yell('看，它一滑就堵住油泵了！','panic');
  }
  get free(){return this.snared || inRight(G.sim);}
  hint(){return this.job==='catch'&&!this.free?[GR,'等进右弯，再向右拉']:super.hint();}
  down(x,y){
    if(this.job==='catch'){
      if(!this.free){
        if(!this.warn || G.now-this.warn>1.4){
          this.warn=G.now;
          G.hud.buzz(9);
        }
        return false;
      }
      this.snared=true;
    }
    return super.down(x,y);
  }
  up(){
    super.up();
    if(this.job==='catch')this.snared=false;
  }
  // 夹稳的一瞬间决定成败。出弯时还捏着，可以把这一下拉完。
  put(p){
    if(!this.plate || this.job!=='catch' || !p)return;
    this.plate.position.copy(p).sub(this.g.position).divideScalar(this.sc);
    this.plate.position.x+=.075;
    this.plate.rotation.z=-.22*this.q;
  }
  upd(dt){
    const x=this.x;
    // 只在屏内确实跟上时累计。慢进弯更护轴承，却要多跟约一秒半。
    if(this.blind && x.held && x.aligned && this.lean>.3){
      x.clue=Math.min(1,(x.clue||0)+dt*(G.sim.thr>.5?1:.34));
    }
    // 不在作业口时合上剖面，避免切穿别处正在修的零件。
    if(!this.blind && !this.done)x.shut=G.cur && G.cur!==this ? 1 : 0;
    super.upd(dt);
    if(!this.plate)return;
    if(this.job==='catch'){
      this.ghost.visible=false;
      if(this.done)this.plate.visible=false;
      else if(this.jaw)this.put(this.jaw);
    }else if(this.job==='mount' && this.st===2 && !this.done){
      this.label='挡片还没拧紧';
    }
    if(this.job!=='look' && !this.done && x.shut)this.g.visible=x.o>.01;
    else this.g.visible=true;
  }
}
