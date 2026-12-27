// 观摩共用的曲线、灯光和跟件标注。沿用前三台的 Catmull-Rom 镜头和按秒出入的标注。
// const film = new Cinema(G, {scene,r,lamps});   只画标注可省掉第二项
// film.start(); film.light({key:2,env:.8});     在渲染三维前调灯光
// film.paint({time:t,tags:[[.5,4,'曲轴',()=>V(0,0,0),1]]});  镜内秒，朝右 1，朝左 -1，自动 0
// film.stop();                                收掉标注、恢复全部灯光。只调灯光时也记得恢复。
import { V, clamp, lerp, sm } from './kit.js';
import { aim } from './light.js';

export const ease=(k,p=2)=>k<.5?.5*Math.pow(2*clamp(k),p):1-.5*Math.pow(2-2*clamp(k),p);
export function path(points,k){
  const n=points.length-1;
  if(n<1)return n<0?V():vec(points[0]).clone();
  const x=clamp(k)*n,j=Math.min(n-1,Math.floor(x)),u=x-j;
  const pick=i=>vec(points[clamp(j+i,0,n)]);
  const a=pick(-1),b=pick(0),c=pick(1),d=pick(2);
  if(n===1)return b.clone().lerp(c,u);
  const out=V();
  for(const key of ['x','y','z']){
    const A=a[key],B=b[key],C=c[key],D=d[key];
    out[key]=B+u*.5*(C-A+u*(2*A-5*B+4*C-D+u*(3*(B-C)+D-A)));
  }
  return out;
}
const vec=p=>Array.isArray(p)?V(...p):p;
const ink='rgba(0,7,9,.87)';
const safe=()=>getComputedStyle(document.documentElement);

