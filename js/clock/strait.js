// 解缆和引航时从驾驶台望出去。机芯、甲板、海面共用相机，工具仍落在实体工位上。
import {THREE as T,V,TAU,at,box,cyl,grp,mesh,mg,tube} from '../kit.js';
import {bridgeView,surveyVessel} from './harbour.js';

const metal=(color,m=.43,r=.46)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r});
const sides=[-1,1];
const pipe=(a,b,r,n=10)=>{
  const v=V(...a),w=V(...b),g=cyl(r,v.distanceTo(w),n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),w.clone().sub(v).normalize()));
  return g.translate(...v.lerp(w,.5).toArray());
};
function part(parent,m,...faces){
  const o=mesh(faces.length===1?faces[0]:mg(faces),m,false);parent.add(o);return o;
}
function rig(mats){
  const bench=grp(),{iron,bronze,red,ivory,dark}=mats;
  const timber=metal(0x78442a,.08,.79);
  const deck=[];
  for(let i=-15;i<=15;i++)deck.push(at(box(.318,.105,3.2,.012),i*.328,-.78,.32));
  part(bench,timber,...deck);
  part(bench,bronze,at(box(8.32,.052,.065,.015),0,-.383,.255),at(box(7.44,.065,.07,.014),0,-.667,.27));
  part(bench,dark,at(box(7.8,1.63,.48,.092),0,-.92,.06),
    ...sides.map(k=>at(box(.78,.84,.6,.06),k*1.24,-.33,.22)));
  part(bench,iron,at(box(6.8,.068,.75),0,-.72,.16),at(box(1.86,.88,.08,.038),0,-.143,.544),
    ...sides.flatMap(k=>[
      at(box(1.18,.212,.75,.018),k*1.2,-.59,.44),
      at(cyl(.093,2.3),k*1.403,-.17,.54,0,0,TAU/4),
      at(cyl(.342,.068),k*.84,-.17,.54,0,0,TAU/4),
      at(cyl(.342,.068),k*1.58,-.17,.54,0,0,TAU/4)
    ]));
  const braid=[],rivets=[];
  for(const k of sides){
    const cable=Array.from({length:193},(_,i)=>{
      const a=i*TAU/16;
      return [k*(.898+i*.00339),-.17+.254*Math.cos(a),.54+.254*Math.sin(a)];
    });
    braid.push(tube(cable,.029,225,6));
    for(let j=0;j<6;j++)rivets.push(at(cyl(.037,.036,6),k*(.236+j*.084),-.484,.607,TAU/4));
  }
  part(bench,bronze,...braid,...rivets,at(new T.TorusGeometry(.304,.035,7,40),0,-.13,.62));
  part(bench,iron,at(cyl(.274,.085,36),0,-.13,.618,TAU/4),
    at(box(.79,.107,.07,.022),0,-.13,.715),
    ...sides.map(k=>at(cyl(.065,.15,8),k*.365,-.13,.738,TAU/4)));
  // 卷筒上的缆绳从两侧压进接头，亮灯和航图的标门始终同步。
  const cable=part(bench,ivory,...sides.map(k=>tube([[k*.9,.055,.59],[k*.62,.02,.67],[k*.483,-.118,.75],[k*.28,-.123,.8]],.051)));
  const light=new T.MeshBasicMaterial({color:0xffa652});
  part(bench,light,...sides.map(k=>at(box(.242,.031,.032,.007),k*.461,.184,.624)));
  const floats=grp();bench.add(floats);
  part(floats,red,at(cyl(.333,.22,32,.57),0,-.48,.30),at(cyl(.5,.25,32,.24),0,-.135,.30),at(cyl(.16,.51),0,.23,.30));
  part(floats,ivory,at(cyl(.57,.124),0,-.304,.30),at(cyl(.16,.12),0,.22,.3));
  part(floats,bronze,at(new T.TorusGeometry(.115,.026,8,26),0,.54,.30));
  return {bench,light,cable,floats};
}

