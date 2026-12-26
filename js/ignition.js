// 首屏只等这一台的真实进度。低速设备允许先用静帧选关，不把用户困在无响应的遮罩内。
export function ignition() {
  const root = document.getElementById('boot-desk'), value=root.querySelector('output'), line=root.querySelector('i');
  let released=false, last=0;
  function load(n) {
    if(released || !Number.isFinite(n)) return;
    last=Math.max(last,Math.min(100,Math.floor(n*100)));
    line.style.transform = 'scaleX(' + last/100 + ')';
    value.value = String(last).padStart(2,'0')+'%';
  }
  function ready(ok=true) {
    if(released) return;
    if(ok) load(1);
    released=true;
    clearTimeout(timer);
    root.classList.add('up');
    setTimeout(()=>root.remove(),420);
  }
  const timer=setTimeout(()=>ready(false),4500);
  return {load,ready};
}
