// 独立于盾构机的舱门和废钢筋。所有位置随门框走，避开绕左铰链转出的门扇。
import {L} from './layout.js';
import {THREE as T,grp,V,at,box,cyl,tube,mesh,mg,sm,clamp} from '../kit.js';

const steel=(color,metalness=.25)=>new T.MeshStandardMaterial({color,metalness,roughness:.54});
const base=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
const orb=(x,y,z,rx,ry,rz)=>new T.SphereGeometry(1,18,12).scale(rx,ry,rz).translate(x,y,z);
const beam=(x,y,z,r,d)=>at(cyl(r,d,18),x,y,z,Math.PI/2);
function add(parent,m,...pieces){
  const q=mesh(pieces.length>1?mg(pieces):pieces[0],m,false);parent.add(q);return q;
}
export function person(first){
  // 两人身高、工装、头灯色温都不同。第一人伸手接应，左边的人还在扶着舱壁。
  const body=grp(),head=grp(),arm=grp(),suit=steel(first?0xc94916:0x1f7285,.06),belt=steel(0x10262c),
    silver=steel(0xb9d3c8),ivory=steel(first?0xf5b824:0xe6e6d1,.09),glove=steel(0x2c3835);
  body.add(head,arm);head.position.y=.268;arm.position.set(first?.218:-.219,-.036,-.017);
  const band=base(first?0xffd166:0xbcf2db);
  add(body,suit,at(box(.464,.523,.295,.106),0,-.204,-.036),
    orb(first?-.217:.217,-.115,-.014,.105,.199,.12));
  add(body,belt,at(box(.455,.4,.294,.06),0,-.513,-.075),at(cyl(.164,.113),0,.058,0),
    ...[-1,1].map(d=>at(box(.067,.409,.067,.017),d*.137,-.13,.099,0,0,-.13*d)));
  add(body,band,at(box(.4,.05,.015,.008),0,-.272,.126),
    ...[-1,1].map(d=>at(box(.039,.153,.016,.007),d*.143,-.059,.141,0,0,-.13*d)));
  add(body,silver,at(box(.082,.072,.029,.013),.117,-.218,.141),at(box(.023,.314,.012,.005),0,-.113,.118));
  add(body,glove,tube([[-.105,.126,.14],[-.17,.044,.213],[-.21,-.146,.177],[-.176,-.249,.168]],.022,12,7));
  // 防尘半面罩、护目镜和安全帽
  add(head,belt,orb(0,-.012,-.018,.165,.207,.177),at(box(.322,.113,.103,.045),0,.008,.113),
    ...[-1,1].map(d=>orb(d*.151,-.038,-.014,.04,.087,.072)));
  add(head,steel(first?0x9e5638:0xbb7458,.05),orb(0,.003,.061,.149,.153,.102));
  add(head,steel(0x325764,.42),...[-1,1].map(d=>at(box(.126,.072,.046,.019),.072*d,.008,.16,0,d*.18,-.05*d)));
  add(head,silver,...[-1,1].map(d=>at(box(.082,.012,.012,.006),.07*d,.026,.183,0,.17*d,.06*d)));
  add(head,glove,orb(0,-.097,.139,.113,.099,.072),beam(.076,-.117,.191,.046,.037),beam(-.076,-.117,.191,.046,.037));
  add(head,ivory,orb(0,.087,-.012,.185,.145,.19),orb(0,.077,.041,.204,.03,.203),at(box(.066,.062,.276,.03),0,.202,-.016));
  add(head,belt,at(cyl(.182,.042,24,.172),0,.133,-.009),beam(0,.139,.174,.079,.087));
  add(head,silver,beam(0,.139,.22,.061,.025),beam(-.076,-.117,.214,.03,.018),beam(.076,-.117,.214,.03,.018));
  const bulb=add(head,base(0x172725),beam(0,.139,.242,.047,.016));
  const glow=add(head,base(first?0xffd182:0xb7faff,{blending:T.AdditiveBlending,depthWrite:false,transparent:true}),
    ...[.07,.092,.127,.18,.24].map(r=>orb(0,.139,.257,r,r,.012)));
  const light=new T.PointLight(first?0xffbe7b:0x8defff,0,2.4);light.position.set(0,.135,.52);head.add(light);
  add(arm,suit,orb(0,-.111,0,.096,.193,.103),tube([[0,-.202,.019],[0,-.28,.079],[.014,-.29,.245]],.083,10,9));
  add(arm,band,beam(0,-.285,.167,.09,.049));
  add(arm,glove,orb(.013,-.263,.278,.083,.087,.08),
    ...[-1.5,-.5,.5,1.5].map(n=>orb(.013+.036*n,-.184+.006*n*n,.291,.021,.072,.029)),
    orb(-.062,-.236,.291,.033,.057,.033));
  return {body,head,arm,suit,belt,bulb,glow,light,update(t){
    const age=t-(first?1.04:2.35),lit=sm(0,.085,age),rise=sm(-.35,.83,age);
    body.position.set((first?1:-1)*(.262+.074*rise),-.14+rise*.23+.014*Math.sin(t*4)+(first?.03:-.109),.346+.28*rise);
    body.rotation.z=(first?.07:-.14)*(1-.75*rise);
    head.rotation.x=.43*(1-rise)-.064*Math.sin(t*3.8);
    head.rotation.y=(first?-.22:.27)*Math.sin(t*1.95)-.09;
    arm.rotation.x=-(first?1.18:1.45)*sm(.2,1.08,age);
    arm.rotation.z=(first?.42:-.47)*rise;
    bulb.material.color.setHex(lit>0?0xfffbe1:0x172725);
    glow.material.opacity=.17*lit;glow.visible=lit>0;
    light.intensity=lit*(.58+.5*Math.exp(-Math.max(0,age)*4));
  }};
}

