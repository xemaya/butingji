// 只负责把屏幕上的新件送到玩家手边。是否能接取、是不是已经咬住仍由 Hud/chain 判断。
import {mountCourier} from './mate.js';
const clamp=(n,l=0,r=1)=>Math.min(r,Math.max(l,n));
const blend=(a,b,k)=>a+(b-a)*k;
const curve=t=>t*t*(3-2*t);
const dims=(e)=>({x:e.offsetLeft,y:e.offsetTop,w:e.offsetWidth,h:e.offsetHeight});

// 右侧为手臂和机身留出空间，落点按避开挖孔后的可见范围计算。
function layout(h,zone,plate){
  const {x:left,y:top,w,h:height}=dims(zone);
  const right=left+w,bottom=top+height;
  const rad=plate.offsetWidth*.5;
  const unit=clamp(Math.min(height*.066,w*.03),17,31);
  const minY=Math.max(top+.40*height,h.box.solid[2].b+rad+6,h.box.solid[0].b+rad+3);
  const maxY=Math.min(top+.47*height,bottom-rad-17,h.box.solid[3].t-rad-16);
  const y0=clamp(top+.435*height,minY,Math.max(minY,maxY));
  const start=right-(2.98*unit+rad+14);
  const points=[...h.reading?.spots||[],...h.reading?.fog?.at||[]];
  if(h.reading?.aid?.n)points.push(h.reading.aid);
  let pos=null;
  for(const fy of [y0,minY,maxY])for(const fx of [.778,.76,.80]){
    const x=left+w*fx, y=fy;
    let cost=Math.abs(y-y0)+Math.abs(fx-.778)*w;
    for(const p of points){
      const d=Math.hypot(p.x-x,p.y-y);
      cost+=Math.max(0,(p.r||24)+rad+12-d)*20;
    }
    if(!pos||cost<pos.cost)pos={x,y,cost};
  }
  const x=Math.round(pos.x),y=Math.round(pos.y);
  const from=Math.max(x,Math.round(start)),body=right-unit*2.17-4;
  const length=Math.max(unit*.92,(body-.87*unit-(x+rad+unit*.63))*.575);
  const width=Math.round(right-x+rad+10);
  const cy=Math.round(Math.max(top,y-1.84*unit-5));
  const ch=Math.ceil(Math.min(bottom-cy,y+length+unit*.96+13-cy));
  return {x,y,from,body,unit,rad,length,left,top,right,cy,width,ch};
}

export class Delivery {
  constructor(h){
    this.h=h;
    const b=h.e.part;
    this.zone=h.root.querySelector('.h-courier');
    this.cv=this.zone.querySelector('canvas');
    this.b=b;this.plate=b.querySelector('.plate');
    this.bot=mountCourier(this.cv);
    this.last=-100;
  }
  tick(p){
    const {h,zone,b,cv}=this;
    // 退出或重来时，上一局尚未完成的收臂不能在新局开头闪回来。
    if(this.run!==h.log.run){
      this.run=h.log.run;
      this.target=null;this.plan=null;this.on=this.out=false;zone.hidden=true;
    }
    const reduced=h.log.reduced;
    const visible=h.giving&&!h.calling&&!h.les;
    const entered=visible&&(!this.on||this.target!==p.t||this.icon!==p.icon);
    if(entered){
      this.target=p.t;this.icon=p.icon;this.on=true;this.out=false;
      this.start=h.now;this.last=-100;this.rest=false;
      zone.hidden=false;this.plan=null;
    }
    if(!visible&&this.on){
      this.out=true;this.on=false;this.release=h.now;
      this.stopAt=this.k;this.last=-100;
    }
    if(!this.on&&!this.out)return;
    const exit=this.out?clamp((h.now-this.release)/(reduced?.10:.29)):0;
    if(exit>=1){
      this.out=false;zone.hidden=true;return;
    }
    if(!this.plan||this.box!==h.box.id){
      this.plan=layout(h,zone,this.plate);
      this.box=h.box.id;
      const {cy,top,width,ch}=this.plan;
      Object.assign(cv.style,{width:width+'px',height:ch+'px',top:(cy-top)+'px'});
      this.last=-100;
    }
    const u=clamp((h.now-this.start)/(reduced?.115:.44));
    const k=this.k=this.out?this.stopAt*(1-curve(exit)):curve(u);
    // 站稳时每隔一小会儿眨眼即可。推送和缩臂每一帧都与可点的零件同步。
    if(!entered&&h.now-this.last<(this.rest&&!this.out?.16:.004))return;
    this.rest=u===1;
    const dt=h.now-this.last;this.last=h.now;
    const a=this.plan,{x,y,from,body,unit,rad,length,right,cy,width,ch}=a;
    const handed=curve(clamp(exit*2.65));
    const rest=right-unit*1.62-4;
    const px=blend(reduced?x+Math.min(9,from-x):from,x,k);
    const py=y-(reduced?0:Math.sin(k*Math.PI)*unit*.205);
    const bodyX=blend(rest,body,reduced?1:k);
    const bodyY=y-unit*.197+(reduced?0:unit*.084*Math.cos(k*Math.PI));
    if(this.on){
      // 使用 transform 保持 HUD 的相机安全框不变，实际命中区域只包住托盘。
      const dx=px-(b.offsetLeft+b.offsetWidth*.5);
      const dy=py-(b.offsetTop+rad);
      b.style.transform='translate3d('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px,0)';
    }
    const originX=right-width;
    const wristX=px+rad+unit*.63+1,wristY=py+unit*.073;
    this.bot?.pose({width,height:ch,unit,bodyX:bodyX-originX,bodyY:bodyY-cy,
      wristX:wristX-originX,wristY:wristY-cy,reach:k,release:handed,length,dt,reduced});
    cv.style.opacity=String(1-curve(clamp((exit-.44)/.56)));
  }
}

