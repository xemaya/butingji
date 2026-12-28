// 舱内外的现场作业点。位置依附具体部件，交互、工具姿态和判分仍走共用 Fault。
// 流体故障、探针和可拆卸的保险/滤罐优先使用 faults.js 里的专用零件。
import { THREE as T, V, grp, mesh, box, cyl, mg, at, tube, TAU, clamp } from './kit.js';
import {piece} from './workpieces.js';
import { Fault } from './chain.js';
import { IW, GR, TO, LN, PU } from './gear.js';

const operations={
  扳拧:{k:IW,m:'turn',dir:1,n:1.65,h:'顺时针，拧紧'},
  扳松:{k:IW,m:'turn',dir:-1,n:1.55,h:'逆时针，拧松'},
  扳敲:{k:IW,m:'tap',n:3,h:'对准这里，连敲三下'},
  焊烤:{k:TO,m:'hold',v:.63,h:'按住，烤到发红'},
  焊焊:{k:TO,m:'trace',v:30,h:'沿裂口焊到头'},
  焊切:{k:TO,m:'trace',v:34,h:'顺着虚线割开'},
  气吸:{k:PU,m:'pump',dir:1,oil:'old',h:'握住把手，往右下拉'},
  气打:{k:PU,m:'pump',dir:-1,oil:'air',h:'握住把手，往左上推'},
  冻:{k:LN,m:'paint',v:.56,h:'喷遍发红的地方'},
  抓拔:{k:GR,m:'pull',d:88,h:'夹住，往外拔'},
  抓拖:{k:GR,m:'fit',h:'夹住，拖回固定座'},
  抓装:{k:GR,m:'fit',h:'把新件送进圆圈'},
};
function shape(label){
  for(const [type,pattern] of [
    ['wheel',/绞盘|轮|轴|马达|风扇|桨/],['cable',/线|电|熔|缆|灯|网/],
    ['rail',/滑|轨|杆|脚|栏|橇|臂|架|撑|爪/],['pump',/泵|气|油|泥|垢|阀/],
    ['pipe',/管|接头|水|瓶|漏|软管/],['panel',/板|舱|盖|窗|壳|箱|门|玻璃|裂/]
  ])if(pattern.test(label))return type;
  return 'bolt';
}
export function joint(game,root,pos,label,ops,opts={}){
  const steps=(Array.isArray(ops)?ops:ops.trim().split(/\s+/)).map((op,i)=>{
    if(typeof op!=='string')return op;
    if(!operations[op])throw Error('未知修法 '+op+' '+label);
    const part={...operations[op],op};
    if(op==='气打' && /裂|胶|洞|缝/.test(label))part.oil='mud';
    if(opts.hints?.[i])part.h=opts.hints[i];
    return part;
  });
  return new Joint(game,root,pos,label,steps,opts);
}
class Joint extends Fault {
  constructor(game,root,pos,label,steps,opts){
    super({label,steps,w:.5+.45*steps.length,cause:opts.cause||label,
      pri:opts.pri??.085,quiet:opts.quiet??0,aimSpec:{r:.79,p:.15,s:.32},...opts});
    this.pos=pos.clone();
    this.originalRoot=root;
    this.game=game;
    this.origin=this.pos.clone();
    this.model=opts.model||shape(label);
    this.art=opts.art??(this.model==='cable'?(/灯/.test(label)?'light':'coupler'):'');
    this.finish=opts.finish??({stone:0x776655,hose:0xb99630,glass:0xb8fafa,scrap:0x985337,chain:0xd0a85d,light:0x658f9f,coupler:0xcf4130}[this.art]
      ??{pipe:0x246878,rail:0x978558,bolt:0x6d8794,panel:0x708995,wheel:0xb9442c,pump:0x227a78,socket:0xad4725}[this.model]??0xcf7035);
    this.look=this.pos.clone();
    this.off=opts.off||V(pos.x>1?-.49:.49,.09,.04);
    this.trace=null;
    if(steps.some(s=>s.m==='trace')){
      const bend=this.model==='rail'?.055:this.model==='panel'?.11:.082;
      this.trace=[[-.35,-.055],[-.14,bend],[0,.015],[.13,-bend],[.34,.05]].map(([x,y])=>[x,y,.004]);
      this.cutline(this.trace.map(a=>this.pos.clone().add(V(...a))),.011);
    }
  }
  born(){
    const root=this.node=grp();
    this.originalRoot.add(root);root.position.copy(this.pos);
    const moving=this.moving=grp();
    root.add(moving);
    const iron=material(0x334751), steel=material(0x96afb0), gold=material(0xca8434);
    const oxide=this.surface=material(0xd9682e), seal=material(0x132127);
    const block=(object,mat,...g)=>object.add(mesh(g.length===1?g[0]:mg(g),mat,false));
    const axis=(x,y,z,r,d,n=20)=>at(cyl(r,d,n),x,y,z,TAU/4);
    const custom=piece(this,{root,moving,iron,steel,gold,oxide,seal,block,axis});
    if(!custom)this.buildBase({root,moving,iron,steel,gold,oxide,seal,block,axis});
    this.mounted({root,moving,block,axis},custom);
  }
  buildBase({root,moving,iron,steel,gold,oxide,seal,block,axis}){
    block(root,iron,box(.54,.39,.096,.038).translate(0,0,-.201));
    block(root,seal,axis(0,0,-.122,.185,.083));
    const fasteners=[];
    for(const x of [-.204,.204])for(const y of [-.134,.134])
      fasteners.push(axis(x,y,-.130,.030,.05,6));
    block(root,steel,...fasteners);
    if(this.model==='nozzle'){
      block(root,steel,axis(0,0,-.10,.233,.16,16));
      block(moving,gold,...[.21,.177,.148].map((r,i)=>at(new T.TorusGeometry(r,.021,8,30),0,0,-.045+.022*i)));
      block(moving,seal,axis(0,0,-.012,.13,.075));
      block(moving,oxide,...Array.from({length:8},(_,i)=>axis(.097*Math.cos(i*TAU/8),.097*Math.sin(i*TAU/8),.029,.018,.02)));
    }else if(this.model==='socket'){
      block(root,steel,box(.51,.34,.07,.016).translate(0,0,-.075));
      block(root,seal,box(.41,.226,.093,.012).translate(0,0,-.042));
      block(moving,oxide,...[-1,1].map(j=>box(.066,.26,.085,.013).translate(j*.17,0,.017)));
      block(moving,gold,...Array.from({length:12},(_,i)=>axis((i%4-1.5)*.057,(Math.floor(i/4)-1)*.056,.027,.017,.068,8)));
    }else if(this.model==='cable'){
      for (const side of [-1,1])block(root,side>0?gold:iron,...[-1,1].map(i=>
        tube([[i*.47,side*.12,-.26],[i*.36,side*.08,-.12],[i*.18,side*.08,-.10]],.032,8,7)));
      block(moving,oxide,box(.32,.25,.103,.024).translate(0,0,-.065));
      block(moving,steel,...[-1,0,1].map(i=>box(.042,.17,.036,.007).translate(i*.09,0,-.014)));
    }else if(this.model==='panel'||this.model==='rail'){
      const rail=this.model==='rail';
      block(moving,oxide,box(.64,rail?.1:.32,.073,.021).translate(0,0,-.073));
      block(moving,steel,...[-1,1].map(i=>box(.73,.04,.068,.012).translate(0,i*(rail?.071:.16),-.076)));
      block(moving,iron,...[-1,1].map(i=>axis(i*.255,0,-.032,.04,.027,6)));
      if(rail)moving.rotation.z=-.13;
    }else if(this.model==='pump'||this.model==='pipe'){
      const pump=this.model==='pump';
      block(root,steel,at(cyl(.085,.77,16),0,0,-.108,0,0,TAU/4));
      block(root,gold,...[-1,1].map(i=>at(cyl(.12,.063,8),i*.247,0,-.106,0,0,TAU/4)));
      block(moving,oxide,axis(0,0,-.077,.155,.132,12));
      block(moving,seal,axis(0,0,-.010,.104,.016));
      if(pump)block(moving,steel,...[-2,-1,0,1,2].map(i=>box(.022,.116,.015,.005).translate(.035*i,0,0)));
      else block(moving,steel,axis(0,0,0,.069,.025,6));
    }else{
      const wheel=this.model==='wheel';
      block(moving,oxide,at(new T.TorusGeometry(.163,.032,8,30),0,0,-.055));
      if(wheel)block(moving,steel,...[0,1,2].map(i=>at(box(.314,.042,.044,.01),0,0,-.059,0,0,i*TAU/6)));
      block(moving,gold,axis(0,0,-.066,wheel?.083:.129,.126,6));
      block(moving,steel,axis(0,0,-.005,.056,.03,10));
      block(moving,iron,box(.074,.018,.014,.003).translate(0,0,.011));
    }
  }
  mounted({root,block,axis},custom){
    const lamp=this.lamp=new T.MeshBasicMaterial({color:0xfa653e});
    if(!custom)block(root,lamp,axis(-.227,.196,-.105,.029,.04));
    if(this.trace){
      const slit=this.slit=mesh(tube(this.trace,.014,32,6),new T.MeshBasicMaterial({color:0x230e09}),false);
      const seam=this.sealed=mesh(tube(this.trace,.022,32,6),material(0xddd8b5),false);
      root.add(slit,seam);seam.position.z=.003;
    }
    this.stage=this.st;this.appear();
  }
  part(){return this.moving;}
  at(i){return super.at(i).add(this.pos).sub(this.origin);}
  appear(){
    const current=this.s;
    if(current.m==='trace' && !this.touched)this.i=this.dev=this.dn=this.cut=0;
    if(this.slit){this.slit.visible=current.m==='trace';this.sealed.visible=this.slit.visible;this.sealed.geometry.setDrawRange(0,0);}
    this.moving.visible=true;
    this.surface.color.setHex(this.finish);
    this.put(null);
  }
  a(){
    if(this.s.m==='trace')return this.at(this.i);
    if(this.s.m==='fit')return this.jaw||this.hole().clone().add(this.off);
    return this.jaw||this.hole();
  }
  put(pos){
    if(!this.moving)return;
    if(pos)this.moving.position.copy(pos).sub(this.hole());
    else if(!this.done&&this.s.m==='fit')this.moving.position.copy(this.off);
    else this.moving.position.set(0,0,0);
  }
  on(v){
    if(this.s.m==='trace'){
      // 在对接管或沉船上作业，焊缝要随工件走，不能在水里留下固定的白线。
      if(v%5===0)this.game.fx.spark(this.at(v),2,1.6);
      const geo=this.sealed.geometry;
      geo.setDrawRange(0,Math.round(clamp(v/(this.L.length-1))*32)*36);
    }else if(this.s.m==='tap'){
      this.moving.rotation.z*=.4;
      if(this.game.fx.shards)this.game.fx.shards(this.hole(),5);
      else this.game.fx.spark(this.hole(),6,2);
    }
  }
  left(i){
    if(i!==this.steps.length-1)return;
    this.moving.visible=this.s.m!=='pull';
    this.moving.position.set(0,0,0);
    this.lamp.color.set(0x52ffbc);
    this.surface.emissive.set(0x112a20);
  }
  upd(dt){
    super.upd(dt);
    if(this.done||this.dead||!this.node)return;
    if(this.follow){
      const next=this.follow();
      if(next && !this.game.hud.grip.touch) this.pos.copy(next);
      if(this.game.cur!==this)this.look.copy(this.pos);
      else this.look.lerp(this.pos,1-Math.exp(-dt*9));
    }
    this.node.position.copy(this.pos);
    const now=this.game.now;
    if(this.stage!==this.st){this.stage=this.st;this.appear();}
    this.lamp.color.setRGB(1.7+.66*Math.sin(now*7),.12,.03);
    const m=this.s.m;
    this.surface.emissive.setRGB(.063+.055*Math.sin(now*5),.014,.004);
    this.scuff?.(now);
    if(m==='hold')this.surface.emissive.setRGB(this.p*2,this.p*.28,.03);
    if(m==='paint'){
      this.surface.emissive.setRGB((1-this.p)*1.2,.08,.4*this.p);
      this.surface.color.set(0xff5427).lerp(ice,this.p);
    }
    if(m==='trace'&&this.game.weld===this)this.game.fx.arc?.(this.a(),dt,false);
    if(m==='pump')this.moving.position.z=-this.p*.052;
    if(this.model==='wheel'&&this.game.cur!==this)this.moving.rotation.z+=dt*1.8;
    if(this.s.m==='fit'&&!this.hd)this.moving.position.copy(this.off);
    if(m==='hold'&&this.game.held===this&&Math.random()<dt*14)this.game.fx.spark(this.hole(),3,1);
  }
  gone(){
    if(!this.node)return;
    if(this.done&&!this.game.over){
      this.onDone?.(this);
      if(this.game.fx?.pop)this.game.fx.pop(this.hole(),.42);
      else this.game.fx?.spark?.(this.hole(),9,1);
      if(typeof this.game.later==='function')this.game.later(.52,()=>this.release());
      else this.release();
    }else this.release();
  }
  release(){
    if(!this.node)return;
    this.node.removeFromParent();
    this.node.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();});
    this.node=null;
  }
}
const material=color=>new T.MeshStandardMaterial({color,metalness:.47,roughness:.36});
const ice=new T.Color(0xa8edf6);

