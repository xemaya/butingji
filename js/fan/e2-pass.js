// 越岭从翼下收成整机。峰顶相对机腹的高度来自实际过峰余量，尾流里的无人机在坡前转向。
import {THREE as T,V,TAU,grp,at,sm,clamp} from '../kit.js';
import {B,Z,X,batch,skin,row} from './metal.js';

const base=V(-32,-4.8,-24);
const metal=(color,m=.34,roughness=.43)=>new T.MeshStandardMaterial({color,metalness:m,roughness});
const flat=color=>new T.MeshBasicMaterial({color});
function foil(outline,h){
  const s=new T.Shape();outline.forEach(([x,z],i)=>i?s.lineTo(x,z):s.moveTo(x,z));s.closePath();
  return new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:2});
}
function airframe(){
  const hull=grp(),o=batch(hull),pale=metal(0xc5cfd3),blue=metal(0x345677),orange=metal(0xe85b1d),
    glass=metal(0x142a37,.6,.23),trim=metal(0x6d8494,.64,.34),black=metal(0x101b28),lamp=flat(0xfffae6);
  const body=[[-3.87,.018],[-3.82,.21],[-3.67,.373],[-3.39,.505],[-3.17,.586],[-2.74,.656],
    [-2.26,.671],[1.67,.675],[2.33,.623],[3.42,.376],[4.39,.162],[4.56,.065],[4.58,.015]];
  const shell=(list,a=0,b=TAU)=>{
    const g=skin(list,a,b,42),p=g.getAttribute('position');
    for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+Math.max(0,p.getX(i)-2.1)*.19);
    g.computeVertexNormals();return g;
  };
  o.add(pale,shell(body,0,1.90),shell(body,TAU-1.9,TAU));
  o.add(blue,shell(body,1.9,TAU-1.9));
  o.add(orange,shell([[-2.24,.677],[-1.97,.678]]),shell([[1.47,.68],[1.78,.68]]));
  o.add(glass,shell([[-3.69,.373],[-3.5,.471],[-3.24,.577],[-3.07,.621]],-.91,.91));
  for(const sign of [-1,1]){
    const wing=pts=>foil(pts.map(([x,z])=>[x,z*sign]),.081).rotateX(Math.PI/2);
    o.add(pale,wing([[-1.53,.31],[-.18,5.26],[.38,5.26],[.78,.31]]).translate(0,.56,0));
    o.add(orange,wing([[-.18,5.24],[-.075,5.65],[.31,5.65],[.38,5.24]]).translate(0,.56,0));
    o.add(trim,wing([[.52,.45],[.33,4.97],[.54,4.97],[.88,.52]]).translate(0,.52,0));
    o.add(pale,wing([[3.19,.09],[4.16,2.21],[4.47,2.21],[4.32,.09]]).translate(0,1.96,0));
    o.add(orange,wing([[4.16,2.21],[4.25,2.44],[4.45,2.44],[4.47,2.21]]).translate(0,1.96,0));
    o.add(glass,B(-3.107,.32,.482*sign,.412,.196,.058,.024));
    o.add(orange,B(-2.60,-.084,.665*sign,.37,.082,.029,.012));
    for(let j=0;j<9;j++)o.add(glass,Z(-1.69+j*.349,.108,.666*sign,.078,.03,12));
    o.add(blue,B(2.13,-.048,.61*sign,.47,.684,.041,.045));
    o.add(pale,B(2.13,-.063,.642*sign,.377,.532,.026,.024));
    o.add(glass,Z(2.11,.061,.663*sign,.071,.03,14));
    const z=sign*2.18;
    o.add(trim,B(-1.08,.285,z,.73,.45,.18,.035));
    o.add(blue,skin([[-2.057,.39],[-1.71,.411],[-1.1,.401],[-.85,.325]],0,TAU,26).translate(0,-.03,z));
    o.add(orange,skin([[-1.89,.411],[-1.75,.418]],0,TAU,26).translate(0,-.03,z));
    o.add(black,X(-2.061,-.03,z,.325,.03),X(-.811,-.03,z,.29,.22));
    o.add(trim,skin([[-2.02,.402],[-2.106,.38],[-2.095,.322],[-1.993,.325]],0,TAU,26).translate(0,-.03,z),X(-2.104,-.03,z,.1,.17));
    const rotor=grp(),blades=batch(rotor);
    blades.add(trim,...row(14,a=>at(B(0,.176,0,.023,.214,.033),0,0,0,a)));
    blades.bake();rotor.position.set(-2.082,-.03,z);hull.add(rotor);rotor.name='spinner';
    o.add(lamp,X(-.932,.505,sign*2.34,.049,.083));
    o.add(flat(sign<0?0xf34b20:0x62e3cd),X(-.05,.492,sign*5.64,.054,.094));
  }
  o.add(blue,foil([[2.62,.55],[3.78,1.94],[4.35,1.94],[4.14,.39]],.083).translate(0,0,-.041));
  o.add(orange,foil([[3.14,1.18],[3.43,1.55],[4.32,1.55],[4.26,1.18]],.12).translate(0,0,-.06));
  o.add(lamp,X(4.04,2.024,0,.043,.095));
  o.bake();return hull;
}

