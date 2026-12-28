// 片头同一架小邮机、同一只药箱。邮机低空掠过山里的短跑道，发动机一哑，药箱滑到舱门。
import {THREE as T, V, sm, clamp, grp} from './kit.js';
import {Cut,clean} from './engine-notice.js';
import {makeRunway} from './engine-runway.js';
import {Kit,block,disc,palette,IRON,NICKEL} from './engine-panel.js';
import {medicine} from './engine-parcel.js';
import {makeLens} from './engine-grade.js';
import {A} from './engine-audio.js';
function departure(){
  const strip=makeRunway(),m=palette(),scene=new T.Scene(),cam=new T.PerspectiveCamera(34,2,4,2500);
  scene.background=new T.Color(0x89a7b8);
  const wall=new Kit(m),crate=medicine(m),load=grp(crate);scene.add(load);
  const B=(c,x,y,z,w,h,d,r=2,material)=>wall.put(c,block(w,h,d,r),x,y,z,material);
  B(0x243638,-58,0,-109,1400,780,16);
  B(0x2d4345,0,-55,-4,1400,34,470);
  for(let i=-6;i<=5;i++){
    const x=i*86;
    B(0x455755,x,0,-84,12,660,45,3,'metal');
    for(let j=-2;j<=3;j++)wall.bolt(x,j*37,-59,1.2);
    B(i%2?0x394744:0x344441,x,-38,0,79,6,390);
  }
  for(let i=-1;i<=1;i++)B(IRON,0,-34,59*i,1000,4,5,1,'metal');
  B(0x192429,148,45,-.5,24,450,275);
  B(0x67675a,135,52,87,14,416,48,3,'metal');
  for(let j=-1;j<5;j++){
    B(0xd88619,133,j*41,116,14,22,8,1);
    wall.put(NICKEL,disc(3,9,8),148,j*41-10,126,'metal');
  }
  B(0x172320,-118,86,-65,149,74,17,9);
  B(0x97aebe,-118,87,-49,131,59,11,6,'bulb');
  B(0x314446,-118,88,-38,8,63,9);
  B(0x7a5a33,-50,-24,-67,68,20,26);
  B(0x52442f,94,-27,-65,29,12,33);
  const light=new T.PointLight(0xff9f53,103000,510,2);
  const rim=new T.DirectionalLight(0xc3eaff,2.05);rim.position.set(-.76,.82,.63);
  scene.add(wall.done(),light,rim,new T.HemisphereLight(0xc1e6ff,0x9c6045,1.41));
  const lens=makeLens(scene,cam);
  return {
    render(r,w,h,t){
      if(t<3.68){
        const dive=sm(2.44,3.68,t);
        strip.render(r,{phase:'final',t,u:t/3.68,w,h,pose:{left:99-t*14,alt:11.67+Math.sin(t)-dive*5,vs:-9*dive,on:0}});
        return;
      }
      const q=t-3.68,v=sm(.09,1.2,q),u=Math.max(0,q-1.07),snap=Math.abs(Math.sin(u*12))*Math.exp(-3.6*u);
      const x=-97+180*v-21*snap;
      load.position.set(x,3+13*snap,12);
      load.rotation.set(.019*Math.cos(6*q),-.13+.13*v,.037*(1-v)-.124*snap);
      light.position.set(100,91,118);
      cam.position.set(50+32*v,72-38*v,(429-138*v-21*q)*Math.max(1,1.68*h/w));
      cam.aspect=w/h;cam.lookAt(V(x*.63,1,1));cam.rotateZ(.075-.104*v+.077*snap);
      cam.updateProjectionMatrix();cam.updateMatrixWorld();
      lens.render(r,t);
    },
    dispose(){strip.dispose();lens.dispose();clean(scene,m);}
  };
}
export class Dispatch extends Cut{
  constructor(){
    super({make:departure,dur:6.59,lines:[[.34,'阿岚','这药，一定要送到！'],[3.65,'',''],[4.98,'阿岚','怎么不响了？']],
      cues:[[2.49,()=>A.miss()],[3.16,()=>A.burst()],[4.79,()=>A.clang(.93)],[5.05,()=>A.seat()]]});
  }
  cancel(){}
}
