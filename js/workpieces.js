// 工件贴着破口生长，能拔走的东西跟夹头走。沿用同一条世界坐标轨迹做裂缝和焊痕。
import { THREE as T, box,cyl,at,tube,TAU } from './kit.js';

const Q=TAU/4, each=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const slab=(w,h,d,x,y,z,a=0)=>at(box(w,h,d,.009),x,y,z,0,0,a);
const band=(r,t,z)=>at(new T.TorusGeometry(r,t,7,32),0,0,z);
const basic=c=>new T.MeshStandardMaterial({color:c,metalness:.24,roughness:.52});
const ring=(w,h,z)=>{
  const p=each(24,i=>[w*Math.cos(i*TAU/24),h*Math.sin(i*TAU/24),z]);
  return tube([...p,p[0]],.013,25,6);
};

// 外观只影响画面，不参与命中和时长。专用装配有自己的底座。
export function piece(f,{root,moving,iron,steel,gold,oxide,seal,block,axis}){
  const {art}=f;
  if(art==='stone'){
    oxide.roughness=.95;oxide.metalness=0;
    block(moving,oxide,at(new T.DodecahedronGeometry(.35,0).scale(1.3,.8,.61),0,0,-.20,.24,-.37),
      at(new T.IcosahedronGeometry(.151),-.244,-.12,-.153,.22,.81),at(new T.IcosahedronGeometry(.123),.32,.1,-.14));
    block(moving,basic(0xb5b6ab),tube([[-.28,.02,-.06],[-.1,.085,-.01],[.08,.077,-.006],[.21,.12,-.068]],.013,9),
      ...each(8,i=>at(new T.DodecahedronGeometry(.042,.0),.3*Math.cos(i*1.43),.24*Math.sin(i*1.43),-.1)));
    block(moving,basic(0x28313a),tube([[-.08,.19,-.046],[.04,.074,.004],[-.07,.007,.01],[.05,-.17,-.03]],.012,12,6));
    return true;
  }
  if(art==='glass'){
    const clear=basic(0x2c9d9e);clear.transparent=true;clear.opacity=.26;clear.depthWrite=false;
    block(root,seal,band(.369,.039,-.105));block(root,steel,band(.37,.023,-.077),
      ...each(10,i=>axis(.375*Math.cos(i*TAU/10),.375*Math.sin(i*TAU/10),-.04,.014,.039,6)));
    block(root,clear,axis(0,0,-.086,.352,.049,38));
    const veins=each(8,i=>{
      const a=TAU*i/8+.154*Math.cos(i*51),end=.24+.096*Math.cos(i*4);
      return tube([[0,0,0],[.128,.036,0],[.17,0,0],[end,.009,0]],.008,13,4).rotateZ(a);
    });
    const line=new T.MeshBasicMaterial({color:0xc6ffff,transparent:true});
    block(moving,line,...veins,...each(4,i=>tube([[.12,.03,0],[.15,.08,0],[.15,.13,0]],.005,6,4).rotateZ(i*Q)));
    block(moving,oxide,band(.04,.011,-.009));
    f.scuff=()=>{line.opacity=1-.62*(f.st+f.p)/f.steps.length;};
    return true;
  }
  if(art==='hose'){
    for(const i of [-1,1]){
      const x=i*.39;
      block(root,gold,at(cyl(.225,.44,20),x,0,-.26,0,0,Q));
      block(root,iron,...each(6,n=>at(cyl(.24,.026,20),x+i*(n*.076-.161),0,-.26,0,0,Q)));
    }
    block(moving,oxide,at(cyl(.206,.39,28),0,0,-.213,0,0,Q));
    block(moving,steel,...[-1,1].map(i=>at(cyl(.228,.069,28),.181*i,0,-.215,0,0,Q)));
    block(moving,seal,tube([[-.138,.085,-.02],[-.028,.067,0],[.034,-.015,0],[.13,-.064,-.01]],.016,14,7));
    return true;
  }
  if(art==='chain'){
    const links=each(11,i=>{
      const x=i-5;
      return at(ring(.101,.056,0),x*.161,-.035*x-.011*x*x,-.13,x%2?1.06:0,.03,-.24-.115*x);
    });
    block(root,iron,slab(.88,.15,.14,0,0,-.224,-.064));
    block(moving,steel,...links);
    block(moving,oxide,at(ring(.124,.071,0),.005,-.005,-.065,-.21,.11,-.09));
    return true;
  }
  if(art==='scrap'){
    block(root,iron,axis(0,0,-.27,.245,.135,26),band(.454,.035,-.23));
    block(root,steel,...each(6,i=>at(box(.215,.335,.056),.115,.218,-.19,.2,.28,-.3).rotateZ(i*TAU/6)));
    block(moving,oxide,...[-1,1].map(i=>slab(.379,.265,.04,i*.178,-.01,-.062,-.21*i)));
    block(moving,gold,...each(7,i=>slab(.022,.245,.02,.093*(i-3),0,-.035,-.25)));
    block(moving,seal,...[-1,1].map(i=>axis(i*.29,-.065,-.013,.026,.016,12)));
    return true;
  }
  if(art==='light'){
    block(root,iron,axis(0,0,-.2,.245,.24,28),band(.246,.034,-.101));
    block(moving,oxide,axis(0,0,-.067,.22,.108,32));
    block(moving,steel,band(.22,.012,-.019),...[-1,0,1].map(i=>slab(.012,.39,.02,i*.1,0,-.009)));
    const lens=new T.MeshBasicMaterial({color:0xfff5b9,transparent:true,opacity:.25});
    block(moving,lens,axis(0,0,-.009,.194,.015,24));
    f.scuff=t=>{lens.opacity=.1+.28*Math.max(0,Math.sin(t*10))**5;};
    return true;
  }
  if(art==='coupler'){
    block(root,iron,slab(.57,.29,.121,0,0,-.16));
    const white=basic(0xe4dfd4);
    for(const [i,c] of [0xff5c3e,0x168a92,0xe6bd44].entries()){
      for(const side of [-1,1]){
        const x=side*.56,y=(i-1)*.074;
        block(root,basic(c),tube([[x,y*.35,-.27],[x*.68,y+.044*side,-.084],[x*.27,y,-.063]],.026,12,8));
        block(root,gold,tube([[x*.27,y,-.059],[x*.12,y+.02*side,-.052]],.017,5,7));
      }
    }
    block(moving,white,slab(.223,.209,.064,0,0,-.056));
    block(moving,oxide,slab(.095,.234,.047,0,0,-.02));
    return true;
  }
  return false;
}

