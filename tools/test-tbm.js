// 专项回归，需在本地的 tbm.html?phone#full-0 里运行，推荐 750×270。
// await import('/tools/test-tbm.js'); await tbmCheck()
// 补足通用误触流程只等到前期单点故障的情形。按真实手势测试配对和双指换挡。
window.tbmCheck=async ()=>{
  const {Player}=await import('./test/play.js'),{shots}=await import('../js/chain.js');
  const {G,UI,grip}=JH,h=G.hud;
  const f=await import('../js/tbm/faults.js');
  const p=new Player(window);
  const num=x=>Math.round(x*100)/100;
  const freeze=()=>[G.time,G.sim.progress,G.sim.pressure,G.sim.support];
  const ms=async n=>p.sec(n/1000);
  const check=(t,s)=>{if(!t)throw new Error(s);};
  const fingerH=async(s,t)=>{
    const d=Math.hypot(t.x-s.x,t.y-s.y),k=p.need(s.t);
    await p.tool(k);await ms(200);
    const q=(p.look.d.spots||[]).find(q=>q.t===s.t);
    check(!!q,"目标消失 "+s.t.label);
    await p.tap(q.x+(t.x-s.x)/d*12,q.y+(t.y-s.y)/d*12);await ms(460);
    check(grip.t===s.t,"点偏认错 "+s.t.label+' -> '+grip.t?.label);
    return d;
  };
  const pairs=[],aid=[],saved=UI.told;let wait;
  try{
    UI.told={};G.start(false);await ms(25);const before=freeze();
    await ms(770);check(JSON.stringify(before)===JSON.stringify(freeze()),'来电偷时间');
    while(h.calling)await p.story();
    await p.until(()=>h.les,6);
    check(!!h.les,'没有左手教学');
    const q=freeze();await ms(3250);
    check(JSON.stringify(q)===JSON.stringify(freeze()),'教学前偷时间');
    await p.flip();await p.until(()=>h.les?.st===1,4);await ms(3000);
    check(h.les?.st===1&&G.sim.support===q[3]&&G.sim.progress===q[1],'等点击继续时偷时间');
    wait={support:q[3],pressure:[q[2],G.sim.pressure],elapsed:G.time-q[0]};
    await p.flip();await ms(320);check(!h.les&&!G.sim.vent,'左手教学没收尾');
    UI.told={call:1,flip:1,end:1};G.start(true);await ms(1350);check(!h.les,'严苛仍出左手教学');
    const clean=async()=>{
      G.start(false);G.run=(function*(){yield ()=>false})();G.ct=1;await ms(440);
    };
    for(const set of [['Gate','Seam'],['Ram','Clay'],['Plate','Joint'],['Gate','Oil','Head']]){
      for(let j=0;j<set.length;j++)for(let k=0;k<set.length;k++)if(j!==k){
        await clean();const terms=set.map(key=>G.add(new f[key]()));await ms(330);
        const spots=p.look.d.spots,d=await fingerH(spots[j],spots[k]);
        const a=G.scr(terms[j].hole());await ms(450);const b=G.scr(terms[j].hole());
        const drift=Math.hypot(a.x-b.x,a.y-b.y);check(d>56&&drift<.01,'手势漂移或目标太近');
        pairs.push([set[j],set[k],num(d),num(drift)]);
      }
    }
    for(const target of ['Gate','Oil']){
      for(const use of ['Shot',target]){
        await clean();const t=G.add(new f[target]());await ms(260);
        await p.tool(5);await ms(280);
        const a=p.look.d.aid,b=p.look.d.spots[0];
        const d=Math.hypot(a.x-b.x,a.y-b.y),i=use===target?b:a;
        check(d>56,'注油口离排土口太近');
        await p.tap(i.x,i.y);await ms(470);
        check(grip.t?.constructor.name===use,'气压枪误吸 '+use);
        aid.push([target,use,num(d)]);
        if(use==='Shot'){
          await p.fix({t:i.t});await ms(720);
          check(shots.still>0,'没有缓冲针'); const snap=freeze();
          await ms(1000);check(snap[1]===G.sim.progress&&snap[2]===G.sim.pressure&&snap[3]===G.sim.support,'缓冲针失效');
        }
      }
    }
    await clean();G.add(new f.Joint());await ms(450);
    const z=p.look.d.spots[0];await p.tool(0);await p.tap(z.x,z.y);await ms(480);
    check(grip.t?.force,'接头无法硬拧');const fits=p.fits;p.fits=t=>[].concat(h.host.need(t)).includes(h.tool);await p.fix(z);p.fits=fits;check(z.t.done&&z.t.qs.at(-1)<=2,'硬拧评级');
    await clean();const seam=G.add(new f.Seam());G.sim.pressure=.95;await ms(3400);
    check(p.look.d.fog,'泥雾不见了');const mist=p.look.d.fog;
    const fogBefore=num(G.fog.of(seam));await p.wipe(mist,mist.at[0]);await ms(180);const fogAfter=num(G.fog.of(seam));
    check(fogAfter<fogBefore,'清雾无效');
    await clean();const ram=G.add(new f.Ram());await ms(480);
    const spot=p.look.d.spots[0];await p.tool(0);await p.tap(spot.x,spot.y);await ms(450);
    check(grip.t===ram,'没有咬住油缸');
    const home=p.home();p.thumb.down(home.x,home.y);
    const press=(e,x,y,id)=>document.elementFromPoint(x,y).dispatchEvent(new PointerEvent(e,{bubbles:true,pointerType:'touch',pointerId:id,clientX:x,clientY:y}));
    const pal=p.look.rect(h.e.pal.querySelector('.ring'));
    const second=()=>{for(const e of ['pointerdown','pointerup'])press(e,(pal.l+pal.r)/2,(pal.t+pal.b)/2,11);};
    second();await ms(370);check(G.sim.vent&&grip.t===ram&&grip.touch,'切排土打断咬合');
    second();await ms(90);check(!G.sim.vent&&grip.t===ram&&grip.touch,'切推进打断咬合');p.thumb.up();
    await p.fix({t:ram});check(ram.done,'并发主动切挡后咬合丢失');

    return {pairs,wait,aid,hardTurn:z.t.qs.at(-1),fogBefore,fogAfter,parallel:true};
  }finally{UI.told=saved;G.start(false);p.free(true);}
};
