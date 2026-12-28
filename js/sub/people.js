// 两名船员各待在一只密闭的潜水救生胶囊里：厚壳、抱箍、提把、小舷窗、舱位号，头上一盏跟着呼吸明灭的生命灯
// 开着门自己往载人球滑，过一道门两秒多；前面水过黄线就停在门口。画法和走法都在这里，什么时候出事由 ep1.js 说了算
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE, V, TAU, clamp, lerp, damp, sm, at, cyl } from '../kit.js';
import { G, P } from './game.js';
import { CREW } from './sim.js';
import { U, COMMON } from './glsl.js';

const SEAT = [.57, -.665], DECK = -.44, SIZE = 1.26, IN = 1.07; // 载人球里两个座的位置；整只放大几成，进了载人球离得远一点，看着小一点
// 能走的通道，和水走的是同一组编号。门口写成舱内坐标，人从 a 的门口出、b 的门口进

// ---------- 胶囊：横着放，长一米四，中心在原点，舱位号朝镜头。整只一块网格、一种材质 ----------
const HL = .57, R = .275, BX = [-.40, -.085, .40], NX = .158, WX = -.245, LX = .30; // 半长、半径、三道抱箍、舱位号、舷窗、生命灯
// 颜色、粗糙、金属、画法（0 漆 1 金属 2 橡胶 3 舱位号 4 舷窗 5 生命灯 6 织带）
const M = { shell: [0xfa6610, .36, 0, 0], cap: [0xd9dbd2, .36, 0, 0], band: [0x9ba1a3, .30, 1, 1], steel: [0xd0d5d5, .18, 1, 1], dark: [0x14181a, .55, .1, 2], yellow: [0xf2ad10, .34, 0, 0], brass: [0xc99a45, .27, 1, 1], gas: [0x5f9fb8, .32, 0, 0], plate: [0xffffff, .46, 0, 3], glass: [0x0a1418, .06, 0, 4], lamp: [0x4a5250, .2, 0, 5], web: [0xe0a01a, .75, 0, 6] };
// f：1 系留带的下头，跟着浮起来的高度拉长；2 座上的压臂，合上时转过来
const part = (g, [c, ro, me, kd], ao = 1, f = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, q = new THREE.Color(c), C = new Float32Array(n * 3), K = new Float32Array(n * 4); for (let i = 0; i < n; i++) { C.set([q.r, q.g, q.b], i * 3); K.set([ro, me, kd, ao], i * 4); } g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setAttribute('aK', new THREE.BufferAttribute(K, 4)); g.setAttribute('aF', new THREE.BufferAttribute(typeof f === 'number' ? new Float32Array(n).fill(f) : f(g.attributes.position), 1)); return g; };
const lie = (pts, n) => at(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n, -2.0, 4.0), 0, 0, 0, 0, 0, -Math.PI / 2), bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), ring = (x, r, w, n = 14) => at(lie([[r - .03, -w / 2], [r - .006, -w / 2], [r, -w / 2 + .007], [r, w / 2 - .007], [r - .006, w / 2], [r - .03, w / 2]], n), x), bolt = (x, a, r, s = .016) => at(cyl(s, .022, 5), x, Math.sin(a) * r, Math.cos(a) * r, Math.PI / 2 - a, 0, 0);
function podGeo() {
  const S = [], add = (g, m, ao, f) => S.push(part(g, m, ao, f)), end = k => [[0, .57], [.075, .567], [.145, .550], [.200, .518], [.240, .470], [.262, .415]].map(([r, x]) => [r, x * k]);
  add(lie([...end(-1), [R, -.37], [R, .37], ...end(1).reverse()], 17), M.shell); for (const x of BX) add(ring(x, x === BX[1] ? .291 : .299, x === BX[1] ? .036 : .058), M.band); // 壳子、三道抱箍
  for (const x of [BX[0], BX[2]]) for (const a of [-.62, .10, .82]) add(bolt(x, a, .300, .017), M.steel); add(at(bx(.10, .052, .05), BX[1], .235, .185, -.85, 0, 0), M.steel); add(bolt(BX[1], .92, .315, .014), M.brass); // 抱箍上的螺栓、中间那道的锁扣
  // 两头：右边是舱盖和十字手轮，左边一只拖环
  add(ring(.485, .238, .03, 12), M.steel); add(at(cyl(.028, .05, 8), .585, 0, 0, 0, 0, Math.PI / 2), M.steel); add(at(new THREE.TorusGeometry(.085, .015, 4, 12), .605, 0, 0, 0, Math.PI / 2, 0), M.dark); for (const a of [0, Math.PI / 2]) add(at(cyl(.010, .17, 5), .605, 0, 0, a, 0, 0), M.dark); add(at(new THREE.TorusGeometry(.045, .014, 4, 10), -.600, 0, .02), M.steel);
  // 舱位号：一块弯着贴在壳上的白牌
  const g = at(new THREE.CylinderGeometry(R + .007, R + .007, .42, 12, 1, true, -1.12, 2.24), NX, 0, 0, 0, 0, -Math.PI / 2), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - NX) / .42 + .5, p.getY(i) / .51 + .5); add(g, M.plate);
  // 舷窗：厚圈、六颗螺栓、鼓出来一点的玻璃
  add(at(cyl(.125, .07, 20, .112), WX, .015, .262, Math.PI / 2, 0, 0), M.band); add(at(new THREE.TorusGeometry(.092, .017, 5, 18), WX, .015, .298), M.steel); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; add(at(cyl(.011, .018, 4), WX + Math.cos(a) * .110, .015 + Math.sin(a) * .110, .298, Math.PI / 2, 0, 0), M.dark); } add(at(new THREE.CircleGeometry(.083, 20), WX, .015, .300), M.glass);
  // 头上：生命灯和护圈、提把、放气阀
  add(at(cyl(.082, .035, 12), LX, .285, 0), M.dark); add(at(new THREE.SphereGeometry(.066, 11, 4, 0, TAU, 0, Math.PI / 2).scale(1, 1.25, 1), LX, .300, 0), M.lamp); for (const x of [-.055, .125]) add(at(bx(.028, .085, .05), x, .300, 0), M.dark); add(at(cyl(.019, .24, 8), .035, .345, 0, 0, 0, Math.PI / 2), M.yellow); add(at(cyl(.022, .07, 8), -.26, .295, 0), M.brass); add(at(cyl(.034, .022, 8), -.26, .335, 0), M.brass);
  // 肚子下：氧气瓶、软管、两条滑橇
  add(at(new THREE.CapsuleGeometry(.043, .30, 2, 8), NX - .02, -.262, .15, 0, 0, Math.PI / 2), M.gas, .85); for (const x of [.04, .24]) add(at(cyl(.049, .022, 8), x, -.262, .15, 0, 0, Math.PI / 2), M.band); add(at(cyl(.018, .06, 6), -.075, -.262, .15, 0, 0, Math.PI / 2), M.brass); add(at(new THREE.TorusGeometry(.075, .012, 4, 8, Math.PI * .75), -.105, -.190, .16, 0, 0, -Math.PI * .75), M.dark);
  for (const z of [-.17, .17]) { add(at(cyl(.021, .80, 6), 0, -.342, z, 0, 0, Math.PI / 2), M.band, .8); for (const k of [-1, 1]) add(at(cyl(.021, .10, 6), k * .435, -.315, z, 0, 0, k * -.95), M.band, .8); } for (const x of [BX[0], BX[2]]) for (const z of [-.17, .17]) add(at(bx(.045, .13, .03), x * .8, -.285, z), M.dark, .8);
  for (const k of [-1, 1]) add(at(bx(.034, .02, .008), k * .33, -.350, .18), M.web, 1, q => Float32Array.from({ length: q.count }, (_, i) => q.getY(i) < -.35 ? 1 : 0)); return mergeGeometries(S);
}
// 载人球里的座：两只弯托、一道底轨、一对黄压臂；胶囊落座，压臂翻上来扣住
function seatGeo() {
  const S = [], add = (g, m, ao, f) => S.push(part(g, m, ao, f)); for (const x of [BX[0], BX[2]]) { add(at(new THREE.TorusGeometry(.318, .024, 4, 10, 2.3), x, 0, 0, 0, Math.PI / 2, 0).rotateX(Math.PI / 2 - 1.15 + Math.PI / 2 + .55), M.dark); add(at(bx(.07, .09, .30), x, -.355, 0), M.band); add(at(new THREE.TorusGeometry(.317, .026, 4, 9, 1.75), x, 0, 0, 0, -Math.PI / 2, 0).rotateX(.62), M.yellow, 1, 2); }
  for (const z of [-.16, .16]) add(at(bx(1.10, .04, .05), 0, -.395, z), M.band); return mergeGeometries(S);
}
// 上下舱之间的滑轨：两根边轨，中间一排滚筒

