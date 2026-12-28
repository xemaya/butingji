// 六根刀梁轮流吃岩，每到主梁落一次重音。停推时把咬岩声收掉。
import { A as Base } from '../audio.js';
export const S=Object.assign(Object.create(Base),{
  on:false,mute:false,loops:{},
  stone(i,s){
    if(!this.on)return;
    const p=s.real??s.pressure;
    const accent=i%3===0?1:.61,v=(s.vent?.48:1)*accent;
    this.nz(.089,480+200*p,1.4,.36*v,194,'bandpass',0,this.eng);
    this.nz(.033,2100,2,.13*v,590,'bandpass',this.T(.038),this.eng);
    this.tn(117+18*p,.167,.19*v,'triangle',46,0,this.eng);
    if(s.jam||s.light<0||i%3===0)this.tn(433,.177,.046*v,'sine',393,this.T(.04),this.eng);
    if(s.breach)this.nz(.213,203,.71,.25,601,'bandpass',this.T(.069),this.eng);
  },
  valve(on){
    this.nz(.16,on?1230:530,1.8,.26,on?250:1540);
    this.tn(on?324:118,.14,.141,'triangle',on?91:364);
    this.click(.71);
  },
  // 刀盘突然没了阻力：声音往上窜。咬到硬岩：往下沉
  spin(up){
    this.tn(up?90:210,.9,.24,'sawtooth',up?330:58,0,this.eng);this.nz(.8,up?500:1500,1,.3,up?2600:240,'bandpass',0,this.eng);
  },
  bitten(up){
    if(up){this.tn(690,.24,.13,'sine',930,0,this.eng);this.nz(.2,2600,1.2,.16,3600,'bandpass',0,this.eng);}
    else{this.tn(64,.40,.34,'sawtooth',47,0,this.eng);this.nz(.36,240,2.2,.44,150,'bandpass',0,this.eng);}
  },
  omen(k){
    const n=Math.abs(k);
    if(k>0){this.tn(74,.3,.30*n,'sine',41,0,this.eng);this.nz(.26,300,1.1,.34*n,120,'lowpass',this.T(.05),this.eng);}
    else for(let i=0;i<4;i++)this.nz(.035,1900+i*430,3,.26*n,1200,'bandpass',this.T(i*.07),this.eng);
  },
  // 拼好一圈隧道壁
  clank(){this.tn(146,.16,.30,'triangle',88);this.nz(.05,1700,3,.26,700);this.nz(.09,420,1.4,.3,190,'bandpass',this.T(.07));},
  rap(v=1){this.tn(196,.13,.5*v,'triangle',92);this.nz(.03,1400,3,.4*v,500);},
  rock(){
    if(!this.on)return;
    this.nz(.62,378,.57,.41,86,'bandpass',0,this.eng);
    this.tn(109,.68,.19,'sine',27,0,this.eng);
    for(let i=0;i<4;i++)this.nz(.09,1290-i*161,1.8,.164,229,'bandpass',this.T(.079+i*.123),this.eng);
  },
});
