// 沿轴的旋转面与有断口的短舱共用一个构造器。每组按材质合批。
import { THREE as T, TAU, at, box, cyl, tube, mg, mesh } from '../kit.js';
export const Q=TAU/4;
export const B=(x,y,z,w,h,d,r=0)=>at(r?box(w,h,d,r):new T.BoxGeometry(w,h,d),x,y,z);
export const Z=(x,y,z,r,h,n=20)=>at(cyl(r,h,n),x,y,z,Q);
export const X=(x,y,z,r,h,n=32)=>at(cyl(r,h,n),x,y,z,0,0,-Q);
export const O=(x,y,z,r,t,n=42)=>at(new T.TorusGeometry(r,t,7,n),x,y,z);
export const rim=(x,r,t,n=60)=>at(new T.TorusGeometry(r,t,7,n),x,0,0,0,Q);
export const circ=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
export const row=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*TAU/n,i));
export const rail=(x,r,from,to,w,n=28)=>tube(row(n+1,(_,i)=>[x,...circ(r,from+(to-from)*i/n)]),w,n,7);
export function batch(root) {
  const map=new Map();
  return {
    add(m,...geo){if(!map.has(m))map.set(m,[]);map.get(m).push(...geo);},
    bake(shadows=false){
      for(const [m,a] of map){
        const g=mg(a);a.forEach(q=>q.dispose());
        root.add(mesh(g,m,shadows));
      }
      map.clear();return root;
    },
  };
}
function geom(p,uv,i){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(i);
  g.computeVertexNormals();return g;
}
// x 和半径按外面从左向右、里面从右向左排。允许把朝观察者的一面切掉。
export function skin(profile,from=0,to=TAU,n=60){
  const p=[],uv=[],idx=[];
  for(const [k,[x,r]] of profile.entries()){
    for(let j=0;j<=n;j++){
      const a=from+(to-from)*j/n;
      p.push(x,...circ(r,a));uv.push(j/n,(x+5)/8);
      if(j>0&&k>0){const b=p.length/3-1;idx.push(b-n-2,b-n-1,b,b-n-2,b,b-1);}
    }
  }
  return geom(p,uv,idx);
}
export const ring=(x0,x1,r0,r1=r0,t=.052,n=56)=>skin([
  [x0,r0-t],[x0,r0-.013],[x0+.012,r0],[x1-.012,r1],
  [x1,r1-.012],[x1,r1-t],[x0,r0-t],
],0,TAU,n);
// 从根部到叶尖连续改变弯度、后掠和扭角。正反面都有厚度，截面随半径收薄。
export function blade(x,r0,r1,n,w,reverse,hero){
  const a=[],uv=[],idx=[],steps=hero?13:4,m=hero?18:8;
  for(let j=0;j<=steps;j++) {
    const v=j/steps,r=r0+(r1-r0)*v;
    const span=(TAU/n)*(.91+.015*Math.sin(Math.PI*v));
    const sweep=(hero?.24:.13)*v*v-(hero?.17:.04)*v;
    for(let i=0;i<=m;i++) {
      const phi=TAU*i/m,u=(1-Math.cos(phi))*.5;
      const h= Math.sin(phi)*(.058-.026*v)*(1.32-u*.61);
      const angle=(u-.5)*span*(hero?(1.03+.06*v):.87)+sweep+h*w/r*.76;
      const xx=x+w*((u-.5)*(.97-.40*v)+.116*Math.sin(Math.PI*u)+.19*v*v+h);
      const k=a.length/3;a.push(xx,...circ(r,angle*reverse));uv.push(u,v);
      if(j>0&&i>0){
        const t=[k-m-2,k-1,k,k-m-2,k,k-m-1];idx.push(...(reverse<0?t.reverse():t));
      }
    }
  }
  return geom(a,uv,idx);
}
export function vanes(x,ri,ro,n,w,rev=1,hero=false){
  const q=blade(x,ri,ro,n,w,rev,hero);
  const g=mg(row(n,a=>q.clone().rotateX(a)));
  q.dispose();return g;
}
export function palette(M){
  const weather=(color,roughness,metalness,cast=false)=>{
    const m=new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:1.17});
    if(cast){m.roughnessMap=M.cast.roughnessMap;m.bumpMap=M.enamel.bumpMap;m.bumpScale=.034;m.roughness*=1.51;}
    return m;
  };
  const blade=(color,ro)=>{const m=weather(color,ro,.80);m.side=T.DoubleSide;return m;};
  const hot=(hex,glow)=>new T.MeshStandardMaterial({color:hex,emissive:glow,emissiveIntensity:.85,roughness:.38,metalness:.78});
  return {
    steel:weather(0x96a5b3,.36,.91),haze:weather(0x526c7c,.49,.68,true),
    coat:weather(0xd7e4ea,.29,.63,true),blue:weather(0x125172,.44,.56,true),
    dark:weather(0x182a39,.53,.51,true),night:weather(0x07151c,.61,.38),
    white:weather(0xe2f4ff,.22,.82),cool:weather(0x7b9eaf,.36,.80),
    glass:weather(0x132232,.18,.87),bronze:weather(0x956446,.44,.86,true),
    gold:weather(0xefaa46,.35,.80),yellow:weather(0xffb83f,.41,.24),
    red:weather(0xad3817,.54,.58),iron:weather(0x4a4240,.50,.71,true),
    main:blade(0x83aabe,.325), compressor:blade(0x88abbb,.38), vane:blade(0x395979,.44),
    thermal:blade(0xb2673b,.33), rear:blade(0x7e5b4e,.50),
    orange:hot(0x753528,0xff4714), ember:hot(0x763728,0xbd2107),ice:hot(0x165269,0x20d4fe),
    coolant:weather(0x0c92a8,.40,.50),
  };
}
