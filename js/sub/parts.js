// 坏处长什么样：缠着的绳子、海泥、脏油、接线盒里的水、拆下来的板，还有壳子里面才有的东西（夹层里的气泡、浮力块里的水、四只阀芯）
// 都照着 G.bits 画，规则在 faults.js。船身是烘好的一整块，这里是另外加上去的
import { THREE, V, TAU, clamp, lerp, damp, rnd, cyl, mesh, grp, ext, hole, disc, cvTex } from '../kit.js';
import { U, COMMON } from './glsl.js';
import { inner, plate, KEEP } from '../xray.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP } from './sim.js';
import { S as A } from './audio.js';

// ---------- 铜圈 ----------
// 先画一张高低图（亮的凸，暗的凹），再算出法线和颜色。k 是字母，别的机器换一个字母就能用
export const CROW = 'M3 25 C9 15 18 11 29 11 C35 3 50 2 58 11 C64 19 74 23 85 30 C98 38 109 48 124 63 L110 60 L118 71 L101 64 L105 73 L89 66 C84 68 80 69 76 69 L78 82 L87 86 L69 86 L74 83 L71 70 L64 70 L63 82 L70 86 L53 86 L59 83 L58 69 C45 65 36 54 34 43 L28 42 L32 37 L26 35 L29 31 L10 34 L25 27 C17 25 10 25 3 25 Z';
export function ringTex(k = 'A', n = 512) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), s = n / 512, R = 256; g.scale(s, s); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  const arc = (r, w, v) => { g.beginPath(); g.arc(R, R, r, 0, TAU); g.lineWidth = w; g.strokeStyle = v; g.stroke(); }; arc(243, 20, '#c8c8c8'); arc(98, 14, '#c8c8c8'); arc(226, 5, '#404040'); arc(111, 5, '#404040');
  g.fillStyle = '#b4b4b4'; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; if (Math.abs(Math.sin(a)) > .62) continue; g.beginPath(); g.arc(R + Math.cos(a) * 170, R + Math.sin(a) * 170, 4.2, 0, TAU); g.fill(); } // 两边一圈小点
  g.fillStyle = '#1c1c1c'; g.save(); g.translate(R - 74, 33); g.scale(1.17, 1.17); g.fill(new Path2D(CROW)); g.strokeStyle = '#8a8a8a'; g.lineWidth = 2.6; g.lineCap = 'round'; for (const d of ['M50 30 C62 33 78 42 98 57', 'M46 38 C57 42 70 49 86 59', 'M45 47 C53 52 62 56 73 61']) g.stroke(new Path2D(d)); g.fillStyle = '#c8c8c8'; g.beginPath(); g.arc(43, 15.5, 2.9, 0, TAU); g.fill(); g.restore();
  g.fillStyle = '#1c1c1c'; g.font = '900 118px "Noto Serif SC","Songti SC",Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, R, R + 176);
  const src = g.getImageData(0, 0, n, n).data; let H = new Float32Array(n * n), T; for (let i = 0; i < n * n; i++) H[i] = src[i * 4] / 255; const F = H.slice(); for (let q = 0; q < 2; q++) { T = H.slice(); for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) { let v = 0; for (let j = -2; j <= 2; j++) v += T[y * n + x + j] + T[(y + j) * n + x]; H[y * n + x] = v / 10; } }
  let r = 9; const rn = () => (r = r * 16807 % 2147483647) / 2147483647, W = new Float32Array(n * n); for (let i = 0; i < 260; i++) { let x = rn() * n, y = rn() * n; const a = rn() * TAU, l = 10 + rn() * 60, v = (rn() - .6) * .10; for (let j = 0; j < l; j++) { x += Math.cos(a); y += Math.sin(a); const p = (y | 0) * n + (x | 0); if (x > 0 && y > 0 && x < n && y < n) W[p] += v; } }
  const out = f => { const q = document.createElement('canvas'); q.width = q.height = n; const w = q.getContext('2d'), im = w.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = y * n + x, o = f(x, y, p); im.data.set([o[0] * 255, o[1] * 255, o[2] * 255, 255], p * 4); } w.putImageData(im, 0, 0); return q; }, h = (x, y) => H[clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1)];
  const col = cvTex(out((x, y, p) => { const d = clamp((.50 - F[p]) * 2.6), e = clamp((H[p] - .5) * 2), w = W[p], b = 1 + e * .16 + w; return [lerp(.90, .20, d) * b, lerp(.585, .10, d) * b, lerp(.43, .07, d) * b]; }), 1, true), nrm = cvTex(out((x, y) => { const a = (h(x - 1, y) - h(x + 1, y)) * 3.4, b = (h(x, y + 1) - h(x, y - 1)) * 3.4; return [clamp(.5 + a * .5), clamp(.5 + b * .5), .86]; })), rgh = cvTex(out((x, y, p) => { const v = clamp(.34 + (.5 - F[p]) * .9 - W[p] * 1.2, .22, .85); return [v, v, v]; }));
  return { col, nrm, rgh };
}
export function makeRing(k = 'A', R = .15) {
  const t = ringTex(k), g = ext(hole(disc(.97), 0, 0, .35), .22, .03, 72), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5); g.translate(0, 0, -.11); g.scale(R, R, R);
  const m = new THREE.MeshStandardMaterial({ map: t.col, normalMap: t.nrm, roughnessMap: t.rgh, metalness: 1, roughness: 1, envMapIntensity: 2.2 }); m.normalScale.set(1.1, 1.1); const o = mesh(g, m); return grp(o);
}