export class Cinema{
  constructor(G,{scene,r,lamps}={}){
    this.G=G;this.scene=scene;this.r=r;this.lamps=lamps;this.labels=[];
    if(scene&&r&&lamps){
      const {key,rim}=lamps;
      this.base={
        key:key.intensity,rim:rim.intensity,env:scene.environmentIntensity,exposure:r.toneMappingExposure,
        keyColor:key.color.clone(),rimColor:rim.color.clone(),
        at:key.target.position.clone(),dir:key.position.clone().sub(key.target.position).normalize(),
        R:key.shadow.camera.right,rimPos:rim.position.clone(),
      };
    }
  }
  light(opts={}){
    const b=this.base;if(!b)return;
    const {key,rim}=this.lamps;
    this.touched=true;
    key.intensity=opts.key??b.key;rim.intensity=opts.rim??b.rim;
    key.color.set(opts.keyColor??b.keyColor);rim.color.set(opts.rimColor??b.rimColor);
    this.scene.environmentIntensity=opts.env??b.env;
    this.r.toneMappingExposure=opts.exposure??b.exposure;
    rim.position.copy(vec(opts.rimPos??b.rimPos));
    aim(this.lamps,vec(opts.at??b.at),opts.R??b.R,vec(opts.dir??b.dir));
  }
  restore(){if(this.touched){this.light(this.base);this.touched=false;}}
  start(){
    if(!this.cv){
      const cv=this.cv=document.createElement('canvas');
      cv.className='mechanical-film';cv.setAttribute('aria-hidden','true');
      cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
      this.g=cv.getContext('2d');
    }
    (document.getElementById('app')||document.body).append(this.cv);
  }
  stop(){
    this.cv?.remove();this.labels.length=0;this.restore();
  }
  paint({time=0,tags=[],fade=0,flash=0,bars,vignette=.35,tint='#ffe2b2'}={}){
    if(!this.cv?.isConnected)return;
    const {w,h}=this.G;if(!w||!h)return;
    if(typeof tint==='number')tint='#'+tint.toString(16).padStart(6,'0');
    const g=this.g,d=clamp(devicePixelRatio||1,1,2),W=Math.round(w*d),H=Math.round(h*d);
    if(this.cv.width!==W||this.cv.height!==H||!this.shade){
      this.cv.width=W;this.cv.height=H;
      const style=safe();
      this.sl=Number.parseFloat(style.getPropertyValue('--sl'))||0;
      this.sr=Number.parseFloat(style.getPropertyValue('--sr'))||0;
      g.setTransform(W,0,0,H,0,0);
      const v=this.shade=g.createRadialGradient(.5,.46,.19,.5,.5,.69);
      v.addColorStop(0,'rgba(0,4,9,0)');v.addColorStop(.60,'rgba(0,4,9,.38)');v.addColorStop(1,'#000409');
    }
    g.setTransform(W/w,0,0,H/h,0,0);g.clearRect(0,0,w,h);
    const lb=clamp(bars??Math.min(.104,Math.max(0,.5*(1-w/h/2.35))),0,.2);
    const top=Math.round(h*lb),bottom=h-top;
    this.bar=top;
    if(vignette>0){
      g.save();g.setTransform(W,0,0,H,0,0);
      g.globalAlpha=clamp(vignette);g.fillStyle=this.shade;g.fillRect(0,0,1,1);g.restore();
    }
    if(flash>0){
      g.save();g.globalAlpha=clamp(flash,0,.65);g.fillStyle=tint;g.fillRect(0,top,w,bottom-top);g.restore();
    }
    if(top){g.fillStyle='#020406';g.fillRect(0,0,w,top);g.fillRect(0,bottom,w,top);}
    this.words(time,tags,top,bottom,tint);
    if(fade>0){
      g.save();g.globalAlpha=clamp(fade);g.fillStyle='#020405';g.fillRect(0,0,w,h);g.restore();
    }
  }
  words(t,tags,top,bottom,tint){
    const {G,g,labels}=this;
    labels.length=0;
    const font=clamp(G.h*.025,13,21),pad=font*.47;
    const l=Math.max(18,this.sl+12),r=G.w-Math.max(18,this.sr+12),b=bottom-1.51*font;
    g.save();g.textBaseline='middle';g.lineCap=g.lineJoin='round';
    g.font='600 '+font+'px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
    for(const [start,end,text,where,side=0,down=-1] of tags){
      const opacity=sm(start,start+.37,t)*(1-sm(end-.38,end,t));
      if(opacity<=.005)continue;
      const v=typeof where==='function'?where():where;
      if(!v)continue;
      const p=G.scr(vec(v));
      if(p.d<=0||p.x<5||p.x>G.w-5||p.y<top+5||p.y>bottom-5)continue;
      const width=g.measureText(text).width;
      const reach=clamp(G.w*.102,58,124),rise=Math.min(.147*G.h,reach*.67);
      const room=right=>right>0?r-p.x:p.x-l;
      let dir=side||((p.x<G.w*.5)?1:-1);
      if(room(dir)<width+reach*.76+pad&&room(-dir)>room(dir))dir=-dir;
      const dx=Math.min(reach,room(dir)-width-pad);
      if(dx<14)continue;
      const x=p.x+dir*dx,x1=dir<0?x-width:x,x2=x1+width;
      let y=clamp(p.y+rise*down,top+1.62*font,b);
      if(Math.abs(y-p.y)<font*.84)y=clamp(p.y-rise*down,top+1.62*font,b);
      // 两条标注靠近时优先换到另一侧的高度，留出文字和引线的呼吸空间。
      for(const a of labels){
        if(x2+pad<a.x1||x1-pad>a.x2||Math.abs(a.y-y)>font*1.95)continue;
        y=clamp(a.y+(a.y+font*2.3<b?1:-1)*font*2.3,top+1.62*font,b);
      }
      labels.push({text,x1,x2,y,font,p});
      const q=sm(start,start+.49,t),k=Math.min(25,dx*.31),elbow=x-dir*k;
      g.globalAlpha=opacity;g.shadowBlur=3;g.shadowColor=ink;g.lineWidth=1.24;
      g.strokeStyle='rgba(234,235,218,.91)';
      g.beginPath();g.moveTo(p.x,p.y);g.lineTo(lerp(p.x,elbow,q),lerp(p.y,y,q));
      if(q>.89)g.lineTo(lerp(elbow,x-dir*pad,(q-.89)/.11),y);
      g.stroke();
      g.fillStyle=tint;g.beginPath();g.arc(p.x,p.y,2.4,0,2*Math.PI);g.fill();
      g.beginPath();g.arc(p.x,p.y,4.7,0,2*Math.PI);g.strokeStyle='rgba(255,253,233,.53)';g.stroke();
      g.globalAlpha=opacity*sm(.54,1,q);
      g.textAlign='left';g.shadowColor=ink;g.shadowBlur=6;
      g.strokeStyle='rgba(1,7,11,.63)';g.lineWidth=2.7;g.strokeText(text,x1,y);
      g.fillStyle='#fff7e4';g.fillText(text,x1,y);
    }
    g.restore();
  }
}

