import {drawSeam,drawHandle,scopeGlass,scopeRim} from './workpiece.js';
// 练习台与关卡共用手势解析，完全不接触关卡里的零件、得分、计时和存档。
import { Grip } from './grip.js';
import { FrostPatch, paintFrost } from './frost.js';

const TAU=2*Math.PI;
const cap=x=>Math.min(1,Math.max(0,x));
const modes=[
  [['turn','拧紧','顺时针画一圈。手可以挪到旁边。'],['tap','敲击','亮圈合拢时点一下，连敲三次。']],
  [['drag','取出','向右拖出旧件。'],['fit','装回','向左拖，把新件推入空槽。']],
  [['trace','焊接','从左向右沿裂缝拖，斜着的地方跟着拐。'],['heat','加热','按住烧红螺母，趁热换扳手拧。']],
  [['paint','涂抹','扫过发红的金属。哪里还烫，就往哪里喷。']],
  [['scan','探测','按住慢慢扫。黄框亮了就停住，等它走满。']],
  [['pull','吸走','握住把手往右下拉，把油吸进筒里。'],['push','打入','按住把手往左上推。只有推入橙色加号才耗针。']]
];
const labels=['冲击扳手','机械抓钳','焊割枪','液氮枪','X光探针','气压枪'];
export function taskFor(tool,action) {
  return modes[tool]?.find(t=>t[0]===action)||modes[tool]?.[0]||modes[0][0];
}
export function practiceMode(grip) {
  if(grip.mode==='pump')return grip.spec.dir===-1?'push':'pull';
  if(grip.mode==='drag' && grip.t?.s?.m==='fit')return 'fit';
  if(grip.mode==='hold' && grip.t?.s?.fire)return 'heat';
  return grip.mode;
}

