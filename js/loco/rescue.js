// 专线沿途的实物。车站和信号由行车判定驱动，停车时车轮、道床和人群各有自己的运动。
import { THREE as T,V,TAU,at,box,cyl,mg,grp,mesh,clamp,sm,tube,cvTex } from '../kit.js';
import { L } from './layout.js';

const R=(x,y,z,a,b,c,rz=0)=>at(new T.BoxGeometry(a,b,c),x,y,z,0,0,rz);
const cap=(x,y,z,r,d,n=24)=>at(cyl(r,d,n),x,y,z,TAU/4);
const rim=(x,y,z,r,d)=>at(new T.TorusGeometry(r,d,7,32),x,y,z);
const lamp=hex=>new T.MeshBasicMaterial({color:hex,toneMapped:false});
function add(g,m,...pieces){
  const o=mesh(mg(pieces),m,false);g.add(o);pieces.forEach(q=>q.dispose());return o;
}
const mark=(g,m,pos,...pieces)=>{
  const o=add(g,m.clone(),...pieces);o.position.set(...pos);return o;
};
function sign(str,w=.81,h=.34){
  const c=document.createElement('canvas');c.width=384;c.height=128;
  const v=c.getContext('2d');v.fillStyle='#112221';v.fillRect(0,0,384,128);
  v.strokeStyle='#bca36a';v.lineWidth=5;v.strokeRect(5,5,374,118);
  v.textBaseline='middle';v.textAlign='center';v.fillStyle='#ffe7a7';
  v.font='800 83px "PingFang SC", sans-serif';v.fillText(str,192,65,338);
  return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:cvTex(c),toneMapped:false}),false);
}

// 阀里的物证是一块用扁钢铆住的假封牌，外圈带四个固定孔，正面压着渡鸦标记。
export function seal(P){
  const g=grp();
  const badge=mark(g,P.vermilion,[0,0,0],cap(0,0,0,.268,.087,8));
  badge.material.color.setHex(0x812817);
  const holes=[];
  for(let j=0;j<4;j++){
    const a=(j+.5)*TAU/4;
    holes.push(cap(Math.cos(a)*.215,Math.sin(a)*.215,.047,.022,.031,7));
  }
  add(g,P.brass,rim(0,0,.042,.242,.017),cap(0,0,.049,.191,.022,32),...holes);
  const block=new T.Shape(),points=[[-.153,.112],[-.061,.095],[-.012,.052],[.056,.117],[.131,.107],[.173,.077],[.11,.066],[.08,-.026],[.114,-.085],[.023,-.056],[-.087,-.157],[-.065,-.076],[-.135,-.091],[-.061,-.009],[-.132,.046],[-.074,.055]];
  points.forEach(([x,y],i)=>block[i?'lineTo':'moveTo'](x,y));block.closePath();
  const bird=new T.ExtrudeGeometry(block,{depth:.009,bevelEnabled:false});bird.translate(0,0,.061);
  add(g,P.dark,bird);
  add(g,lamp(0xff7d29),cap(.092,.091,.072,.009,.007,8));
  return g;
}

function equipment(b,P,g){
  const w=grp(),d=grp();g.add(w,d);
  const [x,y,z]=L.Bell;
  add(w,P.bronze,cap(x,y,z-.078,.217,.158),R(x,y+.302,z-.12,.172,.538,.112),
    tube([[x,y+.413,z-.105],[x-.12,y+.60,z-.105],[x-.21,y+.725,z-.105]],.064,10,7));
  add(w,P.brass,rim(x,y,z,.188,.031),R(x-.21,y+.711,z-.104,.282,.099,.132));
  add(w,P.dark,cap(x,y,z-.012,.154,.102));
  b.Bell=mark(w,P.brass,L.Bell,cap(0,0,.071,.131,.091,6),R(0,0,.151,.14,.037,.086));
  const [X,Y,Z]=L.Brake;
  add(d,P.iron,cap(X,Y,Z-.16,.268,.324),R(X+.366,Y-.085,Z-.22,.59,.32,.22),
    tube([[X+.23,Y,Z-.183],[X+.62,Y,Z-.191],[X+.733,Y+.115,Z-.29]],.065,9,7));
  add(d,P.bronze,rim(X,Y,Z,.249,.037));
  b.Brake=mark(d,P.brass,L.Brake,cap(0,0,.006,.204,.046));
  const face=add(d,lamp(0xc8ceae),cap(X,Y,Z+.051,.179,.024));
  const ticks=[];
  for(let i=-4;i<=4;i++){
    const a=i*.468;
    ticks.push(R(X+.137*Math.sin(a),Y+.137*Math.cos(a),Z+.071,.011,.031,.012,-a));
  }
  add(d,P.dark,...ticks,cap(X,Y,Z+.078,.029,.015));
  b.dial=mark(d,P.vermilion,[X,Y,Z+.105],R(0,.071,0,.012,.151,.01));
  const [ax,ay,az]=L.Hitch;
  add(d,P.steel,R(ax,ay,az-.163,.462,.351,.164),cap(ax,ay,az-.081,.152,.116));
  add(d,P.dark,rim(ax,ay,az,.156,.036));
  b.Hitch=mark(d,P.brass,L.Hitch,cap(0,0,.027,.154,.117,6),R(0,.04,.09,.074,.296,.076));
  return s=>{
    w.visible=s.ep===1;d.visible=s.ep===3;if(!d.visible)return;
    b.dial.rotation.z=1.87-3.74*s.route.air;
    face.material.color.setHex(s.route.air>=.7?0x9afabc:0xffc39c);
  };
}

