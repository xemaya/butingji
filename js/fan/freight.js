// 运输机后舱。两台履带车从锁舱到进雪场使用同一套模型，车号与左右灯位置保持一致。
import {THREE as T,V,grp,mg,box,cyl,at,cvTex,tube,mesh,sm,lerp,clamp,TAU} from '../kit.js';
const Q=TAU/4,repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const plate=(x,y,z,w,h,d,rz=0)=>at(new T.BoxGeometry(w,h,d),x,y,z,0,0,rz);
const shoe=(x,y,z,w,h,d,rz=0)=>at(box(w,h,d,.046),x,y,z,0,0,rz);
const wheel=(x,y,z,r,w,n=16)=>at(cyl(r,w,n),x,y,z,Q);
const finish=(color,roughness=.51,metalness=.38)=>new T.MeshStandardMaterial({color,roughness,metalness});
const light=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b),toneMapped:false});
const batch=(o,m,geos)=>{
  const h=geos.length===1?geos[0]:mg(geos);
  const q=mesh(h,m,false);o.add(q);return q;
};
const steel=0x637782,black=0x141f2a;
const yellow=0xff9b23,red=0xe34222;

function stencil(root,text,w,x,y,z){
  const c=document.createElement('canvas');c.width=512;c.height=148;
  const g=c.getContext('2d');
  g.font='900 108px sans-serif';g.fillStyle='#f5edce';g.textAlign='center';
  g.fillText(text,256,111,505);
  const label=new T.MeshBasicMaterial({map:cvTex(c,1,true),transparent:true,depthWrite:false});
  batch(root,label,[at(new T.PlaneGeometry(w,w*148/512),x,y,z)]);
}

export function relief(index){
  const root=grp(),tracks=[],trim=[],body=[],glass=[],redKit=[],pale=[],tyres=[],bulbs=[];
  const color=index?0xe35626:0xf6ad34;
  for(const z of [-.62,.62]){
    tracks.push(shoe(0,.341,z,3.026,.607,.417));
    for(let m=0;m<6;m++){
      const x=(m-2.5)*.492;
      tyres.push(wheel(x,.331,z,.303,.454));
      trim.push(wheel(x,.33,z,.188,.492));
      tracks.push(wheel(x,.33,z,.087,.51,8));
    }
    for(let i=0;i<18;i++)for(const d of [-1,1]){
      const x=(i-8.5)*.161,edge=Math.max(0,Math.abs(x)-1.19);
      trim.push(plate(x,.338+d*(.319-edge*.47),z,.079,.062,.449,-Math.sign(x)*edge*d*2.1));
    }
    body.push(shoe(.033,.786,z,3.171,.16,.476),shoe(-.98,1.088,z,.797,.605,.37));
    glass.push(shoe(.423,1.397,z*.989,1.512,.492,.154));
    trim.push(shoe(.338,1.410,z*1.13,.076,.562,.067),plate(-.46,1.418,z*1.113,.104,.564,.074));
    for(let i=0;i<6;i++)tracks.push(plate(-1.23+i*.089,1.09,z*1.307,.036,.264,.035,-.087));
    redKit.push(plate(.660,.979,z*1.141,1.492,.118,.049));
    bulbs.push(shoe(1.542,.989,z*.86,.121,.176,.215));
  }
  body.push(shoe(.411,1.096,0,2.213,.551,1.385),
    shoe(.239,1.478,0,1.651,.531,1.30),shoe(.296,1.764,0,1.937,.134,1.457),
    shoe(-.985,1.115,0,.841,.614,1.408),shoe(1.144,1.317,0,.39,.752,1.292,.31));
  glass.push(shoe(1.198,1.477,0,.13,.465,1.267,.31));
  tracks.push(plate(1.31,1.452,0,.11,.452,.084,.31),
    shoe(1.595,.774,0,.136,.181,1.749),shoe(-1.523,.731,0,.163,.28,1.78),
    shoe(.06,1.887,0,1.069,.139,1.222));
  pale.push(shoe(-.034,1.962,0,.76,.083,.933));
  for(const d of [-1,1]){
    redKit.push(shoe(-.193,2.018,d*.47,.427,.13,.237));
    pale.push(plate(-.166,1.45,.703*d,.236,.072,.042),plate(-.166,1.45,.704*d,.087,.234,.045));
  }
  batch(root,finish(black),tracks);batch(root,finish(0x66777c),trim);
  batch(root,finish(0x081119,.92,.055),tyres);batch(root,finish(color,.42,.25),body);
  batch(root,finish(0x143647,.17,.68),glass);batch(root,finish(0xc9371b),redKit);
  batch(root,finish(0xe7e5d8),pale);batch(root,light(3.2,2.45,1.22),bulbs);
  stencil(root,'SR 0'+(index+1),.81,.52,1.173,.726);
  return root;
}

export const CABIN=48;
export const tiePoint=(x,y,z=1.03)=>V(x,CABIN+y,z);

