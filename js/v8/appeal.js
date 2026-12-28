// 镜头对准上一场从气缸里取出的实物和旧车检单。字幕仍走原有的跳过、暂停和重试路径。
export function appealCard(){
  const panel=document.createElement('figure');
  panel.className='appeal-live';
  panel.setAttribute('aria-label','颁奖台直播。八号车的旧车检单和缸里的封签都刻着 K。');
  panel.innerHTML=`<div class="appeal-camera"><div class="appeal-slip">
    <div class="appeal-letterhead"><span>渡鸦车检</span><strong>08</strong></div>
    <div class="appeal-ruled">赛前封签<i>K</i></div>
    <div class="appeal-ruled">检查结果<i>合格</i></div>
  </div>
  <div class="appeal-ring"><img alt="刻着 K 的铜圈" src="assets/v8/ring-k.webp"></div>
  <div class="appeal-caption"><span>直播</span> 八号车申诉席</div>
  <div class="appeal-stamp">撤销处罚</div></div>`;
  return panel;
}

export function onAir(h,done){
  const view=appealCard();
  const take=n=>()=>{view.dataset.take=String(n);};
  h.call([
    {who:'partner',text:'爸，镜头转过来了。把你那张车检单摊开。',mood:'alert',on:take(1)},
    {who:'partner',text:'这是从气缸里夹出来的。看，跟单子上是同一个 K。',mood:'calm',on:take(2)},
    {name:'赛会裁判',face:'assets/crew/radio.svg',text:'八号车的处罚撤销。三年前那一场，成绩照算！',on:take(3)},
    {name:'父亲',face:'assets/crew/radio.svg',text:'小野，钥匙还在你那儿吧？下一场让我开。',on:take(4)},
  ],done);
  h.insert=view;
  h.box2.append(view);
}