// ---------- 材质：和船身同一套灯、同一张污渍图、同一片水 ----------
const VS = `in vec3 aC;in vec4 aK;in float aF;uniform float uTe,uDn,uJ;out vec3 vP,vN,vL,vC;out vec2 vU;flat out vec4 vK;const float FZ=.43;
void main(){vec3 p=position,n=normal;vU=uv;vC=aC;vK=aK;if(aF>1.5){float a=(1.-uJ)*2.1,s=sin(a),c=cos(a);mat2 r=mat2(c,s,-s,c);vec2 o=vec2(-.27,.17);p.yz=o+r*(p.yz-o);n.yz=r*n.yz;}else if(aF>.5)p.y-=uTe;
p.y-=uDn*.075*exp(-pow((p.x+.30)/.17,2.))*smoothstep(-.15,.27,p.y);vL=p;p.z*=FZ;n.z/=FZ;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`; // 压扁一点，不会戳出玻璃
const FS = `in vec3 vP,vN,vL,vC;in vec2 vU;flat in vec4 vK;out vec4 oC;uniform sampler2D tDt,tNo;uniform int uC;uniform float uOut,uId,uWin;uniform vec3 uLc,uRc;
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
vec3 spec(vec3 N,vec3 Vv,vec3 Ld,float a,vec3 F0){vec3 H=normalize(Vv+Ld);float nh=max(dot(N,H),0.),nl=max(dot(N,Ld),0.),nv=max(dot(N,Vv),.05),vh=max(dot(Vv,H),0.);float g=.25/max(mix(nl*nv,1.,a*.5+.1),.02);return (F0+(1.-F0)*pow(1.-vh,5.))*min(ggx(nh,a),60.)*g*nl;}
void main(){vec3 N=normalize(vN),Vv=normalize(uCam-vP);if(dot(N,Vv)<0.)N=-N;int c=uC,kd=int(vK.z+.5);vec3 al=vC;float ro=vK.x,me=vK.y,ao=vK.w,in_=1.-uOut;
 vec2 du=vec2(vL.x,vL.y+vL.z*.5)+uId*.37;vec4 D=texture(tDt,du*2.1),D2=texture(tDt,du.yx*.62+.37),D3=texture(tDt,du*1.15+.61);float run=texture(tDt,vec2(vL.x*1.9+uId*.3,vL.y*.17+.31)).a;
 float bd=min(min(abs(vL.x+.40),abs(vL.x+.085)),abs(vL.x-.40)),end=smoothstep(.43,.56,abs(vL.x)),low=smoothstep(-.06,-.27,vL.y);
 if(kd==0||kd==3){ // 漆：两头和肚子先磕掉，露底漆，再露铁；抱箍边上积灰，水渍往下淌
  if(kd==3)al=texture(tNo,vec2((vU.x+uId)*.5,vU.y)).rgb;float cav=kd==3?0.:smoothstep(.062,.026,bd),ch=(D3.a-.5)*.95+(D.r-.5)*.12+end*.13+low*.10-(kd==3?.10:0.),pr=smoothstep(.315,.335,ch),ba=smoothstep(.385,.405,ch);
  al*=.90+.18*D2.a;ro=clamp(ro+.20*(D2.a-.5)+.06*(D.r-.5),.1,1.);al=mix(al,al*vec3(.44,.36,.27),smoothstep(.54,.80,run)*(kd==3?.12:.50));al=mix(al,vec3(.27,.235,.18),pr);al=mix(al,vec3(.27,.26,.24)*(.75+.5*D.r),ba);me=ba*.85;al=mix(al,al*1.35+.02,smoothstep(.5,.95,D.b)*.35);
  al*=1.-.55*cav*(.6+.6*D2.a);al=mix(al,al*vec3(.52,.47,.40),low*(.25+.6*D2.a)*(kd==3?.25:.8));}
 else if(kd==1){ro=clamp(ro+.12*(D2.a-.45)+.05*D.b,.08,1.);al*=.86+.22*D2.a;al=mix(al,al*vec3(.62,.50,.38),smoothstep(.55,.80,run)*.5+low*.25);}
 else if(kd==2){al*=.85+.4*D.r;}else if(kd==6){al*=.55+.45*step(.35,fract(vL.x*60.));}
 float sy=surf0(c,vP.x),dep=sy-vP.y,has=step(-90.,uSy[c])*in_,uw=smoothstep(-.004,.004,dep)*has,wet=max(uw,smoothstep(.30,.02,-dep)*has);al*=mix(1.,.72,wet*(1.-me));ro=mix(ro,ro*.45,wet*(1.-uw));
 // 船上能动的零件怎么受光，这里就怎么受光
 vec3 F0=mix(vec3(.04),al,me),df=al*(1.-me*.80);float a=max(ro*ro,.012),pw=uLp[c]*mix(1.,.35,uOut),rd=uRd[c];vec3 d0=c==4?CC[4].xyz+vec3(-.35,.95,.75)-vP:uLq[c]-vP;float q0=dot(d0,d0);vec3 l0=d0/sqrt(q0);float nl=max(dot(N,l0)*.75+.25,0.);
 vec3 E3=vec3(.30*nl/(q0+.25)+.10,.16*nl+.04,.10+.25*max(dot(N,vec3(-.42,.72,.55)),0.))*ao;E3.z*=1.+1.1*uOut;
 vec3 att=mix(vec3(1.),exp(-max(dep,0.)*vec3(1.5,.42,.36))*vec3(.62,.94,.92),uw),E=(LC*pw*E3.x*1.55+RC*rd*E3.y*1.3)*att+XC*E3.z*uEx*1.25;
 if(has>.5){float up=.35+.65*clamp(N.y+.35,0.,1.),ca=caus(vP.xz+vP.y*vec2(.32,.21)),cu=uw*ca*exp(-max(dep,0.)*1.1)*up*3.4,cr=(1.-uw)*ca*exp(dep*2.6)*smoothstep(.55,-.35,N.y)*1.25;E+=(LC*pw*.52+RC*rd*.25)*(cu+cr)*ao+headl(vP)*.25*(cu+cr)*ao;}
 vec3 rf=reflect(-Vv,N);float nv=max(dot(N,Vv),0.);vec4 k4=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(k4.x*k4.x,exp2(-9.28*nv))*k4.x+k4.y;vec2 ab=vec2(-1.04,1.04)*a4+k4.zw;
 vec3 col=df*E+env(vP,rf,ro,uOut>.5?6:c)*(F0*ab.x+ab.y)*ao*mix(vec3(1.),att,uw)*(me>.5?1.25:1.);
 vec3 Lk=normalize(vec3(-.42,.74,.52));col+=spec(N,Vv,Lk,max(a,.03),F0)*XC*uEx*(.5+1.1*uOut);
 if(uHi>0.){vec3 Ld=normalize(uHp-vP),I=headl(vP)*mix(vec3(1.),vec3(.6,.95,.95),uw);col+=I*(df*max(dot(N,Ld),0.)*.95+spec(N,Vv,Ld,max(a,.03),F0));}
 for(int i=0;i<2;i++){if(uAp[i].w>0.){vec3 g=uAp[i].xyz-vP;float q=dot(g,g);vec3 Ld=g/sqrt(q);col+=uAc[i]*uAp[i].w/(q*7.+.05)*(df*(max(dot(N,Ld),0.)*.8+.2)+spec(N,Vv,Ld,max(a,.05),F0));}}col+=uFl*al*vec3(.7,.8,.85)*ao*.25;
 {vec3 g=vec3(.30,.40,.04)-vL;float q=dot(g,g);col+=df*uLc*.09*(.35+.65*max(dot(N,g/sqrt(q)),0.))/(q*9.+.10);} // 生命灯照在壳上
 if(kd==4){vec2 q=vU*2.-1.;float r=length(q),m=fb(q*1.7+vec2(uT*.09,-uT*.06)),dr=smoothstep(.70,.84,vn(q*11.+uId*7.))*.5;col+=vec3(1.9,1.02,.40)*uWin*(.22+1.1*m*m+dr*.4)*(1.-.45*r*r);} // 里面一点暖光，玻璃上凝着雾，看不见人
 if(kd==5)col=uLc*(.55+.75*nv)+col*.35;if(kd==3)col+=al*.13*(LC*.5+.5);col+=uRc*pow(1.-nv,2.2);oC=vec4(min(col,vec3(24.)),1.);}`;
