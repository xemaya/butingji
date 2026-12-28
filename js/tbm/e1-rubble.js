// 从断管对面望见两位工友。不把这一幕烘成插图，敲管的手、帽灯和水面随同一节拍动。
import {THREE as T, V, cyl, box, tube, at, mesh, grp, mg} from '../kit.js';
import {S as A} from './audio.js';

const sphere=(x,y,z,a,b=a,c=a)=>new T.SphereGeometry(1,14,10).scale(a,b,c).translate(x,y,z);
const steel=(color,metalness=.15,roughness=.55)=>new T.MeshStandardMaterial({color,metalness,roughness});
const lamp=color=>new T.MeshBasicMaterial({color});
const add=(o,m,...ls)=>{const a=mesh(ls.length===1?ls[0]:mg(ls),m,false);o.add(a);return a;};
const rock=(x,y,z,r,a)=>at(new T.DodecahedronGeometry(r,0).scale(1.17,.77,.95),x,y,z,a,a*2,a*.7);
function person(root,x,z,hit){
  const o=grp();root.add(o);o.position.set(x,0,z);o.rotation.y=hit?.18:-.27;
  const skin=steel(0xb27952,0,.9),coat=steel(0xb14013),black=steel(0x202b30),tape=steel(0xe4d779,.45),hat=steel(hit?0xffbd1a:0xd5d9c7);
  add(o,coat,sphere(0,-.25,0,.47,.63,.284),sphere(0,.09,0,.41,.22,.29));
  add(o,black,sphere(0,.22,0,.24,.13,.227),box(.052,.78,.035).translate(0,-.26,.276));
  add(o,tape,...[-1,1].map(d=>tube([[d*.16,-.53,.238],[d*.2,-.16,.266],[d*.25,.08,.197],[d*.29,.186,.098]],.044,8,6)),sphere(0,-.385,0,.47,.05,.29));
  const face=grp();o.add(face);face.position.y=.526;
  add(face,skin,sphere(0,0,0,.25,.324,.254),sphere(0,-.077,.241,.045,.057,.045),sphere(.239,-.052,0,.042,.077,.044),sphere(-.239,-.052,0,.042,.077,.044));
  add(face,black,sphere(0,.024,.159,.262,.084,.109),sphere(0,-.185,.203,.067,.029,.022));
  add(face,steel(0x304e57,.65,.11),...[-1,1].map(d=>sphere(d*.11,.017,.246,.09,.053,.024)));
  add(face,hat,sphere(0,.194,-.022,.304,.233,.303),sphere(0,.139,.059,.328,.039,.39),sphere(0,.31,0,.057,.14,.272));
  add(face,black,at(cyl(.102,.112),0,.263,.276,Math.PI/2));
  const light=lamp(0xfff4c6);light.toneMapped=false;
  const haze=new T.MeshBasicMaterial({color:0xffffc1,blending:T.AdditiveBlending,transparent:true,opacity:.32,depthWrite:false});
  add(face,haze,...[.118,.162,.217].map(r=>new T.CircleGeometry(r,18).translate(0,.263,.357)));
  add(face,light,at(cyl(.076,.024),0,.263,.344,Math.PI/2));
  const arm=grp(),d=hit?-1:1;
  o.add(arm);arm.position.set(.35*d,0,0);
  add(arm,coat,tube([[0,0,0],[.21*d,-.117,.13],[.393*d,.05,.22],[.46*d,.286,.34]],.126,12,9));
  add(arm,tape,at(cyl(.13,.09),.448*d,.235,.308,.42,0,-.244*d));
  add(arm,black,sphere(.495*d,.401,.392,.128,.152,.119),sphere(.407*d,.412,.453,.054,.089,.046));
  if(hit){
    add(arm,steel(0xcc8844),at(cyl(.043,.57),-.664,.438,.425,.04,0,1.84));
    add(arm,steel(0x858f8a,.86),at(box(.134,.264,.154),-.936,.51,.45,0,0,-.27));
  }else add(arm,black,...[0,1,2,3].map(i=>at(cyl(.03,.173-i*.009,8),.41+i*.064,.552-i*.007,.4,.2,0,.2-i*.12)));
  add(o,coat,tube([[-.34*d,.03,.036],[-.482*d,-.247,.174],[-.329*d,-.4,.434]],.131));
  add(o,black,sphere(-.3*d,-.396,.449,.115,.097,.12));
  return (t,p)=>{
    face.rotation.x=-.114+.13*Math.sin(2.2*t+x);
    face.rotation.y=.14*Math.sin(2*t+x);
    arm.rotation.z=hit?-.94+.56*p:.485+.254*Math.sin(4*t);
    haze.opacity=hit?.088+.24*p:.073+.058*Math.sin(t*4);
    light.color.setScalar(hit?1+p*5:.9+.45*Math.sin(5*t));
  };
}
export class Collapse {
  constructor(G){
    const o=this.node=grp();o.position.y=37;G.works.add(o);
    this.t=0;this.strikes=0;
    const rib=steel(0x343b39,.45), earth=steel(0x4b4037), dark=steel(0x252e30);
    add(o,dark,box(23,10,.38).translate(0,0,-3.8));
    const wall=[];
    for(let i=0;i<5;i++)wall.push(new T.TorusGeometry(2.72,.165,8,40).translate(0,-.81,-2.9+i*.655));
    add(o,rib,...wall);
    for(const d of [-1,1]){
      const stones=[];
      for(let i=0;i<53;i++){
        const r=.23+.48*(.5+.5*Math.sin(7*i+d)),a=i*2.413+d;
        stones.push(rock(d*(2.05+2.95*(.5+.5*Math.sin(a))),-.83+3.71*(i%10)/10,Math.sin(a*3)*.84,r,a));
      }
      add(o,earth,...stones);add(o,dark,...[0,1,2,3].map(i=>rock(d*(1.77+i*.68),-.47+.85*Math.cos(i*2),.75,.42+i*.1,i+d)));
    }
    const pipe=steel(0x958979,.72);
    add(o,pipe,at(cyl(.132,5),-1.509,.1,.32,.025,0,-.06),...[-.27,.95].map(y=>at(cyl(.172,.12),-1.509+y*.062,y,.32)));
    add(o,steel(0xcf631e),tube([[-3,1.6,1],[-1,1.4,.2],[1,1.71,.6],[1.6,.79,.67],[1.92,.41,.9]],.039));
    add(o,dark,tube([[-3,2,.64],[-1,1.32,.4],[.37,1.45,.58],[1.25,1.25,.76],[1.8,1.04,.71]],.039));
    this.people=[person(o,-.39,-.08,true),person(o,.645,-.42,false)];
    add(o,rib,at(box(5,.202,.35),0,-.5,.68,.06,.073,.068));
    add(o,earth,...Array.from({length:24},(_,i)=>rock(-3+i*.29,-.74+.1*Math.sin(i*3.34),1.05,.21+.22*Math.cos(i*2.76)**2,i)));
    this.water=add(o,steel(0x15485d,.6,.19),box(16,.14,7).translate(0,-.78,.53));
    this.ripples=add(o,steel(0x5b929d,.28,.22),...Array.from({length:19},(_,i)=>sphere(Math.sin(i*1.6)*2,-.691,1.15+i*.104,.15+.17*Math.sin(i*5.65)**2,.019,.031)));
    this.beacon=new T.PointLight(0xff5b22,5,3.9);this.beacon.position.set(-1.18,.86,1.51);o.add(this.beacon);
  }
  frame(dt){
    const t=this.t+=dt;
    if(this.strikes<3&&t>.44+this.strikes*.48){A.rap();this.strikes++;}
    const p=Math.exp(-Math.abs(t-.44-.48*Math.min(2,Math.max(0,Math.round((t-.44)/.48))))*11);
    this.people.forEach(f=>f(t,p));this.beacon.intensity=2.1+5*p;
    this.water.position.y=this.ripples.position.y=.022*Math.sin(t*4);
    this.ripples.position.x=.195*Math.sin(t*3);
  }
  view(G){
    return G.fit({l:0,r:G.w,t:0,b:G.h*.79},V(0,37.12,0),2.28,1.31,V(.084*Math.sin(this.t*.32),.1,1));
  }
}