export class Shelter{
  constructor(game){
    this.G=game;
    this.root=grp();this.root.matrixAutoUpdate=false;game.works.add(this.root);
    this.people=[person(true),person(false)];
    // 迈过被水淹住的门槛，双脚的高差对应踩在不同高度的台阶。
    for(const [j,p] of this.people.entries())for(const d of [-1,1]){
      const x=.11*d,y=-.92+j*.08,z=(d===1?.058:-.057)-.058;
      add(p.body,p.belt,at(cyl(.084,.44,12,.1),x,y+.16,z,-.13*d),
        at(box(.177,.121,.27,.043),x,y-.049,z+.033));
      add(p.body,p.suit,at(cyl(.086,.046,14),x,y+.105,z));
    }
    this.inside=grp(...this.people.map(p=>p.body));
    this.root.add(this.inside);
    // 老舱的背板退在灯后，打开时才显露。观察口两道敲击痕呼应两位工友。
    add(this.inside,steel(0x0b2028),at(box(1.44,1.98,.05),0,0,.359));
    this.window=[-.117,.117].map(x=>add(this.root,base(0xffb543),at(box(.19,.11,.009),x,.393,.622)));
    const wet=this.wet=base(0x37777c,{transparent:true,opacity:.58,depthWrite:false});
    this.water=grp();this.root.add(this.water);
    add(this.water,wet,at(box(1.6,1.15,.53,.035),0,-.584,.791));
    this.froth=add(this.water,base(0x89e5dd,{transparent:true,opacity:.72}),
      ...Array.from({length:16},(_,i)=>orb(-.76+i*.1,-.032-.018*Math.sin(i*5),1.063,.027+.03*(i%3),.016,.019)));
    // 敲击点是固定在隔板上的金属传音盘，敲下去只有膜片振动，圆心始终固定。
    this.receiver=grp();game.works.add(this.receiver);this.receiver.position.set(...L.Rap);
    add(this.receiver,steel(0x182529),at(box(.62,.47,.12),0,0,-.153),beam(0,0,-.08,.238,.061));
    add(this.receiver,steel(0xde9e42),at(new T.TorusGeometry(.19,.026,8,28),0,0,-.015),
      ...[-1,1].flatMap(i=>[-1,1].map(j=>beam(.242*i,.168*j,-.08,.034,.064))));
    this.disc=add(this.receiver,steel(0x879796,.69),beam(0,0,-.012,.168,.041),beam(0,0,.014,.105,.024));
    // 内压顶起观察口周围的钢板，弧形高光贴着受力面。
    this.bow=grp();this.root.add(this.bow);
    add(this.bow,steel(0xa03e26),orb(0,.39,.552,.47,.217,.125));
    add(this.bow,steel(0x111e29),at(box(.49,.127,.034),0,.393,.677));
    add(this.bow,base(0xff913e),...[-1,1].map(i=>at(box(.184,.081,.024),i*.112,.393,.697)));
    const rift=[[.674,.846,.636],[.54,.724,.65],[.594,.511,.644],[.443,.36,.643],[.5,.255,.671],[.486,.1,.67]];
    this.crack=add(this.root,base(0xff7041),tube(rift,.021,20,7),tube([rift[2],[.72,.47,.657],[.773,.371,.645]],.014,9,6));
    this.cage=grp();game.works.add(this.cage);this.cage.position.set(2.86,.055,2.04);
    const rods=[];
    for(let i=0;i<5;i++){
      const x=(i-2)*.165;
      rods.push(tube([[x-.22,-1.4,-.29],[x-.1,-.74,-.08],[x,.05,0],[x+.22,1.07,-.086],[x+.07,1.35,-.34]],.046,16,7));
    }
    add(this.cage,steel(0x985537,.5),...rods);
    add(this.cage,steel(0xd59450),...[-.8,-.46,.38,.75].map(y=>at(cyl(.039,.95,10),.18*y,y,.035,0,0,Math.PI/2-.06)));
    this.debris=grp();game.works.add(this.debris);
    const soil=steel(0x946a41,0);
    for(let i=0;i<20;i++)add(this.debris,soil,new T.DodecahedronGeometry(.07+(i%5)*.021));
  }
  frame(law,t){
    const pr=this.G.body.props,{s}=law;
    pr.bay.updateWorldMatrix(true,false);this.root.matrix.copy(pr.bay.matrixWorld);this.root.matrixWorldNeedsUpdate=true;this.root.visible=pr.bay.visible;
    const out=s.safe?this.G.now-law.openedAt:0;
    this.inside.visible=out>.68;
    if(this.inside.visible)for(const p of this.people)p.update(out);
    this.crack.visible=s.cracks>0&&!s.safe;this.crack.scale.y=clamp(.72+.28*s.strain);
    this.window.forEach((o,i)=>{o.visible=!s.safe;o.material.color.setHex((law.echoN===2?1:0)===i&&law.pulse>.24?0xffe3a4:0x28595c);});
    const height=law.drain?.done||s.safe?1:law.drain?.p||0;
    this.wet.opacity=law.atDoor?.32:.58;
    this.bow.visible=s.ram>.07;
    this.bow.position.z=-.081+.071*s.ram+.03*s.strain;
    const pulse=law.rap?.hit>0||law.echo||law.echoT!=null;
    this.disc.position.z=pulse?.013*Math.sin(t*67):0;
    this.disc.material.emissive.setRGB(law.rap?.21:0,pulse?.24*law.pulse:0,0);
    this.water.position.y=-.36-height*.66+.016*Math.sin(t*5);this.water.visible=out<.9;
    this.froth.position.x=.048*Math.sin(5*t);
    this.cage.visible=!!law.bars&&!law.bars.done;
    if(this.cage.visible){this.cage.rotation.z=.055*(1-Math.cos(t*7));this.cage.position.z=2.04+.31*(law.bars.q||0);}
    this.debris.visible=law.fall!=null&&law.t-law.fall<2.7;
    if(this.debris.visible)this.debris.children.forEach((o,i)=>{
      const d=clamp((law.t-law.fall)*.75-i*.042);
      o.position.set(1.51-Math.sin(4*i+d),2.56-5.4*d*d,2.12+.24*Math.sin(i));o.rotation.set(i,7*d,5*d);
    });
  }
}