function signal(P,g){
  const root=grp();g.add(root);
  const stripe=[];
  for(let i=0;i<8;i++)stripe.push(R(0,-1.76+i*.373,0,.197,.205,.151));
  add(root,P.dull,R(0,-.56,0,.181,3.187,.137),R(0,-1.97,0,.587,.27,.391),R(0,.771,0,.831,1.705,.31));
  add(root,P.steam,...stripe,rim(0,1.12,.204,.31,.04),rim(0,.40,.204,.31,.04));
  const red=add(root,lamp(0xf23523),cap(0,1.12,.22,.255,.125));
  const green=add(root,lamp(0x264236),cap(0,.40,.22,.255,.125));
  const arm=grp();root.add(arm);arm.position.set(0,-.168,.20);
  add(arm,P.vermilion,R(.73,0,0,1.66,.177,.087));
  add(arm,P.brass,R(.97,0,.06,.227,.184,.06),R(1.356,0,.06,.227,.184,.06),cap(0,0,.068,.14,.072));
  // 手灯在工人手里，不依赖文字或颜色也能看见挥臂。
  const worker=grp();root.add(worker);worker.position.set(.93,-1.083,.16);
  add(worker,P.dark,R(-.109,-.654,.0,.115,.534,.121,-.09),R(.124,-.655,0,.117,.534,.121,.127),R(.194,-.165,0,.103,.449,.11,.155));
  add(worker,P.enamel,R(0,-.172,0,.37,.571,.193));
  add(worker,P.brass,R(0,.328,0,.42,.086,.309),cap(0,.354,0,.145,.214,12),R(0,-.263,.107,.365,.071,.071));
  add(worker,P.bronze,cap(0,.168,.042,.141,.169,12));
  const hand=grp();worker.add(hand);hand.position.set(-.119,.012,.084);
  add(hand,P.iron,R(-.12,.172,0,.126,.427,.139,.541),R(-.253,.50,0,.224,.373,.154));
  const glow=add(hand,lamp(0xeec96a),cap(-.25,.496,.113,.129,.071));
  return (s,x,t,dt)=>{
    const d=s.route,all=s.ep===1&&d.signals===3;
    root.visible=s.ep===1&&(d.job==='signal'||all);
    if(!root.visible)return;
    root.position.x=x+.45*(1-sm(.0,.58,d.distance));
    red.material.color.setHex(all?0x481d18:0xff2c18);
    green.material.color.setHex(all?0x66ff91:0x182e24);
    const lit=d.phase==='lit';
    hand.rotation.z=lit?.41*Math.sin(8.56*t)+.501:all?.59:-1.881;
    glow.material.color.setHex(lit?0x89ff8a:all?0x53dd9f:0x4a3822);
    arm.rotation.z+=((all?1.256:0)-arm.rotation.z)*(1-Math.exp(-5*dt));
  };
}

