// 小图用的几支笔，和画在主画面上的圈边小字。
import { TAU } from '../kit.js';
export const ink={
  text(g,t,x,y,c='#e9f3ef',s=11,a='left'){g.fillStyle=c;g.font=`bold ${s}px "PingFang SC","Microsoft YaHei",sans-serif`;g.textAlign=a;g.fillText(t,x,y);g.textAlign='left';},
  bird(g,x,y,k,c){g.fillStyle=c;g.beginPath();for(const [a,b] of [[-8,0],[1,-3],[5,-8],[7,-8],[4,0],[7,8],[5,8],[1,3]])g.lineTo(x+a*k,y+b*k);g.closePath();g.fill();},
  plane(g,x,y,a,c,k=1){
    g.save();g.translate(x,y);g.rotate(a);g.scale(k,k);g.fillStyle=c;g.strokeStyle='#082533';g.lineWidth=1.6;g.beginPath();
    for(const [p,q] of [[11,0],[5,-2],[1,-2],[-4,-9],[-6,-9],[-3,-2],[-8,-1],[-10,-4],[-12,-4],[-11,0],[-12,4],[-10,4],[-8,1],[-3,2],[-6,9],[-4,9],[1,2],[5,2]])g.lineTo(p,q);
    g.closePath();g.stroke();g.fill();g.restore();
  },
  disc(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();},
};
export const cue={
  frame(G){
    const h=G.hud,r=G.rule;
    if(!r||G.over||!h.on)return;
    // 外圈红了就是红了，按钮上的字不跟着变色，也不闪。按不按由玩家看路决定。
    h.e.pal.classList.remove('hot','return-now','recommend');
    if(G.scene||h.calling)return;
    r.over?.(h.pen,G);
    const g=h.g,L=!G.cur&&!G.scanning&&r.labels();
    if(!L)return;
    g.save();g.font=`800 ${G.h<330?12:15}px "PingFang SC","Microsoft YaHei",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    // 名牌贴着自己的圈，躲开界面、别的圈和别的名牌
    const at=L.map(([f])=>G.scr(f.mid?f.mid():f.a())),used=h.box.solid.slice(0,6).map(q=>({...q}));
    at.forEach(a=>used.push({l:a.x-23,r:a.x+23,t:a.y-23,b:a.y+23}));
    L.forEach(([,text],i)=>{
      const a=at[i],w=g.measureText(text).width/2+7,k=G.h<330?10:13,free=(x,y)=>x-w>4&&x+w<G.w-4&&!used.some(q=>x+w>q.l&&x-w<q.r&&y+k>q.t&&y-k<q.b);
      const [x,y]=[[a.x,a.y-24-k],[a.x+w+25,a.y],[a.x,a.y+24+k],[a.x-w-25,a.y]].find(q=>free(...q))||[a.x,a.y+24+k];
      used.push({l:x-w,r:x+w,t:y-k,b:y+k});
      g.fillStyle='rgba(8,26,36,.88)';g.beginPath();g.roundRect(x-w,y-k,w*2,k*2,5);g.fill();
      g.fillStyle='#fff2cf';g.fillText(text,x,y+.5);
    });
    g.restore();
  },
};