let no_ = null; // 两块舱位号画在一张图上，只画一回
function numbers() {
  if (no_) return no_; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); [1, 2].forEach((n, i) => { g.save(); g.translate(i * 256, 0); g.fillStyle = '#15191a'; g.fillRect(0, 0, 256, 256); g.fillStyle = i ? '#ffd02a' : '#f8f4e8'; g.beginPath(); g.roundRect(9, 7, 238, 242, 24); g.fill(); g.fillStyle = '#101415'; if (n === 1) { g.beginPath(); for (const [x, y] of [[158, 22], [158, 234], [103, 234], [103, 90], [60, 106], [60, 62], [112, 22]]) g.lineTo(x, y); g.fill(); } else { g.lineWidth = 50; g.strokeStyle = '#101415'; g.lineJoin = 'miter'; g.beginPath(); g.arc(127, 90, 43, Math.PI * 1.04, Math.PI * 2.16); g.lineTo(92, 209); g.lineTo(200, 209); g.stroke(); } g.restore(); });
  no_ = new THREE.CanvasTexture(c); no_.colorSpace = THREE.SRGBColorSpace; no_.anisotropy = 4; return no_;
}
const f1 = (v = 0) => ({ value: v }), c3 = () => ({ value: new THREE.Color(0, 0, 0) });
const mat = o => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: Object.assign({}, U, { tDt: G.boat.u.tDt, tNo: { value: numbers() }, uC: f1(), uOut: f1(), uId: f1(), uWin: f1(), uTe: f1(), uDn: f1(), uJ: f1(1), uLc: c3(), uRc: c3() }, o), vertexShader: VS, fragmentShader: COMMON + FS });
const glow = u => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: u }, vertexShader: 'out vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'in vec2 u;out vec4 o;uniform vec3 c;void main(){float r=length(u);o=vec4(c*(.12*smoothstep(1.,.0,r)+.30*exp(-r*r*9.)),1.);}' });
const mesh = (root, g, m, p) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (p) o.position.copy(p); root.add(o); return o; };

