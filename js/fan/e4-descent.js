import { THREE as T,V,grp,at,mg,mesh,cyl,tube,clamp,sm,lerp,TAU } from '../kit.js';
import { relief } from './freight.js';

// 伞衣由二十片分瓣组成。伞绳跟着伞缘铺开，受力端始终留在履带车托板上。
function canopy(n){
  const root=grp(),cap=grp(),cloth=[[],[]],points=[],rope=[],gold=n?0xffc144:0xf96431;
  const tex=color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.8,metalness:0});
  root.add(cap);
  const N=20,band=(i,j,k)=>{
    const a=TAU*(i+j/4)/N,b=.104+k*.166;
    const r=3.35*Math.sin(b)*(1+.066*Math.sin(j*Math.PI/4));
    return [r*Math.cos(a),1.82*Math.cos(b),r*Math.sin(a)];
  };
  for(let i=0;i<N;i++){
    const a=cloth[i%4===0?1:0];
    for(let x=0;x<4;x++)for(let y=0;y<8;y++){
      const p=band(i,x,y),q=band(i,x+1,y),r=band(i,x+1,y+1),s=band(i,x,y+1);
      a.push(...p,...q,...r,...p,...r,...s);
    }
    points.push(band(i,0,8));
    rope.push(tube(Array.from({length:9},(_,k)=>band(i,0,k)),.018,12,5));
  }
  for(let i=0;i<2;i++){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(cloth[i],3));geo.computeVertexNormals();
    cap.add(mesh(geo,tex(i?gold:0xfaf1d9),false));
  }
  cap.add(mesh(mg(rope),tex(0xaaa199),false));
  const row=new T.BufferGeometry(),p=new T.Float32BufferAttribute(new Float32Array(points.length*6),3);
  row.setAttribute('position',p);
  const lines=new T.LineSegments(row,new T.LineBasicMaterial({color:0xd9e2e1,transparent:true,opacity:.93}));
  lines.frustumCulled=false;root.add(lines);
  const swing=(opening,direction,fall)=>{
    const x=-direction*1.44*sm(.05,.56,opening);
    const height=6.19*opening+.28-1.38*fall;
    cap.scale.set(Math.max(.016,opening),Math.max(.001,opening*(1-fall)),Math.max(.01,opening));
    cap.position.set(x,height,0);
    points.forEach(([a,b,c],i)=>{
      p.setXYZ(i*2,a<0?-1.25:1.25,.26,c<0?-.686:.686);
      p.setXYZ(i*2+1,x+a*opening,height+b*opening*(1-fall),c*opening);
    });
    p.needsUpdate=true;
  };
  return {root,swing};
}

