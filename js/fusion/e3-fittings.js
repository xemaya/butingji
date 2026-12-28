// 检修件沿用本章的手势和焊痕。伸出机架的触点固定，飞轮、叶片和整列车各有自己的转轴。
import { THREE as T, V, TAU, at, cyl, mg, tube, grp, clamp } from '../kit.js';
import { chip } from './body.js';

const ion=c=>new T.MeshBasicMaterial({color:new T.Color(...c)});
const metal=(color,m=.66,r=.34)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r});
const rim=(r,d,x=0,y=0,z=0)=>at(new T.TorusGeometry(r,d,7,32),x,y,z);
const pin=(r,d,x=0,y=0,z=0,n=16)=>at(cyl(r,d,n),x,y,z,TAU/4);
const rail=(x,y,z,w,h,d,a=0)=>at(chip(w,h,d,.01),x,y,z,0,0,a);
function put(root,material,...pieces){
  const q=new T.Mesh(pieces.length===1?pieces[0]:mg(pieces),material);
  root.add(q);
  return q;
}
const sprite=body=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><linearGradient id="c" x2="0%" y2="100%"><stop stop-color="#693115"/><stop offset=".29" stop-color="#fff5bc"/><stop offset=".52" stop-color="#faac69"/><stop offset="1" stop-color="#511b0c"/></linearGradient>
<linearGradient id="s" x2="0%" y2="100%"><stop stop-color="#596571"/><stop offset=".27" stop-color="#eefeef"/><stop offset=".48" stop-color="#c5dedc"/><stop offset="1" stop-color="#536872"/></linearGradient></defs>
<g stroke="#182327" stroke-width="3" transform="rotate(-32 64 64)">${body}</g></svg>`);
const parts={
  e3core:{name:'铜芯',icon:sprite(`<rect x="9" y="48" width="110" height="32" rx="5" fill="url(#c)"/>
    <rect x="36" y="40" width="56" height="48" rx="7" fill="url(#s)"/>
    <path d="M46 42V84M53 42V84M74 42V84M81 42V84" stroke="#6b4034"/><rect x="56" y="38" width="15" height="53" rx="2" fill="url(#c)"/>`)},
  e3fuse:{name:'保险片',icon:sprite(`<rect x="6" y="52" width="116" height="24" rx="4" fill="url(#c)"/>
    <rect x="25" y="40" width="78" height="48" rx="8" fill="url(#s)"/><rect x="37" y="45" width="54" height="38" rx="6" fill="#123c44"/>
    <path d="M38 64H48L58 55L72 73L79 64H90" stroke="#feead6" stroke-width="6" fill="none"/>`)},
};
export function install(E){Object.assign(E.G.ui.parts,parts);}
export function forget(E){for(const k in parts)if(E.G.ui.parts[k]===parts[k])delete E.G.ui.parts[k];}

function fitting(f,kind,step){
  const core=kind==='e3core',o=f.moving,root=f.node;
  for(const child of o.children)child.visible=false;
  const copper=metal(0xce7335),black=metal(0x152327),steel=metal(0xb4cddd);
  put(root,black,rail(0,0,-.066,.687,.318,.082));
  put(root,steel,...[-1,1].map(i=>rail(i*.216,-.004,-.043,.125,.231,.096)));
  put(root,copper,...[-1,1].map(i=>rail(i*.215,-.007,-.003,.077,.10,.057)));
  // 抽掉坏件再从右上领新的。旧片显示真实熔痕，不能重复点旧片当作新片。
  if(core){
    put(o,copper,rail(0,0,.014,.558,.113,.111),rail(0,0,.028,.053,.234,.196));
    put(o,steel,...[-1,1].map(i=>rail(i*.082,0,.028,.109,.196,.158)));
    put(o,black,...[-1,1].flatMap(i=>[.056,.108].map(x=>rail(i*x,0,.03,.015,.207,.164))));
  }else{
    const shell=metal(0xdbd6b8,.42),link=ion([.6,.18,.09]);
    put(o,copper,rail(0,0,.031,.552,.077,.068));
    put(o,shell,rail(0,0,.046,.385,.197,.134));
    put(o,black,rail(0,0,.116,.25,.137,.027));
    put(o,link,tube([[-.114,0,.134],[-.066,.01,.134],[-.032,.033,.134],[.036,-.039,.134],[.085,0,.134],[.111,0,.134]],.011,18,5));
    f.scuff=()=>{
      shell.color.setHex(f.st?0xe2dec4:0x614639);
      if(f.st)link.color.setRGB(.34,2.4,1.2);else link.color.setRGB(1.87+.72*Math.sin(f.t*12),.2,.06);
    };
  }
  f.steps[step].want=kind;
  const putPart=f.put.bind(f),atTarget=f.a.bind(f);
  f.a=()=>f.want&&f.game.hud.grip.t!==f?f.hole():atTarget();
  f.put=pos=>{putPart(pos);o.visible=!f.want||!!pos;};
  f.put(null);
}

function ice(f){
  const root=f.node;
  const cold=ion([.62,1.13,1.56]);
  const g=put(root,cold,...Array.from({length:6},(_,i)=>{
    const l=.118+.088*Math.cos(i*3.4);
    return at(new T.ConeGeometry(.043,l,6),i*.085-.21,-.113-l*.5,.028,Math.PI);
  }));
  f.scuff=()=>{g.scale.y=1-clamp((f.st+f.p)*1.02);g.visible=g.scale.y>.025;};
}

function vane(f){
  const c=metal(0x449b92),wing=metal(0xb6b990),rimM=metal(0x725448);
  for(const o of f.moving.children)o.visible=false;
  put(f.node,c,pin(.285,.142,0,0,-.155),rim(.271,.042,0,0,-.077));
  put(f.moving,wing,...Array.from({length:7},(_,i)=>rail(.147,.022,-.018,.177,.068,.076,.31).rotateZ(i*TAU/7)),pin(.089,.097));
  put(f.moving,rimM,pin(.046,.045,0,0,.057,6));
  f.moving.rotation.z=.18;
  const finish=f.left.bind(f);
  f.left=i=>{finish(i);if(i===f.steps.length-1){f.moving.rotation.z=.01;f.game.fx.steam(f.pos,5,{vy:.24,s1:.32,a:.3});}};
  f.scuff=()=>{if(f.st)f.moving.rotation.z=.12*(1-f.p)*Math.cos(f.t*10);};
}

function soaked(f){
  const glass=new T.MeshStandardMaterial({color:0x3997bd,metalness:.5,roughness:.12,transparent:true,opacity:.69,depthWrite:false});
  const p=grp();f.node.add(p);
  const tray=metal(0x647479);
  put(f.node,tray,rail(0,-.18,.048,.81,.043,.26),...[-1,1].map(i=>rail(.386*i,-.04,.048,.044,.31,.25)));
  put(p,glass,rail(0,-.017,.075,.754,.26,.129));
  const beads=Array.from({length:9},(_,i)=>put(p,glass,new T.SphereGeometry(.019+.012*Math.sin(i*2.1),8,5)));
  f.scuff=t=>{
    p.visible=!f.st;
    p.position.y=-.12*f.p;
    p.scale.y=1-f.p*.91;
    for(const [i,b] of beads.entries())b.position.set(-.307+.073*i,-.1+.22*((i*.831+t*.7)%1),.149);
  };
}

export function dress(f,form){
  if(form==='core')fitting(f,'e3core',0);
  if(form==='fuse')fitting(f,'e3fuse',1);
  if(form==='ice')ice(f);
  if(form==='vane')vane(f);
  if(form==='soaked')soaked(f);
  if(form==='belt'){
    const p=metal(0x18242b,.14,.72);
    put(f.moving,p,tube([[.021,-.167,-.048],[.29,-.26,-.11],[.53,-.24,-.21],[.65,.01,-.24],
      [.51,.15,-.21],[.18,.17,-.074],[.03,.15,-.042]],.03,25,7));
  }
  return f;
}

export function dressTrain(E){
  const R=E.rail,dark=ion([.016,.021,.031]),silver=ion([.28,.33,.36]),blue=ion([.04,.19,.24]);
  const lights=ion([.47,.41,.36]),snow=ion([.48,.54,.63]);
  const boxes=[],doors=[],strips=[],frost=[],marks=[];
  for(let i=0;i<5;i++){
    const x=i*4.75;
    boxes.push(rail(x,.20,.684,4.50,.12,.035),rail(x,1.26,.68,4.48,.08,.026));
    strips.push(rail(x,.34,.704,4.52,.056,.036),rail(x,1.14,.71,4.52,.041,.031));
    doors.push(rail(x,.72,.722,.22,1.042,.052),rail(x,.70,.748,.021,1.015,.01));
    for(const sign of [-1,1]){
      boxes.push(rail(x+sign*2.05,.75,.697,.05,.962,.025));
      marks.push(rail(x+sign*1.89,.38,.75,.24,.056,.064));
      doors.push(pin(.175,.28,x+sign*1.66,.052,.47,12));
    }
    frost.push(rail(x,1.385,0,4.44,.096,1.26));
  }
  put(R.train,blue,...strips);
  put(R.train,silver,...boxes);
  put(R.train,dark,...doors);
  put(R.train,lights,...marks);
  put(R.train,snow,...frost);
  const nose=put(R.train,silver,at(new T.SphereGeometry(.718,15,12),0,0,0));
  nose.position.set(-2.216,.67,.018);nose.scale.set(.84,.96,.93);
  put(R.train,dark,rail(-2.73,.893,.04,.24,.491,1.032,-.2));
  put(R.train,R.head,pin(.155,.146,-2.68,.49,.45,12),rail(-2.84,.45,0,.12,.13,1.08));
  const plaster=ion([.16,.204,.25]);
  put(R.root,plaster,...Array.from({length:12},(_,i)=>rail(12.8+i*1.04,-1.18,-36.93,.071,.152,3.78)),
    rail(18.6,-1.235,-35.05,13.48,.154,.184));
  put(R.root,snow,rail(18.6,-1.20,-37,13.45,.14,3.87));
  const mast=[],lamps=[];
  for(let i=0;i<6;i++){
    const x=26+5.4*i;
    mast.push(rail(x,-2.67,-37.91,.095,3.48,.09),rail(x,-.97,-37.23,.094,.096,1.32));
    lamps.push(rail(x,-1.06,-36.66,.32,.11,.43));
  }
  put(R.root,plaster,...mast);
  put(R.root,lights,...lamps);
  for(const obj of R.root.children){
    if(obj.material===R.sign||obj.material===R.lamp)obj.visible=false;
  }
  const panel=ion([.01,.038,.057]),service=ion([.16,.73,.64]);
  put(R.root,panel,rail(18.62,-.89,-35.02,3.4,.528,.15));
  put(R.root,service,...[-1,0,1].flatMap(i=>[rail(18.62+i*.6,-.815,-34.92,.26,.047,.052,.6),
    rail(18.62+i*.6,-.964,-34.92,.26,.047,.052,-.6)]));
  put(R.root,R.lamp,...Array.from({length:7},(_,i)=>rail(13.21+i*1.78,-1.60,-35.58,1.36,.062,.09)));
}
