// 擒纵叉左右两次撞击，附带一层木盒回响。滴、答和画面都从同一相位越过落点时触发。
import { A as Base } from '../audio.js';
export const S=Object.assign(Object.create(Base),{
  on:false,mute:false,loops:{},
  tick(high,drift=0,echo=false){
    if(!this.on)return;
    const f=high?2650:1360;
    this.nz(.014,f,2.6,.48,0,0,0,this.eng);
    this.tn(f*.74,.061,.16,'sine',f*.65,0,this.eng);
    this.tn(high?218:146,.084,.141,'triangle',112,0,this.eng);
    this.nz(.013,3500,2.5,.21,0,0,this.T(.022),this.eng);
    if(drift>.73)this.nz(.06,700,1.8,.24,270,0,this.T(.035),this.eng);
    if(echo){this.tn(1020,.080,.20,'triangle',890,this.T(.142),this.eng);this.nz(.026,2150,2,.25,0,0,this.T(.142),this.eng);}
  },
  helm(on){
    this.nz(.043,860,3,.28,on?1480:397);
    this.tn(on?115:176,.16,.17,'triangle',on?182:92);
  },
  rocks(){
    this.nz(1.10,265,1.4,.74,680,'lowpass');
    this.tn(64,.78,.37,'sine',43);
    this.nz(.48,2050,1,.24,170,0,this.T(.22));
  },
  clearWater(){
    this.nz(1.13,820,.87,.36,210);
    this.ring([[728,.94,.13],[1690,.57,.075],[4812,.29,.044]],1,this.T(.18));
  },
  toolTouch(k,v=1,n=1){
    if(k!==5){Base.toolTouch.call(this,k,v,n);return;}
    this.nz(.011,3760,2,.46);
    this.tn(209,.073,.31,'sine',94);
    this.ring(v>.9?[[1240,.22,.22],[3380,.14,.071]]:[[981,.124,.18]],1,0,v>.9);
  },
});
