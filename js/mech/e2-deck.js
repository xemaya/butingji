// 桥面的破口、实际承重的横梁和探针共用一份坐标，脚落下去用的也是这些梁。
// b 是桥上的纵坐标。机甲在原点，桥随脚步往左走。
import { THREE as T, V, grp, mesh, box, cyl, at, mg, tube, clamp } from '../kit.js';
import { RIM } from './layout.js';
import { G } from './game.js';
import { S as A } from './audio.js';

const add=(root,material,...geos)=>{
  const o=mesh(geos.length===1?geos[0]:mg(geos),material,false);root.add(o);return o;
};
const steel=(color,metalness=.55)=>new T.MeshStandardMaterial({color,roughness:.49,metalness});
const lit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b),toneMapped:false});
const square=(x,y,z,w,h,d)=>at(box(w,h,d,.012),x,y,z);
const rivet=(x,y,z,r=.041)=>at(cyl(r,.064,6),x,y,z,Math.PI/2);
export const here=(b,z=1.08,h=.15)=>V(b-G.sim.travel,G.body.world.height(b)+h,z);

export function span(s,dense){
  const beams=[];
  function rail(b,kind='F',w=.43){
    const m={b,kind,w,seen:false,broken:false};
    beams.push(m);return m;
  }
  // 两种铺法都有连续的宽梁落点，每一步位于实际摆幅 .85..2.95 米内。
  rail(dense?9.02:9.68,'F',dense?.49:.35);
  rail(dense?10.92:11.29);
  rail(12.54);
  const fractured=rail(dense?14.34:14.58,'H',.42);
  const thin=rail(dense?15.19:15.48,'N',.29);
  const last=rail(16.39,'F',.427);
  if(dense){rail(8.22,'N',.231);rail(10.05,'N',.247);rail(13.49,'N',.243);}
  beams.sort((a,b)=>a.b-b.b);s.beams=beams;
  s.P0=s.left;
  return {fractured,thin,last};
}

export class Deck{
  constructor(e){
    const root=this.root=grp();G.root.add(root);this.e=e;
    const dark=steel(0x282b2c),iron=steel(0x63544c),rust=steel(0x9a532f),cap=steel(0xcb8738);
    const line=lit(1.64,.235,.012);
    this.lanes=G.sim.beams.map((m,i)=>{
      const o=grp();root.add(o);
      const w=m.kind==='N'?.222:.381;
      const beam=grp();o.add(beam);
      add(beam,iron,square(0,-.28,.0,.132,.29,4.76),square(0,-.428,0,w,.07,4.78),
        square(0,-.151,0,w,.08,4.78));
      add(beam,cap,square(0,-.289,2.41,w+.07,.38,.068),
        square(0,-.288,-2.4,w+.05,.39,.062));
      add(beam,dark,...[-1,1].flatMap(x=>[-1,1].map(y=>rivet(w*x*.33,-.286+y*.102,2.452,.038))));
      const post=add(o,rust,square(-.218,-.44,2.28,.088,.23,.54),square(.218,-.44,2.28,.088,.23,.54),
        square(0,-.584,2.28,.542,.064,.548));
      // 缝里透火。没照过时只看到宽窄和焦痕，不公布安全落点。
      const seam=add(o,line,square(-.203,.035,1.52,e.dense?.031:.118,.013,1.46));
      const scorched=add(o,dark,square(-.203,.018,1.52,e.dense?.081:.186,.029,1.54));
      const slash=add(o,lit(1.29,.36,.035),tube([[-.094,.041,.16],[.079,.052,.73],[-.062,.052,1.22],[.126,.066,1.58],[-.071,.044,2.34]],.023,18,6));
      slash.visible=m.kind!=='F';
      return {m,o,beam,seam,scorched,post,slash};
    });
    // 裂开的桥板先出现受力纹。接近窄梁时，火沿着裂纹往外冒。
    this.fractures=[];
    for(const b of [8.25,10.26,11.77,13.48,15.32,17.05]){
      const o=grp();root.add(o);
      add(o,dark,tube([[-.17,.043,.08],[-.14,.048,.56],[.12,.037,.92],
        [-.1,.053,1.23],[.22,.04,1.7],[.08,.044,2.41]],.031,24,6));
      const glow=add(o,lit(.55,.09,.01),tube([[.12,.061,.93],[-.1,.067,1.225],[.22,.061,1.71],[.08,.064,2.41]],.017,13,6));
      this.fractures.push({o,glow,b});
    }
    this.slip=0;this.moving=null;
  }
  show(m){
    m.seen=true;G.body.world.rib(m);
  }
  slipOut(m){
    this.moving=m;this.slip=.82;this.show(m);m.broken=true;
    G.sim.dip=.32;G.sim.shake=.53;A.groan();
  }
  draw(dt){
    const s=G.sim,world=G.body.world;
    this.root.position.x=-s.travel;
    this.root.visible=!G.over;
    if(G.over){for(const r of world.ribs)r.o.visible=false;return;}
    const now=G.now;
    for(const {o,b,glow} of this.fractures){
      o.position.set(b,world.height(b)+.071,0);
      o.visible=!world.drop.has(world.index(b))&&b>s.tail-2;
      const close=s.raised&&Math.abs(s.aim-b)<.42;
      glow.material.color.setRGB(close?3.2:.71+.19*Math.sin(now*6+b),close?.55:.096,.02);
    }
    for(const k of this.lanes){
      const {m,o,beam,slash,seam,scorched}=k;
      o.visible=!m.broken||this.moving===m;
      o.position.set(m.b,world.height(m.b)+.037,0);
      const slip=this.moving===m?this.slip:0;
      beam.position.z=slip;beam.rotation.x=.181*slip;
      beam.position.y=-slip*.13;
      slash.visible=m.kind!=='F'||slip>.03;
      seam.visible=scorched.visible=!world.drop.has(world.index(m.b))&&m.b>s.tail-1;
    }
    const mark=s.mark;
    if(mark&&!mark.ok&&mark.b<RIM-.16&&Math.random()<dt*7){
      G.fx.spark(here(mark.b,2.1,.04),1,1.35,[2.3,.38,.038]);
    }
  }
}

