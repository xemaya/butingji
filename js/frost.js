// 液氮枪。记录工件表面各点的覆盖，按相对位移移动喷口。
// 计量使用连续线段，帧率低或浏览器合并事件时也不会留下断点。
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const W=37,H=23,aspect=H/W,goal=.83;
const samples=[];
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=(i+.5)*2/W-1, y=(j+.5)*2/W-aspect;
  if(x*x+y*y/(aspect*aspect)<=1)
    samples.push({x,y,i,j,noise:((i*331+j*97+i*j*71)%73)/73});
}

export class FrostPatch {
  constructor(v=.65){
    this.radius=.30+clamp((v-.6)*.13,-.03,.08);
    this.ice=new Uint8Array(samples.length);
    this.reset();
  }
  reset(){
    this.x=this.y=this.count=this.progress=this.external=this.burst=0;
    this.ice.fill(0);this.changed=true;this.length=0;this.pips=0;
  }
  // 趁热焊缝、受风灭火、切换工具时的余冷等仍由关卡控制。
  // 只有温度回升时才融掉已涂部分，松手本身不清进度。
  sync(p){
    if(!Number.isFinite(p))return;
    if(p<=0 && this.progress>0){this.reset();return;}
    if(p<this.progress-1e-5){
      const n=Math.floor(goal*samples.length*p);
      let lose=this.count-n;
      if(lose>0){
        // 用固定分布退冰，画面与剩余温度同时改变。
        for(let k=0;k<samples.length && lose;k++){
          const i=(k*113)%samples.length;
          if(this.ice[i]){this.ice[i]=0;this.count--;lose--;}
        }
        this.changed=true;
      }
    }
    this.external=clamp(p-this.count/(goal*samples.length),0,1);
    this.progress=p;
  }
  position(x,y){
    this.x=clamp(x,-.98,.98);
    this.y=clamp(y,-aspect*.97,aspect*.97);
  }
  stroke(dx,dy,boost=1){
    const sx=this.x,sy=this.y;
    this.position(sx+dx,sy+dy);
    const vx=this.x-sx,vy=this.y-sy,sq=vx*vx+vy*vy;
    if(sq<1e-9)return;
    this.burst=.12;
    this.length+=Math.sqrt(sq);
    const radius=this.radius*Math.min(1.23,Math.max(1,Math.sqrt(boost)));
    const n0=this.count;
    for(let i=0;i<samples.length;i++){
      if(this.ice[i])continue;
      const a=samples[i],rx=a.x-sx,ry=a.y-sy;
      const t=clamp((rx*vx+ry*vy)/sq,0,1);
      const ex=rx-t*vx,ey=ry-t*vy;
      if(ex*ex+ey*ey<=radius*radius){this.count++;this.ice[i]=1;}
    }
    if(this.count===n0)return;
    this.progress=clamp(this.external+this.count/(samples.length*goal),0,1);
    this.changed=true;
  }
  // 画布只在实际涂到新区域时更新。未冷却处透出暖色，已涂处有细密的冰晶。
  texture(){
    if(!this.sheet){
      this.sheet=document.createElement('canvas');
      this.sheet.width=W*4;this.sheet.height=H*4;
    }
    if(!this.changed)return this.sheet;
    this.changed=false;
    const g=this.sheet.getContext('2d');
    g.clearRect(0,0,W*4,H*4);
    for(let i=0;i<samples.length;i++){
      if(!this.ice[i])continue;
      const {i:x,j:y,noise}=samples[i];
      g.fillStyle='rgba(112,220,255,'+(.50+noise*.24)+')';
      g.fillRect(x*4,y*4,4,4);
      if(noise>.69){
        g.fillStyle='#d9ffffbb';
        g.fillRect(x*4,y*4+2,3,1);
        if(noise>.92)g.fillRect(x*4+1,y*4,1,5);
      }
    }
    return this.sheet;
  }
}

export const frostRadius=h=>clamp(h*.145,38,66);
export function paintFrost(g,patch,x,y,r,time,quiet=false,assist=true){
  const ry=r*aspect,px=r*patch.x,py=r*patch.y;
  g.save();g.translate(x,y);g.lineCap='round';g.lineJoin='round';
  const ellipse=(d=0)=>{g.beginPath();g.ellipse(0,0,r+d,ry+d,0,0,Math.PI*2);};
  ellipse();
  g.fillStyle='rgba(236,88,19,.17)';g.fill();
  g.strokeStyle='#041619aa';g.lineWidth=4;g.stroke();
  g.strokeStyle='#f0fcff';g.lineWidth=1.3;g.setLineDash([4,3]);g.stroke();g.setLineDash([]);
  g.save();g.clip();
  g.drawImage(patch.texture(),-r,-ry,r*2,ry*2);
  if(!patch.count && assist){
    const t=quiet?.68:(time*.67)%1;
    const u=clamp(t*1.32,0,1);
    g.beginPath();
    for(let n=0;n<=32;n++){
      const k=n/32;
      g.lineTo(Math.sin(k*Math.PI*3-.5*Math.PI)*r*.55,(k-.5)*ry*1.12);
    }
    g.lineWidth=3.4;g.strokeStyle='#152a30a6';g.stroke();
    g.lineWidth=1.6;g.strokeStyle='#cbf6fcce';g.stroke();
    g.beginPath();g.arc(Math.sin(u*Math.PI*3-.5*Math.PI)*r*.55,(u-.5)*ry*1.12,3.6,0,Math.PI*2);
    g.fillStyle='#fff0af';g.fill();
  }
  if(patch.burst>0 && !quiet){
    const light=g.createRadialGradient(px,py,0,px,py,r*.45);
    light.addColorStop(0,'#edffffcf');light.addColorStop(1,'#65dff800');
    g.fillStyle=light;g.fillRect(-r,-ry,r*2,2*ry);
  }
  g.restore();
  if(patch.count){
    g.beginPath();g.ellipse(0,0,r+3,ry+3,0,-Math.PI/2,-Math.PI/2+Math.PI*2*patch.progress);
    g.lineWidth=4.6;g.strokeStyle='#082330bb';g.stroke();
    g.lineWidth=2.5;g.strokeStyle='#6be8ff';g.stroke();
  }
  if(patch.count||patch.burst>0){
    g.beginPath();g.arc(px,py,r*patch.radius,0,Math.PI*2);
    g.lineWidth=3;g.strokeStyle='#0e293b9e';g.stroke();
    g.lineWidth=1.3;g.strokeStyle='#f5ffff';g.stroke();
  }
  g.restore();
}
