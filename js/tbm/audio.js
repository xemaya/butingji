// 六根刀梁轮流吃岩，每到主梁落一次重音。排土挡把咬岩声让给丝杠摩擦。
import { A as Base } from '../audio.js';
export const S=Object.assign(Object.create(Base),{
  on:false,mute:false,loops:{},
  stone(i,s){
    if(!this.on)return;
    const accent=i%3===0?1:.61,v=(s.vent?.48:1)*accent;
    this.nz(.089,480+200*s.pressure,1.4,.36*v,194,'bandpass',0,this.eng);
    this.nz(.033,2100,2,.13*v,590,'bandpass',this.T(.038),this.eng);
    this.tn(117+18*s.pressure,.167,.19*v,'triangle',46,0,this.eng);
    if(s.jam||i%3===0)this.tn(433,.177,.046*v,'sine',393,this.T(.04),this.eng);
    if(s.breach)this.nz(.213,203,.71,.25,601,'bandpass',this.T(.069),this.eng);
  },
  valve(on){
    this.nz(.16,on?1230:530,1.8,.26,on?250:1540);
    this.tn(on?324:118,.14,.141,'triangle',on?91:364);
    this.click(.71);
  },
  rock(){
    if(!this.on)return;
    this.nz(.62,378,.57,.41,86,'bandpass',0,this.eng);
    this.tn(109,.68,.19,'sine',27,0,this.eng);
    for(let i=0;i<4;i++)this.nz(.09,1290-i*161,1.8,.164,229,'bandpass',this.T(.079+i*.123),this.eng);
  },
});
