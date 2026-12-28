// 工件局部坐标。采样点同时决定发热、喷涂命中和剩余工作量。
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const W=73,H=47,aspect=H/W,goal=.83;
const fieldCache=new Map();
export const frostRadius=h=>clamp(h*.145,38,66);
function lineDistance(x,y,path){
  let min=Infinity;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1));
    min=Math.min(min,Math.hypot(x-a.x-dx*t,y-a.y-dy*t));
  }
  return min;
}
// 等温线随轴承、叶片、管壁、焊缝、散热片和铸件而变。负值在热区内。
export function heatField(type,x,y,path){
  const d=Math.hypot(x,y),a=Math.atan2(y,x);
  switch(type){
    case 'bearing':return Math.abs(d-.412)-.172-.018*Math.cos(10*a);
    case 'seam':return lineDistance(x,y,path)-.185-.019*Math.cos(14*x+9*y);
    case 'blade':{
      const v=y+.35*x-.12*x*x;
      return Math.max(Math.abs(x)-.83,Math.abs(v)-(.185+.08*(1-x)));
    }
    case 'pipe':return Math.max(Math.abs(x)-.905,Math.abs(y+.17*Math.sin(3*x))-.24-.10*Math.cos(4*x));
    case 'fins':return Math.max(Math.abs(x)-.83,Math.abs(y)-.49+.16*Math.abs(x),Math.min(.19*Math.cos(23*x)-.08,Math.abs(y)-.13));
    default:return Math.min(Math.hypot(x+.31,y-.075)-.49,Math.hypot(x-.22,y+.17)-.434,Math.hypot(x-.54,y-.12)-.31);
  }
}
export function thermalProfile(f,project,r){
  const label=(f.kin||f.constructor.name)+' '+(f.label||'');
  if(f.L?.length>1 && f.steps?.[f.st-1]?.m==='trace' && project){
    const p=f.L.map(v=>project(v.clone()));
    const xs=p.map(v=>v.x),ys=p.map(v=>v.y);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    const cx=(left+right)/2,cy=(top+bottom)/2;
    const scale=Math.max(r*.7,(right-left)*.61,(bottom-top)*1.14);
    const at=project(f.a());
    if([cx,cy,scale].every(Number.isFinite)&&scale<r*2.8){
      const points=p.filter((_,i)=>i%Math.max(1,Math.floor(p.length/20))===0||i===p.length-1);
      return {type:'seam',path:points.map(v=>({x:(v.x-cx)/scale,y:(v.y-cy)/scale})),
        offset:{x:cx-at.x,y:cy-at.y},scale};
    }
  }
  const type=f.s?.zone||(/轴承|Bearing|Rot|环|阀芯|轮毂|锁销|膝|螺母/.test(label)?'bearing':
    /风扇|扇叶|叶片|Fan|Blade|桨/.test(label)?'blade':/缸|散热|缸盖|机体|Cylinder/.test(label)?'fins':
    /管|排气|阀|泵|Hose|Pipe|Header|Duct|Tube|夹座|横梁/.test(label)?'pipe':'casting');
  return {type};
}
function field({type,path}){
  if(!path&&fieldCache.has(type))return fieldCache.get(type);
  const rows=[];
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const x=(2*i+1)/W-1,y=(2*j+1)/W-aspect;
    const noise=((i*331+j*97+i*j*71)%73)/73;
    const raw=heatField(type,x,y,path)+.012*Math.sin(i*.74+j*.53)+.014*(noise-.5);
    if(raw>0)continue;
    rows.push({x,y,i,j,noise,weight:clamp(-raw*5.6)});
  }
  if(!rows.length)return field({type:'casting'});
  if(!path)fieldCache.set(type,rows);
  return rows;
}
export class FrostPatch{
  constructor(v=.65,profile={type:'casting'}){
    this.profile=profile;this.samples=field(profile);
    this.radius=profile.type==='bearing'?.219:.30+clamp((v-.6)*.13,-.03,.08);
    this.ice=new Uint8Array(this.samples.length);
    this.reset();
  }
  reset(){
    this.x=this.y=this.count=this.progress=this.external=this.burst=0;
    this.ice.fill(0);this.changed=true;this.length=0;this.pips=0;
  }
  sync(p){
    if(!Number.isFinite(p))return;
    if(p<=0&&this.progress>0){this.reset();return;}
    if(p<this.progress-1e-5){
      // 零件重新受热时从原热源退霜，不改玩家已经完成的其他步骤。
      let lose=this.count-Math.floor(goal*this.ice.length*p);
      for(let i=0;lose>0&&i<this.ice.length;i++){
        if(this.ice[i]){this.ice[i]=0;this.count--;lose--;}
      }
      this.changed=true;
    }
    this.external=clamp(p-this.count/(goal*this.ice.length));this.progress=p;
  }
  position(x,y){this.x=clamp(x,-.99,.99);this.y=clamp(y,-aspect,aspect);}
  stroke(dx,dy,boost=1){
    const sx=this.x,sy=this.y;
    this.position(sx+dx,sy+dy);
    const vx=this.x-sx,vy=this.y-sy,sq=vx*vx+vy*vy;
    if(sq<1e-9)return;
    this.burst=.16;this.length+=Math.sqrt(sq);
    const radius=this.radius*Math.min(1.23,Math.max(1,Math.sqrt(boost)));
    const n0=this.count;
    for(let i=0;i<this.samples.length;i++){
      if(this.ice[i])continue;
      const a=this.samples[i],rx=a.x-sx,ry=a.y-sy;
      const t=clamp((rx*vx+ry*vy)/sq);
      if((rx-t*vx)**2+(ry-t*vy)**2<=radius*radius){this.count++;this.ice[i]=1;}
    }
    if(n0===this.count)return;
    this.progress=clamp(this.external+this.count/(this.samples.length*goal));
    this.changed=true;
  }
  texture(){
    if(!this.sheet){
      this.sheet=document.createElement('canvas');this.sheet.width=W;this.sheet.height=H;
      this.image=this.sheet.getContext('2d').createImageData(W,H);
    }
    if(!this.changed)return this.sheet;
    this.changed=false;
    const data=this.image.data;
    for(let k=0;k<this.samples.length;k++){
      const {i,j,noise,weight}=this.samples[k],n=(j*W+i)*4;
      const frost=this.ice[k]||this.progress>=1;
      const d=weight*(.69+noise*.31);
      if(frost){
        // 晶脉跟着金属上的冷却点留在原地。
        const flake=noise>.88||((i*3-j+170)%19===0);
        data[n]=flake?215:63+68*d;data[n+1]=flake?249:158+54*d;data[n+2]=241;
        data[n+3]=flake?200:73+55*d;
      }else{
        data[n]=255;data[n+1]=39+138*d;data[n+2]=12+48*d*d;data[n+3]=92+132*clamp(.26+weight);
      }
    }
    this.sheet.getContext('2d').putImageData(this.image,0,0);return this.sheet;
  }
}
export function paintFrost(g,patch,x,y,r,time,quiet=false,assist=true){
  const {offset,scale}=patch.profile;
  x+=offset?.x||0;y+=offset?.y||0;r=scale||r;
  const ry=r*aspect,px=r*patch.x,py=r*patch.y;
  g.save();g.translate(x,y);
  g.imageSmoothingEnabled=true;
  g.shadowColor=patch.progress>.76?'#66deff66':'#ff4e1680';g.shadowBlur=r*.14;
  g.drawImage(patch.texture(),-r,-ry,r*2,ry*2);g.shadowBlur=0;
  if(patch.burst>0&&!quiet){
    const k=patch.burst/.16;
    for(let i=0;i<7;i++){
      const t=(time*2.3+i/7)%1,rd=(.13+.24*t)*r;
      const u=px+Math.cos(i*11+t*3)*rd*.77,v=py-t*r*.76;
      const light=g.createRadialGradient(u,v,0,u,v,rd);
      light.addColorStop(0,'rgba(222,252,255,'+(.54*k*(1-t))+')');
      light.addColorStop(1,'#a3e8ff00');
      g.fillStyle=light;g.fillRect(u-rd,v-rd,rd*2,rd*2);
    }
  }
  if(assist&&patch.progress<1){
    g.lineWidth=1.2;g.strokeStyle='#dcfbff';g.shadowColor='#09121e';g.shadowBlur=2;
    const size=r*patch.radius*.72;
    for(let i=0;i<4;i++){g.beginPath();const a=i*Math.PI/2;g.arc(px,py,size,a+.28,a+1.24);g.stroke();}
    g.beginPath();g.arc(px,py,1.65,0,Math.PI*2);g.fillStyle='#fff';g.fill();
  }
  g.restore();
}