const label=(g,t,x,y,color)=>{
  g.font='800 13px "Noto Sans SC",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;
  g.strokeStyle='#131819';g.strokeText(t,x,y);g.fillStyle=color;g.fillText(t,x,y);
};
export function guide(p){
  const s=G.sim,e=G.episode;
  if(G.over||G.pre>0||G.hud.calling||G.cutscene||G.ct<.79)return;
  const g=p.g,h=G.hud.box,b=h.solid[3];g.save();
  if(G.cur?.scan){
    const f=G.cur, q=G.scr(f.hole());
    const band=g.createLinearGradient(q.x-19,0,q.x+19,0);
    band.addColorStop(0,'rgba(89,237,255,0)');band.addColorStop(.5,'rgba(89,237,255,.32)');band.addColorStop(1,'rgba(89,237,255,0)');
    g.fillStyle=band;g.fillRect(q.x-19,h.bite.t,38,h.bite.b-h.bite.t);
    g.strokeStyle='#9af3f2';g.lineWidth=2;g.beginPath();g.moveTo(q.x,h.bite.t+6);g.lineTo(q.x,h.bite.b-8);g.stroke();
  }else if(!G.cur&&s.raised&&s.ready){
    const m=s.mark,a=G.scr(here(m.b,s.feet[s.lead].z,.09));
    const c=m.ok?'#8dffbd':m.dim?'#e7eaed':'#ffc768';
    const hit=s.beam(m.b);
    const t=m.ok?m.b>RIM+.15?'石墩':s.heavy?'宽梁':'踩稳了':
      m.dim?'没照过':s.heavy&&hit?.kind==='N'?'窄梁托不住':'等绿脚印';
    const x=clamp(a.x,127,G.w-104),y=clamp(a.y-34,h.solid[1].b+18,b.t-15);
    label(g,t,x,y,c);
  }else if(!G.cur&&s.phase==='stand'&&e.choose&&e.probe&&!e.probe.done&&!e.probe.dead){
    const a=G.scr(e.probe.hole());
    label(g,e.dense?'板缝窄 · 梁密':'板缝宽 · 梁稀',clamp(a.x,170,G.w-144),
      clamp(a.y-36,h.solid[1].b+19,b.t-21),'#ffdf96');
  }
  g.restore();
}
