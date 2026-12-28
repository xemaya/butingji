// 首场看见遇险的科研站，末场带推进舱回来。沿用发射演出的地球和星空。
// 与维修剖面隔开，切镜时不平移穿过发动机。模型和字幕由 Ep.dispose 一起回收。
import { THREE as T, grp, mesh, mg, cyl, at, cvTex, sm, lerp } from '../kit.js';
import { S as A } from './audio.js';

const DECK = 60, Q = Math.PI / 2;
const metal = (color, m = .42) => new T.MeshStandardMaterial({ color, metalness: m, roughness: .38 });
const cube = (x, y, z, w, h, d) => new T.BoxGeometry(w, h, d).translate(x, y, z);
// 站体和火箭共用一根纵轴，接口在局部坐标 x=0，先锁紧，再点火。
const barrel = (x, len, r, r1 = r) => at(cyl(r, len, 28, r1), x, 0, 0, 0, 0, -Q);
const add = (obj, mat, geo) => obj.add(mesh(mg(geo), mat, false));

function station(body, alarm) {
  const white = metal(0xe0e7dc, .19), iron = metal(0x526272), foil = metal(0xe1ac5d);
  const ribs = [barrel(.08, .16, .25), barrel(.43, .21, .38), barrel(1.49, .21, .44),
    barrel(2.49, .36, .48), barrel(3.44, .32, .29)];
  const skin = [barrel(.28, .30, .22, .38), barrel(.96, .96, .40), barrel(1.99, .9, .46),
    barrel(2.95, .65, .34), barrel(3.39, .27, .34, .26)];
  const gold = [barrel(.21, .08, .31), barrel(.57, .10, .407), barrel(2.76, .14, .35)];
  const cells = [], glass = [], bulbs = [];
  for (let i = 0; i < 6; i++) {
    const x = .73 + i * .115;
    ribs.push(at(cyl(.057, .044, 16), x, 0, .399, Q));
    glass.push(at(cyl(.037, .050, 16), x, 0, .4, Q));
  }
  for (const side of [-1, 1]) {
    // 上下两侧各两副电池阵列，电池片用同一批几何体绘制。
    for (const x of [1.75, 2.94]) {
      ribs.push(at(cyl(.053, 2.15, 12), x, side * 1.40, 0));
      for (const d of [-1, 1]) {
        const a = x + d * .255;
        ribs.push(cube(a, 1.53 * side, -.018, .47, 1.93, .049));
        for (let i = 0; i < 11; i++) {
          cells.push(cube(a, (.665 + i * .173) * side, .032, .445, .155, .012));
        }
        for (const b of [.56, 1.54, 2.48]) gold.push(cube(a, b * side, .035, .475, .027, .05));
      }
      bulbs.push(new T.SphereGeometry(.05, 10, 8).translate(x, side * 2.54, 0));
    }
    ribs.push(at(cyl(.083, .38, 10), .99, .52 * side, 0));
    skin.push(at(cyl(.18, .36, 20), .99, .73 * side, 0));
    gold.push(at(cyl(.19, .055, 20), .99, .895 * side, 0));
  }
  for (const x of [.43, 1.35, 1.66, 2.26, 3.08]) {
    ribs.push(barrel(x, .035, x < 1.5 ? .412 : x < 2.6 ? .47 : .353));
  }
  add(body, white, skin); add(body, iron, ribs); add(body, foil, gold);
  const windows=glass.map(g=>{
    const m=new T.MeshBasicMaterial({color:new T.Color(2.06,1.08,.42)});
    body.add(mesh(g,m,false));return m;
  });
  add(body, metal(0x244a9c, .26), cells);
  add(body, alarm, bulbs);
  return windows;
}

