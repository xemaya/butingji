// 专线沿途的实物。车站和信号由行车判定驱动，停车时车轮、道床和站台各有自己的运动。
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
  // 假红灯旁有工人架设的独立信号器。偏心连杆带动两侧遮光片，开合也可辨认。
  const stand=grp();root.add(stand);stand.position.set(.91,-1.11,.27);
  add(stand,P.dark,R(0,-.813,-.11,.92,.187,.434),R(0,-.45,-.112,.197,.746,.302),
    cap(0,.056,-.134,.445,.306),R(0,.517,-.2,.92,.106,.617));
  add(stand,P.bronze,rim(0,.056,.054,.426,.047),R(0,-.718,-.026,.742,.049,.33),
    cap(0,.056,.091,.361,.072));
  add(stand,P.brass,rim(0,.056,.142,.33,.022),R(0,-.464,.04,.369,.158,.169));
  const glow=add(stand,lamp(0xf9d789),cap(0,.056,.16,.306,.055,32));
  const cover=[];
  for(const k of [-1,1]){
    const o=grp();stand.add(o);cover.push(o);
    add(o,P.iron,R(0,0,.237,.746,.246,.081),R(0,k*.092,.302,.748,.06,.05));
    add(o,P.steam,R(0,0,.292,.565,.026,.035));
    for(const j of [-1,1])add(o,P.brass,cap(j*.323,.006,.3,.036,.027,6));
    add(stand,P.dull,R(.454*k,-.124,.142,.085,.713,.158),cap(k*.439,.017,.205,.082,.156));
    add(stand,P.brass,cap(k*.445,.021,.292,.046,.048,6));
  }
  const lampGlow=new T.PointLight(0xffd670,0,2.2,1.5);
  lampGlow.position.set(0,.096,.53);stand.add(lampGlow);
  let shutter=0;
  return (s,x,t,dt,arrived)=>{
    // 对岸也有一盏灯。车尾驶离大桥后，徒弟按原来的暗号回三次。
    const home=s.ep===4&&s.lastSpan!=null&&s.lastSpan<5.5;
    const d=s.route,all=home||s.ep===1&&d.signals===3;
    root.visible=home||s.ep===1&&(d.job==='signal'||all);
    if(!root.visible)return;
    root.position.x=home?7.24+s.lastSpan*.94:x+1.44-1.68*sm(0,1.72,d.distance);
    red.material.color.setHex(all?0x481d18:0xff2c18);
    const lit=home?arrived>.14&&(arrived>=1.46||(arrived-.14)%.66<.347):d.phase==='lit';
    green.material.color.setHex(home?(lit?0x66ff91:0x182e24):all?0x66ff91:0x182e24);
    shutter+=((lit||all&&!home?1:0)-shutter)*(1-Math.exp(-17*dt));
    cover.forEach((o,i)=>o.position.y=.056+(i?1:-1)*(.131+.227*shutter));
    lampGlow.color.setHex(home?0x55ffa9:0xffd670);
    lampGlow.intensity=shutter*(lit?1.7+.42*Math.sin(15*t):.24);
    glow.material.color.setHex(lit?0x92ffb4:all&&!home?0x53dd9f:0x352e29);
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
  // 站台上的候车灯按实际登车批次熄灭，车厢相应那排窗灯接通。
  const gates=[],braces=[],bolts=[],panels=[];
  for(const d of [-1,1]){
    const x=1.23+d*1.20;
    panels.push(R(x,-.434,.103,.166,2.41,.392),R(x,-1.51,.115,.276,.29,.41));
    braces.push(R(x,-.47,.327,.045,1.824,.027),R(x,.36,.117,.26,.086,.439),
      R(x-d*.315,1.376,.216,.865,.086,.176,d*.778));
    for(let n=0;n<6;n++)bolts.push(cap(x,-1.39+n*.475,.352,.027,.046,6));
  }
  for(let i=0;i<3;i++){
    const x=.431+.794*i;
    panels.push(R(x,-.639,.12,.784,1.945,.162));
    braces.push(R(x,.215,.24,.687,.092,.123),R(x,-1.496,.268,.678,.058,.116));
    const board=grp();station.add(board);board.position.set(x,-.37,.291);
    add(board,P.dark,R(0,0,0,.655,.925,.142));
    add(board,P.bronze,R(0,0,.078,.501,.557,.045));
    const aim=add(board,lamp(0xffbf5a),R(0,0,.103,.446,.50,.06));
    for(let n=-2;n<=2;n++)add(board,P.bronze,R(n*.087,0,.151,.018,.492,.054));
    for(const k of [-1,1])add(board,P.iron,R(0,.242*k,.159,.506,.039,.032));
    for(const k of [-1,1])add(board,P.steel,R(.236*k,-.792,.011,.028,.61,.044),cap(.238*k,-.369,.093,.045,.039,8));
    const cover=add(board,P.dull,R(0,0,.174,.577,.255,.071));
    gates.push({aim,cover});
  }
  for(let i=0;i<14;i++)braces.push(R(.06+i*.18,-1.604,.852,.11,.04,.873));
  add(station,P.dark,...panels);add(station,P.bronze,...braces);add(station,P.steam,...bolts);
  const flag=grp();g.add(flag);
  add(flag,P.dark,R(0,-.58,.1,.116,2.876,.142),R(0,.83,.104,.982,.949,.202));
  add(flag,lamp(0xfabb4a),R(0,.84,.22,.705,.679,.081));
  add(flag,P.dark,R(0,.84,.29,.422,.091,.07));
  let arrival=0;
  return (s,x,t)=>{
    const d=s.route;
    const arriving=s.ep===2&&d.turns===3&&!d.job;
    if(arriving){
      if(!arrival)arrival=t;
      station.visible=true;flag.visible=false;
      station.position.set(x+4.8-3.4*sm(.0,2.4,t-arrival),-.32,-3.35);
      gates.forEach(({aim,cover})=>{aim.material.color.setHex(0xf4b768);cover.position.y=.31;});
      return;
    }
    arrival=0;
    const test=d.job==='brake'&&s.stage===2;
    const dock=d.job==='brake'&&s.stage>=5;
    station.visible=dock;flag.visible=(test||dock)&&d.distance<d.brakePoint+1.24;
    if(!test&&!dock)return;
    const where=d.mark-d.distance;
    // 路旁黄牌与小图用同一个刹车点，绿格才是停车位置。
    flag.position.set(x+(d.brakePoint-d.distance)*.57,0,-.137);
    if(!dock)return;
    station.position.set(x+where*.57,-.011,-1.901);
    const amount=d.boardTime||0;
    gates.forEach(({aim,cover},i)=>{
      const v=sm(i*1.54,(i+1)*1.54,amount);
      cover.position.y=.32-.64*v;
      aim.material.color.setHex(i<d.boarded?0x156659:v>0?0xfff0b1:0xdb9852);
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
  // 压花磨砂玻璃后只留下行李架、顶灯和椅背，没有乘客贴片。
  for(let j=0;j<2;j++){
    const x=j*187;
    v.fillStyle='#643219';v.fillRect(x+7,35,184,7);
    v.fillStyle='#563b30';v.fillRect(x+47,43,4,27);
    v.fillStyle='#ffdd8e';v.fillRect(x+53,72,80,7);
    v.fillStyle='#56342b';v.beginPath();v.ellipse(x+94,72,41,17,0,Math.PI,TAU);v.fill();
    v.fillStyle='#402d23';v.fillRect(x+137,22+2*row,35,14);
    v.fillStyle='#271f1b';v.beginPath();v.roundRect(x+6,162-row*3,147,83,19);v.fill();
    v.fillStyle='#652e19b5';v.fillRect(x+17,66,9,144);v.fillRect(x+162,66,9,144);
  }
  v.fillStyle='rgba(254,229,178,.15)';
  for(const x of [0,190]){v.beginPath();v.moveTo(x+61,0);v.lineTo(x+122,0);v.lineTo(x+36,224);v.lineTo(x,224);v.fill();}
  return new T.MeshBasicMaterial({map:cvTex(c),toneMapped:false});
}

// 末班车的三排窗灯和三批乘客一一对应。过桥后退镜，能看见车厢也安全到了。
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
  const axles=[],rivets=[],runningBoard=[];
  for(const h of [-10.77,-7.939]){
    axles.push(R(h,-1.19,1.127,1.994,.115,.14),R(h,-.86,1.093,2.1,.108,.14));
    for(const d of [-1,1]){
      axles.push(R(h+d*.871,-1.039,1.075,.087,.422,.16,d*.30));
      for(let j=0;j<4;j++)axles.push(R(h+d*.393,-.97-j*.05,1.238,.49-.036*j,.03,.11,.049*d));
      rivets.push(cap(h+d*.59,-1.36,1.19,.075,.18,8));
    }
  }
  for(let i=0;i<24;i++)rivets.push(cap(-12.21+i*.248,.306,.989,.023,.048,8));
  for(let j=0;j<3;j++)runningBoard.push(R(-6.59,-.24-.283*j,1.03,.53,.06,.25));
  add(c,P.steel,...axles,...runningBoard);
  add(c,P.brass,...rivets);
  add(c,P.iron,R(x,1.979,1.091,6.27,.101,.11),R(x,-.147,1.043,6.07,.084,.15),R(x,.192,1.004,5.91,.047,.096));
  const lights=[];
  for(let j=0;j<3;j++){
    const x=-7.515-j*1.86;
    add(c,P.dark,R(x,1.143,.973,1.647,1.036,.134));
    lights.push(add(c,pane(j),at(new T.PlaneGeometry(1.474,.875),x,1.14,1.063)));
    add(c,P.iron,R(x,1.148,1.101,.068,.894,.061));
    add(c,P.bronze,R(x,.683,1.103,1.621,.069,.096),R(x,1.615,1.1,1.629,.048,.091));
  }
  return (s,visible)=>{
    c.visible=visible&&(s.ep===4||s.ep===3);
    if(!c.visible)return;
    lights.forEach((l,k)=>{l.material.color.setHex(s.ep===4||s.route.boarded>k?0xffffff:0x0e181d);});
  };
}

export class Rescue{
  constructor(body){
    const g=this.root=grp(),P=body.P;body.root.add(g);
    this.gear=equipment(body,P,g);this.lamp=signal(P,g);this.turn=bend(P,g);this.station=platform(P,g);
    this.windows=coach(P,body.root);
  }
  step(G,dt){
    const s=G.sim,g=this.root;
    const visible=G.state!=='menu'&&!G.show?.active;
    this.windows(s,visible);
    g.visible=visible&&(s.ep!==4||s.lastSpan!=null&&s.lastSpan<5.5);
    if(!g.visible)return;
    this.gear(s);
    const x=Math.max(6.71,Math.min(9.21,G.w*.325*2*G.dist*Math.tan(Math.PI/10)/G.h));
    this.lamp(s,x,G.now,dt,G.state==='win'?2.34-G.end:0);this.turn(s,x);this.station(s,x,G.now);
  }
}