function bend(P,g){
  const root=grp();g.add(root);
  const panels=[];
  const walls=[];
  for(let j=0;j<14;j++){
    const a=j*1.93;
    walls.push(R(11-a,-1.647,-1.96,.14,1.13,.164));
  }
  add(root,P.steel,...walls,R(0,-1.284,-1.96,32,.117,.136));
  for(let i=0;i<10;i++){
    const badge=grp();root.add(badge);
    add(badge,P.dull,R(0,-1.227,0,.095,1.762,.117),R(0,.13,.0,1.08,1.197,.124));
    add(badge,lamp(0xf7b83e),R(.026,.344,.079,.676,.143,.053,-.64),R(.026,-.083,.079,.676,.143,.053,.64));
    panels.push(badge);
  }
  return (s,x)=>{
    const d=s.route;root.visible=d.job==='bend';if(!root.visible)return;
    for(let j=0;j<panels.length;j++){
      const p=panels[j],q=j*3.115-d.distance*3.61;
      p.position.set(x+q,-.016,-.27-Math.min(4,Math.abs(q)*.61));
      p.rotation.y=-d.dir*.203;p.scale.x=d.dir;
      p.visible=q>-11.3&&q<13.72;
    }
  };
}

function platform(P,g){
  const station=grp();g.add(station);
  const columns=[],boards=[],lights=[];
  for(let j=-5;j<=1;j++){
    columns.push(R(j*2.97,-.125,-.92,.134,3.698,.136));
    boards.push(R(j*2.97+.65,1.25,-.926,1.628,.125,.146,.53));
    lights.push(R(j*2.97+.43,1.382,-.69,1.241,.047,.18));
  }
  add(station,P.iron,...columns,R(-5.61,1.789,-1.234,20.23,.148,2.71),R(-5.51,-1.86,0,20.45,.389,2.673));
  add(station,P.vermilion,...boards,R(-5.61,1.755,.079,20.29,.249,.18));
  add(station,lamp(0xf0c774),...lights,R(-5.39,-1.662,1.26,20.45,.067,.108));
  const plaque=sign('撤离站',2.32,.746);plaque.position.set(1.226,.795,.232);station.add(plaque);
  const riders=[];
  for(let i=0;i<3;i++){
    const person=grp();station.add(person);
    const shade=[P.enamel,P.vermilion,P.steam][i];
    const leg=grp();person.add(leg);
    add(leg,P.dull,R(.103,.304,0,.126,.634,.198,.096),R(-.103,.304,0,.127,.634,.199,-.086),
      R(-.151,.044,.011,.228,.102,.209),R(.082,.044,.011,.207,.102,.182));
    const round=(x,y,z,a,b,c)=>new T.SphereGeometry(1,10,7).scale(a,b,c).translate(x,y,z);
    add(person,shade,round(0,.867,0,.229,.372,.171),R(.152,.811,.092,.115,.441,.132,.365),
      R(-.177,.809,.047,.116,.424,.119,-.171),R(.014,.624,0,.462,.148,.263));
    add(person,P.bronze,round(-.017,1.333,.047,.178,.223,.173),round(.19,.633,.117,.065,.081,.071));
    add(person,P.dark,round(.015,1.49,.032,.188,.105,.181),
      R(.142,.876,-.113,.284,.431,.227),R(-.14,1.475,.131,.31,.042,.213));
    add(person,P.brass,R(-.048,1.148,.101,.314,.061,.111),R(-.092,1.012,.174,.06,.259,.062,-.151));
    person.userData.leg=leg;
    riders.push(person);
  }
  const flag=grp();g.add(flag);
  add(flag,P.dark,R(0,-.58,.1,.116,2.876,.142),R(0,.83,.104,.982,.949,.202));
  add(flag,lamp(0xfabb4a),R(0,.84,.22,.705,.679,.081));
  add(flag,P.dark,R(0,.84,.29,.422,.091,.07));
  return (s,x,t)=>{
    const d=s.route;
    const test=d.job==='brake'&&s.stage===2;
    const dock=d.job==='brake'&&s.stage>=5;
    station.visible=dock;flag.visible=test||dock&&d.distance<d.brakePoint;
    if(!test&&!dock)return;
    const where=d.mark-d.distance;
    flag.position.set(x+where*.57,0,-.137);
    if(!dock)return;
    station.position.set(x+where*.57,-.011,-1.901);
    const amount=d.boardTime||0;
    riders.forEach((p,i)=>{
      const v=sm(1.54*i,1.54*(i+1),amount);
      p.visible=v<1;
      p.position.set(.638+.541*i-2.72*v,-1.657+.318*v+.029*Math.abs(Math.sin(t*8.5+i)),.827);
      p.scale.setScalar([.93,1.065,.824][i]);
      p.userData.leg.rotation.z=Math.sin(v*TAU*2)*.144;
    });
  };
}