function sea(root){
  const sky=bridgeView();sky.colorSpace=T.SRGBColorSpace;
  const background=part(root,new T.MeshBasicMaterial({map:sky,toneMapped:false}),at(new T.PlaneGeometry(42,19),0,4.12,-14));
  const time={value:0};
  const water=new T.ShaderMaterial({
    uniforms:{time},vertexShader:`
      varying vec3 p;uniform float time;
      void main(){
        p=position;
        p.y+=.031*sin(.79*p.x+3.1*p.z+time*1.6)+.022*cos(p.x*4.3-p.z*2.26-time*2.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;uniform float time;
      void main(){
        vec2 v=p.xz;
        float t=time;
        float roll=sin(v.y*6.3-v.x*.65+t)*.3+cos(v.y*3.42+v.x*1.7+t*1.4)*.21;
        v.x+=roll*.52;v.y+=sin(4.29*v.x+roll)*.058;
        float a=sin(v.x*3.55+v.y*21.+sin(v.y*2.-t)+t*2.)+cos(v.x*1.78-v.y*27.1+t*2.4)+sin(v.x*1.15+v.y*5.5+t);
        float crest=smoothstep(1.48,2.75,a);
        vec3 c=mix(vec3(.016,.096,.123),vec3(.091,.213,.252),a*.166+.5);
        c+=vec3(.18,.30,.32)*crest;
        c+=vec3(.91,.516,.19)*exp(-abs(v.x+2.+2.*p.y)*.87)*(crest+.097);
        float edge=abs(v.x)-2.96+roll*.63;
        float foam=exp(-edge*edge*3.7)*smoothstep(-.51,1.9,a);
        c+=vec3(.59,.76,.72)*foam;
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const surface=part(root,water,new T.PlaneGeometry(42,25,80,70).rotateX(-TAU/4).translate(0,-.24,-4.8));
  return {background,surface,time};
}
function buoy(m){
  const b=grp();
  part(b,m.dark,at(cyl(.315,.14,16,.255),0,.012,0),at(cyl(.105,.9,12),0,.47,0));
  part(b,m.red,at(cyl(.25,.32,20,.131),0,.22,0),at(cyl(.13,.09),0,.876,0));
  part(b,m.ivory,at(cyl(.136,.116),0,.383,0),at(cyl(.114,.108),0,.723,0));
  part(b,m.lamp,at(new T.SphereGeometry(.108,12,8),0,1.027,0));
  return b;
}
export class Strait{
  constructor(){
    const root=this.root=grp(),m={
      dark:metal(0x123341),iron:metal(0x96a6ad,.79),bronze:metal(0xd39656,.65),
      red:metal(0xc12e15,.22),ivory:metal(0xf4ecd4,.14),
      lamp:new T.MeshBasicMaterial({color:0xffb558,toneMapped:false})
    };
    this.mat=m;
    this.water=sea(root);
    this.rig=rig(m);root.add(this.rig.bench);
    this.buoys=sides.map(()=>{const b=buoy(m);root.add(b);return b;});
    this.boats=[];this.positions=[];
    const rocks=[];
    for(const side of sides)for(let i=0;i<21;i++){
      const x=side*(3.3+Math.abs(Math.sin(i*7.6))*.8),z=-10+i*.7;
      rocks.push(at(new T.DodecahedronGeometry(.48+.35*Math.sin(i*.65)**2),x,-.36,z,i,i*.4,i*1.55));
    }
    const stone=new T.TextureLoader().load('assets/tbm/shale.webp');
    stone.wrapS=stone.wrapT=T.RepeatWrapping;stone.repeat.set(1.8,1.6);
    const cliff=new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.04,color:0x6e797c,roughness:.92});
    part(root,cliff,...rocks);
  }
  boat(i){
    if(!this.boats[i]){
      const b=surveyVessel(i);
      this.boats[i]=b;this.root.add(b);
      const m=new T.MeshBasicMaterial({color:0xabeee5,opacity:.4,transparent:true,depthWrite:false});
      part(b,m,...sides.map(q=>tube([[q*.84,.108,-3.9],[q*1.72,.109,.8],[q*1.98,.11,4.1],[q*2.74,.11,7.62]],.087,12,5)));
    }
    return this.boats[i];
  }
  frame(G,tow){
    const s=G.sim,{gate,fleet}=s.nav,t=s.travel;
    const col=gate?.open||fleet?.ships===3?0x63ffb3:0xffaa35;
    this.mat.lamp.color.setHex(col);this.rig.light.color.setHex(col);
    const chasing=tow?.kind==='chase';
    this.rig.bench.visible=!!tow&&!chasing;
    this.rig.floats.visible=tow?.kind==='seal';
    this.rig.cable.visible=!this.rig.floats.visible;
    this.water.time.value=t;
    // 水面止于船舷外，近处绞盘和拖索在干甲板上。
    this.water.surface.position.z=tow&&!chasing?-8.65:0;
    for(const b of this.boats)b.visible=false;
    for(const [i,b] of this.buoys.entries()){
      b.visible=!chasing;
      const range=fleet?(gate?.width||.42)*1.8+.38:1.54;
      b.position.set((fleet?s.center*1.6:0)+sides[i]*range,-.211+.043*Math.sin(t*2.4+i),fleet?-.37:-2.32);
      b.rotation.z=.125*Math.cos(t*1.8+i);
    }
    if(tow){
      this.positions.length=0;
      const boat=this.boat(0);boat.visible=true;
      const away=chasing?Math.max(0,tow.gap-12):0;
      boat.scale.setScalar(chasing?.325:tow.kind==='seal'?.274:.239);
      boat.position.set(.32-s.delta*.85,-.19+.027*Math.sin(t*2.15),-3.31-Math.min(9,away*.31));
      boat.rotation.set(.043*Math.cos(t*1.24),(chasing?-.62:-1.08)+.25*s.delta,.064*Math.sin(t*2.3),'YXZ');
      return;
    }
    for(let i=0;i<3;i++){
      const b=this.boat(i),d=i-fleet.ships;
      b.visible=true;b.scale.setScalar(.125);
      const u=d===0?fleet.safe/fleet.seconds:0;
      const z=d<0?-1.55+(d+1)*1.73:1.46+d*1.64-2.3*u;
      const x=d===0?s.x:s.channel(s.travel-z*.74);
      // 接棒时跟船从原位置驶来，过门的船继续向前，不在计数改变的帧跳位。
      const old=this.positions[i]??={x,z,t};
      const blend=1-Math.exp(-Math.max(0,t-old.t)*3.65);
      old.z+=(z-old.z)*blend;
      if(d===0&&gate?.age>=1.15)old.x=x;else old.x+=(x-old.x)*blend;
      old.t=t;
      b.position.set(1.60*old.x,-.22+.034*Math.sin(t*2.4+i),old.z);
      b.rotation.set(.038*Math.cos(t*2.6+i),d===0?-.31*s.dir:.062*Math.sin(t+i),.05*Math.cos(t*1.83+i),'YXZ');
    }
  }
}
