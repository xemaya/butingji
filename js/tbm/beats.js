import { G } from './game.js';
import { Prep } from './faults.js';
export const clear=()=>!G.faults.length&&!G.leave&&!G.cur;
// 这一处修好没有。等它时，别处可以同时坏着
export const fixed=f=>()=>f.done;
export const put=(F,arg)=>G.add(typeof F==='function'?new F(arg):F);
const RADIO='assets/crew/radio.svg';
export const man=(text,mood='calm')=>({name:'阿满',face:RADIO,text,mood});
export const crew=(text,mood='calm')=>({name:'工友',face:RADIO,text,mood});
export const lu=(text,mood='calm')=>({text,mood});
export const coin=(p=.5)=>Math.random()<p;

// 每场一份规则。scene 在来电时走画面，step 在玩家接手后走险情，水和裂纹只在 step 里动
export class Rule{
  constructor(G,s){this.G=G;this.s=s;this.t=0;this.said={};this.stock={};}
  scene(){} step(){} mini(){} over(){} shot(){}
  turned(){}          // 玩家刚换了档
  balked(){}          // 该停推的活，没停就动手
  cracked(){}         // 又裂了一道
  get left(){return this.s.left;}
  get measure(){return '还差';}
  get objective(){return '打通隧道';}
  get instruction(){}
  // 空下来了，下一回的准备还没做，就递一件能提前做的。出了别的事马上收起来
  spare(dt,list,ok=true){
    const G=this.G,live=G.faults.some(f=>!f.done&&!f.prep),p=this.prep;
    this.quiet=live||G.cur||p?0:(this.quiet||0)+dt;
    if(p){if(!p.done&&(live||!ok)&&G.cur!==p)p.leave();if(p.done)this.prep=null;return;}
    if(live||!ok||G.cur)return;
    const o=list.find(o=>!this.stock[o.key]&&this.quiet>(o.after||1.4));
    if(o){this.prep=put(new Prep(o));this.once('prep'+o.key,o.why,'calm');}
  }
  // 做好的准备用掉一份，返回有没有
  spend(key='a'){const r=!!this.stock[key];this.stock[key]=false;return r;}
  // 评级：S 是水差和这一场的巧处都做到，A 只看水差。goals 给 [标准,严苛] 的门槛
  deeds(){return [];}
  // 离上次按键够久了，才放得出要人反着按的新险情
  get rested(){return (this.s.sinceTap??9)>=3;}
  // 第一次遇到才说，严苛不说
  once(k,text,mood='alert'){if(this.said[k]||this.G.hard)return;this.said[k]=1;this.G.yell(text,mood);}
}
// 等一帧
export const tick=()=>{let n=0;return ()=>n++>0;};
