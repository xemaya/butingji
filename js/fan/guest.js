// 发动机外面的来客：结在外壳上的冰、渡鸦的无人机、掠过时的影子和乱流。
// 冰只有一种材质。厚薄由 uI 决定，薄的时候只剩零碎几片。
import { THREE as T, V, TAU, grp, mesh, mg, at, tube, clamp, lerp, rnd, sm } from '../kit.js';
import { L } from './layout.js';
import { B, X, skin, batch } from './metal.js';

function frost(grain,thick){
  const uI={value:0},uC={value:0};
  const m=new T.MeshStandardMaterial({color:0xe6f6ff,roughness:.34,metalness:.02,envMapIntensity:1.1,emissive:0x2f6f93,emissiveIntensity:.34,transparent:true,opacity:.93,side:T.DoubleSide});
  m.onBeforeCompile=q=>{
    q.uniforms.uI=uI;q.uniforms.uC=uC;
    q.vertexShader=`uniform float uI;varying float vK;varying vec3 vP;
      float lump(vec3 p){return .5+.25*sin(p.x*${grain.toFixed(1)}+2.*sin(p.y*7.1))+.25*sin(p.z*${(grain*.83).toFixed(1)}+p.y*${(grain*.61).toFixed(1)}+1.7*sin(p.x*5.3));}
      `+q.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vK=lump(position);vP=position;transformed+=normal*uI*(${(thick*.2).toFixed(3)}+${thick.toFixed(3)}*vK*vK);`);
    q.fragmentShader=`uniform float uI,uC;varying float vK;varying vec3 vP;
      `+q.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(1.-vK>uI*1.45-.05)discard;
      float rift=abs(sin(vP.y*9.+3.*sin(vP.z*4.))*sin(vP.z*7.+2.*sin(vP.x*8.)));
      if(rift<uC*.17)discard;
      diffuseColor.rgb*=mix(vec3(.42,.66,.82),vec3(1.04),smoothstep(.15,.85,vK+.12*sin(vP.y*31.)*sin(vP.z*27.+vP.x*19.)));`);
  };
  m.customProgramCacheKey=()=>'frost'+grain+'/'+thick;
  return {m,uI,uC};
}

const veil=`varying vec2 c;uniform float pos,dark,gust,dir,time,near;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=c*2.-1.;float x=p.x*dir+p.y*.28;
  float shade=dark*smoothstep(.62,.0,abs(x-pos))*.8;
  float y=p.y-dir*p.x*.22+.10*sin(p.x*4.-time*7.);
  float s=pow(n(vec2(p.x*2.2*dir+time*8.,y*26.)),4.)+.6*pow(n(vec2(p.x*1.2*dir+time*5.,y*9.+3.)),5.);
  float w=gust*s*(.95-.5*near);
  float a=max(shade,w);
  gl_FragColor=vec4(mix(vec3(.004,.012,.022),vec3(.78,.92,1.),w/(a+.001)),a);
}`;

// 三角翼、机腹热探头、尾推。暗背景里靠边灯认形状。
function drone(P){
  const g=grp(),o=batch(g),foil=new T.Shape();
  for(const [x,y] of [[-.9,0],[.15,.34],[.62,1.12],[.86,1.12],[.6,.26],[.74,0],[.6,-.26],[.86,-1.12],[.62,-1.12],[.15,-.34]])foil.lineTo(x,y);
  const wing=new T.ExtrudeGeometry(foil,{depth:.07,bevelEnabled:false});
  o.add(P.wing,at(wing,0,0,0,Math.PI/2));
  o.add(P.hull,B(-.08,.05,0,1.1,.21,.36,.09),B(.55,.22,.31,.33,.33,.045,.02),B(.55,.22,-.31,.33,.33,.045,.02));
  o.add(P.eye,B(-.65,.02,0,.11,.09,.2,.03),B(.74,-.03,1.08,.13,.05,.08),B(.74,-.03,-1.08,.13,.05,.08));
  o.add(P.jet,X(.72,.05,0,.085,.2,10));
  o.bake();return g;
}

