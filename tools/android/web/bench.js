// 仅 JH_LAB=1 的本地构建可用。测试手不访问玩家存档，不绕过任何游戏判定。
if (location.search === '?bench') {
  const memory = new Map([['butingji.mute','true'],['butingji.buzz','false']]);
  Object.defineProperty(window,'localStorage',{value:{
    getItem(key){return memory.get(key)??null;},
    setItem(key,x){memory.set(key,String(x));},
    removeItem(key){memory.delete(key);},
  }});
  if(window===top) addEventListener('DOMContentLoaded',async()=>{
    const {Player}=await import('./test/play.js');
    const report = (id,info) => console.info('JH_FRAME '+JSON.stringify({id,kind:'bench',...info}));
    const root=document.getElementById('lab');
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const budget=35000;
    for(const id of ['v8','engine','sub','tbm','fan','loco','clock','rocket']){
      if(document.hidden)break;
      const f=document.createElement('iframe'), begin=performance.now();
      f.src=id+'.html?bench#full-0';
      root.replaceChildren(f);
      let player;
      try{
        while(!f.contentWindow.JH?.G?.hud?.on || !f.contentDocument?.getElementById('boot')?.classList.contains('ok')){
          if(performance.now()-begin>24000 || document.hidden)throw Error('boot timeout');
          await wait(50);
        }
        const win=f.contentWindow, J=win.JH, start=performance.now();
        report(id,{part:'ready',cost:Math.round(start-begin),pixels:[J.r.domElement.width,J.r.domElement.height]});
        player=new Player(win,{side:1,watch:true});
        // 保留真实帧循环、GPU、速度与动画。用墙钟给每个手势排时，不跳过画面。
        win.document.querySelectorAll('style').forEach(x=>{if(x.textContent.includes('transition:none!important;animation:none!important'))x.remove();});
        J.A && J.A.setMute?.(true);
        win.JH_HOLD=false;win.JH_BOT=false;
        const stop = Symbol('stop');
        player.step=async function(n=1){
          this.k+=n; this.time+=n/60;this.thumb.since+=n/60;this.helm?.step(n/60);
          const due=start+this.time*1000;
          while(performance.now()<due)await new Promise(r=>requestAnimationFrame(r));
          if(performance.now()-start>=budget || document.hidden) throw stop;
        };
        try{ await player.game(); }catch(e){if(e!==stop)throw e;}
        report(id,{part:'end',cost:Math.round(performance.now()-start),taps:player.taps,active:J.G.state,
          done:J.G.hud.log.run.total,pixels:[J.r.domElement.width,J.r.domElement.height]});
      }catch(e){report(id,{part:'error',message:String(e).slice(0,100)});}
      finally{player?.free(true);root.replaceChildren();await wait(260);}
    }
    report('all',{part:'complete'});
    document.getElementById('lab').textContent='测试结束';
  });
}
