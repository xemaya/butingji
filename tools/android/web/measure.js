// 仅独立试玩包。只记录本游戏的渲染采样与时间，无坐标、持久化标识和网络请求。
(() => {
  if (window === top || !/^\/[a-z0-9]+\.html$/.test(location.pathname)) return;
  const id = location.pathname.slice(1, -5);
  const emit = data => console.info('JH_FRAME ' + JSON.stringify({id,...data}));
  if (id === 'home') {
    addEventListener('DOMContentLoaded',()=>{
      const boot=document.getElementById('boot-desk');
      if(boot) new MutationObserver((_, obs)=>{
        if(!boot.classList.contains('up'))return;
        obs.disconnect(); emit({kind:'menu',ms:Math.round(performance.now())});
      }).observe(boot,{attributes:true,attributeFilter:['class']});
    });
    return;
  }
  let previous=0, started=0, mode='', first=false;
  const frames=[], waits=[], js=[];
  addEventListener('pointerdown',e=>{
    if(!e.isTrusted)return;
    const now=performance.now();
    if(now>=e.timeStamp && now-e.timeStamp<3000)js.push(now-e.timeStamp);
    requestAnimationFrame(()=>waits.push(performance.now()-now));
  },{capture:true, passive:true});
  const pct = (sorted,p) => sorted.length?Math.round(sorted[Math.floor((sorted.length-1)*p)]*10)/10:null;
  const sort = seq => seq.sort((a,b)=>a-b);
  function report(){
    if(frames.length<2)return;
    sort(frames); sort(waits); sort(js);
    emit({kind:'frame',mode,n:frames.length,median:pct(frames,.5),p95:pct(frames,.95),slow:frames.filter(x=>x>34).length,
      inputs:waits.length,handler95:pct(js,.95),raf95:pct(waits,.95)});
    frames.length=waits.length=js.length=0;
  }
  function go(t) {
    const game=window.JH?.G, state=game?.paused?'pause':game?.state||'load';
    if(state!==mode || previous===0){
      report(); started=t; mode=state;
    } else if(!document.hidden) frames.push(t-previous);
    if(!first && document.getElementById('boot')?.classList.contains('ok')){
      emit({kind:'ready',ms:Math.round(performance.now())});first=true;
    }
    if(t-started>=5000){report();started=t;}
    previous=t; requestAnimationFrame(go);
  }
  document.addEventListener('visibilitychange',()=>{report();previous=0;});
  addEventListener('pagehide',report);requestAnimationFrame(go);
})();
