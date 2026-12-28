// 每台机器的总线都在限幅器之后接入这个音量旋钮。主界面预览只放主旋律。
export function effectsLevel(){
  try {
    const n=JSON.parse(localStorage.getItem('butingji.sfxLevel'));
    if(Number.isFinite(n))return Math.max(0,Math.min(1,n/100));
  }catch{}
  return .75;
}
export function outputGain(x){
  const gain=x.createGain();
  gain.connect(x.destination);
  function refresh(){
    const v=document.documentElement.hasAttribute('data-silent-demo')?0:effectsLevel();
    gain.gain.setTargetAtTime(v,x.currentTime,.03);
  }
  gain.gain.value=document.documentElement.hasAttribute('data-silent-demo')?0:effectsLevel();
  window.addEventListener('mixchange',refresh);
  window.addEventListener('storage',e=>{if(e.key==='butingji.sfxLevel')refresh()});
  return gain;
}