// ---------- 材质：受舱里的灯、手电、焊光照着 ----------
const LIT = `vec3 lit(vec3 p,vec3 n,int k){vec3 e=XC*uEx*.14*(.6+.4*n.y);if(k<6){vec3 d=uLq[k]-p;float q=dot(d,d);e+=(LC*uLp[k]*.62+RC*uRd[k]*.42)/(q*.7+.35)*(.35+.65*max(dot(n,d/sqrt(q)),0.));}e+=headl(p)*(.35+.65*max(dot(n,normalize(uHp-p)),0.));for(int i=0;i<2;i++){vec3 d=uAp[i].xyz-p;float q=dot(d,d);e+=uAc[i]*uAp[i].w/(q*7.+.05)*(.3+.7*max(dot(n,d/sqrt(q)),0.));}return e;}`;
const VS = 'out vec3 vP,vN;out vec2 vU;void main(){vU=uv;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}';
const skin = (body, u = {}, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: Object.assign({}, U, u), vertexShader: VS, fragmentShader: COMMON + LIT + 'in vec3 vP,vN;in vec2 vU;out vec4 oC;' + Object.entries(u).map(([k, v]) => `uniform ${typeof v.value === 'number' ? 'float' : v.value.isVector4 ? 'vec4' : 'vec3'} ${k};`).join('') + 'void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;' + body + '}', ...o });
const v1 = (v = 0) => ({ value: v }), v3 = p => ({ value: V(...p) }), quad = (w, h, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.frustumCulled = false; return o; }, C = L.comps.map(c => c.c);
const TWIST = 'float tw=fract(vU.x*46.+vU.y*3.);float g=.55+.45*smoothstep(.0,.35,tw)*smoothstep(1.,.6,tw);';