const lines=[[-66,8],[-38,-3],[-14,4],[12,-8],[43,4],[66,-6]];
function point(t){
  const k=cap(t)*5,i=Math.min(4,k|0),f=k-i;
  return {x:lines[i][0]+(lines[i+1][0]-lines[i][0])*f,y:lines[i][1]+(lines[i+1][1]-lines[i][1])*f};
}
export class Rehearsal {
  constructor(signal=()=>{}) {
    this.signal=signal;
    this.grip=new Grip({
      at:()=>this.center(),
      press:(_,x,y)=>this.start(x,y),
      drag:(_,x,y)=>this.move(x,y), place:()=>{}, lift:()=>{},
      stroke:(_,k)=>{this.advance(k);this.message='';},
      notch:()=>{}
    });
    this.select(0);
  }
  select(index,action) {
    this.grip.up();this.grip.free();
    this.index=index;this.patch=index===3?new FrostPatch():null;
    [this.mode,this.title,this.text]=taskFor(index,action);
    this.pressed=false;this.progress=this.turn=this.time=this.hits=this.recent=this.scanX=0;
    this.armed=this.mode==='scan'; this.done=false;this.message='';
  }
  center(){
    const m=this.mode;
    if(m==='trace')return point(this.progress);
    if(m==='pull'||m==='push'){
      const x=(this.progress-.5)*70*(m==='pull'?1:-1)+35;
      return {x:x*Math.cos(Math.PI/6),y:x*.5};
    }
    if(m==='drag'||m==='fit')return {x:m==='drag'?-50:50,y:0};
    return {x:0,y:0};
  }
  advance(n){
    if(this.done)return;
    this.progress=cap(n);
    if(this.progress>=.999){
      this.progress=1;this.done=true;this.signal(true);
    }
  }
  start(x,y){
    this.message='';
    if(this.mode==='turn')this.angle=Math.atan2(y,x);
    if(this.mode==='tap'){
      const phase=this.time%1;
      if(Math.min(phase,1-phase)<.186 && this.time-(this.last??-2)>.4){
        this.last=this.time;this.advance(++this.hits/3);
        if(!this.done)this.signal(false);
      } else this.message='等亮圈缩到刻线';
      return false;
    }
    return true;
  }
  down(x,y){
    if(this.done)return;
    if(this.mode==='scan'){this.pressed=true;this.scanX=Math.max(-86,Math.min(86,x));return;}
    const first=!this.armed;
    if(first){
      const p=this.center();
      if(Math.hypot(p.x-x,p.y-y)>48){this.message='先点白圈';return;}
      this.armed=true;this.message='';this.last=-2;
      const mapping={heat:'hold',fit:'drag',pull:'pump',push:'pump'};
      this.grip.take(this,{mode:mapping[this.mode]||this.mode,patch:this.patch,radius:()=>56,dir:this.mode==='push'?-1:1,travel:95,axis:()=>({x:.866,y:.5})});
      this.signal(false);
    }
    this.pressed=true;
    this.grip.down(x,y,first&&this.mode!=='tap');
  }
  pointer(x,y){
    if(this.done||!this.pressed)return;
    if(this.mode==='scan'){this.scanX=Math.max(-86,Math.min(86,x));return;}
    if(this.grip.mode==='pump'){
      const projection=((x-this.grip.x0)*.866+(y-this.grip.y0)*.5)*this.grip.spec.dir;
      if(projection< -12)this.message=this.mode==='push'?'往左上推':'往右下拉';
    }
    this.grip.move(x,y);
  }
  up(){
    this.grip.up();this.pressed=false;
    if(this.mode==='scan'&&!this.done)this.progress=0;
  }
  move(x,y){
    if(this.done)return;
    const m=this.mode;
    if(m==='paint'){
      this.advance(this.patch.progress);
      this.message=this.progress>.45?'补喷还在发红的地方':'沿着热区来回扫';
    }else if(m==='turn'){
      const a=Math.atan2(y,x), d=a-this.angle;this.angle=a;
      const step=d-TAU*Math.round(d/TAU);
      this.turn+=step;this.advance(this.progress+step/TAU);
      this.message=this.turn<-.65?'换个方向，顺时针画圈':'';
      if(step>0)this.turn=Math.max(0,this.turn);
    } else if(m==='drag'||m==='fit'){
      const t=(m==='drag'?x+50:50-x)/100;
      this.message=t<-.08?'反了，顺着箭头拖':'';
      // 拖到空槽中央附近即可。触摸坐标经过像素取整，不要求精确落在中心线。
      this.advance(t>=.90 ? 1 : t);
    } else if(m==='trace'){
      let best=23,at=this.progress;
      for(let i=Math.floor(this.progress*100);i<=100;i+=1) {
        const p=point(i/100),d=Math.hypot(x-p.x,y-p.y);
        if(d<best){best=d;at=i/100;}
      }
      this.message=best===23?'松手，沿裂缝继续':'';
      const end=point(1);
      const seated=at>.9&&Math.hypot(x-end.x,y-end.y)<=16;
      this.advance(seated ? 1 : Math.max(this.progress,at));
    }
  }
  tick(dt){
    this.time+=dt;
    if(this.done)return;
    this.grip.step(dt);
    if(this.grip.mode==='hold'&&this.grip.on&&this.grip.touch)this.advance(this.progress+dt/1.24);
    if(this.mode==='scan'&&this.pressed){
      const good=Math.abs(this.scanX-45)<17;
      this.message=good?'别松手':'';
      this.advance(good?this.progress+dt/.8:0);
    }
  }
}

