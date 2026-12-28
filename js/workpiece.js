// 工具的可见工作面。练手和正式关卡共用同样的起手、进度和落点。
export const piston={u:0,v:0,visible:false};
export function drawHandle(g,x,y,angle,time,held=false){
  g.save();g.translate(x,y);g.rotate(angle);
  g.lineCap='round';g.lineJoin='round';
  const cyan='#a0f3ed',warm='#ffc36a';
  const paint=(c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.stroke();};
  const pulse=held?0:1.5*Math.sin(time*6);
  for(const side of [-1,1]){
    g.beginPath();
    const dy=(15+pulse)*side;
    g.moveTo(-9,dy);g.lineTo(-9,dy+5*side);g.lineTo(9,dy+5*side);g.lineTo(9,dy);
    paint('#071515cf',4.5);paint(held?cyan:warm,1.8);
  }
  if(!held){
    // 三条短脊紧贴把手，方向标只沿活塞轴运动。
    for(let i=-1;i<=1;i++){
      g.beginPath();g.moveTo(-4,i*4);g.lineTo(4,i*4);paint('#1d2a2b',3);paint('#ffe2a9',1.35);
    }
    for(let i=0;i<3;i++){
      const d=14+i*7+3*Math.sin(time*6-i);
      g.beginPath();g.moveTo(d,-5);g.lineTo(d+4,0);g.lineTo(d,5);
      paint('#0b141be0',4.3);paint(i===2?cyan:warm,1.9);
    }
  }
  g.restore();
}
function line(g,p){
  g.beginPath();for(const a of p)g.lineTo(a.x,a.y);
}
function glow(g,x,y,r,inside,outside){
  const lit=g.createRadialGradient(x,y,0,x,y,r);
  lit.addColorStop(0,inside);lit.addColorStop(1,outside);
  g.fillStyle=lit;g.fillRect(x-r,y-r,r*2,r*2);
}
export function drawSeam(g,open,finished,on,hot,time,cut=false){
  if(!open.length)return;
  g.save();g.lineCap='round';g.lineJoin='round';
  const a=open[0],b=open.at(-1);
  const ink=(color,w)=>{g.lineWidth=w;g.strokeStyle=color;g.stroke();};
  // 裂口两边翻起的金属边缘、暗缝和热芯共用同一条投影。
  line(g,open);ink('#170d0adb',8);ink('#a68876',5.8);ink('#33252b',4);
  ink(cut?'#ffc37b':'#ff7645',1.6);
  if(finished?.length>1){
    line(g,finished);ink('#100e0c',7);ink(cut?'#302126':'#586b78',5.5);
    if(!cut){
      let left=0;
      for(let k=1;k<finished.length;k++){
        const p=finished[k-1],q=finished[k],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
        if(d<.001)continue;
        while(left<d){
          const s=left/d;
          g.beginPath();g.ellipse(p.x+s*dx,p.y+s*dy,2.5,3.1,Math.atan2(dy,dx),-1.6,1.6);
          ink('#263b47',2.6);ink(k>=finished.length-3?'#ffd7a4':'#b6d3da',1.3);
          left+=3.8;
        }
        left-=d;
      }
    }
  }
  if(hot){
    glow(g,a.x,a.y,17,'#fff9da','#ff8f1000');
    glow(g,a.x,a.y,9,cut?'#ffe986':'#e5ffff','#41bbff00');
    for(let i=0;i<7;i++){
      const phase=(time*3.5+i*.271)%1,dir=i*2.4-.7,dist=phase*21;
      g.globalAlpha=1-phase;g.beginPath();
      g.moveTo(a.x+dist*Math.cos(dir),a.y+dist*Math.sin(dir)+phase*phase*8);
      g.lineTo(a.x+(dist+4)*Math.cos(dir),a.y+(dist+4)*Math.sin(dir)+phase*phase*8);
      ink('#ffe3a8',1.3);
    }
    g.globalAlpha=1;
  }
  const pin=(p,r,c)=>{
    g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);ink('#122125e0',4.4);ink(c,1.8);
  };
  pin(b,4.6,'#f6d194');pin(a,on?8:11,on?'#9fefff':'#fff4d3');
  if(!on)glow(g,a.x,a.y,8,'#fff0a6','#febd3a00');
  g.restore();
}

// 检测屏的镀膜、焦标和扫描反馈。画在实际透视画面上，中心留给故障动作。
export function scopeGlass(g,w,h,t,focus=0,quiet=false){
  g.save();
  g.beginPath();g.roundRect(-w,-h,w*2,h*2,4);g.clip();
  const coat=g.createLinearGradient(-w,-h,w,h);
  [[0,'#fff7'],[.18,'#acf8ff0e'],[.47,'#92d9ed06'],[.51,'#b4e5ff19'],[.512,'#52aadd03'],[1,'#17557f32']].forEach(([n,c])=>coat.addColorStop(n,c));
  g.fillStyle=coat;g.fillRect(-w,-h,2*w,2*h);
  const col=focus?'#ffdb87':'#98f4f4';
  g.strokeStyle=col;g.lineWidth=.75;
  for(let j=0;j<4;j++){
    const x=j%2?1:-1,y=j>1?1:-1;
    g.beginPath();g.moveTo(x*w*.13,0);g.lineTo(x*w*.27,0);
    g.moveTo(0,y*h*.18);g.lineTo(0,y*h*.32);g.globalAlpha=.62;g.stroke();
    const d=(quiet?0:1.2*Math.sin(t*3))+4+6*(1-focus);
    g.beginPath();g.moveTo(x*d,y*(d+3));g.lineTo(x*d,y*d);g.lineTo(x*(d+3),y*d);
    g.globalAlpha=focus?.9:.45;g.stroke();
  }
  g.globalAlpha=1;
  g.fillStyle='#052228cc';g.beginPath();g.roundRect(-w+7,-h+4,29,10,2);g.fill();
  g.fillStyle=col;g.font='bold 7px monospace';g.textAlign='left';g.textBaseline='middle';
  g.fillText('XR',-w+10,-h+9);
  for(let i=0;i<3;i++)g.fillRect(-w+22+3*i,-h+11-i,1.8,-2-i);
  g.restore();
}
export function scopeRim(g,w,h){
  g.save();
  const rim=g.createLinearGradient(0,-h-3,0,h+3);
  [[0,'#d9edf2'],[.055,'#638693'],[.2,'#243740'],[.77,'#0a1c27'],[.95,'#647f8d'],[1,'#acccd9']].forEach(([n,c])=>rim.addColorStop(n,c));
  g.beginPath();g.roundRect(-w-2,-h-2,2*w+4,2*h+4,5);
  g.strokeStyle='#10161b';g.lineWidth=6;g.stroke();
  g.strokeStyle=rim;g.lineWidth=3.2;g.stroke();
  g.strokeStyle='#16262c';g.lineWidth=.75;g.stroke();
  g.beginPath();g.roundRect(-w,-h,2*w,2*h,3);g.strokeStyle='#77deff80';g.lineWidth=.8;g.stroke();
  g.restore();
}
