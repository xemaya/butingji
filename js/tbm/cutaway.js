// 探针只裁切检查窗。两个剖面分别装在液压分配器和刀梁的真实工位上。
import { THREE, TAU, cyl, grp, mg, mesh, tube, at } from '../kit.js';
import { SetOf, along, cube, face } from './iron.js';
import { rail } from './layout.js';
import { Soil } from './props.js';
const seal=(r,w)=>new THREE.TorusGeometry(r,w,7,42);
const dark=0x151819,cast=0x50595e,rim=0xa5aeac,iron=0xe0ddcc,brass=0xc99346;

function manifold(p){
  const root=grp(),body=new SetOf(p),pistons=[];
  const middle=rail(false,1.5)[0],len=5.2;
  body.add(0x252627,cube(len,1.04,.105),middle,0,-.363);
  body.add(0x4a5054,cube(len,.097,.04),middle,0,-.294);
  // 两条总管从铸件后方穿过，法兰上的紧固件始终静止。
  for(const k of [-1,1]){
    body.add(0x1b1b1a,along(.094,len),middle,.224*k,-.235);
    body.add(k>0?0xcc8b51:0xc1c8c3,along(.069,len),middle,.224*k,-.214,'s');
    body.add(cast,cube(len,.048,.15),middle,.366*k,-.201);
  }
  for(let i=0;i<4;i++){
    const x=rail(false,i)[0];
    for(const k of [-1,1]){
      for(const sign of [-1,1]){
        body.add(0x727879,along(.095,.072,8),x+.391*sign,.224*k,-.211,'s');
        body.add(0x171e1f,along(.099,.016,8),x+.4*sign,.224*k,-.211);
      }
    }
    body.add(cast,cube(.583,.534,.20),x,0,-.207);
    body.add(0x696c6a,face(.338,.162,36),x,0,-.176);
    body.add(dark,seal(.331,.017),x,0,-.112);
    body.add(rim,seal(.308,.014),x,0,-.084,'s');
    body.add(0x202323,face(.219,.032,36),x,0,-.085);
    body.add(0xaf8450,seal(.211,.017),x,0,-.052,'s');
    for(let j=0;j<8;j++){
      const a=(j+.5)*TAU/8,u=x+.266*Math.cos(a),v=.266*Math.sin(a);
      body.add(0x24292c,face(.043,.022,12),u,v,-.091);
      body.add(iron,face(.034,.029,6),u,v,-.076,'s');
    }
    // 侧面两只导向套里是往复柱塞，坏的那只并不跟着其余三只来回走。
    for(const s of [-1,1]){
      body.add(0x2e393c,along(.126,.158,12),x+.438*s,0,-.142);
      body.add(0x9a8355,along(.115,.045,10),x+.357*s,0,-.14,'s');
    }
    const move=new SetOf(p);
    move.add(0x969991,face(.178,.05,32),0,0,-.054,'s');
    move.add(0x111719,face(.14,.025,30),0,0,-.03);
    move.add(rim,seal(.153,.012),0,0,-.014,'s');
    move.add(0xc2ae81,face(.082,.032,6),0,0,-.011,'s');
    move.add(0x222626,face(.039,.022,6),0,0,.006);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      move.add(j?0x747775:0xe1a956,face(.025,.027,10),.113*Math.cos(a),.113*Math.sin(a),-.009);
    }
    const rotor=move.finish(false);rotor.position.x=x;
    const rod=new SetOf(p);
    rod.add(iron,along(.067,.88,16),0,0,-.13,'s');
    rod.add(0xe4b460,along(.097,.062,10),.341,0,-.125,'s');
    const plunger=rod.finish(false);plunger.position.x=x;
    pistons.push({rotor,plunger,x});root.add(rotor,plunger);
  }
  root.add(body.finish(false));
  return {root,pistons};
}

