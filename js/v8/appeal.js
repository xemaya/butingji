// 赛会当众把违规单上的机号和两台发动机的原厂钢印摆在一起。
// 车号标在漆面，机号压在带铆钉的钢板上。仅在拿到冠军后插播，沿用来电的跳过和重试。
import {nameCard} from './evidence.js';

function plate(no,serial){
  return `<div class="rp-car"><span>${no} 号车</span><b>${serial}</b></div>`;
}
export function appealCard(){
  const el=document.createElement('figure');
  el.className='appeal-live';
  el.setAttribute('aria-label','原车复检。旧违规单写着 R51，八号车的机号是 L62，十七号车的机号是 R51。');
  el.innerHTML=`<div class="rp-live"><i></i> 直播　原车复检</div>
    <div class="rp-slip"><small>三年前的违规单</small><strong>08 号车</strong>
    <div><span>机号</span> <b>R51</b></div></div>
    <div class="rp-grid">${plate('08','L62')}${plate('17','R51')}</div>
    <div class="rp-seal">改判</div>`;
  return el;
}

export function onAir(h,done){
  const el=appealCard(),camera=n=>()=>{el.dataset.take=n;};
  const restored=nameCard(true);
  h.call([
    {who:'partner',text:'爸，镜头来了！把当年的违规单举起来。',mood:'alert',on:camera(1)},
    {who:'partner',text:'单子上写着 R51。咱们的车，明明是 L62。',on:camera(2)},
    {name:'裁判',face:'assets/crew/radio.svg',text:'R51 在十七号车上！当年违规的是十七号。',on:camera(3)},
    {name:'裁判',face:'assets/crew/radio.svg',text:'八号车，三年前的冠军还给你们！',img:restored,on:camera(4)},
    {name:'爸爸',face:'assets/crew/radio.svg',text:'下一场，让我开。',img:restored,on:camera(4)}
  ],done);
  h.insert=el; h.box2.append(el);
}
