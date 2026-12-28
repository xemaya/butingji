// 第 21 环，土堆里露出的旧管。切下的管芯由实际抓钳带走，两端和沙流留在岩里。
// 楼脚和探孔只在靠近出口时露出，收尾时把图上的那一格放回实景。
import {THREE as T, V, TAU, box,cyl,tube,at,mesh,grp,mg,sm,clamp} from '../kit.js';
const m=(color,metalness=.23,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness});
const add=(o,mat,...pieces)=>{const a=mesh(pieces.length===1?pieces[0]:mg(pieces),mat,false);o.add(a);return a;};
const each=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const axis=(x,r,h)=>at(cyl(r,h,18),x,0,-.27,0,0,TAU/4);
const stone=(x,y,z,k,i)=>at(new T.DodecahedronGeometry(k).scale(1.21,.72,1),x,y,z,i,i*3.1,i*.67);
export class Strata{
  constructor(G){this.root=G.works;}
  steel(pos){
    const pipe=this.pipe=grp();pipe.position.copy(pos);this.root.add(pipe);
    const brown=m(0x854934,.53),iron=m(0x3b4345,.61),tape=m(0xe2ab58,.23);
    add(pipe,brown,axis(.88,.207,.58),axis(-.916,.207,.65),tube([[1.11,0,-.27],[1.39,.05,-.25],[1.61,.29,-.29],[1.83,.66,-.45]],.202));
    add(pipe,iron,axis(-.905,.281,.147),axis(1.047,.29,.143),
      ...each(6,i=>at(cyl(.033,.106,6),-.89,-.055+.23*Math.cos(i*TAU/6),-.24+.23*Math.sin(i*TAU/6),0,0,TAU/4)));
    add(pipe,tape,axis(.814,.213,.067),axis(-1.16,.209,.054));
    add(pipe,m(0x644f39),...each(22,i=>stone(1.69+.47*Math.sin(i*2.1),-.18+i*.051,-.61,.18+.099*Math.sin(i*1.16),i)));
    this.sand=add(pipe,m(0xe4b67c),...each(58,i=>stone(.59+.064*Math.sin(i)*4,-.07-(i%21)*.044,-.047+.135*Math.cos(i),.018+.018*Math.sin(i*.68)**2,i)));
  }
  foundation(){
    const slab=this.slab=grp();this.root.add(slab);
    const grey=m(0x746e62),dusk=m(0x37484c),steel=m(0x252e31,.63),glass=m(0x405f67,.58,.17);
    const glow=this.glow=new T.MeshBasicMaterial({color:0xf7d18f});
    add(slab,grey,box(6.4,.25,2.04).translate(0,.1,0),...[-2,2].map(x=>box(.63,1.36,1.26).translate(x,-.67,-.055)),
      ...[-2,2].map(x=>box(.91,.21,1.54).translate(x,-1.27,-.041)));
    add(slab,dusk,box(5.52,2.15,1.55).translate(.1,1.28,-.19),box(5.63,.17,1.72).translate(.1,2.29,-.18));
    const frames=[],lights=[],windows=[];
    for(let i=0;i<7;i++)for(let j=0;j<2;j++){
      const x=-2.12+i*.74,y=.81+j*.94;
      frames.push(box(.613,.766,.079).translate(x,y,.59),box(.042,.728,.05).translate(x,y,.661));
      const light=i===2&&j===1;
      (light?lights:windows).push(box(.522,.651,.055).translate(x,y,.621));
    }
    add(slab,glass,...windows);add(slab,glow,...lights);add(slab,steel,...frames);
    add(slab,m(0x4a372b),...each(45,i=>stone(-3+(i%23)*.271,-.23-.08*Math.sin(i),-.51+.21*Math.sin(i*2),.27+.12*Math.cos(i),i)));
    add(slab,steel,...each(10,i=>at(cyl(.044,.4+.127*Math.sin(i*4.37),8),-1.83+.316*i,-.093,.99,0,0,.84*Math.sin(i*1.22))));
    this.bits=each(15,i=>add(slab,m(0x9c795d),stone(.047,.04,0,.041+.049*Math.sin(i*9.6)**2,i)));
  }
  frame(G,law){
    const t=G.now,s=G.sim;
    if(law.stage==='cable'&&!law.lit){
      G.body.crown.intensity*=.03;
      G.body.lamp.intensity*=.43;
    }
    if(this.pipe){
      this.pipe.visible=law.stage==='pipe'&&s.pos<24.34;
      if(this.pipe.visible){
        this.sand.visible=!law.cleared;
        this.sand.position.y=-.19*((t*9)%1);
        this.sand.scale.x=1+.043*Math.sin(t*32);
        this.pipe.position.z=2.19+.017*Math.sin(t*17);
      }
    }
    if(!this.slab&&s.pos>33.5)this.foundation();
    if(!this.slab)return;
    const end=G.state==='win',u=sm(33.5,38,s.pos),h=clamp((s.pos-35)*.33);
    this.slab.visible=G.dist>10||end;
    this.slab.position.set(5.48+5.7*(1-u),2.91+.44*(1-u),1.64);
    this.glow.color.setHex(Math.sin(t*6)>.12?0xffcf7e:0x6b574e);
    for(const [i,o] of this.bits.entries()){
      const k=(i*.573+t*(.46+i*.034))%1;
      o.position.set(-2.5+3*h+.49*Math.sin(i*1.77)+.13*Math.cos(i*3)*k,-.2-2.9*k*k,1+.63*Math.sin(i));
      o.rotation.set(i,k*4,i+2*k);
    }
  }
  view(G){
    const u=this.end==null?0:sm(0,1.2,G.now-this.end);
    return {at:V(3.32,1.23+.34*u,.01),n:V(.42-.17*u,.048,1),d:Math.max(15.8,25.4*G.h/G.w),x:G.w*.515,y:G.h*.57};
  }
}