// ---------- 透视屏里的三样 ----------
// 夹层：近处的气泡都往缝里钻，越近越快；离得远的慢慢飘。glue 是灰胶填上几成
const WALL = `vec2 p=vP.xy,d=p-uP.xy;float r=length(d);vec3 c=vec3(.050,.082,.092);float rb=smoothstep(.016,.010,abs(fract(p.x*3.1+.2)-.5)/3.1)+smoothstep(.013,.008,abs(fract(p.y*3.3+.1)-.5)/3.3);c+=rb*vec3(.050,.066,.068);c*=.8+.4*fb(p*9.);
 float bb=0.;for(int L=0;L<2;L++){float f=float(L),dq=L==0?.050:.021,na=L==0?15.:9.,sp=uQ*(L==0?.055:.040);float q=r*r+uT*sp,an=atan(d.y,d.x)/6.2832*na;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float a=floor(q/dq)+float(i),b=floor(an)+float(j);b=mod(b+na*4.,na);vec2 h=h22(vec2(a,b)+f*31.);float rc2=(a+.2+.6*h.x)*dq-uT*sp;if(rc2<.0004||h.y>(L==0?.80:.70*exp(-r*2.4)+.12))continue;float rc=sqrt(rc2),t=(b+.5+(h.y-.4)*.7)/na*6.2832;vec2 e=p-uP.xy-rc*vec2(cos(t),sin(t))-vec2(sin(uT*.7+h.x*40.),cos(uT*.6+h.y*50.))*.012*smoothstep(.2,.7,rc);float z=mix(.006,.014,h.x),l=length(e);bb+=smoothstep(z,z*.72,l)*(.35+.9*smoothstep(z*.45,z*.9,l))+smoothstep(z*.4,.0,length(e-vec2(-z,z)*.35))*.9;}}
 c+=min(bb,1.6)*vec3(.42,.72,.78)*clamp(uQ+.0,0.,1.)*(1.-uG);float cx=d.x-(vn(vec2(d.y*30.,3.))-.5)*.030;float ck=smoothstep(.011,.006,abs(cx)*(1.+abs(d.y)*9.))*step(abs(d.y),.085);c=mix(c,vec3(.0),ck);
 float gl=step(max(abs(d.x),abs(d.y)),.112)*smoothstep(uG*1.35-.1,uG*1.35-.25,.55*fb(p*14.)+r*3.4);if(uG<=0.)gl=0.;c=mix(c,vec3(.19,.20,.19)*(.8+.5*fb(p*34.)),gl);oC=vec4(c,1.);`;
// 浮力块：筋是跟着船歪的，水面是平的，还在晃
const FOAM = `vec2 p=vP.xy;float bx=min(min(abs(p.x+3.03),abs(p.x+1.65)),abs(p.x+.26));vec3 c=vec3(.105,.098,.078)*(.7+.6*fb(p*11.))+vec3(.035)*step(.62,vn(p*46.));float rb=max(smoothstep(.014,.008,abs(fract(p.x*4.6)-.5)/4.6),smoothstep(.012,.007,abs(fract((p.y-2.3)*5.2+.5)-.5)/5.2));c+=rb*vec3(.085,.088,.080);c=mix(c,vec3(.012,.018,.020),smoothstep(.022,.012,bx));
 bool wet=abs(p.x-uP.x)<.80&&(uP.x<-3.03?p.x<-3.03:uP.x<-1.65?p.x>-3.03&&p.x<-1.65:uP.x<-.26?p.x>-1.65&&p.x<-.26:p.x>-.26);if(wet&&uW2>.01){float x=p.x-uP.x,h=2.30-.24+.25*uW2+x*uR+(sin(uT*2.1)*.050*sin(x*2.4+1.57)+sin(x*13.+uT*4.3)*.010+sin(x*29.-uT*6.)*.005);float dy=h-p.y;float in_=smoothstep(-.003,.003,dy);vec3 w=vec3(.020,.150,.190)*(1.+.8*caus(p*1.6))*exp(-max(dy,0.)*1.6);c=mix(c,c*.35+w,in_);c+=vec3(.55,.95,1.)*smoothstep(.012,.002,abs(dy))*.8;}
 vec2 e=p-uP.xy;float s=smoothstep(.013,.008,abs(e.y+.09))*step(-.13,e.x)*step(e.x,-.13+.26*uCt);c=mix(c,vec3(.0),s);c+=vec3(1.6,.5,.08)*s*step(uCt,.995)*smoothstep(.05,.0,abs(e.x+.13-.26*uCt));oC=vec4(c,1.);`;