export class Guest {
  constructor(root){
    this.root=grp();root.add(this.root);
    // 唇口整圈、朝人一侧的外壳、两根外露管。三片一起厚薄。
    const coat=this.coat=frost(13,.15),pipes=this.pipes=frost(23,.07);
    const lip=skin([[-4.13,1.93],[-4.33,1.945],[-4.45,1.985],[-4.482,2.04],[-4.468,2.1],[-4.42,2.145],[-4.2,2.215],[-3.86,2.232],[-3.6,2.24]],0,TAU,150);
    const spikes=[];
    for(let i=0;i<26;i++){
      const a=(i+.37*Math.sin(i*7.1))/26*TAU,h=.16+.2*Math.abs(Math.sin(i*3.7));
      spikes.push(at(new T.ConeGeometry(.045,h,6),-4.47-h*.2,2.03*Math.cos(a)-h*.35,2.03*Math.sin(a)));
    }
    this.spikes=mesh(mg(spikes),coat.m,false);
    this.lip=mesh(lip,coat.m,false);
    const hose=[[-3.07,1.22,1.01],[-2.42,1.135,1.149],[-1.39,1.271,1.016],[-.47,1.34,.967],[.74,1.42,.89],[2.56,1.194,.872]];
    this.line=mesh(mg([tube(hose,.106,72,9),tube([[.507,1.4,.88],[.614,1.23,1.062],[.71,.57,1.076],[1.57,.55,1.094],[1.75,.89,.92]],.062,40,8)]),pipes.m,false);
    this.root.add(this.lip,this.spikes,this.line);
    // 坏处上的冰帽，最多同时四顶。
    this.caps=Array.from({length:4},()=>{
      const f=frost(27,.12),o=mesh(new T.SphereGeometry(.27,44,30),f.m,false);
      o.scale.set(1,1,.62);o.visible=false;o.renderOrder=2;f.m.opacity=.80;this.root.add(o);return {o,...f,f:null};
    });
    const P={
      wing:new T.MeshStandardMaterial({color:0x56646f,metalness:.35,roughness:.46,emissive:0x141f28,side:T.DoubleSide}),
      hull:new T.MeshStandardMaterial({color:0x2a343d,metalness:.45,roughness:.4,emissive:0x0d151b}),
      eye:new T.MeshBasicMaterial({color:0xff3b22}),jet:new T.MeshBasicMaterial({color:0x86d2ff}),
    };
    this.eye=P.eye;
    // 撞碎以后的翼片和壳子，最多同时十四块
    const flake=new T.BoxGeometry(.52,.045,.24),chunk=new T.BoxGeometry(.24,.16,.2);
    this.bits=Array.from({length:14},(_,i)=>{const m=mesh(i%3?flake:chunk,i%2?P.wing:P.hull,false);m.visible=false;this.root.add(m);return m;});
    const one=drone(P);
    this.drones=[one,one.clone(),one.clone()];
    this.drones.forEach(d=>{d.visible=false;this.root.add(d);});
    const u=this.u={pos:{value:-2},dark:{value:0},gust:{value:0},dir:{value:1},time:{value:0},near:{value:0}};
    const q=this.veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 c;void main(){c=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:veil}));
    q.frustumCulled=false;q.renderOrder=5;this.root.add(q);
    this.reset();
  }
  reset(){
    this.coat.uI.value=this.coat.uC.value=this.pipes.uI.value=0;
    for(const c of this.caps){c.f=null;c.uI.value=0;c.o.visible=false;}
    for(const m of this.bits)m.visible=false;
    for(const d of this.drones){d.visible=false;d.rotation.set(0,0,0);d.scale.setScalar(1);}
    this.eye.color.setHex(0xff3b22);
    this.u.dark.value=this.u.gust.value=0;this.veil.visible=false;
    this.lip.visible=this.spikes.visible=this.line.visible=false;
  }
  // 冰：整圈多厚、裂了几成、坏处各盖了多少
  ice(all,crack,faults,rule){
    const on=all>.02;this.lip.visible=this.line.visible=on;this.spikes.visible=all>.5;
    this.coat.uI.value=all;this.coat.uC.value=crack;this.pipes.uI.value=Math.min(1,all);
    this.spikes.scale.setScalar(1);
    for(const c of this.caps)if(c.f&&(c.f.done||c.f.dead||!faults.includes(c.f)))c.f=null;
    for(const f of faults){
      if(!f.icy||f.done||f.id==='crust'||this.caps.some(c=>c.f===f))continue;
      // 阀门上盖两块：靠火的一块先透亮，另一块还白着
      for(const side of f.id==='gate'?[1,-1]:[0]){
        const c=this.caps.find(c=>!c.f);
        if(c){c.f=f;c.side=side;c.o.position.copy(f.mid?f.mid():f.pos);c.o.position.z+=.04;c.o.position.x+=side*.15;}
      }
    }
    for(const c of this.caps){
      const v=c.f?clamp(c.f.ice+(c.side<0?.14:c.side>0&&rule?.roast(c.f)?-.32*(1-c.f.ice)-.1:0)):0;
      c.o.visible=!!c.f&&c.f.ice>.03&&v>.02;c.uI.value=v;
      c.m.opacity=c.side>0?.34+.46*v:.80;
    }
  }
  drips(fx,p,wide,n){
    for(let i=0;i<n;i++)fx.add({ty:3,x:p.x+rnd(-wide,wide),y:p.y+rnd(-.12,.05),z:p.z+rnd(-.05,.12),vx:rnd(.2,1.1),vy:rnd(-.5,.1),vz:rnd(.1,.5),g:6,s0:rnd(.022,.05),s1:.014,life:rnd(.4,.85),c:[.42,.74,.95],a:.9});
  }
  shards(fx,p,n,v){
    for(let i=0;i<n;i++)fx.add({ty:3,x:p.x+rnd(-.2,.2),y:p.y+rnd(-.3,.3),z:p.z+rnd(-.2,.2),vx:rnd(-.4,1)*v,vy:rnd(-.5,1)*v,vz:rnd(0,.8)*v,g:7,s0:rnd(.04,.12),s1:.03,life:rnd(.5,1.1),c:[.85,.96,1.05],a:1});
  }
  // 从 p 炸出 n 块碎片，v 是一起往哪边带
  scrap(p,n,v,s=1){
    for(const m of this.bits){
      if(n<=0)break;if(m.visible)continue;n--;
      const a=rnd(TAU),q=rnd(1.1,2.6)*s;
      m.visible=true;m.position.copy(p);m.rotation.set(rnd(TAU),rnd(TAU),rnd(TAU));m.scale.setScalar(rnd(.6,1.25));
      Object.assign(m.userData,{t:rnd(1.2,1.9),smoke:0,v:V(Math.cos(a)*q+v.x,Math.sin(a)*q+.8+v.y,rnd(-.6,1.2)+v.z),w:V(rnd(-9,9),rnd(-9,9),rnd(-9,9))});
    }
  }
  scraps(dt,fx){
    for(const m of this.bits){
      if(!m.visible)continue;const u=m.userData;
      if((u.t-=dt)<=0){m.visible=false;continue;}
      u.v.y-=3.2*dt;m.position.addScaledVector(u.v,dt);m.rotation.x+=u.w.x*dt;m.rotation.y+=u.w.y*dt;m.rotation.z+=u.w.z*dt;
      if(u.t<.3)m.scale.multiplyScalar(Math.max(0,1-dt*5));
      if((u.smoke-=dt)<=0){u.smoke=.09;fx.fire(m.position,1,.5);}
    }
  }
  // 掠过：按屏幕走，推近维修时也看得见它从上沿飞过去。
  fly(G,i,k,dir,lift=0){
    const d=this.drones[i];
    if(k<=0||k>=1){d.visible=false;return;}
    const D=Math.max(1.4,(G.dist||6)*.62),x=G.w*(.5+dir*(.72-1.44*k)),y=G.h*(.30+lift-.20*Math.sin(k*Math.PI));
    d.visible=true;d.position.copy(G.wld(x,y,D));
    const px=G.h*(.16+.12*Math.sin(k*Math.PI));d.scale.setScalar(px*D*2*Math.tan(Math.PI/10)/G.h);
    d.rotation.set(-.55*dir-.35*dir*Math.cos(k*Math.PI),dir>0?.22:Math.PI-.22,.10*dir);
  }
  frame(G,dt){
    const r=G.state==='menu'?null:G.rule;
    if(!r){if(this.lip.visible||this.veil.visible||this.drones.some(d=>d.visible))this.reset();return;}
    this.u.time.value=G.now%600;this.u.near.value=G.near||0;
    r.show?.(this,dt,G);this.scraps(dt,G.fx);
    this.veil.visible=this.u.dark.value>.01||this.u.gust.value>.01;
  }
}
export { V, TAU, clamp, lerp, sm };