function paint(g,t) {
  const m=t.mode, v=t.progress, gold='#ffd164', ice='#9be6e8', bolt='#ced4cb', grey='#526a6e';
  function disk(x,y,r,color,fill=true,width=2,begin=0,end=TAU) {
    g.beginPath();g.arc(x,y,r,begin,end);
    if(fill){g.fillStyle=color;g.fill();}else{g.strokeStyle=color;g.lineWidth=width;g.stroke();}
  }
  function line(x,y,X,Y,c,d=2){
    g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.lineWidth=d;g.stroke();
  }
  function arrow(x,y,X,Y,col) {
    line(x,y,X,Y,col,3);
    const a=Math.atan2(Y-y,X-x);
    for (const k of [-.68,.68])line(X,Y,X-9*Math.cos(a+k),Y-9*Math.sin(a+k),col,3);
  }
  function screw(x,y,r,angle=0) {
    g.save();g.translate(x,y);g.rotate(angle);
    const l=g.createLinearGradient(-r,-r,r,r);
    l.addColorStop(0,'#f8ffff');l.addColorStop(.38,'#7c969f');l.addColorStop(.7,'#465761');l.addColorStop(1,'#b6d0d1');
    disk(0,0,r+3,'#031413');
    disk(0,0,r+1,l);
    g.beginPath();for(let i=0;i<6;i++)g.lineTo(Math.cos(i*TAU/6)*r*.76,Math.sin(i*TAU/6)*r*.76);
    g.closePath();g.fillStyle='#182628';g.fill();g.strokeStyle='#b9c5c3';g.lineWidth=1;g.stroke();
    line(-r*.49,0,r*.49,0,'#58717b',2);
    g.restore();
  }
  function rail(y){
    line(-108,y,108,y,'#080f10',29);line(-108,y,108,y,'#53646b',22);
    line(-106,y-6,106,y-6,'#94a2a4',5);line(-106,y+6,106,y+6,'#26333a',7);
    for(const x of [-98,98])for(const dx of [-4,4])line(x+dx,-15,x+dx,15,bolt,5);
  }
  g.lineCap=g.lineJoin='round';
  for(const x of [-132,132])for(const y of [-43,43])screw(x,y,4,x*y);
  if(m==='turn'||m==='tap'){
    disk(0,0,35,'#0a1719');disk(0,0,34,grey,false,2);disk(0,0,30,'#344144');
    screw(0,0,21,m==='turn'?v*TAU:Math.floor(v*3)*.36);
    if(m==='turn'){
      disk(0,0,42,grey,false,3);
      if(v>0)disk(0,0,42,ice,false,5,-TAU/4,-TAU/4+v*TAU);
      const a=t.time*3.4;
      if(t.armed&&!t.done){
        disk(0,0,42,gold,false,3,a-1.12,a);
        g.save();g.rotate(a);arrow(42,-5,42,4,gold);g.restore();
      }
    }else{
      disk(0,0,31,gold,false,2);
      const size=t.time%1;
      if(t.armed&&!t.done)disk(0,0,31+(1-size)*23,size>.83?gold:ice,false,2.7);
      for(let i=0;i<3;i++)disk(-15+i*15,44,4,i<t.hits?gold:grey);
    }
  } else if (m==='drag'||m==='fit'){
    rail(0);
    const d=m==='drag'?1:-1,x=(v-.5)*100*d;
    disk(50*d,0,24,'#101a1d');disk(50*d,0,22,ice,false,2);
    for(let i=-1;i<=1;i+=2)line(x-9,i*20,x+9,i*20,grey,4);
    screw(x,0,19,.48);
    if(!t.done)arrow(-48*d,-32,50*d,-32,gold);
  } else if(m==='trace'){
    rail(0);
    const pts=Array.from({length:41},(_,i)=>point(i/40));
    const n=Math.ceil(v*40);
    drawSeam(g,[point(v),...pts.slice(n)],pts.slice(0,n+1),t.armed,t.pressed,t.time);
  } else if(m==='paint'){
    rail(0);screw(0,0,23,.14);

    paintFrost(g,t.patch,0,0,56,t.time,false,true);
  } else if(m==='heat') {
    const active=v;
    rail(0);screw(0,0,26,.14);
    disk(0,0,24,'rgba(255,81,19,'+(.74*active)+')');
    disk(0,0,24,'rgba(75,203,250,'+(.56*(1-active))+')');
    disk(0,0,38,grey,false,4);
    if(v>0)disk(0,0,38,'#ff8750',false,5,-TAU/4,-TAU/4+v*TAU);
  } else if(m==='scan') {
    rail(0);
    const x=t.scanX;g.fillStyle='#0b2531';g.fillRect(x-39,-35,78,70);g.strokeStyle='#97a9ad';g.lineWidth=5;g.strokeRect(x-39,-35,78,70);
    g.save();g.beginPath();g.rect(x-37,-33,74,66);g.clip();
    if(t.pressed||t.done){
      line(-120,0,120,0,'#265663',16);line(-120,-5,120,-5,ice);line(-120,6,120,6,ice);
      line(39,-9,46,1,'#01090a',7);line(46,1,41,9,'#01090a',7);
      for(let i=0;i<5;i++){
        const a=(t.time*2+i*.2)%1;
        line(43+(i-2)*a*4,-5-20*a,43+(i-2)*a*4.4,-8-20*a,ice,1.3);
      }
    }else{arrow(-22,0,22,0,ice);}
    g.restore();g.save();g.translate(x,0);scopeGlass(g,37,33,t.time,v);scopeRim(g,37,33);g.restore(); if(v>0)line(x-37,29,x-37+74*v,29,gold,4);
  } else {
    const d=m==='pull'?1:-1;
    g.save();g.rotate(Math.PI/6);
    const x=(v-.5)*70*d;
    const shaft=g.createLinearGradient(0,-16,0,16);
    for(const [k,c] of [[0,'#283b41'],[.2,'#92b2b7'],[.32,'#e8f3ec'],[.55,'#69888d'],[1,'#203138']])shaft.addColorStop(k,c);
    line(-94,0,-69,0,shaft,10);
    line(-93,-2,-72,-2,'#b8dce5',2);
    g.beginPath();g.roundRect(-75,-17,103,34,6);
    g.fillStyle=shaft;g.fill();
    g.fillStyle='#112c35';g.fillRect(-68,-12,91,24);
    g.fillStyle=m==='pull'?gold:ice;
    g.fillRect(-68,-11,x+33,22);
    g.fillStyle='#e4fcff59';g.fillRect(-68,-9,91,4);
    for(let i=-63;i<=18;i+=6)line(i,-11,i,i%3?-7:-5,'#eefcff',1);
    line(x-35,0,x+35,0,shaft,8);
    g.fillStyle='#273333';g.fillRect(x-38,-11,7,22);
    g.fillStyle=shaft;g.fillRect(x+31,-16,10,32);
    for(let j=-2;j<=2;j++)line(x+32,j*4,x+39,j*4,'#536269',1);
    g.restore();
    if(!t.done){const a=t.center();drawHandle(g,a.x,a.y,Math.PI/6+(d===1?0:Math.PI),t.time,t.pressed);}
  }
  if(!t.armed){
    const at=t.center();
    disk(at.x,at.y,19+Math.sin(t.time*4)*1.5,'#071b1dd4',false,6);
    disk(at.x,at.y,19+Math.sin(t.time*4)*1.5,'#fffbed',false,3);
  }
}

