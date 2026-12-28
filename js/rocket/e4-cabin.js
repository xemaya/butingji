// 接口监视舱，检修臂从左侧导轨伸出，窗后能看见两只锁钩和对面的灯。
// 切换到对外取景时，近侧留下推力控制盒，机组能一边看轨道一边操作。
import {THREE as T, grp, mesh, box, cyl, mg, at, tube, cvTex, V, TAU} from '../kit.js';
const mat=(color,m=.46)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.46});
const led=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const panel=(x,y,z,w,h,d)=>at(box(w,h,d,.024),x,y,z);
const cap=(x,y,z,r)=>at(cyl(r,.052,8),x,y,z,TAU/4);
const add=(o,m,...geo)=>o.add(mesh(geo.length===1?geo[0]:mg(geo),m,false));

function stencil(owner,str,x,y,z,w,color='#b5cbd4'){
  const c=document.createElement('canvas');c.width=512;c.height=96;
  const g=c.getContext('2d');
  g.fillStyle=color;g.font='bold 66px monospace';g.textAlign='center';g.fillText(str,256,74,482);
  const m=new T.MeshBasicMaterial({transparent:true,map:cvTex(c,1,true),depthWrite:false});
  owner.add(mesh(at(new T.PlaneGeometry(w,w*.19),x,y,z),m,false));
}

export function cabin(e){
  const cabin=grp();e.bay.add(cabin);
  const ink=mat(0x0d171e),navy=mat(0x283a46),steel=mat(0x708996),pale=mat(0xc0c9c6),copper=mat(0x975128),
    mint=led(0x6dd6d4),amber=led(0xeabb58),black=mat(0x060f1a);
  const ob=[],ins=[],edges=[],bolts=[],guides=[],dashes=[],rails=[];
  // 深处的风琴护套，伸缩行程直接由船间距离控制。缝中不透星空。
  const boot=e.boot=grp();e.bay.add(boot);boot.position.set(-.007,0,-.26);
  add(boot,black,panel(0,0,-.12,1.3,1.89,.24));
  add(boot,navy,...Array.from({length:14},(_,i)=>panel(-.589+.09*i,0,.028,.056,1.95,.119)));
  for(const d of [-1,1]){
    ob.push(panel(0,d*3.64,-1.22,18,3,.86),panel(d*7.37,0,-2.2,3.38,5.16,1.17),
      panel(d*5.8,0,.19,.985,3.89,1.21));
    ins.push(panel(d*5.27,0,.605,.44,3.49,.57),panel(0,d*1.94,.064,11.6,.74,.71));
    edges.push(panel(d*4.98,0,.73,.118,3.41,.39),panel(0,d*1.57,.25,10.5,.161,.47));
    guides.push(panel(d*4.82,0,.745,.051,2.63,.102),panel(0,d*1.506,.25,8.84,.033,.24));
    for(const x of [-5,5]){
      ins.push(at(box(1.57,.684,.731),x,d*1.56,.65,0,0,-Math.sign(x)*d*.79));
      edges.push(at(box(1.25,.096,.148),x*.935,d*1.377,.92,0,0,-Math.sign(x)*d*.79));
    }
    for(let i=0;i<23;i++){
      const x=(i-11)*.414;
      bolts.push(cap(x,d*1.575,.49,.033));
      for(let j=0;j<6;j++)dashes.push(panel(x+j*.06,d*1.673,.43,.028,j===0?.099:.046,.024));
    }
    for(let i=0;i<9;i++){
      const x=(i-4)*1.076;
      ins.push(panel(x,d*2.06,.474,1.03,.56,.165));rails.push(panel(x,d*2.07,.55,.741,.30,.099));
      for(let j=0;j<8;j++)guides.push(panel(x+(j-3.5)*.081,d*2.035,.61,.041,.079,.037));
    }
    for(let j=-2;j<=2;j++){
      bolts.push(cap(d*5.244,j*.48,.906,.062));
      dashes.push(panel(d*4.997,.063+.44*j,.96,.08,.11,.04));
    }
    // 暗色结构梁藏在视窗后，盖住原本穿帮的机体外沿。
    ob.push(panel(0,d*2.06,-1.54,12.6,1.35,.62));
    for(const i of [0,1]){
      add(cabin,i?steel:copper,tube([[d*4.87,.97+i*.15,.28],[d*4.32,1.11+i*.11,.16],
        [d*3.66,1.17+i*.11,.17],[d*3.33,.77+i*.11,.17],[d*2.42,.67+i*.12,.09]],.05,17,8));
    }
    stencil(cabin,d===1?'PORT 02':'CARGO 06',d*3.94,-.722,.19,1.12);
  }
  add(cabin,ink,...ob);add(cabin,navy,...ins);add(cabin,steel,...edges);
  add(cabin,pale,...bolts);add(cabin,mint,...guides);add(cabin,amber,...dashes);add(cabin,black,...rails);
  for(let j=0;j<2;j++){
    const d=j?1:-1,o=j?cabin:e.tug;
    for(const t of [-1,1]){
      const cuts=[],grille=[];
      for(let i=-4;i<=4;i++){
        cuts.push(at(box(.032,.081,.026),d*1.59+i*.061,t*1.08,.19,0,0,-.32));
        grille.push(panel(d*1.33+i*.087,t*.665,.021,.037,.27,.025));
      }
      add(o,ink,...cuts,...grille);
      add(o,steel,panel(d*1.6,t*.87,.033,.6,.046,.023));
    }
    add(o,navy,panel(d*2.24,.04,.09,.29,.55,.075));
    add(o,amber,...[-1,0,1].map(k=>panel(d*2.24,k*.132+.04,.15,.14,.061,.051)));
  }
}
export function boxArm(e){
  const b=e.boxArm=grp();
  e.outside.root.add(b);
  const dark=mat(0x1a2c38),metal=mat(0xa6b8bd),orange=mat(0xe2752d);
  add(b,dark,panel(-7.64,0,.824,4.92,9,.54),panel(-4.97,0,.86,.26,7.8,.48),
    panel(-4.116,-.04,.93,1.83,1.65,.64),panel(-4.66,-.24,1.23,.63,1.187,.18));
  add(b,metal,panel(-4.93,0,1.087,.097,7.8,.062),
    panel(-4.144,.82,1.14,1.87,.157,.24),panel(-4.144,-.9,1.14,1.87,.157,.24));
  add(b,orange,panel(-3.186,-.04,.93,.113,1.67,.711),panel(-4.961,-1.46,1.112,.134,.18,.13));
  add(b,dark,...[-1,1].flatMap(d=>[-1,1].map(t=>cap(-4.144+d*.779,-.04+t*.861,1.274,.058))));
  add(b,led(0x5da8b6),...Array.from({length:6},(_,k)=>panel(-4.715,.18-k*.12,1.35,.16,.033,.035)));
  stencil(b,'THRUST',-3.99,.563,1.294,.917);
  e.trimLamp=led(0xe6792b);
  add(b,e.trimLamp,panel(-3.99,-.643,1.29,.88,.081,.074));
  b.visible=false;
}
export const trimPos=()=>V(-3.96,60-.029,1.536);

