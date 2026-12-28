// 箭体里会动的东西：燃料的液面、阀旁边往下沉的冷气、挡星空的遮光板。箭壳和里面的家当在精模里（model.js）
import { THREE, V, clamp, lerp, damp, at, mg } from '../kit.js';
import L from './layout.js';
import { U, COMMON, DIM } from './glsl.js';
const H = L.hull, T = L.tank, DOME = .62, TI = T.r - .05, X0 = H.x0;
// 液面高低：整体倾一点，加上几道来回走的波。正面、水平面用同一条公式，两张面才合得上
export const WAVE = `float sf(float x,float z){float q=x+6.7;return uLv+uSl.x*q+uSl.y*z+(sin(x*5.1+z*2.+t*3.1)+.6*sin(x*11.3-z*3.-t*5.3)+.35*sin(x*23.+t*8.1))*(.0055+uSl.z)+sin(q*.592+.0)*uSl.z*3.*sin(t*2.6);}
// 离最近的油面多深，油里面是正的。平时油躺在下面；uSb 开着的时候是一整团，在箱子里左右走
float dp(vec3 p){if(uSb.w<.5)return sf(p.x,p.z)-p.y;float w=(sin(p.y*5.1+t*3.1)+.6*sin(p.y*11.3-t*5.3)+.35*sin(p.y*23.+t*8.1))*(.010+uSb.z)+sin(p.y*2.3+t*2.6)*uSb.z*3.,q=.16*p.y*p.y;return min(p.x-uSb.x-q-w,uSb.y-q+w-p.x);}
float RR(float x){float q=max(0.,max((x-(${(T.x - DOME).toFixed(3)}))/${(DOME - .05).toFixed(3)},(${(T.x0 + DOME).toFixed(3)}-x)/${DOME}));return ${TI.toFixed(3)}*sqrt(max(0.,1.-q*q));}`;
const liquid = front => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: `uniform float uLv,t;uniform vec3 uSl;uniform vec4 uSb;${WAVE}out vec3 vP;void main(){vP=position;${front ? '' : 'vP.y=sf(vP.x,vP.z);'}gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
  fragmentShader: `${COMMON}${WAVE}in vec3 vP;out vec4 oC;void main(){${front ? `float d=dp(vP),R=RR(vP.x);if(d<0.||length(vP.yz)>R||uSb.w>.5&&vP.z>0.)discard;
 float e=R-abs(vP.y);vec3 c=mix(vec3(.030,.215,.330),vec3(.0025,.026,.066),1.-exp(-d*1.9));c*=mix(.45,1.,ss(0.,.22,e));
 float ray=pow(n1(vec2((vP.x+vP.y*.35)*2.1+t*.10,.5)),2.)*exp(-d*2.2);c+=vec3(.035,.15,.20)*ray; // 从液面透下来的光
 vec2 b=vec2((vP.x+vP.z)*9.,vP.y*9.-t*2.2),bi=floor(b);float r=h1(bi);b=fract(b)-.5-(vec2(h1(bi+7.),h1(bi+3.))-.5)*.6;float bb=ss(.10*r+.02,.0,abs(length(b)-.10*r))*step(.90,r)*ss(1.6,.2,d);c+=vec3(.10,.26,.32)*bb;
 float ln=.7+.6*n1(vec2(vP.x*3.-t*.9,t*.5));c+=vec3(.85,1.35,1.45)*ss(.022,.004,d)*ln+vec3(.05,.20,.26)*ss(.15,.02,d);c+=(heatc(uT.x)*.03+uFl*.2)*ss(-6.,-4.2,vP.x);c*=mix(.05,1.,uKy)+.12*uLw*(1.-uKy);oC=vec4(c*dimk(),mix(.62,.84,1.-exp(-d*1.6)));`
    : `if(length(vP.yz)>RR(vP.x))discard;vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));if(N.y<0.)N=-N;N=normalize(N+vec3(n1(vP.xz*9.+t*.8)-.5,0.,n1(vP.zx*9.-t*.7)-.5)*.35);vec3 v=normalize(uCam-vP);float F=.03+.97*pow(1.-max(dot(N,v),0.),5.);vec3 r=reflect(-v,N);vec3 c=vec3(.022,.135,.20)+(vec3(.10,.12,.13)+vec3(1.6,1.7,1.8)*ss(.55,.95,r.y+.25*sin(r.x*9.)))*F*1.6;c*=mix(.05,1.,uKy)+.12*uLw*(1.-uKy);oC=vec4(c*dimk(),.92);`}}` });
function fog() { // 冷气：每个阀后面一团往下沉的白汽，三团一次画完
  const g = mg(L.valves.map(([x, y]) => { const q = new THREE.PlaneGeometry(2.3, 1.9); q.translate(x, y - .22, -.52); return q; })), id = new Float32Array(g.attributes.position.count); for (let i = 0; i < id.length; i++) id[i] = Math.floor(i / 6); g.setAttribute('id', new THREE.BufferAttribute(id, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: U, vertexShader: 'in float id;out vec2 q;out float k,s;uniform vec3 uI;void main(){q=uv*2.-1.;s=id*7.3;k=id<.5?uI.x:id<1.5?uI.y:uI.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${COMMON}in vec2 q;in float k,s;out vec4 oC;void main(){XC vec2 p=q*vec2(2.1,1.5)+vec2(s,t*.20);float n=fb(p*1.4+fb(p*1.9+t*.11)*1.1+vec2(0.,t*.12)),f=max(0.,1.-dot(q,q));oC=vec4(vec3(.50,.63,.71)*dimk()*mix(.10,1.,uKy),smoothstep(.40,.86,n)*f*smoothstep(.15,.95,k)*.50);}` })); m.renderOrder = 1.8; m.frustumCulled = false; return m;
}
export class Hull {
  constructor() {
    const R = this.root = new THREE.Group(), x1 = H.x1, W = T.x - X0, mid = (T.x + X0) / 2; this.sl = { x: 0, v: 0, z: 0, w: 0, a: 0, f: 0 };
    // 遮光板：箭壳上下两侧不露星空和地球，只在尾巴后面渐渐放开。标题画面没有它，开局跟着镜头渐渐盖上
    const sh = this.shade = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { x1: { value: x1 }, k: { value: 1 } }, vertexShader: 'varying float x;void main(){vec4 p=modelMatrix*vec4(position,1.);x=p.x;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying float x;uniform float x1,k;void main(){gl_FragColor=vec4(.0035,.0062,.0085,k*(1.-smoothstep(x1-.1,x1+1.3,x)));}' })); sh.position.set(-10, 0, -H.r - .1); sh.renderOrder = -1; R.add(sh);
    const top = at(new THREE.PlaneGeometry(W, TI, 72, 6), mid, 0, -TI / 2, -Math.PI / 2), end = at(new THREE.PlaneGeometry(TI, TI * 2), X0 + .012, 0, TI / 2 - .03, 0, Math.PI / 2), face = new THREE.Mesh(mg([at(new THREE.PlaneGeometry(W, TI * 2), mid, 0, -.02), end]), liquid(true)), lid = new THREE.Mesh(top, liquid(false)); this.lid = lid; lid.renderOrder = 1; face.renderOrder = 1.5; lid.frustumCulled = face.frustumCulled = false; R.add(lid, face, fog());
  }
  frame(G, F0, dt) {
    const s = G.sim, k = this.shade.material.uniforms.k.value = G.show && (G.show.active || G.ep.film) ? G.show.shade : clamp(G.state === 'menu' ? 1 - G.ct : G.time / 1.2); this.shade.visible = k > .01;
    const q = G.state === 'play' && G.hud && G.hud.box && G.hud.box.solid, a = q && q[0], b = q && q[6] || a, px = G.w / G.pw; if (a) U.uHd.value.set(Math.min(a.l, b.l), Math.max(a.r, b.r), Math.min(a.t, b.t) + 6, a.b); else U.uHd.value.set(-999, -900, -999, -900); U.uPx.value.set(px, G.h);
    this.lid.visible = U.uSb.value.w < .5;
    // 液面的晃动：推力一变、箭体一震就晃起来，慢慢停下。水平方向像一只倒挂的摆
    const o = this.sl, h = Math.min(dt, .033) * (G.slow || 1), th = (s.thrust ?? 1), kick = (th - (o.th ?? th)) * 6 + (G.shake > 3 ? Math.sin(G.now * 21) * G.shake * .05 : 0); o.th = th; o.v += (-o.x * 7 - o.v * .55 + (s.lean && !s.off ? .10 : 0)) * h + kick * h * 1.2; o.x = clamp(o.x + o.v * h, -.07, .07); o.z = damp(o.z, (s.lean && !s.off ? .012 : 0) + (s.off ? .03 : 0) + Math.min(.02, Math.abs(o.v) * .10) + Math.min(.02, (G.shake || 0) * .0015), 3, h); U.uSl.value.set(o.x, o.v * .12, o.z);
    U.uI.value.set(...(G.show && G.show.active ? s.ice : [0, 1, 2].map(k => G.icy(k)))); U.uLv.value = lerp(-TI * .93, TI * .84, clamp(s.fuel / F0));
  }
}