function ribs(p){
  const b=new SetOf(p),center=rail(true,1.5)[0];
  b.add(0x1d2123,cube(3.72,1.12,.17),center,0,-.344);
  for(const k of [-1,1]){
    b.add(0x8d7e62,cube(3.63,.065,.13),center,k*.35,-.206);
    b.add(0x574438,cube(3.61,.056,.15),center,k*.12,-.207);
    b.add(0x414c50,cube(3.61,.104,.135),center,k*.247,-.131);
    b.add(0xa5a59d,cube(3.57,.024,.069),center,k*.279,-.053,'s');
  }
  // 两排交错的工字钢肋，橙色标线始终指向相邻的刀梁。
  for(let i=-1;i<5;i++){
    const x=rail(true,i)[0],a=(i%2?1:-1)*.44;
    for(const d of [-1,1]){
      const u=x+d*.232;
      b.add(0x52585a,cube(.142,.931,.164),u,0,-.175,'p',0,0,a);
      b.add(0xa0a7a4,cube(.043,.901,.088),u-d*.063,0,-.104,'s',0,0,a);
      b.add(0x24292b,cube(.067,.834,.069),u+d*.026,0,-.103,'p',0,0,a);
      b.add(0xcd8436,cube(.022,.86,.054),u+d*.061,0,-.084,'p',0,0,a);
      b.add(0x282f30,face(.049,.064,8),u,.218*d,-.04);
      b.add(rim,face(.03,.051,6),u,.218*d,-.017,'s');
    }
    b.add(0x292e30,cube(.143,.337,.073),x,0,-.195);
    b.add(0x586067,cube(.109,.138,.080),x,.078,-.144);
    b.add(brass,face(.036,.031,6),x,.078,-.088,'s');
  }
  return b.finish(false);
}

export class Cutaway{
  constructor(p,m){
    this.root=grp();
    // 腔室的检修灯是中性光。油管上保留铝灰和铜色，钢肋的凹处仍然暗。
    const steelSkin=p.s.clone();
    steelSkin.color.setRGB(.89,.89,.89);steelSkin.metalness=.65;steelSkin.roughness=.64;
    const inside={...p,s:steelSkin};
    const {root,pistons}=manifold(inside);
    this.hydraulics=root;this.pistons=pistons;this.ribs=ribs(inside);
    const spike=mg([cyl(.037,.38,16),at(cyl(.087,.044,16),0,.197,0),at(cyl(.002,.09,9,.037),0,-.233,0)]);
    const patina=m.copper.clone();patina.color.set(0xffa850);patina.roughness=.61;patina.metalness=.78;
    this.nail=mesh(spike,patina,false);this.nail.rotation.z=-.63;
    const rope=[];
    for(let k=0;k<6;k++){
      const P=Array.from({length:26},(_,j)=>{
        const x=(j/25-.5)*1.14,w=j*.81+k*TAU/6;
        return [x,-x*.4+.038*Math.cos(w),.08+.038*Math.sin(w)];
      });
      rope.push(tube(P,.021,48,6));
    }
    const steel=m.steel.clone();steel.roughness=.53;steel.bumpScale=.07;
    this.wire=mesh(mg(rope),steel,false);
    this.soil=new Soil(inside);
    this.root.add(this.hydraulics,this.ribs,this.nail,this.wire,this.soil.root);
  }
  // inside：valves 阀组 clip 阀组里夹着夹子 beam 刀梁 soil 前方的土 knock 隔板后有人敲
  select(f){
    const k=f.inside;
    this.block=f.inner;
    this.hydraulics.visible=k==='valves'||k==='clip';this.nail.visible=k==='valves';
    this.ribs.visible=this.wire.visible=k==='beam';
    this.soil.root.visible=k==='soil'||k==='knock';
    if(this.soil.root.visible)this.soil.select(f);
    this.wire.position.set(f.pos.x,0,0);
    this.nail.position.set(f.pos.x,0,.058);
  }
  clear(){this.nail.visible=this.wire.visible=false;}
  step(t){
    if(this.soil.root.visible)this.soil.step(t);
    if(!this.hydraulics.visible)return;
    this.pistons.forEach(({rotor,plunger,x},j)=>{
      const a=t*4.4+j*1.38,broken=j===this.block;
      rotor.rotation.z=broken?.05*Math.sin(t*11):a;
      plunger.position.x=x+(broken?.006:.081)*Math.cos(a);
    });
  }
}