export function tug(craft, fire) {
  add(craft, metal(0xeae9e0, .18), [barrel(-1.50, 1.92, .375), barrel(-.40, .35, .375, .22)]);
  add(craft, metal(0xe54e20), [barrel(-2.29, .22, .38), barrel(-.75, .09, .38),
    cube(-1.52, .0, .377, .78, .095, .012)]);
  add(craft, metal(0x4c5c6c), [barrel(-.10, .20, .22), barrel(-2.57, .22, .33, .37),
    barrel(-2.83, .35, .28, .13), ...[-1, 1].map(i => cube(-1.65, i * .33, .16, 1.72, .073, .072))]);
  add(craft, metal(0xf7af55), [-.19, -.55, -2.46, -2.73, -2.8, -2.87, -2.94].map(
    x => barrel(x, .04, x > -.3 ? .24 : x > -2.7 ? .39 : .285 - (x + 3) * .43)));
  // 一束带蓝焰的气流。透明度按离轴距离、尾端距离一起衰减。
  const c = document.createElement('canvas'); c.width=320; c.height=96;
  const g=c.getContext('2d');
  for(const [x,w,h,rgb] of [[165,162,46,'16,88,235'],[206,127,30,'36,165,255'],[279,68,21,'208,255,255']]){
    g.save();g.translate(x,48);g.scale(w,h);
    const u=g.createRadialGradient(0,0,0,0,0,1);
    u.addColorStop(0,'rgba('+rgb+',1)');u.addColorStop(.5,'rgba('+rgb+',.5)');u.addColorStop(1,'rgba('+rgb+',0)');
    g.fillStyle=u; g.fillRect(-1,-1,2,2);g.restore();
  }
  const flare = new T.MeshBasicMaterial({map:cvTex(c,1,true), transparent:true,
    depthWrite:false, blending:T.AdditiveBlending, side:T.DoubleSide});
  for (const a of [0,Q]) {
    const f=mesh(new T.PlaneGeometry(3.2,1.12),flare,false);
    f.position.x=-1.49; f.rotation.x=a; fire.add(f);
  }
  fire.position.x = -3; craft.add(fire);
}

export class Rendezvous {
  constructor(intro = 0) {
    this.intro = intro; this.time = 0;
    this.body = grp(); this.craft = grp(); this.fire = grp();
    this.train = grp(this.body, this.craft);
    this.alarm = new T.MeshBasicMaterial();
    this.windows=station(this.body, this.alarm);
    this.root = grp(this.train); this.root.position.y = DECK;
    if (intro !== 1) tug(this.craft, this.fire);
    this.step(0);
  }
  advance(dt) { this.step(this.time+dt); }
  // 外景只读两个物体的相对状态，不能自己把接口扣上、把轨道推高。
  pose(t, gap, miss, burn, lift, locked, tilt=0) {
    this.time=t;
    this.train.position.set(.55+.29*gap, .15+.16*lift, 0);
    this.train.rotation.set(-.16+.07*Math.sin(.7*t), -.27+.39*lift, -.18+.47*lift+tilt);
    this.craft.position.set(-gap,miss,0);
    this.fire.visible=burn>0;
    this.fire.scale.x=burn*(.98+.065*Math.sin(t*44));
    if(locked)this.alarm.color.setRGB(.14,3.4,1.3);
    else this.alarm.color.setRGB(1.65+1.38*Math.sin(7*t),.045,.01);
    this.sky={horizon:.52+.32*lift,earthX:.34+.07*Math.sin(t*.2),day:.29+lift*.47,sunPos:[.78,.28-.07*lift],elev:1};
  }
  step(t) {
    const a=this.intro;
    const drift=sm(0,7,t), chase=sm(0,2.2,t), safe=a==='safe';
    this.pose(t, safe ? 0 : a===4 ? .68*sm(.38,1.24,t) : a==='parallel' ? 2.37-1.68*chase : 3.2-.7*drift,
      safe ? 0 : a===4 ? -.23*sm(.38,1.3,t) : -.3,a==='parallel' ? .65*(1-chase) : 0,safe?1:0,safe);
    if(a===1) {
      this.train.position.set(-1.45,.84-drift*.77,0);
      this.train.rotation.set(-.21,.38,-.14-drift*.26);
      this.sky.horizon=.69-drift*.17;
    }
    if(a===4) {
      this.craft.rotation.z=.1*sm(.3,.94,t);
      if(t>.39&&!this.slipped){this.slipped=true;A.clang(.75);}
    }
    if(a==='parallel') {
      const near=sm(2.1,4.9,t);
      this.train.position.x-=1.56*near;
      this.train.rotation.y+=.27*near;
      this.train.rotation.z+=.17*near;
      this.near=near;
    }
    if(!safe)return;
    const close=this.near=sm(.47,3.84,t);
    this.train.position.x=lerp(.55,-1.02,close);
    this.train.position.y=lerp(.31,.081,close);
    this.train.rotation.z=lerp(.29,-.03,close);
    this.train.rotation.y=lerp(.12,-.046,close);
    this.train.rotation.x=lerp(-.16,.01,close);
    this.sky.day=.46+.44*sm(1,6.4,t);
    this.sky.sunPos[1]=.24+.17*sm(0,7,t);
    this.windows.forEach((m,i)=>{
      const d=t-(3.2+i*.40),shine=sm(-.28,.36,d);
      m.color.setRGB(1.62+shine*2.38, .96+shine*1.25,.46+shine*.51);
    });
  }
  eye(h) {
    const near=this.near || 0;
    return {s:Math.min(h.H/(7.5-6.19*near),h.W/(12.96-9.4*near)), look:[0,DECK,0],
      x:h.W/2,y:h.H/2,n:[0,0,1]};
  }
}