let opened=null;
export function closePractice() {
  if(!opened)return false;
  opened();
  return true;
}

// 打开时原关保持暂停。浏览器返回、系统返回、重开都先释放练习中的指针。
export function openPractice(parent,{tools,slot=0,action,feedback=()=>{},restore}={}) {
  if(opened)return;
  const form=document.createElement('section'), start=document.activeElement, abort=new AbortController();
  const opts={signal:abort.signal};
  form.className='bench';
  form.setAttribute('aria-label','工具练习');
  form.setAttribute('role','dialog');
  form.setAttribute('aria-modal','true');
  form.innerHTML=`<header><button type="button" data-leave>‹　返回</button><h2>工具练习</h2><small>不计时　不计分</small></header>
    <div class="bench-main"><nav aria-label="选择工具"></nav>
     <section class="bench-work">
       <div class="bench-choices"></div>
       <div class="bench-view"><canvas aria-label="在这里做维修手势"></canvas></div>
       <div class="bench-feedback" role="status"><b></b><span></span></div>
     </section>
    </div>`;
  parent.append(form);
  const $=s=>form.querySelector(s), nav=$('nav'), choices=$('.bench-choices'), cv=$('canvas'), g=cv.getContext('2d');
  const sim=new Rehearsal(feedback);
  let raf=0,owner=null,mode='',scale=1,dpr=1,last=performance.now(),x0=0,y0=0,read='';
  const icons=typeof tools==='function'?tools:()=>tools;
  const btns=labels.map((name,k)=>{
    const b=document.createElement('button');
    b.type='button';b.dataset.instrument=String(k);
    b.innerHTML='<img alt=""><strong>'+name+'</strong>';
    nav.append(b);b.addEventListener('click',()=>select(k),opts);
    return b;
  });
  let iconsDone=false;
  function showIcons(){
    const list=icons();
    if(!list?.every(item=>item.icon))return;
    btns.forEach((b,k)=>{b.firstChild.src=list[k].icon;});
    iconsDone=true;
  }
  function select(index,action){
    release(); sim.select(index,action);read='';
    btns.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===index)));
    if(mode!==index){
      mode=index;
      choices.replaceChildren();
      for(const [key,label] of modes[index]) {
        const c=document.createElement('button');c.type='button';c.dataset.motion=key;
        c.textContent=label;c.onclick=()=>select(index,key);choices.append(c);
      }
      const again=document.createElement('button');again.type='button';again.textContent='重练';
      again.dataset.repeat='';again.onclick=()=>select(sim.index,sim.mode);choices.append(again);
    }
    for(const b of choices.querySelectorAll('[data-motion]'))b.setAttribute('aria-pressed',String(sim.mode===b.dataset.motion));
    status();
  }
  function status(){
    const step=sim.done?'完成':sim.armed?'动手':'定位';
    const text=sim.done?'做到了！可以换一件试试。':sim.message||(!sim.armed?(sim.mode==='pull'||sim.mode==='push'?'点一下白圈里的把手。':'点白圈，选中要修的位置。'):sim.text);
    if(read===step+text)return;
    read=step+text;
    $('.bench-feedback b').textContent=step;
    $('.bench-feedback span').textContent=text;
    form.dataset.state=sim.done?'done':sim.armed?'work':'aim';
  }
  function size(){
    dpr=Math.min(2,window.devicePixelRatio||1);
    x0=cv.clientWidth/2;y0=cv.clientHeight/2;
    cv.width=Math.round(x0*2*dpr);cv.height=Math.round(y0*2*dpr);
    scale=Math.min(x0/151,y0/61);
  }
  function coords(e){
    const b=cv.getBoundingClientRect();
    return [(e.clientX-b.left-x0)/scale,(e.clientY-b.top-y0)/scale];
  }
  function release(e){
    if(!e||owner===e.pointerId){owner=null;sim.up();}
  }
  cv.addEventListener('pointerdown',e=>{
    if(owner!==null||sim.done)return;
    e.preventDefault();owner=e.pointerId;
    try{cv.setPointerCapture(owner);}catch{}
    sim.down(...coords(e));status();
  },opts);
  cv.addEventListener('pointermove',e=>{if(owner===e.pointerId)sim.pointer(...coords(e));},opts);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(name,release,opts);
  for(const name of ['pointerdown','pointerup','click','wheel','touchmove','contextmenu'])
    form.addEventListener(name,e=>{e.stopPropagation();if(name==='contextmenu')e.preventDefault();},opts);
  const ro=new ResizeObserver(size);ro.observe(cv);
  const close=()=>{
    release();sim.grip.free();cancelAnimationFrame(raf);ro.disconnect();abort.abort();form.remove();opened=null;
    if(start?.isConnected)start.focus({preventScroll:true});
    restore?.();
  };
  opened=close;
  $('button[data-leave]').addEventListener('click',close,opts);
  addEventListener('blur',()=>release(),opts);
  addEventListener('keydown',e=>{
    e.stopImmediatePropagation();
    if(e.key==='Escape'||e.code==='KeyP'){e.preventDefault();close();return;}
    if(!e.repeat&&/^[1-6]$/.test(e.key))select(Number(e.key)-1);
    if(e.key==='Tab'){
      const targets=form.querySelectorAll('button'),k=e.shiftKey?0:targets.length-1;
      if(document.activeElement===targets[k]){e.preventDefault();targets[targets.length-1-k].focus();}
    }
  },{capture:true,...opts});
  function frame(now){
    const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
    if(!iconsDone)showIcons();
    sim.tick(dt);status();
    const z=scale*dpr;
    g.setTransform(z,0,0,z,x0*dpr,y0*dpr);
    g.clearRect(-x0/scale,-y0/scale,2*x0/scale,2*y0/scale);
    paint(g,sim);
    form.style.setProperty('--filled',Math.round(100*sim.progress)+'%');
    raf=requestAnimationFrame(frame);
  }
  select(Math.max(0,Math.min(5,slot)),action);size();showIcons();
  $('button[data-leave]').focus({preventScroll:true});
  raf=requestAnimationFrame(frame);
}