function cliff(){
  const points=[],colors=[],index=[],nx=187,nz=94;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=(i-101)*.37,z=(j-65)*.36;
    const back=Math.max(0,-z-4);
    const dx=x-.63*Math.sin(z*.78);
    const teeth=.24*Math.cos(x*2.46+z)+.14*Math.sin(z*2.34+x)+.046*Math.sin(x*7.1+z*5.2);
    const spine=Math.max(0,1-.11*Math.abs(dx));
    const h=-Math.abs(dx)*.43-.058*Math.abs(z)+teeth*clamp(.42*Math.abs(dx))+
      back*(.051+.088*Math.cos(.52*x-.17*z))+.46*Math.sin(back*.73);
    points.push(x,h,z);
    const ice=clamp(.23+.08*h+.72*spine+.51*teeth+.083*Math.cos(1.8*z+.33*x));
    colors.push(.056+.63*ice,.114+.72*ice,.181+.79*ice);
    if(i&&j){const n=j*nx+i;index.push(n-nx-1,n-1,n,n-nx-1,n,n-nx);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.016,roughness:.77}));
}

export function buildPass(g){
  const root=grp(),ship=airframe(),rock=cliff();
  root.visible=false;root.position.copy(base);root.add(ship,rock);g.works.add(root);
  return {root,ship,rock};
}

export function winShot(g,r){
  const t=g.finishTime,k=sm(.5,5.85,t);
  return g.fit({l:g.w*.05,r:g.w*.95,t:g.h*.03,b:g.h*.84},
    base.clone().add(V(.44,-.15+.54*k,0)),5.25,2.82,V(-.61-.75*k,.16+.21*k,1));
}
export function updatePass(r){
  const g=r.G,{root,ship,rock}=r.pass;
  root.visible=g.state==='win';
  if(!root.visible)return;
  const t=g.finishTime,k=sm(.22,5.25,t);
  const gap=.32+clamp((r.s.v-r.road[3].gap)/100)*2.4;
  ship.position.set(-1.2*k,.1+.8*sm(1.9,4.92,t),0);
  ship.rotation.set(.042-.24*sm(1.86,5.12,t),-.04,-.053-.08*sm(1.7,4,t));
  for(const part of ship.children)if(part.name==='spinner')part.rotation.x=-TAU*1.43*t;
  rock.position.set((t-1.9)*4.7,-.74-gap,0);
  // 追兵拉不起来，沿着山脊转向，尾灯消失在雪线以下。
  const d=g.body.guest.drones[0];
  d.visible=t<4.55;
  d.position.copy(base).add(V(6.42-.61*t+4.3*sm(1.82,3.81,t),.58-.68*t-.45*k,1.12-.49*t));
  d.rotation.set(-.21-.81*k,-.2-2.45*sm(1.25,3.66,t),.21*k);
  d.scale.setScalar(1.03);
}