// 仅供菜单与观摩时使用。借用前几关的景深、接触阴影和辉光，不改变关卡的渲染器。
// 各台机器按自己的 REEL 逐镜配置相机、机械相位和实物互动。
import { Post } from './fx.js';
export class Reel{
  constructor(G,end,context,shots){
    Object.assign(this,{G,end,context,shots,t:0,i:-1,k:0,active:false});
    this.film=new Cinema(G,context);
    this.dur=shots.reduce((s,x)=>s+x.d,0);
    const {r}=context;
    this.hdr=r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float');
    this.restFov=G.cam.fov;
  }
  // 每一遍都是独立的表和演出状态，故障、分数与实际关卡的 sim 不参与预览。
  setup(){
    const G=this.G;
    this.view=Object.create(G);
    this.view.sim=Object.create(G.sim);
    this.entered=true;
  }
  start(){
    if(this.active||this.G.state!=='menu')return;
    this.setup();this.active=true;this.t=0;this.i=-1;this.k=0;this.film.start();
    this.G.fx.a.length=0;this.open?.();
  }
  stop(){
    if(!this.active)return;
    this.active=false;this.film.stop();this.close?.();
    this.context.tools.forEach(o=>o.visible=false);
    this.G.fx.a.length=0;this.setup();this.poster(0);
    this.end();
  }
  leave(){
    if(!this.entered)return;
    this.entered=false;this.film.restore();this.restore?.();
    const {cam}=this.G;cam.fov=this.restFov;cam.up.set(0,1,0);cam.updateProjectionMatrix();
    this.context.tools.forEach(o=>o.visible=false);
    if(this.post){
      const p=this.post;
      // 正式操作不用观摩的画面缓冲。释放纹理，保留已经编译好的材质供再进菜单。
      for(const rt of [p.rt,p.f,p.h,...p.a,...p.m])rt.dispose();
    }
  }
  poster(dt){
    if(!this.entered)this.setup();
    const a=this.hero(this.G.now,dt);
    this.compose(a);
  }
  step(dt){
    this.t+=dt;
    let t=this.t,i=0;
    while(i<this.shots.length&&t>=this.shots[i].d)t-=this.shots[i++].d;
    if(i===this.shots.length){this.stop();return;}
    const G=this.G,shot=this.shots[i],cut=i!==this.i,k=this.k=t/shot.d;
    this.i=i;this.lt=t;G.now+=dt;
    if(cut)G.fx.a.length=0;
    const state=shot.f(k,t,this,dt,cut);
    this.animate(state,dt,cut);
    state.tags??=shot.tags||[];
    const tail=1-sm(shot.d-.2,shot.d,t);
    // 剪辑点只收一小挡曝光，窄屏上不把镜头切成一片黑。
    state.fade=(state.fade||0)+((i?1-sm(0,.235,t):0)+1-tail)*.13;
    this.compose(state);
    G.fx.step(dt);
  }
  compose(s){
    const G=this.G,cam=G.cam,w=G.w,h=G.h,wide=w/h;
    const at=vec(s.at).clone(),dir=vec(s.n).clone().normalize();
    const span=s.cover||1.58;
    const d=s.d*Math.max(1,span/wide);
    const shake=(s.shake||0)*.005*d;
    const bob=(this.active?.00094:.00048)*d;
    const t=G.now;
    const position=at.clone().addScaledVector(dir,d);
    position.x+=bob*Math.sin(t*.96)+shake*(Math.sin(t*53.3)+.24*Math.sin(t*31.6));
    position.y+=bob*Math.cos(t*.73)+shake*(Math.cos(t*47.1)+.19*Math.sin(t*133.5));
    const x=(s.x??.5)*w,y=(s.y??.5)*h;
    this.current=G.now_={at,n:dir,d,x,y};
    // 航海钟直接从 now_ 读机距，其余几台把它存进普通字段。
    if(!Object.getOwnPropertyDescriptor(G,'dist')?.get)G.dist=d;
    if(!Object.getOwnPropertyDescriptor(G,'near')?.get)G.near=0;
    cam.position.copy(position);cam.up.set(0,1,0);cam.lookAt(at);
    if(s.roll)cam.rotateZ(s.roll);
    cam.fov=s.fov||36;cam.setViewOffset(w,h,w/2-x,h/2-y,w,h);
    cam.updateMatrixWorld();
    this.s=s;
  }
  shot(){return this.current;}
  draw(dt){
    const G=this.G,s=this.s,{r,scene,hand,tools}=this.context;
    G.body.frame(this.view,dt);
    this.film.light({at:s.at,R:Math.min(6,s.d*.61),...s.light});
    this.finishFrame(s,dt);
    if(s.tool)hand.step(dt,s.tool);
    else if(tools.some(o=>o.visible))hand.step(dt,{});
    G.fx.flush();
    if(this.hdr){
      if(!this.post){
        this.post=new Post(r,scene,G.cam);
        // 低分辨率横屏最容易看见轮缘锯齿。只有硬件支持且像素少时才补两次采样。
        const gl=r.getContext();
        if(this.post.lite&&r.getPixelRatio()<1.32&&G.w*G.h<450000&&
          gl.getInternalformatParameter?.(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)?.includes(2)){
          this.post.rt.samples=2;
        }
      }
      const p=this.post,u=p.u;
      p.size(G.w,G.h,r.getPixelRatio());
      p.focus(G.dist+(s.focus||0),s.ap??.38);
      p.b.strength=s.bloom??.48;p.b.threshold=s.threshold??1.12;
      u.t.value=G.now;u.ao.value=.87;u.ex.value=s.light?.exposure??1;
      u.sat.value=s.sat??1.19;u.gr.value=.017;u.vg.value=this.active?.40:.58;
      u.gain.value.set(...(s.gain||[1.01,1,.98]));
      u.hz.value[0].w=0;
      if(s.haze){
        const [at,radius,strength]=s.haze,pixel=G.scr(vec(at));
        u.hz.value[0].set(pixel.x/G.w,1-pixel.y/G.h,pixel.k*radius/G.h,strength);
      }
      p.render();
    }else r.render(scene,G.cam);
    if(this.active)this.film.paint({
      time:this.lt,tags:s.tags,fade:s.fade,flash:s.flash,bars:s.bars,
      tint:s.tint||'#ffcb7c',vignette:this.hdr?.22:.39,
    });
  }
}

