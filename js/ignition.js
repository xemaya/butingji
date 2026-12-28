import {mark} from './title.js';

// 美术时钟和载入分离。快设备看完整片头，慢设备可随时进首页，未就绪的关卡再显示真实进度。
export function ignition(sound,settings){
  const root=document.getElementById('boot-desk');
  const seen=settings.get('intro.tornado',false);
  const reduced=settings.get('motion',matchMedia('(prefers-reduced-motion:reduce)').matches);
  const short=seen||reduced;
  root.innerHTML=`<canvas aria-hidden="true"></canvas><section class="bolt-title">${mark()}<small>TORNADO FIX</small></section>
    <div class="bolt-meter"><i></i><output>00%</output></div><button type="button">跳过</button>`;
  const canvas=root.querySelector('canvas'),bar=root.querySelector('i'),value=root.querySelector('output');
  let rotor,ending=false,loaded=false,fid=0,hit=false,last=0;
  const born=performance.now();
  function load(n){
    if(ending||!Number.isFinite(n))return;
    last=Math.max(last,Math.min(100,Math.floor(n*100)));
    value.textContent=String(last).padStart(2,'0')+'%';
    bar.style.setProperty('--amount',last+'%');
  }
  function release(){
    if(ending)return false;
    ending=true;cancelAnimationFrame(fid);clearTimeout(timer);
    settings.set('intro.tornado',true);root.classList.add('up');
    removeEventListener('pagehide',release);
    setTimeout(()=>{rotor?.dispose();rotor=null;root.remove();},reduced?0:330);
    return true;
  }
  const timer=setTimeout(release,5300);
  function ready(ok=true){
    if(ok)load(1);
    loaded=true;
    if(reduced||!ok)release();
  }
  function step(now){
    if(ending)return;
    const t=Math.max(0,(now-born)*.001);
    const at=short?t+2.57:t;
    if(rotor)rotor.draw(Math.min(at,3.88));
    if(at>=2.83&&!hit){
      hit=true;root.classList.add('locked');
      if(window.APP||navigator.userActivation?.hasBeenActive){sound.clunk();sound.stamp(.13);}
    }
    if(at>(short?3.35:4.05)&&(loaded||at>4.5)){release();return;}
    fid=requestAnimationFrame(step);
  }
  root.addEventListener('click',e=>{e.stopPropagation();release();});
  root.addEventListener('pointerdown',e=>e.stopPropagation());
  if(!reduced){
    if(!short||window.APP){
      import('./vortex.js').then(({makeVortex})=>{
        if(ending||short&&performance.now()-born>410)return;
        rotor=makeVortex(canvas);
        if(!short&&(window.APP||navigator.userActivation?.hasBeenActive))sound.hiss(560,2.7,.23);
      }).catch(()=>root.classList.add('no-rotor'));
    }else root.classList.add('no-rotor');
  }else root.classList.add('locked','no-rotor');
  fid=requestAnimationFrame(step);
  addEventListener('pagehide',release,{once:true});
  return {ready,load,skip:release};
}

// 切进任务时只遮一次镜头，让工具留在原来的顺序上。开盖后，场内对白接手。
export function openCase(tools,onOpen,sound){
  const panel=document.createElement('aside');
  panel.id='toolbox';panel.setAttribute('aria-label','打开工具箱');
  const slots=(tools||[]).map((t,i)=>`<span style="--slot:${i}"><img src="${t.icon}" alt=""></span>`).join('');
  panel.innerHTML=`<div class="lid"><div class="case-lights">${slots}</div><i></i></div><div class="base"><b>TORNADO FIX</b><i></i></div>`;
  document.body.append(panel);
  let started=false;
  const reveal=()=>{
    if(started)return;
    started=true;sound.tick();panel.classList.add('open');onOpen();
    setTimeout(()=>panel.remove(),510);
  };
  panel.onclick=e=>{e.stopPropagation();reveal();};
  sound.clunk();setTimeout(reveal,690);
  return reveal;
}