// 点一下仍是拿在手上。抓住零件直接拖到安装孔，也算明确选择了位置。
// 只有拖到孔内才交给原来的 fit 判定。卡片消失后，不再用它的位置判断松手。
export function bindDelivery(h){
  const b=h.e.part;
  let finger=null,icon;
  const stop=()=>{
    finger=null;
    icon?.remove();
    icon=null;
  };
  const within=(t,x,y)=>{
    if(!t || t.done || t.dead || t.shut || t.blind || !t.want || t.s?.m!=='fit')return false;
    const p=h.grip.h.at(t);
    return Math.hypot(x-p.x,y-p.y)<(h.touch?31:24);
  };
  const take=e=>{
    e.stopPropagation();e.preventDefault();
    if(!h.live()||!h.giving||!h.pt||h.got)return;
    const pt=h.pt,held=h.tool===h.o.parts&&!pt.t.done;
    h.grab();
    if(!held)return;
    h.parts({...pt,held:true});
    if(e.type!=='pointerdown'||h.grip.touch)return;
    stop();
    finger={id:e.pointerId,x:e.clientX,y:e.clientY,key:pt.t.want,t:pt.t};
    if(h.cv.isConnected && e.isTrusted)h.cv.setPointerCapture(e.pointerId);
  };
  const place=e=>{
    if(!finger || e.pointerId!==finger.id)return;
    if(e.type==='pointercancel'||e.type==='lostpointercapture'||!h.live()||!h.got||
        h.grip.touch || h.tool!==h.o.parts || h.calling || h.les)return stop();
    const dest=h.cv.getBoundingClientRect(),x=e.clientX-dest.left,y=e.clientY-dest.top;
    const moved=Math.hypot(e.clientX-finger.x,e.clientY-finger.y)>=14;
    if(!moved && !icon){if(e.type==='pointerup')stop();return;}
    const f=h.grip.t || h.host.find(x,y);
    const good=h.host.ready() && f?.want===finger.key && within(f,x,y);
    if(e.type==='pointermove'){
      if(!icon){
        icon=b.querySelector('img').cloneNode();
        icon.setAttribute('aria-hidden','true');icon.className='h-carried';
        h.root.append(icon);
      }
      icon.style.transform='translate3d('+x+'px,'+y+'px,0)';
      icon.classList.toggle('fits',!!good);
      return;
    }
    stop();
    if(!good)return;
    if(!h.grip.t)h.hit(f);
    if(h.grip.t===f)h.grip.fitAt(x,y);
  };
  b.addEventListener('pointerdown',e=>{if(!e.button)take(e);});
  b.addEventListener('click',e=>{if(!e.detail)take(e);});
  for(const type of ['pointermove','pointerup','pointercancel','lostpointercapture'])
    window.addEventListener(type,place,true);
  h.cancelDelivery=stop;
}
