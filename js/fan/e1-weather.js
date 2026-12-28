// 林姐看见的那支火朝上烤冰，朝下烤油管。实体火焰、受热处和烧穿判定共用目标。
import { THREE as T, V, TAU, box, cyl, at, mg, grp, tube, sm } from '../kit.js';
import { startValve, firePoint, oilPoint } from './e1-thaw.js';
const steel=(c,m=.5)=>new T.MeshStandardMaterial({color:c,roughness:.44,metalness:m});
const add=(root,m,...shapes)=>{const n=new T.Mesh(mg(shapes),m);root.add(n);return n;};
const lamp=(color,alpha)=>new T.MeshBasicMaterial({color:new T.Color(...color),depthWrite:false,
  transparent:true,opacity:alpha,blending:T.AdditiveBlending});
function taper(parent,path,tint,size,alpha){
  const spline=new T.CatmullRomCurve3(path),ring=7,steps=25;
  const geo=new T.TubeGeometry(spline,steps,size,ring,false),pos=geo.getAttribute('position');
  const p=V(),q=V();
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    spline.getPointAt(t,p);
    const r=(.49+.48*Math.sin(4.1*t+.21))*(1-.52*t);
    for(let j=0;j<=ring;j++){
      const n=i*(ring+1)+j;q.fromBufferAttribute(pos,n).sub(p).multiplyScalar(r).add(p);
      pos.setXYZ(n,q.x,q.y,q.z);
    }
  }
  const mesh=new T.Mesh(geo,lamp(tint,alpha));parent.add(mesh);return mesh;
}
export class Weather{
  constructor(r){
    this.r=r;
    const root=this.root=grp();r.G.works.add(root);root.visible=false;
    const end=this.end=(r.oilSide?oilPoint:startValve).clone(),nozzle=this.nozzle=firePoint.clone().add(V(-.014,0,.129));
    const path=[nozzle,V(4.08,.16+(r.oilSide?-.33:.40),1.67),V(3.44,r.oilSide?-.55:.974,1.60),end.clone().add(V(0,0,.12))];
    this.fire=grp();root.add(this.fire);
    this.flame=taper(this.fire,path,[3.5,.36,.034],.204,.61);
    this.core=taper(this.fire,path,[4.6,1.87,.352],.094,.67);
    this.valveLight=new T.PointLight(0xff6823,0,2.45,1.5);this.valveLight.position.copy(end).z+=.42;root.add(this.valveLight);
    const copper=this.pipe=steel(0xab6036,.74);
    const hose=[[1.58,.4,1.12],[1.76,.136,1.44],[1.83,-.55,1.58],[2.14,-.632,1.618],[2.796,-.65,1.322],[3.27,-.84,1.012]];
    add(root,copper,tube(hose,.092,24,10));
    add(root,steel(0xa6b3b7),...[-1,1].map(i=>at(cyl(.123,.069,12),2.14+.231*i,-.625,1.578,0,.02,TAU/4)));
    this.frost=new T.MeshStandardMaterial({color:0xe3f5ff,emissive:0x326083,transparent:true,opacity:.85,roughness:.39});
    const ice=[];
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.077,h=.246+.41*Math.abs(Math.sin(i*5.74));
      ice.push(at(new T.ConeGeometry(.072,h,8),x,-.17-.3*h,.085+.029*Math.cos(i),Math.PI,0,x*.35));
    }
    this.pendant=add(root,this.frost,...ice);
    const alarm=this.tubeAlarm=grp();root.add(alarm);alarm.position.copy(oilPoint);alarm.position.z+=.163;
    add(alarm,lamp([3.88,.75,.09],.84),...[-1,1].map(i=>box(.043,.266,.027,.007).translate(i*.173,0,0)));
  }
  breakRim(){
    // 整圈分成真正的多面冰片。刚脱离时向外甩，随后受气流带动滑向机尾。
    const m=steel(0xd2f5ff,.06);m.emissive.setRGB(.123,.221,.26);
    const item=this.pieces=grp();this.root.add(item);
    for(let i=0;i<28;i++){
      const a=TAU*(i+.31*Math.sin(7*i))/28;
      const k=.79+.38*Math.sin(i*2.45);
      const o=new T.Mesh(new T.IcosahedronGeometry(1,0).scale(.322*k,.083,.214*k),m);
      o.position.set(-4.37,2.076*Math.cos(a),2.076*Math.sin(a));o.rotation.x=a;
      o.userData={a,k,v:V(1.51+2.67*Math.sin(i*4.26),(.73+1.56*k)*Math.cos(a),(1.41+.73*Math.sin(4*i))*Math.sin(a))};
      item.add(o);
    }
  }
  shards(dt,t){
    const items=this.pieces;if(!items||t>2.16){if(items)items.visible=false;return;}
    for(const o of items.children){
      const {a,k,v}=o.userData;
      v.y-=1.53*dt;v.x+=(11-2.4*k-v.x)*(1-Math.exp(-dt*2.4));
      o.position.addScaledVector(v,dt);
      o.rotation.x+=dt*(3.6+2*Math.cos(a));o.rotation.z+=dt*k*2;
      o.scale.setScalar(1-sm(.71+k*.2,2.07,t));
    }
  }
  frame(g,dt){
    const r=this.r,G=r.G,s=r.s;
    this.root.visible=G.state!=='menu';
    this.pendant.visible=!!r.lip&&!r.lip.done;
    if(this.pendant.visible){
      this.pendant.position.copy(G.body.lip.position);
      this.pendant.scale.y=.23+.77*r.lip.ice;
    }
    const preview=G.scene&&!G.over||r.stage===1;
    const k=G.over?0:preview?.65:r.jet&&!r.jet.done?1-r.jet.p:0;
    this.fire.visible=k>.05;
    this.flame.material.opacity=k*(.57+.14*Math.cos(G.now*25));
    this.core.material.opacity=k*(.86+.11*Math.sin(G.now*18));
    this.valveLight.intensity=2.15*k;
    this.pipe.emissive.setRGB(r.burn*.84,r.burn*.105,0);
    this.tubeAlarm.visible=!!(r.burn>.1&&!r.repaired);
    if(this.tubeAlarm.visible)this.tubeAlarm.scale.setScalar(.93+.08*Math.sin(G.now*22));
    if(dt>0&&this.fire.visible&&Math.random()<dt*63*k){
      const i=Math.random(),p=this.nozzle.clone().lerp(this.end,i);
      p.y+=.089*Math.sin(i*10+G.now*21);p.z+=.253*Math.sin(i*Math.PI)+.076;
      G.fx.add({ty:1,x:p.x,y:p.y,z:p.z,vx:-1.29,vy:r.oilSide?-.62:.62,vz:.26,life:.22,c:[4.7,1.45,.23],a:.83,s0:.227,s1:.041});
      if(!r.oilSide&&i>.67)g.drips(G.fx,this.end,.25,2);
    }
    if(r.leaking&&!r.repaired&&dt>0&&Math.random()<dt*34){
      if(!r.patch?.st)G.fx.fire(oilPoint,2,.47);
      else G.fx.steam(oilPoint,1,{vx:.82,vy:.71,vz:.35,s1:.42,a:.43,life:.33});
    }
    if(r.opening>0&&r.crust&&dt>0&&Math.random()<dt*59*r.opening){
      const v=s.heat>.55?[1,.68,.35]:[.73,.87,1];
      G.fx.steam(V(-2.784,1.29,1.53),2,{vx:-2.44,vy:-.77+Math.random()*1.25,vz:.57,c:v,s0:.05,s1:.39,life:.76,a:.43});
    }
    if(r.cloud&&!r.cloud.done&&dt>0&&Math.random()<dt*91*(1-r.cloud.p)){
      G.fx.steam(r.cloud.pos.clone().add(V(0,(Math.random()-.5)*1.42,.03)),2,
        {vx:1.3,vy:.77,vz:.75,s0:.35,s1:1.97,life:.85,a:.71,c:[.79,.91,.98]});
    }
    if(G.scene&&!G.over&&G.sceneT>3.03)g.fly(G,0,sm(3.03,5.67,G.sceneT),1,.119);
    else if(r.dash||G.state==='win'){
      const t=(r.escape||0)+G.finishTime;
      this.shards(dt,t);
      // 碎冰朝机尾飞去，追兵分别滚向右上、右下。与发动机在画面上拉开，不横穿进气口。
      for(let i=0;i<2;i++){
        const plane=g.drones[i],d=i?1:-1;
        const u=sm(.32+.16*i,3.9+.41*i,t),side=sm(.11,1.55,t);
        const depth=Math.max(2.8,G.dist*.71);
        plane.visible=u<1;
        plane.position.copy(G.wld(G.w*(.777+.32*u),G.h*(.408+d*(.091+.118*side+.23*u)),depth));
        plane.rotation.set(-.31+d*(side*.76+u*.32),.33+.55*u,d*.45*side);
        plane.scale.setScalar(G.h*(.116+.042*side-.108*u)*depth*2*Math.tan(Math.PI/10)/G.h);
      }
      g.u.gust.value=.68*(1-sm(.25,3.9,t));
    }else{g.fly(G,0,0,1);g.u.gust.value=r.wall?.29:.07;}
  }
}