export class Freight {
  constructor(G){
    this.G=G;this.root=grp();this.root.position.y=CABIN;
    G.works.add(this.root);this.root.visible=false;
    this.load=[relief(0),relief(1)];this.root.add(...this.load);
    this.straps=[];this.bars=[];this.pin=[];
    // 防滑轨、绞盘、弧形舱壁和尾门。后舱灯以真实的批次逐排恢复。
    const deck=[],jig=[],lining=[],mark=[],door=[],glass=[],steelwork=[];
    for(let k=0;k<17;k++){
      const x=k*1.07-8.58;
      deck.push(plate(x,-.14,0,1.018,.222,6.411));
      lining.push(plate(x,2.341,-2.84,1.035,4.86,.173));
      for(let i=0;i<3;i++)jig.push(plate(x+.32*i-.32,.02,.112,.131,.028,3.1));
      for(let d of [-1,1]){
        if(d<0)steelwork.push(plate(x-.483,1.879,d*2.68,.098,3.949,.153));
        steelwork.push(at(new T.BoxGeometry(.116,1.867,.168),x-.483,4.09,d*2.18,-d*.628));
        mark.push(plate(x,0,1.681*d,.94,.021,.077));
      }
      if(k%2===0){
        glass.push(shoe(x,2.557,-2.728,.66,.914,.24));
        lining.push(shoe(x,2.557,-2.625,.566,.774,.113));
      }
      for(const d of [-1,1])steelwork.push(plate(x,1.57+d*1.18,-2.68,1.073,.093,.16));
      if(k%2===0){
        const o=light(.92,1.46,1.95);this.bars.push(o);
        batch(this.root,o,[shoe(x,3.526,-2.35,1.294,.133,.132),plate(x,3.928,.04,1.26,.13,.434)]);
      }
      mark.push(plate(x,.04,1.28,.39,.029,.04));
    }
    deck.push(plate(0,-1.243,1.81,19,2,.43),plate(0,5.31,-.21,19,.84,4.172),plate(-7.95,2.17,0,.774,4.86,5.322));
    for(let j=0;j<18;j++){
      jig.push(plate(j*.82-7.28,-.55,2.03,.744,.34,.052));
      mark.push(plate(j*.82-7.28,-.551,2.078,.398,.101,.041));
    }
    const panel=grp();this.root.add(panel);this.ramp=panel;
    panel.position.set(5.26,.06,0);
    for(let n=0;n<7;n++)door.push(plate(0,.324+n*.667,0,.28,.633,5.445));
    batch(panel,finish(steel),door);
    batch(panel,finish(yellow),[plate(-.158,2.368,0,.091,.143,5.22)]);
    batch(this.root,finish(0x263946),deck);batch(this.root,finish(0x566870),lining);
    batch(this.root,finish(0x10191f),jig);batch(this.root,finish(0xa8bdba),steelwork);
    batch(this.root,finish(0x102331,.16),glass);batch(this.root,finish(0xe3a23d),mark);
    // 侧面软帘抬起，视口内不留一排挡住车的竖梁。
    for(let i=0;i<2;i++){
      const cord=grp();this.straps.push(cord);this.root.add(cord);
      for(const side of [-1,1]){
        const x=side*.886;
        batch(cord,finish(red),[at(box(.128,2.22,.065,.008),x,1.123,.976,0,0,side*.171)]);
        batch(cord,finish(0xc4b585),[plate(x+.09*side,.598,1.031,.254,.26,.11)]);
        batch(cord,finish(black),[plate(x+.09*side,.598,1.104,.122,.118,.061)]);
      }
      const lock=light(.86,.19,.08);this.pin.push(lock);
      batch(cord,lock,[plate(0,.058,1.117,.779,.071,.09)]);
    }
    this.root.add(this.lamp=new T.PointLight(0xf0fafc,3.2,14));
    this.lamp.position.set(0,3.84,.98);
    stencil(this.root,'REAR   /   02',2.26,3.839,2.965,-2.34);
    stencil(this.root,'SR  •  2',1.581,-3.84,2.991,-2.337);
  }
  prepare(i,x,secured){
    this.load[i].position.set(x,.044,0);
    this.straps[i].position.x=x;this.straps[i].visible=secured;
  }
  opening(dt){
    const G=this.G,t=G.sceneT,end=G.finishTime;
    let use=false,power=1;
    if(G.ep===1&&G.scene&&t<3.03){
      use=true;this.ramp.rotation.z=-Q*(1-sm(0,2.91,t));
      for(const i of [0,1]){
        const p=sm(.32+i*.84,1.14+i*.84,t);
        this.straps[i].scale.y=p;
        this.pin[i].color.setRGB(.17,1.82*p,.32);
      }
    }
    if(G.ep===3&&G.scene&&t>=1.18&&t<3.75){
      use=true;power=1-sm(1.38,2.73,t);
    }
    if(G.ep===3&&G.state==='win'){
      use=end<5.6;power=sm(.19,3.09,end);
    }
    this.root.visible=use;if(!use)return false;this.power=power;
    this.prepare(0,2.22,true);this.prepare(1,-2.26,true);
    const x=G.ep===1?-1+sm(.013,3,t)*1.23:sm(.12,3.52,end)*1.28-.37;
    this.lamp.intensity=.34+power*9.21;
    const scene=this.root.parent.parent;
    for(let i=0;i<this.bars.length;i++){
      const k=sm(i/12,(i+3)/12,power);
      this.bars[i].color.setRGB(.29+2.4*k,.019+2.29*k,.012+1.863*k);
    }
    const cam=this.cam??=new T.PerspectiveCamera(36,2,.15,130);
    cam.aspect=G.w/G.h;
    cam.position.set(x-2.1,CABIN+2.67,Math.max(8.8,16.6/cam.aspect)+.44*Math.cos(t));
    cam.lookAt(V(x,CABIN+1.018,0));cam.updateProjectionMatrix();cam.updateMatrixWorld();
    return !!scene;
  }
}

