// 对接环剖面。左边是货船，右边是载人舱；钩子收进去才能传力。
import {THREE as T, V, grp, mesh, box, cyl, at, tube, mg, TAU} from '../kit.js';
import {inner,shell} from '../xray.js';
import {GO,word} from './ep.js';

export const DECK=35;
export const mount=(x,y,z=.46)=>V(x,DECK+y,z);
const Q=TAU/4;
const slab=(x,y,w,h,z=0,d=.18,r=.025)=>at(box(w,h,d,r),x,y,z);
const hub=(x,y,z,r,depth=.044,n=12)=>at(cyl(r,depth,n),x,y,z,Q);
const pipe=(x,y,z,r,len,r2=r)=>at(cyl(r,len,24,r2),x,y,z,0,0,-Q);
const met=(color,m=.47)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.43});
const lamp=color=>new T.MeshBasicMaterial({color});
function skin(o,m,...geos){const a=mesh(geos.length===1?geos[0]:mg(geos),m,false);o.add(a);return a;}

export function build(e){
  const R=e.bay=grp(),left=e.tug=grp(),right=grp();
  e.root.add(R);R.position.y=DECK;R.add(left,right);
  const white=met(0xd6dacc,.21),deep=met(0x172733),chrome=met(0x91adba),
    steel=met(0x425966),gold=met(0xbb7432),orange=met(0xed552b,.28),black=met(0x0a1117),
    rubber=met(0x222429,.1),blue=met(0x245694),green=lamp(0x70ffc5);
  e.lit=lamp(0xffd27a);e.light=lamp(0xff602d);
  // 从舱内看出去的舷窗、太阳能板和短管
  for(const a of [-1,1]){
    const cells=[];
    for(let i=0;i<11;i++)for(let j=0;j<6;j++)cells.push(slab(3.22+i*.39,a*(1.32+j*.355),.367,.33,-1.08,.035,.004));
    skin(right,blue,...cells);
    skin(right,chrome,slab(4.96,a*2.12,4.43,2.27,-1.13,.079),
      slab(3.53,a*1.98,.079,2.65,-1,.08),slab(6.24,a*1.94,.079,2.61,-1,.08));
  }
  skin(right,white,pipe(5.7,0,-1.77,1.66,5.16),pipe(2.71,0,-1.38,1.37,.88,1.7));
  skin(right,steel,...[2.33,3.18,4.45,6.8].map((x,i)=>pipe(x,0,i?-1.77:-1.38,i?1.7:1.44,.13)));
  skin(right,orange,pipe(3.32,0,-1.77,1.67,.115));
  const trims=[],windows=[];
  for(let i=0;i<6;i++){
    const x=3.57+.39*i;
    trims.push(hub(x,0,-.08,.166,.19,24));windows.push(hub(x,0,.017,.118,.059,24));
  }
  skin(right,steel,...trims);skin(right,e.lit,...windows);
  skin(left,white,pipe(-5.84,0,-1.55,1.5,4.78),pipe(-3.03,0,-1.54,1.51,.84,1.24));
  skin(left,orange,pipe(-4.77,0,-1.55,1.528,.24));
  skin(left,steel,pipe(-3.53,0,-1.55,1.55,.18),pipe(-2.67,0,-1.55,1.36,.14));
  skin(left,orange,slab(-4.06,0,1.11,.13,.01,.06));
  for(let a of [-1,1]){
    const side=a<0?left:right;
    const ribs=[],studs=[],labels=[],plates=[];
    skin(side,deep,slab(a*1.35,0,2.54,2.35,-.43,.77,.1),slab(a*.12,0,.17,2.22,-.33,.56));
    for(let j=0;j<3;j++){
      const y=(j-1)*.66;
      plates.push(slab(a*1.52,y,1.34,.555,-.06,.135));
      ribs.push(slab(a*.49,y,.34,.546,.028,.133));
      for(let u of [-1,1])studs.push(hub(a*2.11,y+u*.189,.056,.041,.06,6));
      labels.push(slab(a*1.98,y+.108,.209,.058,.02,.04));
    }
    for(let i=0;i<13;i++)studs.push(hub(a*.175,-1.04+i*.171,.093,.041,.046,6));
    for(let b of [-1,1]){
      plates.push(slab(a*1.46,b*1.08,2.4,.26,.05,.26));
      ribs.push(slab(a*.183,b*1.14,.27,.34,.021,.22),slab(a*2.49,b*.7,.28,.84,.041,.146));
      skin(side, b===1?gold:blue, tube([[a*2.64,b*.72,.05],[a*2.23,b*.72,.085],
        [a*2.03,b*.38,.085],[a*1.47,b*.32,.083],[a*.853,b*.32,.086],[a*.58,b*.52,.114]],.056,19));
      skin(side,rubber,tube([[a*2.61,b*.61,.085],[a*2.28,b*.62,.081],[a*2.02,b*.299,.085],[a*.861,b*.23,.092]],.037,13));
      labels.push(slab(a*2.6,b*.96,.28,.26,.167,.041));
    }
    skin(side,white,...plates);skin(side,steel,...ribs);skin(side,chrome,...studs);skin(side,orange,...labels);
    skin(side,black,slab(a*.058,0,.09,2.22,-.04,.07));
    skin(side,e.light,...[-1,1].map(y=>slab(a*.19,y*.85,.104,.15,.118,.04)));
  }
  e.arms=[];
  for(let i=0;i<2;i++){
    const b=i?-1:1;
    const arm=grp(),lampMat=lamp(0xffbb3b);arm.position.set(-.86,.68*b,.169);left.add(arm);
    skin(arm,orange,slab(.558,0,1.2,.164),slab(1.139,.072*b,.15,.28));
    skin(arm,steel,hub(0,0,0,.186,.213,24),slab(.5,0,.78,.088,.091,.047));
    skin(arm,chrome,hub(0,0,.124,.126,.048,6));
    skin(arm,lampMat,hub(0,0,.156,.07,.018));
    skin(right,chrome,slab(.358,.707*b,.18,.17,.12,.26));
    e.arms.push({arm,lampMat,b});
  }
  // 三只导向爪。探针下同一只爪的弹簧和断口露出来。
  const front=shell(met(0x596873)),pin=inner(met(0xcfe9de)),cut=inner(met(0xd53d13),[2.5,.32,.05]);
  for(let i=0;i<3;i++){
    const x=(i-1)*.758-.93;
    skin(left,front,slab(x,0,.578,.385,.206,.07),hub(x,0,.25,.146,.055,8));
    skin(left,pin,hub(x,0,.157,.16,.019,16),slab(x-.11,0,.115,.087,.164,.047));
    if(i===e.cracked){
      e.split=skin(left,cut,slab(x+.124,.058,.139,.067,.178,.044),
        slab(x-.03,-.038,.109,.071,.178,.044));
    }else skin(left,pin,slab(x+.064,0,.26,.071,.183,.04));
  }
  // 滑动检修臂的底座始终留在左前缘
  skin(left,deep,slab(-3.02,-1.73,3.57,.38,.21,.34),slab(-2.23,-1.55,1.69,.26,.21,.18));
  skin(left,chrome,pipe(-2.36,-1.45,.238,.095,2.47),pipe(-1.61,-1.45,.238,.12,.448));
  skin(left,orange,slab(-2.66,-1.458,.77,.224,.28,.16));
  skin(left,green,slab(-2.676,-1.459,.51,.056,.379,.023));
}