// 按可见机身各横截面的投影取景，海报的左半幅留给选关色板。
// sections 是 [轴向位置, 半径] 的数组，机轴沿 X，机翼、天空和尾焰不参与包围盒。
export function framePoster(G,pose,sections,{l=.512,r=.979,top,bottom}={}){
  // 顶部返回键和底部关卡签均在彩页的右半边，高度有最小值。
  const edge=clamp((48+G.h*.032)/G.h,.122,.207);
  top??=edge;bottom??=1-edge;
  const n=vec(pose.n).clone().normalize(),at=vec(pose.at);
  const right=V().crossVectors(V(0,1,0),n).normalize(),up=V().crossVectors(n,right);
  const f=G.h/(2*Math.tan((pose.fov||36)*Math.PI/360));
  let d=pose.d,lo,hi,cl,fl;
  const corner=(x,y,z)=>{
    x-=at.x;y-=at.y;z-=at.z;
    const k=f/(d-(n.x*x+n.y*y+n.z*z));
    const u=k*(right.x*x+right.y*y+right.z*z);
    const v=k*(up.x*x+up.y*y+up.z*z);
    lo=Math.min(lo,u);hi=Math.max(hi,u);cl=Math.max(cl,v);fl=Math.min(fl,v);
  };
  for(let j=0;j<4;j++){
    lo=fl=Infinity;hi=cl=-Infinity;
    for(const [x,radius] of sections)for(let i=0;i<28;i++){
      const a=i*Math.PI/14;corner(x,radius*Math.cos(a),radius*Math.sin(a));
    }
    const a=Math.max((hi-lo)/((r-l)*G.w),(cl-fl)/((bottom-top)*G.h));
    if(a<=1.003||j===3)break;
    d*=1+.89*(a-1);
  }
  return {...pose,d,cover:1,x:(l+r)*.5-(lo+hi)*.5/G.w,y:(top+bottom)*.5+(cl+fl)*.5/G.h};
}