const dock = i => P(CREW, SEAT[i], DECK, .24);
export const seats = root => { const g = seatGeo(); return [0, 1].map(i => { const j = f1(0); mesh(root, g, mat({ uC: f1(CREW), uJ: j }), dock(i)).scale.setScalar(IN); return j; }); }; // 两个空座一开场就摆着，看得见要送到哪；返回两边压臂合上几成

const CALM = [.20, 1.9, .55], WARN = [2.9, 1.15, .06], BAD = [3.4, .16, .05];
export class Pod {
  constructor(i) {
    const o = this.o = new THREE.Group(), u = this.u = { uId: f1(i), uC: f1(), uOut: f1(), uWin: f1(1), uTe: f1(), uDn: f1(), uLc: c3(), uRc: c3() }; this.body = mesh(o, podGeo(), mat(u)); this.halo = mesh(o, new THREE.PlaneGeometry(.66, .66), glow(u.uLc), V(LX, .35, .16)); this.halo.renderOrder = 1; o.scale.setScalar(SIZE);
    this.ph = i * .5; this.bad = this.red = 0; this.on = 1; this.rot = this.av = this.turn = 0; this.beat = 1;
  }
  size(k) { this.o.scale.setScalar(k); }
  // 晃一下：起步、到站、挨撞
  kick(v) { this.av += v; }
  // calm 稳了，bad 被卡住或者撞懵了，red 水漫上来几成，out 灯灭；tilt 往哪边歪，turn 上下过门时竖起来多少
  step(dt, { safe = false, bad = 0, red = 0, lost = false, tilt = 0, turn = 0, up = 0, joy = 0, tap = 0 }) {
    this.bad = damp(this.bad, bad, 9, dt); this.red = damp(this.red, red, 7, dt); this.on = damp(this.on, lost ? 0 : 1, 2.2, dt); this.steady = damp(this.steady || 0, safe ? 1 : 0, 3, dt);
    const u = this.u, hz = lerp(lerp(.30, 1.5, this.bad), 2.8, this.red); this.ph = (this.ph + dt * hz) % 1; const b = (.5 - .5 * Math.cos(this.ph * TAU)) ** 1.35; this.beat = lerp(b, .86 + .06 * b + joy * .3 * (.5 + .5 * Math.sin(G.now * 9)), this.steady); const lo = lerp(.16, .34, Math.max(this.bad, this.red)), k = lerp(lo + (1.15 - lo) * this.beat, .62 + joy * .25 * this.beat, this.steady) * this.on, C = [0, 1, 2].map(i => lerp(lerp(CALM[i], WARN[i], this.bad), BAD[i], this.red));
    u.uLc.value.setRGB(...C.map(v => v * k * (1.45 + 3.2 * tap))); u.uRc.value.setRGB(...C.map((v, i) => v * k * .11 * Math.max(this.red, this.bad * .5) + [.10, .085, .06][i] * this.on)); u.uWin.value = this.on * (.62 + .38 * this.beat); u.uTe.value = up / SIZE; u.uDn.value = damp(u.uDn.value, bad && tilt ? 1 : u.uDn.value > .35 ? .45 : 0, 12, dt); // 压瘪的地方只弹回来一半
    this.av += ((tilt - this.rot) * 62 - this.av * 6.5) * Math.min(dt, .033); this.rot += this.av * Math.min(dt, .033); this.o.rotation.z = this.rot + turn;
  }
}
