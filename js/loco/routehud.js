// 三个小图用同一块 118×60 表面，位置来自实时判定，不另设触控区域。
import { clamp, TAU } from '../kit.js';
const steel='#5b7475',paper='#edf2e5',green='#76efac',gold='#ffd16e',red='#ff7856',dark='#101f23';
export function routeHUD(g,G){
  const s=G.sim,d=s.route,p=d.phase;
  const dot=(x,y,r,col)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=col;g.fill();};
  const line=(P,w,col)=>{
    g.beginPath();for(const [x,y] of P)g.lineTo(x,y);
    g.strokeStyle=col;g.lineWidth=w;g.stroke();
  };
  const word=(x,y,v,col=paper)=>{g.fillStyle=col;g.fillText(v,x,y);};
  const counts=(n,at,y)=>{
    for(let i=0;i<n;i++)dot(108-13*(n-1-i),y,3.9,i<at?green:steel);
  };
  const dial=(name,v,lim,color)=>{
    word(6,53,name);
    line([[37,49],[109,49]],5,steel);
    if(v>.01)line([[37,49],[37+72*clamp(v),49]],5,color);
    if(lim)line([[37+72*lim,43],[37+72*lim,55]],2,red);
  };
  g.save();g.fillStyle='rgba(9,21,23,.9)';g.beginPath();g.roundRect(0,0,118,60,7);g.fill();
  g.lineCap='round';g.lineJoin='round';g.font='700 12px sans-serif';g.textAlign='left';
  if(s.ep===1){
    const lit=p==='lit',got=p==='sound'||p==='clear';
    word(6,15,lit?'灯亮了':got?'已回笛':'绿灯',lit?green:paper);
    const a=lit?green:got?gold:steel;
    const r=lit?9.3+1.1*Math.sin(G.now*22):7;
    dot(18,29,10.7,'#071214');dot(18,29,r,a);dot(16,27,2.5,lit?paper:'#adc7b7');
    if(lit){
      g.beginPath();g.arc(18,29,11.2,-TAU/4,TAU*clamp(d.until/(s.hard?1.53:2.47))-TAU/4);
      g.strokeStyle=gold;g.lineWidth=2;g.stroke();
    }
    line([[35,29],[109,29]],2,steel);
    for(let i=0;i<3;i++){
      dot(44+i*28,29,6.2,dark);dot(44+i*28,29,4.8,i<d.signals?green:steel);
    }
    word(86,15,d.signals+' / 3',green);
  }else if(s.ep===2){
    const active=d.job==='bend';
    const dir=active?d.dir:d.turns===1?-1:1;
    word(6,15,!active?'旧线':p==='exit'?'出弯':p==='escape'?'打滑':dir===1?'右弯':'左弯',p==='escape'?red:paper);
    if(active&&p!=='exit'&&p!=='escape'&&d.bite<1)word(36,15,'阀卡住',gold);
    counts(3,d.turns,10);
    // 直道是直的，弯从哪开始、哪一截更急，都按判定用的距离画。
    const a=active?d.start:3,b=active?d.end:5,full=b+.75,sharp=active?d.zones[1]?.[0]:null;
    const X=v=>8+100*clamp(v/full);
    const track=v=>31-dir*8*Math.sin(clamp((v-a)/(b-a))*TAU*.5)*(sharp?1.15:.8);
    const part=(from,to,w,col)=>line(Array.from({length:15},(_,i)=>{const v=from+(to-from)*i/14;return [X(v),track(v)];}),w,col);
    part(0,full,3,steel);
    part(a,b,3.5,p==='escape'?red:gold);
    if(sharp)part(a+sharp,b,5,red);
    if(active&&d.brakeAt!=null&&(p==='straight'||p==='brake'||p==='inside'))
      line([[X(d.brakeAt),track(d.brakeAt)-8],[X(d.brakeAt),track(d.brakeAt)+8]],3,gold);
    const w=active?d.distance:.2;
    dot(X(w),track(w),6,dark);dot(X(w),track(w),4.5,paper);
    if(active){
      dial('车速',s.rpm/1.1,d.limit/1.1,s.rpm>d.limit?(p==='inside'?red:gold):d.slow?'#8acbff':green);
      g.restore();return;
    }
  }else{
    const active=d.job==='brake';
    if(p==='doors'||p==='depart'&&d.stops===2){
      word(6,16,'上车');word(76,16,d.boarded+' / 3',green);
      for(let i=0;i<3;i++){
        const x=17+i*33,col=i<d.boarded?green:steel;
        dot(x,25,3.4,col);line([[x-5,35],[x-4,31],[x+4,31],[x+5,35]],3.2,col);
      }
      dial('气压',d.air,null,green);g.restore();return;
    }
    word(6,15,!active?'刹车气压':p==='parked'?'已停稳':p==='reverse'?'退车':!d.stops?'试刹':'站台');
    if(active){
      word(77,15,Math.max(0,Math.ceil(d.mark-d.distance))+' 米',p==='parked'?green:paper);
      const px=x=>9+100*clamp(x/(d.mark+6));
      line([[8,29],[110,29]],3,steel);
      line([[px(d.mark-d.radius),29],[px(d.mark+d.radius),29]],8,green);
      line([[px(d.brakePoint),20],[px(d.brakePoint),37]],3,gold);
      const x=px(d.distance);
      dot(x,29,6.7,dark);dot(x,29,4.6,paper);
      dial('车速',d.speed/6,null,d.ready?gold:paper);
      g.restore();return;
    }
    word(75,15,Math.round(d.air*100)+'%',d.air>.82?green:gold);
    line([[9,28],[108,28]],6,steel);
    if(d.air>.01)line([[9,28],[9+99*d.air,28]],6,d.air>.82?green:gold);
  }
  dial('汽压',s.press,s.red,s.press>=s.red?red:s.press<.3?'#8acbff':gold);
  g.restore();
}