// 四只阀芯：老周每两秒推一次，三只走到底，一只停在半路，后面多一圈影子
const CORE = `vec2 p=vP.xy-uP.xy;vec3 c=vec3(.040,.060,.066)*(.8+.4*fb(vP.xy*13.));for(int i=0;i<4;i++){float x=p.x-(-.33+.22*float(i)),y=p.y;float w=abs(x);if(w>.10)continue;bool bad=float(i)==uI;float bore=smoothstep(.070,.066,w)*smoothstep(.235,.230,abs(y));c=mix(c,vec3(.070,.105,.115)*(1.-.5*w/.07),bore);c+=vec3(.16,.22,.23)*smoothstep(.006,.002,abs(w-.070))*step(abs(y),.235);
  float e=.135-(bad?.085:.285)*uB;float on=step(e,y)*step(y,.235);float seg=fract((y-e)*8.6);float rw=mix(.042,.062,step(.32,seg));float in_=smoothstep(rw,rw-.004,w)*on;vec3 m=vec3(.62,.72,.74)*(.35+.65*sqrt(max(0.,1.-w*w/(rw*rw))));c=mix(c,m,in_);
  c+=vec3(.10,.15,.16)*smoothstep(.006,.0,abs(fract((y+uT*.0)*14.)-.5)*.07)*smoothstep(.052,.040,w)*(1.-in_)*step(abs(y),.225)*.6;
  if(bad&&uB2>0.){float q=length(vec2(x,(y+.005)*2.6));float a=smoothstep(.062,.056,q)*smoothstep(.024,.032,q);c=mix(c,vec3(.95,.50,.26)*(.55+.45*smoothstep(.0,.05,x+y*2.)),a);}}oC=vec4(c,1.);`;

