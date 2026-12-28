// 雪线下的冷杉。树梢高度随实际离地间隙变化，飞行进尺决定近远两坡的视差。
// 同一株树的树干、针叶和覆雪拼成一份顶点色模型，一次画整片。
import {THREE as T,TAU,sm,clamp} from './kit.js';

function fir(){
  const pos=[],tint=[];
  function triangle(a,b,c,col,shade){
    const color=new T.Color(col).multiplyScalar(shade);
    for(const v of [a,b,c]){pos.push(...v);tint.push(color.r,color.g,color.b);}
  }
  for(let row=0;row<7;row++){
    const x=row*.003,y=-1+row*.126,d=.263-row*.029,h=row===6?.225:.299;
    const apex=[x-.016,y+h,.019],snow=[x-.016,y+h+.014,.019];
    const ring=(k,t)=>{
      const a=k*TAU/9+row*.611,r=d*(.91+.15*Math.sin(k*3.172+row))*t;
      return [x+Math.cos(a)*r,y+h*(1-t)+Math.cos(k*7.17+row)*.019,Math.sin(a)*r];
    };
    for(let i=0;i<9;i++){
      const j=(i+1)%9,light=.78+.21*Math.sin(i*2.987+row*4.788);
      triangle(apex,ring(j,1),ring(i,1),0x132b31,light);
      triangle(snow,ring(j,.71),ring(i,.64+.17*Math.sin(2.664*i)),0x7e97aa,light);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  return g;
}
const hash=i=>(Math.sin(i*77.2366)*43758.6462%1+1)%1;
export class Pines{
  constructor(root){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true});
    this.o=new T.InstancedMesh(fir(),mat,108);
    this.o.renderOrder=-2;this.o.frustumCulled=false;this.o.visible=false;
    this.q=new T.Object3D();root.add(this.o);
  }
  step(G){
    const s=G.sim,o=this.o,q=this.q;
    const power=sm(2260,2920,s.x)*(1-sm(3390,3550,s.x));
    o.visible=power>.001&&G.near<.88&&G.view==='all'&&!G.over;
    if(!o.visible)return;
    o.material.opacity=power*(1-sm(.1,.85,G.near));
    const rise=clamp((141-s.clear)/119);
    for(let i=0;i<o.count;i++){
      const a=hash(i+3.3),b=hash(i+2.9),c=hash(i+17.2);
      const u=(18+b+s.x/(i%2?340:510))%1;
      const x=(i%2?1:-1)*(5.36+27*a);
      const z=-36+u*39;
      q.position.set(x,-9.45+rise*4+2.2*hash(i+8.1)+1.18*u-2.2*(1-u),z);
      q.scale.setScalar((5+c*6)*(.65+.35*u)*sm(0,.14,u)*(1-sm(.89,1,u)));
      q.rotation.set(.08*c,a*TAU,(b-.5)*.19+.021*Math.sin(G.now*6+c));
      q.updateMatrix();o.setMatrixAt(i,q.matrix);
    }
    o.instanceMatrix.needsUpdate=true;
  }
  dispose(){this.o.dispose();}
}