export function convoy(scene){
  const units=[0,1].map(i=>{
    const car=relief(i),chute=canopy(i),sledge=grp();
    const frame=mesh(new T.BoxGeometry(3.58,.14,1.94),new T.MeshStandardMaterial({color:0x2a343c}),false);
    frame.position.y=-.07;
    sledge.add(car,chute.root,frame);
    for(let d of [-1,1]){
      const beam=mesh(at(cyl(.025,1.64,20,.53),2.36,1.06,.538*d,0,0,TAU/4),
        new T.MeshBasicMaterial({color:0xffcd75,transparent:true,opacity:.12,blending:T.AdditiveBlending,depthWrite:false}),false);
      car.add(beam);
    }
    scene.add(sledge);
    const shade=mesh(new T.CircleGeometry(1,28).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({color:0x12202a,transparent:true,opacity:.31,depthWrite:false}),false);
    scene.add(shade);
    return {car,chute,sledge,shade};
  });
  const flakes=new T.BufferGeometry();
  const seq=new Float32Array(2700*3);
  for(let i=0;i<seq.length;i++)seq[i]=(Math.sin(i*453.348)*195.385%1);
  flakes.setAttribute('position',new T.BufferAttribute(seq,3));
  const snow=new T.Points(flakes,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{t:{value:0},wind:{value:0}},
    vertexShader:`uniform float t,wind;varying float v;
    void main(){vec3 p=position*vec3(24.,19.,35.);
     p.y=mod(p.y-2.8*t,31.);p.x=mod(p.x+t*wind,49.)-24.;
     vec4 q=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*q;gl_PointSize=clamp(26./max(.5,-q.z),.6,5.);
     v=.67*(1.-smoothstep(22.,50.,-q.z))*smoothstep(.1,2.,-q.z);}`,
    fragmentShader:`varying float v;void main(){gl_FragColor=vec4(.82,.90,1.,v*(1.-smoothstep(.13,.5,length(gl_PointCoord-.5))));}`
  }));
  snow.frustumCulled=false;scene.add(snow);
  const drift=mesh(mg(Array.from({length:13},(_,i)=>{
    const x=-20+i*3.2;
    return new T.IcosahedronGeometry(1,2).scale(5.7,1.3+1.22*Math.sin(i*2)**2,4.5)
      .translate(x,.13,-30+1.82*Math.cos(i*3));
  })),new T.MeshLambertMaterial({color:0xe7f2f9}),false);
  scene.add(drift);

  return (G,cam)=>{
    const d=G.rule.drop;
    if(!d)return;
    const end=G.state==='win',t=end?G.finishTime:d.timer;
    const j=d.index-1;
    const fall=clamp((t-1.69)/4.82);
    const open=sm(.02,.22,fall),ground=sm(.88,.998,fall);
    const f=sm(0,7,t);
    const x0=i=>(i?2.69:-2.69)+clamp((d.landed[i]||0)/18,-1.68,1.68);
    const z0=i=>-4.28+(i?2.22:-1.46)+Math.abs(d.landed[i]||0)*.124;
    const x=x0(j),z=z0(j),dir=Math.sign(d.struck[j]?.wind||1);
    snow.material.uniforms.t.value=G.now;snow.material.uniforms.wind.value=d.wind*.62;
    const y=lerp(15.5,0,.53*sm(0,.38,fall)+.47*sm(.33,.95,fall));
    for(let i=0;i<2;i++){
      const m=units[i],landing=!end&&i===j;
      m.sledge.visible=m.shade.visible=i<=j;
      const v=end?f:0;
      const u=landing?y:0;
      const a=x0(i)+(landing?(fall-1)*dir*6.9:0)+v*(i?4.6:-4.6);
      const b=z0(i)+(landing?(fall-1)*2.85:0)-v*(i?18:20);
      m.sledge.position.set(a,.185+u,b);
      m.sledge.rotation.z=landing?.11*Math.sin(9*fall)*sm(0,.25,open)*(1-ground):0;
      m.sledge.rotation.y=TAU/4+lerp(0,i?-.35:.35,v)+.15*dir*(landing?1-ground:0);
      m.car.position.y=end?.038*Math.sin(25*t+i)*Math.sin(f*Math.PI):0;
      m.shade.position.set(a,.052,b);m.shade.scale.set(1.31+u*.056,1,2.21+u*.08);
      m.shade.material.opacity=.56*clamp(1-u/23);
      m.chute.root.visible=landing&&fall<1;
      m.chute.swing(open,dir,ground);
    }
    if(end){
      // 从车头绕到两台车背后，镜头越过履带，望向雪里的帐篷。
      const angle=sm(0,6.61,t)*Math.PI;
      cam.position.set(13.5*Math.sin(angle),2.49+4.86*f,-15.57+10.4*f-3.54*Math.cos(angle));
      cam.lookAt(V(0,1.27,-4.2-13.52*f));
    }else{
      const cx=x+(fall-1)*dir*5.7;
      cam.position.set(cx+4.72,4.56+y*.91,z+18.16-.87*fall);
      cam.lookAt(V(cx,y+3.84-1.7*ground,z));
    }
  };
}

