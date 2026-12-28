import {mark} from './title.js';

// 片头从转子首帧开始计时。曾经打开、素材就绪、切到后台都不算用户跳过。
export function ignition(sound, settings, warm) {
  const root = document.getElementById('boot-desk'), app = document.getElementById('app');
  const reduced = settings.get('motion', matchMedia('(prefers-reduced-motion:reduce)').matches);
  root.innerHTML = `<canvas aria-hidden="true"></canvas><section class="bolt-title">${mark()}</section>
    <button type="button">跳过</button>`;
  app.inert = true;
  const canvas = root.querySelector('canvas'), key = root.querySelector('button');
  let rotor, frame = 0, ended = false, settled = false, last = 0, elapsed = 0, struck = false;

  function settle() {
    if (ended || settled) return;
    settled = true;
    root.classList.add('locked', 'waiting');
    key.textContent = '轻触进入';
    warm();
  }
  function release() {
    if (ended) return false;
    ended = true;
    cancelAnimationFrame(frame);
    root.classList.add('up');
    app.inert = false;
    warm();
    removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', resetClock);
    setTimeout(() => {
      rotor?.dispose(); rotor = null;
      root.remove();
    }, reduced ? 0 : 330);
    return true;
  }
  function resetClock() { last = 0; }
  function resize() { if (settled && !ended) rotor?.draw(3.88); }
  function draw(now) {
    if (ended) return;
    if (last && !document.hidden) elapsed += Math.min(.065, (now - last) / 1000);
    last = now;
    rotor.draw(Math.min(elapsed, 3.88));
    if (!struck && elapsed >= 2.83) {
      struck = true; root.classList.add('locked');
      if (window.APP || navigator.userActivation?.hasBeenActive) {
        sound.clunk(); sound.stamp(.13);
      }
    }
    if (elapsed >= 4.1) settle();
    else frame = requestAnimationFrame(draw);
  }
  root.addEventListener('click', e => { e.stopPropagation(); release(); });
  root.addEventListener('pointerdown', e => e.stopPropagation());
  document.addEventListener('visibilitychange', resetClock);
  addEventListener('resize', resize);
  const still = () => {
    if (ended) return;
    root.classList.add('no-rotor'); settle();
  };
  if (reduced) queueMicrotask(still);
  else import('./vortex.js').then(({ makeVortex }) => {
    if (ended) return;
    rotor = makeVortex(canvas);
    if (window.APP || navigator.userActivation?.hasBeenActive) sound.hiss(560,2.7,.23);
    frame = requestAnimationFrame(draw);
  }).catch(still);
  return { skip: release, get visible() { return !ended; } };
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