export function frame(e){
  const y=e.offset;
  e.tug.position.set(-e.gap,y,0);
  e.tug.rotation.z=e.tilt;
  e.light.color.setHex(e.sealed?0x8effbf:e.contact?0xff9c2f:0xfc4526);
  e.lit.color.setRGB(e.power?3.1:1.54,e.power?1.49:.64,.26);
  e.split.visible=!e.replaced;
  for(let i=0;i<2;i++){
    const {arm,lampMat,b}=e.arms[i];
    const tight=i?e.twin:e.contact;
    const open=tight?e.strain*.19:-.48;
    arm.rotation.z=b*(open+(tight?0:Math.sin(6*e.t)*.014));
    lampMat.color.setHex(tight?e.strain>.74?0xf74522:0x7fffd9:0xffab2a);
  }
}

export function diagram(e,g){
  const green='#82ffd7',red='#ff714b',ink='#e5f0eb';
  const txt=(t,x,y,s=12,c=ink)=>{
    g.font=`900 ${s}px "Noto Sans SC",sans-serif`;
    g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y);
  };
  g.save();g.fillStyle='#0a1b26';g.fillRect(0,0,119,80);
  if(!e.contact) {
    const x=72-35*e.gap;
    g.save();g.beginPath();g.rect(1,17,115,45);g.clip();
    g.fillStyle=green;g.fillRect(75,25,4,33);g.fillStyle='#9daeb2';g.fillRect(79,19,31,45);
    g.fillStyle=ink;g.fillRect(x-34,26+e.offset*24,34,30);g.fillStyle='#ff8a36';g.fillRect(x-37,30+e.offset*24,5,21);
    g.restore();
    txt(e.on?'正在靠近':'两船距离',59,11,12);
    txt(Math.ceil(e.gap*100)+' 厘米',59,71,13,green);
  } else if(!e.sealed) {
    txt(e.twin?'两边已扣':'只扣住一边',58,11);
    for(let i=0;i<2;i++){
      const y=29+19*i, held=!i||e.twin;
      g.fillStyle=held?green:red;
      g.fillRect(22,y,held?47:34,5);g.fillRect(held?65:50,y-8,5,10);
      g.fillStyle=ink;g.fillRect(74,y-8,7,13);
      g.fillRect(79,y+1,14,4);
    }
    txt(e.twin?'还得密封':e.on?'先关火':'拉回右钩',58,69,12,e.twin?green:red);
  } else {
    const arc=(q,c,dash=false)=>{
      g.strokeStyle=c;g.lineWidth=2.4;g.setLineDash(dash?[3,3]:[]);g.beginPath();
      g.moveTo(6,14);g.quadraticCurveTo(57,108-q*79,113,19);g.stroke();g.setLineDash([]);
    };
    g.fillStyle='#762f32';g.fillRect(1,31,117,32);
    g.fillStyle=red;g.fillRect(1,31,117,1.65);
    if(e.on&&e.sealed)arc(Math.min(1,e.lift+.15),green,true);
    arc(e.lift,e.lift>=1?green:ink);
    txt(e.lift>=1?'已越过红线':'轨道最低点',57,10,12,e.lift>=1?green:ink);
    txt(e.lift>=1?'安全':e.sealed?'还差 '+Math.ceil((1-e.lift)*100)+'%':'还在下降',58,71,12,e.lift>=1?green:red);
  }
  g.restore();
}

export function drawLatch(e,p){
  if(e.G.cur||e.G.close||e.G.hud.calling||!e.live)return;
  if(e.contact&&e.twin&&e.strain<.06&&!e.selector)return;
  const h=e.G.hud;
  if(e.selector){
    for(const f of e.selector){
      if(f.done||f.dead)continue;
      const xy=e.G.scr(f.a());
      word(p,xy.x,xy.y-29,f.choice,GO,12);
    }
    return;
  }
  const q=e.G.scr(mount(.08,.04,.34));
  if(e.strain>.05){
    const y=Math.min(h.box.solid[3].t-17,q.y+48);
    word(p,q.x,y,e.strain>.6?'锁钩要脱了！':'锁钩吃力',e.strain>.6?'#ff7847':'#ffcc77');
    p.g.fillStyle='#321e19';p.g.fillRect(q.x-45,y+10,90,5);
    p.g.fillStyle=e.strain>.65?'#fa471f':'#ffab39';p.g.fillRect(q.x-45,y+10,90*e.strain,5);
  }
}

