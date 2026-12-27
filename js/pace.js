// 只改变三维画面的像素数。手势、故障计时和判定仍然读同一时钟，界面保持原分辨率。
// 工具和零件接触时不重建渲染缓冲，避免在一次有效操作中出现黑帧。
export function resting(game) {
  return !game.show?.active && (game.paused || game.state==='done' || game.state==='title' || game.state==='menu' || game.hud?.end?.classList.contains('on'));
}
export function skipIdle(game,ms) {
  if(!resting(game))return false;
  let covered=false;
  try{ covered=!!parent.HOME?.desk?.overlay; }catch{}
  return ms < (game.paused || covered ? 95 : 31);
}
export class FrameBudget {
  constructor(device, base=1) {
    this.handset=device;
    this.scale=device?base:1;
    this.reset();
  }
  reset(){this.seconds=0;this.late=0;this.frames=0;this.fast=0;this.cooldown=0;this.paused=true;}
  sample(dt, idle, canChange) {
    if(idle || !(dt>0) || dt>=.2) {
      this.paused=true;
      this.frames=this.late=this.seconds=0;
      return this.scale;
    }
    if(this.paused) {
      this.paused=false;
      return this.scale;
    }
    if(this.cooldown>0){ this.cooldown-=dt;return this.scale; }
    this.frames++;
    this.seconds+=dt;
    if(dt>.034)this.late++;
    if(this.seconds<1.8 || !canChange)return this.scale;
    const mean=this.seconds/this.frames, misses=this.late/this.frames;
    this.frames=this.late=this.seconds=0;
    const prev=this.scale;
    if(mean>.022 || misses>.085) {
      this.scale=Math.max(this.handset?.60:.66, this.scale*(misses>.20?.82:.91));
      this.fast=0;
    } else if (mean<.0148 && misses<.012) {
      if(++this.fast>=3) { this.scale=Math.min(1,this.scale+.06);this.fast=0; }
    } else this.fast=0;
    if(prev!==this.scale)this.cooldown=2;
    return this.scale;
  }
}