function pane(row){
  const c=document.createElement('canvas');c.width=384;c.height=224;
  const v=c.getContext('2d'),bg=v.createLinearGradient(0,0,36,224);
  bg.addColorStop(0,'#9d603d');bg.addColorStop(.36,'#ffce83');bg.addColorStop(.75,'#fead56');bg.addColorStop(1,'#74432c');
  v.fillStyle=bg;v.fillRect(0,0,384,224);
  v.fillStyle='#fce4b3';v.fillRect(16,13,352,7);
  v.fillStyle='#693f2f';v.fillRect(0,0,16,224);v.fillRect(369,0,15,224);
  for(let j=0;j<2;j++){
    v.save();
    v.translate(90+189*j,122+((j+row)%3)*11);v.scale(j?-1:1,1);
    v.fillStyle='#242527';
    v.beginPath();v.moveTo(-78,112);v.lineTo(-68,80);v.quadraticCurveTo(-64,60,-19,45);
    v.lineTo(-19,20);v.lineTo(20,20);v.lineTo(20,44);
    v.quadraticCurveTo(61,55,75,85);v.lineTo(83,112);v.fill();
    v.beginPath();v.ellipse(0,-5,41,47,.065,0,TAU);v.fill();
    v.beginPath();v.moveTo(37,-26);v.lineTo(50,-5);v.lineTo(30,1);v.fill();
    if((j+row)%2){
      v.fillRect(-45,-39,111,9);v.beginPath();v.ellipse(-7,-44,35,19,.032,0,TAU);v.fill();
    }else{
      v.beginPath();v.ellipse(-26,-46,24,22,.03,0,TAU);v.fill();
    }
    v.restore();
  }
  v.fillStyle='rgba(254,229,178,.15)';
  for(const x of [0,190]){v.beginPath();v.moveTo(x+61,0);v.lineTo(x+122,0);v.lineTo(x+36,224);v.lineTo(x,224);v.fill();}
  return new T.MeshBasicMaterial({map:cvTex(c),toneMapped:false});
}

// 末班车的三排窗灯和三组上车的人一一对应。过桥后退镜，能看见车厢也安全到了。
function coach(P,g){
  const c=grp();g.add(c);
  const x=-9.38;
  add(c,P.iron,R(x,-.1,0,6.02,.353,1.952),R(-6.19,-.416,0,.81,.23,.48),
    R(x,2.066,0,6.179,.253,2.119));
  add(c,P.enamel,R(x,.925,0,5.901,2.018,1.92));
  add(c,P.brass,R(x,.443,.968,5.912,.047,.09),R(x,1.818,.968,5.926,.057,.084));
  const tyres=[],rings=[],centers=[];
  for(const a of [-11.36,-10.18,-8.528,-7.347]){
    tyres.push(cap(a,-1.38,.856,.62,.296));
    rings.push(rim(a,-1.38,1.002,.594,.042));
    centers.push(cap(a,-1.38,1.039,.237,.106,8));
  }
  add(c,P.dark,...tyres,R(x,-.658,0,5.88,.896,1.52));
  add(c,P.steam,...rings,R(x,-.989,.862,5.18,.163,.117));
  add(c,P.bronze,...centers);
  const lights=[];
  for(let j=0;j<3;j++){
    const x=-7.515-j*1.86;
    add(c,P.dark,R(x,1.143,.973,1.647,1.036,.134));
    lights.push(add(c,pane(j),at(new T.PlaneGeometry(1.474,.875),x,1.14,1.063)));
    add(c,P.iron,R(x,1.148,1.101,.068,.894,.061));
    add(c,P.bronze,R(x,.683,1.103,1.621,.069,.096),R(x,1.615,1.1,1.629,.048,.091));
  }
  return (s,visible)=>{
    c.visible=visible&&(s.ep===4||s.ep===3&&s.stage>=5);
    if(!c.visible)return;
    lights.forEach((l,k)=>{l.material.color.setHex(s.ep===4||s.route.boarded>k?0xffffff:0x0e181d);});
  };
}

export class Rescue{
  constructor(body){
    const g=this.root=grp(),P=body.P;body.root.add(g);
    this.gear=equipment(body,P,g);this.lamp=signal(P,g);this.turn=bend(P,g);this.station=platform(P,g);
    this.passengers=coach(P,body.root);
  }
  step(G,dt){
    const s=G.sim,g=this.root;
    const visible=G.state!=='menu'&&!G.show?.active;
    this.passengers(s,visible);
    g.visible=visible&&s.ep!==4;
    if(!g.visible)return;
    this.gear(s);
    const x=Math.max(6.71,Math.min(9.21,G.w*.325*2*G.dist*Math.tan(Math.PI/10)/G.h));
    this.lamp(s,x,G.now,dt);this.turn(s,x);this.station(s,x,G.now);
  }
}