export class Parts {
  constructor(boat, env) {
    const R = this.root = new THREE.Group(), add = o => { R.add(o); return o; }; this.boat = boat; this.R = .056; boat.root.add(R);
    this.ring = add(makeRing('A', this.R)); this.rm = this.ring.children[0].material; this.rm.envMap = env; this.rm.emissive.set(0x000000); this.ring.traverse(o => { o.frustumCulled = false; });
    // 接线盒里的水
    this.bw = v1(); this.box = add(quad(.98, .30, skin('float h=uW1*.72+sin(vP.x*17.+uT*1.7)*.022+sin(vP.x*41.-uT*2.3)*.010,y=vU.y-h;if(y>0.)discard;vec3 e=lit(vP,vec3(0.,.4,.9),0);vec3 c=vec3(.020,.026,.024)*(1.+e)+e*vec3(.30,.34,.32)*smoothstep(-.10,-.0,y)*(.35+.65*vn(vec2(vP.x*22.+uT,3.)));oC=vec4(c,.90);', { uW1: this.bw }, { transparent: true }))); this.box.position.set(C[ELEC][0] + .06, C[ELEC][1] + .15, -.36);
    // 尼龙绳：四截，敲一下碎一截，最后一团让抓钳夹走
    this.fr = v1(); const rm = skin(TWIST + 'vec3 a=mix(vec3(.030,.16,.52)*g,vec3(.34,.50,.62)*(.55+.45*g)*(.6+.6*vn(vU*vec2(90.,9.))),uF*.92);vec3 e=lit(vP,N,3);vec3 v=normalize(uCam-vP);oC=vec4(a*e*1.5+e*pow(1.-max(dot(N,v),0.),3.)*mix(.10,.5,uF),1.);', { uF: this.fr });
    this.rope = add(grp()); this.rope.position.set(C[PUMP][0] + L.crank[0], C[PUMP][1], -.20); this.bitz = [0, 1, 2, 3].map(i => { const P = []; for (let j = 0; j <= 26; j++) { const t = j / 26, a = (i * 1.45 + t * 1.75) * TAU + i, r = .165 + .030 * Math.sin(a * 1.7 + i * 2) + i * .012; P.push(V(-.13 + i * .075 + t * .10 + .02 * Math.sin(a * 2.3), Math.cos(a) * r, Math.sin(a) * r)); } if (i === 0) P.push(V(-.18, -.27, .20), V(-.12, -.40, .22), V(-.16, -.52, .20)); if (i === 3) P.push(V(.22, .16, .24), V(.30, .05, .27), V(.27, -.10, .26)); const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 110, .023, 8), rm); o.frustumCulled = false; this.rope.add(o); return o; });
    // 滤网上的海泥，轴承边上的油
    this.md = v1(); this.mud = add(quad(.66, .66, skin('vec2 q=vU*2.-1.;float r=length(q);float n=fb(q*3.3+4.)*.75+fb(q*9.)*.35;float a=smoothstep(1.02-uM*1.05,1.10-uM*1.05,n+.12)*smoothstep(1.,.90,r+(n-.5)*.10);if(a<.02)discard;vec3 e=lit(vP,normalize(vec3((fb(q*6.+.1)-n)*2.,.2,1.)),3);oC=vec4(vec3(.115,.098,.074)*(.45+1.1*n)*e*1.5+e*.05*smoothstep(.60,.75,n),a);', { uM: this.md }, { transparent: true }))); this.mud.position.set(C[PUMP][0] + L.drum[0], C[PUMP][1] + L.drum[1], L.drum[2] + .035);
    this.oq = { value: new THREE.Vector4() }; this.oil = add(quad(.50, .50, skin('vec2 q=(vU*2.-1.)*.25;float r=length(q),a=atan(q.y,q.x);float n=fb(vec2(a*2.2,r*26.))*.6+fb(q*26.)*.5;float ri=smoothstep(.060,.080,r)*smoothstep(.215,.185,r+(n-.5)*.05);float d=ri*smoothstep(1.02-uO.x*1.05,1.12-uO.x*1.05,n+.22);vec3 e=lit(vP,normalize(vec3(q*2.,1.)),2);vec3 c=vec3(.42,.37,.27)*(.4+.9*n)*e*1.2;float dr=smoothstep(.060,.085,r)*smoothstep(.20,.17,r)*uO.y;float g=smoothstep(.06,.10,r)*smoothstep(.20,.15,r)*uO.z;vec3 v=normalize(uCam-vP),f=reflect(-v,normalize(vec3(q*3.,1.)));vec3 k=mix(vec3(.75,.38,.06)*.35*e,vec3(1.),0.)+pow(max(dot(f,normalize(vec3(.2,.7,.6))),0.),24.)*e*.9;vec3 o=mix(vec3(.16,.10,.07)*e*(.6+.8*n),k,step(.01,uO.z));float al=max(d,max(dr*.55*n,g*.62));if(al<.02)discard;oC=vec4(mix(o,c,d/max(al,.01)),al);', { uO: this.oq }, { transparent: true }))); this.oil.position.set(C[MOTOR][0] + L.bear[0], C[MOTOR][1] + L.bear[1], L.bear[2] + .055);
    // 切下来的内衬板
    this.ct = v1(); this.pan = add(quad(.232, .232, skin('vec2 q=vU*2.-1.;float m=max(abs(q.x),abs(q.y));float s=q.y>=abs(q.x)?(q.x+1.)*.5:q.x>=abs(q.y)?1.+(1.-q.y)*.5:-q.y>=abs(q.x)?2.+(1.-q.x)*.5:3.+(q.y+1.)*.5;s*=.25;vec3 e=lit(vP,N,1);vec3 c=vec3(.50,.55,.50)*(.85+.3*fb(vP.xy*12.))*e;c*=1.-.5*smoothstep(.10,.04,length(abs(q)-.72));float k=smoothstep(.86,.93,m)*step(s,uK);c=mix(c,vec3(.01),k);c+=vec3(3.2,.9,.12)*smoothstep(.86,.93,m)*smoothstep(.05,.0,abs(s-uK))*step(uK,.995)*step(.001,uK);oC=vec4(c,1.);', { uK: this.ct })));
    // 透视屏里的三片，和垫在后面的底板
    const W = L.wall, cw = [C[GAS][0] + (W.x[0] + W.x[1]) / 2, C[GAS][1] + (W.y[0] + W.y[1]) / 2, W.z - .01], xr = (w, h, p, code, u) => { const m = skin(code, u, {}); m.fragmentShader = m.fragmentShader; const o = add(quad(w, h, inner(m))); o.position.set(...p); return o; };
    this.wu = { uP: { value: V() }, uQ: v1(1), uG: v1() }; this.fu = { uP: { value: V() }, uW2: v1(1), uR: v1(), uCt: v1() }; this.cu = { uP: { value: V(L.core.c[0], L.core.c[1] + L.spools.y, 0) }, uI: v1(), uB: v1(), uB2: v1(1) };
    this.view = { wall: [xr(2.0, 1.7, cw, WALL, this.wu)], foam: [xr(6.6, 1.3, [-1.65, 2.30, .02], FOAM, this.fu)], core: [xr(1.3, .9, [L.core.c[0], L.core.c[1] + L.spools.y, L.spools.z], CORE, this.cu)] }; this.back = add(plate(9, 7)); this.back.position.set(-1.6, .6, -.62); this.show(null);
    // 机械臂夹着的铁盒
    const im = new THREE.MeshStandardMaterial({ color: 0x3f4a44, metalness: .55, roughness: .55, envMapIntensity: .8 }), br = new THREE.MeshStandardMaterial({ color: 0xa8843c, metalness: .9, roughness: .4 }), bx = new THREE.BoxGeometry(.36, .24, .22), lid = new THREE.BoxGeometry(.38, .05, .24), k = grp(new THREE.Mesh(bx, im), new THREE.Mesh(lid, im)); k.children[1].position.y = .12; for (const x of [-.10, .10]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.045, .09, .02), br); o.position.set(x, .10, .125); k.add(o); } k.position.set(1.36, -.84, -.02); k.rotation.set(.12, -.25, -.28); boat.n.arm1.add(k); this.reset();
  }
  reset() { this.ring.visible = false; this.ring.scale.setScalar(1); this.beatN = -1; this.show(null); }
  show(kind) { for (const k in this.view) for (const o of this.view[k]) o.visible = k === kind; this.back.visible = !!kind; }
  // 递过来的新零件，只给图标用
  icons() {
    const m = (c, me, ro) => new THREE.MeshStandardMaterial({ color: c, metalness: me, roughness: ro }), W = m(0xf0ead8, 0, .35), S = m(0xcfd6d8, 1, .25), B = m(0xd8a548, 1, .3), G = m(0x9aa890, 0, .4), P = m(0xfafaf2, 0, .8), rod = (r, h, mt, y = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), mt); o.position.y = y; return o; };
    const fuse = grp(rod(.30, 1.10, W), rod(.33, .26, B, .62), rod(.33, .26, B, -.62), rod(.10, .30, B, .86), rod(.10, .30, B, -.86)), can = grp(rod(.56, 1.20, G), rod(.60, .12, S, .62), rod(.60, .12, S, -.62), rod(.20, .20, S, .76)); const win = new THREE.Mesh(new THREE.PlaneGeometry(.44, .74), P); win.position.z = .565; can.add(win); return { fuse, can };
  }
  // 每帧：b 是 G.bits，gd 是游戏里的一步，m 是船上会动的东西
  step(G, gd) {
    const b = G.bits, m = G.m, st = G.sim.still > 0; this.t = (this.t || 0) + gd; this.bw.value = damp(this.bw.value, b.box, 12, gd); this.box.visible = this.bw.value > .02; this.md.value = damp(this.md.value, b.mud, 12, gd); this.mud.visible = this.md.value > .02; const o = this.oq.value; o.set(b.bear.dirt, b.bear.dry, b.bear.dirt < .01 && b.bear.new ? 1 - b.bear.dry : 0, 0); this.oil.visible = o.x + o.y + o.z > .02;
    const r = b.rope; this.rope.visible = !!r; if (r) { this.fr.value = r.frost; const last = this.bitz.length - 1; this.bitz.forEach((q, i) => { q.visible = i >= Math.min(r.hit, last); }); if (r.at) { const q = this.rope.parent.worldToLocal(r.at.clone()); this.rope.position.copy(q).add(V(-.08, .02, -.10)); } else { this.rope.position.set(C[PUMP][0] + L.crank[0], C[PUMP][1], -.20); this.rope.rotation.x = m.pump * TAU; } }
    const w = b.wall; this.pan.visible = !!w && !!w.on && w.off < 1; if (w) { this.wu.uP.value.copy(w.p); this.wu.uQ.value = w.q; this.wu.uG.value = w.glue; this.ct.value = w.cut; this.pan.position.set(w.p.x, w.p.y - w.off * w.off * .5, w.p.z + .03 + w.off * .10); this.pan.rotation.set(w.off * .8, 0, w.off * .5); }
    const f = b.foam; if (f) { this.fu.uP.value.copy(f.p); this.fu.uW2.value = f.lv; this.fu.uCt.value = f.cut; this.fu.uR.value = -Math.tan(G.list); if (f.cut >= 1 && f.lv > .04 && !st) for (let i = 0; i < 2; i++) if (Math.random() < gd * 60 * f.lv) G.fx.add({ ty: 3, x: f.p.x + rnd(-.12, .12), y: f.p.y - .10, z: .10, vx: rnd(-.1, .1), vy: rnd(-.3, 0), vz: rnd(.1, .3), g: 3, s0: rnd(.010, .022), s1: .010, life: rnd(.5, .9), c: [.5, .8, .9], a: .9 }); }
    const c = b.core; if (c) { const u = this.t % 2, k = u < .16 ? u / .16 : u < .75 ? 1 : Math.max(0, 1 - (u - .75) / .6), n = Math.floor(this.t / 2); c.beat = k; this.cu.uB.value = k; this.cu.uI.value = c.i; if (n !== this.beatN) { this.beatN = n; if (c.stuck && !G.e.black && G.state === 'play' && !G.over) A.knock && A.knock(G.view === 'core' ? 1 : .4); } if (c.stuck && !G.rv) this.lodge(c, m); }
    if (G.rv) this.rime(clamp(1 - (G.rv.t - .3) / 1.1)); /* 飞到镜头前，霜退掉，露出铜色 */ else if (!c) this.ring.visible = false;
  }
  lodge(c, m) { // 铜圈胀在阀孔里：斜着露出半圈；夹住以后转过来正对着人
    const n = this.ring, z = L.spools.z; n.visible = m.open > .05; const p = V(L.core.c[0] + L.spools.x[c.i], L.core.c[1] + L.spools.y, z - .035); c.tu = damp(c.tu || 0, c.at ? 1 : 0, 8, 1 / 60); if (c.at) n.position.copy(c.at); else n.position.copy(p); n.rotation.set(lerp(-.85, -.1, c.tu), 0, lerp(.25, 0, c.tu)); n.scale.setScalar(1.16 - .12 * c.frost); this.rime(c.frost); }
  rime(f) { this.rm.emissive.setRGB(.10 * f, .17 * f, .22 * f); this.rm.color.setRGB(lerp(.62, .75, f), lerp(.42, 1, f), lerp(.33, 1.1, f)); }
}
