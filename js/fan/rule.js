// 每场一条规则。默认就是原来的飞法，四场各自改掉其中几件事。
// 规则只管数：该不该换挡、热得多快、推力多大、手上这处现在能不能动。模型在 guest.js，字和小图在 cue.js。
import { RED, BLUE, cap } from './sim.js';
import { grip } from './bite.js';
import { S as A } from './audio.js';

const WHY={net:'拖网堵住进气口',slow:'减速太久',late:'错过了冲刺',hot:'反复过热',fault:'故障拖着没修',ice:'冰没化开',wake:'被尾流掀掉速度',ram:'被无人机撞掉速度',
  choke:'冰堵死风扇，没能重启',early:'转速不够就点火',glide:'迟迟没能重启',test:'推力试验没推满',soak:'没降温就硬推',bait:'没能甩掉无人机'};
export class Rule {
  constructor(G,s){this.G=G;this.s=s;this.guide='';this.tag='';this.goal='飞出风暴';this.dash=false;this.noteT=0;this.badT=0;this.overdue=0;this.lateT=0;this.owe={};}
  get rush(){return this.dash||this.s.breakout;}
  get heat(){return this.s.heat;}
  // 要不要换到另一挡。界面、机器人都看它。
  get want(){
    const s=this.s;
    if(s.index){this.tag='降转速';return !s.ease;}
    if(this.dash||s.breakout){this.tag='快冲';return s.ease;}
    return this.turn();
  }
  turn(){
    const s=this.s;
    return s.ease?s.heat<=BLUE||s.v<19&&s.heat<.68:s.heat>=RED;
  }
  heating(d){return this.dash&&d>0?d*.4:d;}
  rate(r,load,dt){return r+(this.dash&&!this.s.ease?5.5:0)-cap((this.lateT-4)*.12,0,5);}
  get advice(){return this.want?this.tag:undefined;}
  // 掉的每一节速度记在谁头上。旧账慢慢淡掉，失败时报最近最重的那一笔。
  lose(who,v){if(v>0)this.owe[who]=(this.owe[who]||0)+v;}
  tally(dt,d){
    const k=Math.exp(-dt/22);for(const w in this.owe)this.owe[w]*=k;
    // 该减速时减速不算错，该换回来还拖着才算
    if(!this.want)d.slow=0;
    for(const w in d)this.lose((this.dash||this.s.breakout)&&w==='slow'?'late':w,d[w]*dt);
  }
  get why(){
    if(this.rush&&this.G.coasting)return WHY.late+'，飞机失速';
    const o={...this.owe};if(!this.s.surges)delete o.hot;
    const w=Object.keys(o).reduce((a,b)=>o[b]>(o[a]||0)?b:a,'slow');
    return WHY[w]+'，飞机失速';
  }
  pace(){return this.dash?9:1.9;}
  step(dt){
    this.noteT-=dt;
    // 该冲的时候还收着油，越拖掉得越快
    if(this.rush&&this.s.ease)this.lateT+=dt;else this.lateT=0;
  }
  teach(dt){this.s.heat=Math.max(.39,this.s.heat-dt*.23);}
  // 手上这处动不了时返回原因。敲、夹、拉会直接弹开，拧和焊只剩一成快。
  block(){return '';}
  quick(f){return f&&this.block(f)?.1:1;}
  gain(){return 0;}
  // 该不该让这处的亮圈先收着
  dim(){return false;}
  fired(){}
  roll(){return 0;}
  deny(f){
    const why=this.block(f);
    if(!why)return false;
    if(this.noteT<=0){this.noteT=.85;this.G.note(why,f.a(),1);this.G.slip();}
    return true;
  }
  // 卡着不动又没在往对的方向走，就把工具弹开，手空出来换挡。
  bounce(dt,text){
    const f=grip.t;
    if(!f||f.done||!this.block(f)){this.badT=0;return;}
    if((this.badT+=dt)<.9)return;
    this.badT=0;this.G.note(this.block(f),f.a(),1);this.G.slip();this.G.free();
    if(!this.G.hard)this.G.yell(text,'alert');
  }
  mini(){}
}
export { RED, BLUE, cap };
import { G } from './game.js';
export const clear=()=>!G.faults.length&&!G.leave&&!G.cur;
export const add=(f,label)=>{if(label)f.label=label;return G.add(f);};
// 冲出去：最后一挡推上，航程走满才算赢。
export function* rush(text){
  const r=G.rule,s=G.sim;
  r.dash=true;r.guide='点加速，冲出去';G.yell(text,'joy');s.rattle=0;
  yield ()=>!s.ease;A.rise();s.route=1;r.guide='';
  yield ()=>s.progress>=1;yield .42;G.win();
}
