// 箭体：火箭横着飞，朝镜头的半边整片切掉。这里只有不会动的壳和里面的家当，机器本身在 body.js
// 省手机的办法：内壁、肋、长桁、线槽、隔热毯、燃料箱、外皮全合成一批；切面一批；舱灯一批；液面两张、白汽一张。
// 内壁跟着红、结霜、舱灯照亮的那几团光都在这一批的着色器里算，不加真的灯
import { THREE, V, TAU, clamp, lerp, at, mg, mesh, tube, cyl } from '../kit.js';
import L from './layout.js';
const D = Math.PI / 180, H = L.hull, T = L.tank, Ri = H.r - H.t;
export const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
// 左上角数字和壁温条的背后压暗一块，箭壳的黄边才不会和它们打架。uHd 是屏幕上的左右上下（像素），uPx 是一个画布像素等于几个屏幕像素
export const DIM = `uniform vec4 uHd;uniform vec2 uPx;float dimk(){vec2 q=vec2(gl_FragCoord.x*uPx.x,uPx.y-gl_FragCoord.y*uPx.x);vec2 d=max(vec2(uHd.x-q.x,uHd.z-q.y),max(q-uHd.yw,0.));return 1.-.80*(1.-smoothstep(0.,26.,length(max(d,0.))));}`;
export const axis = (pts, a0 = 0, al = TAU, n = 72) => { const g = new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(r, x)), n, a0, al); g.rotateZ(-TAU / 4); return g; }; // 绕 x 轴转出来的面。x 往右走法线朝外，往左走朝里
const BACK = [TAU / 4, TAU / 2], back = (p, n = 56) => axis(p, ...BACK, n), hard = (p, n = 56) => mg(p.slice(1).map((q, i) => back([p[i], q], n))); // 背着镜头的半圈；hard 的折角是利的
const on = (x, a, r = Ri) => V(x, r * Math.sin(a * D), -r * Math.cos(a * D)); // 内壁上的一点，a 从正后方往上数，单位度
const bar = (w, h, d, x, a, r) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(a * D); const p = on(x, a, r); g.translate(p.x, p.y, p.z); return g; }; // 贴着内壁放的方块：w 沿机身，h 沿圆周，d 是厚
// 一批里每个零件自己的颜色、金属感、粗糙度：颜色写在顶点色里，另两样借用 uv
function batch(list) { const g = mg(list.map(q => q[0])), n = g.attributes.position.count, c = new Float32Array(n * 3), u = new Float32Array(n * 2), k = new THREE.Color(); let o = 0; for (const [q, hex, me = .3, ro = .6] of list) { const m = q.index ? q.index.count : q.attributes.position.count; k.set(hex); for (let i = 0; i < m; i++, o++) { c.set([k.r, k.g, k.b], o * 3); u[o * 2] = me; u[o * 2 + 1] = ro; } } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }

// 燃料箱内壁在 x 处的半径，尾部是半个椭圆。着色器里有同一条公式
const DOME = .62, TI = T.r - .05, tr = (x, r = T.r) => { const e = T.x - DOME, f = T.x0 + DOME, q = x > e ? (x - e) / DOME : x < f ? (f - x) / DOME : 0; return r * Math.sqrt(Math.max(0, 1 - q * q)); };
const shapeOf = pts => new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), rect = (a, b, c, d) => shapeOf([[a, c], [b, c], [b, d], [a, d]]);

const LAMP = [[-3.05, 62], [-1.95, -58], [-.35, 62], [1.02, 64], [1.02, -60]].map(([x, a]) => on(x, a, Ri - .07));
function hullMat(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uLa: { value: LAMP } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vO;varying vec2 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vO=normal;vMR=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vP,vO;varying vec2 vMR;uniform vec3 uT,uI,uLa[5],uVa[3];uniform float uF,uSh,t;${NOISE}${DIM}`)
      .replace('#include <opaque_fragment>', 'outgoingLight*=dimk();\n#include <opaque_fragment>').replace('#include <color_fragment>', `#include <color_fragment>
float rr=length(vP.yz),an=atan(vP.y,-vP.z),ins=step(rr,${(Ri + .02).toFixed(3)}),dirt=n1(vec2(vP.x*2.3,an*3.))*.6+n1(vec2(vP.x*7.,an*9.))*.4;diffuseColor.rgb*=.72+.5*dirt;
float px=abs(fract(vP.x/.62+.5)-.5)*.62,wall=ins*step(${(Ri - .012).toFixed(3)},rr)*step(${(T.x - .1).toFixed(2)},vP.x);
diffuseColor.rgb*=1.-.55*wall*smoothstep(.020,.0,abs(px-.115))*step(length(vec2((px-.115),(fract(an*20.)-.5)/20.*1.5)),.013);
float bl=step(.79,vMR.x)*step(vMR.y,.365)*ins*step(1.17,vP.x),qx=abs(sin((vP.x-1.18)/.31*3.14159)),qa=abs(sin(an*9.5)),sm_=min(qx*.10,qa*.105);diffuseColor.rgb*=mix(1.,.16+.84*smoothstep(.0,.030,sm_)*(.62+.38*smoothstep(.02,.09,sm_)),bl);
float out_=1.-ins;diffuseColor.rgb*=1.-.45*out_*smoothstep(.022,.0,abs(fract(vP.x/1.7)-.5)*1.7);
float co=0.;for(int i=0;i<3;i++){vec2 q=vP.xy-uVa[i].xy*vec2(1.,1.12);co+=uI[i]*uI[i]*exp(-dot(q,q)*1.05);}co*=ins*step(${T.x.toFixed(2)},vP.x);
float fr=smoothstep(.52,.86,co*.95+(n1(vP.xy*9.)*.55+n1(vP.xy*26.)*.45)*.45);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.70,.80),fr*.62);`)
      .replace('float roughnessFactor = roughness;', 'float roughnessFactor = mix(vMR.y,.75,fr);').replace('float metalnessFactor = metalness;', 'float metalnessFactor = vMR.x*(1.-fr);')
      .replace('#include <emissivemap_fragment>', `
vec3 N0=normalize(vO),alb=diffuseColor.rgb*.8+.05,gl=vec3(0.);
for(int i=0;i<3;i++){float x=i==0?.40:i==1?1.45:2.40,T0=i==0?uT.x:i==1?uT.y:uT.z,h=smoothstep(.28,.95,T0);vec3 q=vec3(x,0.,0.)-vP;float d=dot(q,q);gl+=mix(vec3(1.,.060,.018),vec3(1.,.20,.045),h*h)*h*((.25+.75*max(0.,dot(N0,normalize(q))))*2.1/(.35+d*d*.26)+.16*smoothstep(-4.2,-.5,vP.x));}
{vec3 q=vec3(3.3,0.,0.)-vP;float d=dot(q,q);gl+=vec3(1.,.52,.24)*uF*(.55+.10*sin(t*23.)+uSh*.3*sin(t*31.))*max(0.,dot(N0,normalize(q)))/(.5+d*.8);}
for(int i=0;i<5;i++){vec3 q=uLa[i]*vec3(1.,.90,.90)-vP;gl+=vec3(1.,.86,.62)*.060/(.035+dot(q,q));}
gl+=vec3(.08,.36,.62)*co*1.25;totalEmissiveRadiance+=alb*gl*ins*1.55;`); }; return m;
}
// 切面：剖面图的办法，一种醒目的颜色加斜线，所有切开的地方都用它
function cutMat(u) { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(H.cut), metalness: 0, roughness: .62, emissive: new THREE.Color(H.cut), emissiveIntensity: .30, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uHd: u.uHd, uPx: u.uPx }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;${DIM}`).replace('#include <opaque_fragment>', 'outgoingLight*=dimk()*dimk();\n#include <opaque_fragment>').replace('#include <color_fragment>', '#include <color_fragment>\nfloat ha=smoothstep(.30,.42,abs(fract((vP.x+vP.y-vP.z)*9.)-.5));diffuseColor.rgb*=1.-.62*ha;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=1.-.75*ha;'); }; return m; }
// 液面：front 是被切开的那一面，不是 front 就是水平的液面。两张共用一套写法
const liquid = (u, front) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: `varying vec3 vP;uniform float uLv;void main(){vP=position;${front ? '' : 'vP.y=uLv;'}gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
  fragmentShader: `varying vec3 vP;uniform float uLv,uSh,uF,t;${NOISE}${DIM}float R(float x){float q=max(0.,max((x-(${(T.x - DOME).toFixed(3)}))/${DOME},(${(T.x0 + DOME).toFixed(3)}-x)/${DOME}));return ${TI.toFixed(3)}*sqrt(max(0.,1.-q*q));}
void main(){float w=(sin((vP.x+vP.z)*5.+t*3.1)+.6*sin((vP.x+vP.z)*11.-t*5.3))*(.010+.030*uSh);${front ? `float d=uLv+w-vP.y;if(d<0.||length(vP.yz)>R(vP.x))discard;float n=n1(vec2((vP.x+vP.z)*1.6-t*.25,vP.y*3.2+t*.12))*.6+n1(vec2((vP.x+vP.z)*5.+t*.3,vP.y*8.))*.4,e=R(vP.x)-abs(vP.y);vec3 c=mix(vec3(.20,.62,.78),vec3(.030,.17,.27),smoothstep(0.,1.5,d));c*=.74+.5*n;c*=mix(.62,1.,smoothstep(0.,.22,e));c+=vec3(.75,1.05,1.1)*smoothstep(.040,.006,d);gl_FragColor=vec4(c*dimk(),.93);` : `if(vP.y*vP.y+vP.z*vP.z>R(vP.x)*R(vP.x))discard;float n=n1(vec2(vP.x*4.+t*.8,vP.z*9.-t*.5));gl_FragColor=vec4(mix(vec3(.14,.44,.56),vec3(.62,.92,1.),smoothstep(.45,.95,n)*.75),.95);`}}` });
// 冷气：每个阀后面一团往下沉的白汽，三团一次画完
function fog(u) {
  const g = mg(L.valves.map(([x, y], k) => { const q = new THREE.PlaneGeometry(2.3, 1.9); q.translate(x, y - .22, -.52); return q; })), id = new Float32Array(g.attributes.position.count); for (let i = 0; i < id.length; i++) id[i] = Math.floor(i / 6); g.setAttribute('id', new THREE.BufferAttribute(id, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float id;varying vec2 q;varying float k,s;uniform vec3 uI;void main(){q=uv*2.-1.;s=id*7.3;k=id<.5?uI.x:id<1.5?uI.y:uI.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;varying float k,s;uniform float t;${NOISE}void main(){vec2 p=q*vec2(2.1,1.7)+vec2(s,t*.22);float n=n1(p+n1(p*1.7+t*.1)*.8)*.55+n1(p*2.6+vec2(0.,t*.3))*.3+n1(p*6.+vec2(0.,t*.5))*.15,f=max(0.,1.-dot(q,q));gl_FragColor=vec4(.62,.78,.86,smoothstep(.34,.80,n)*f*smoothstep(.15,.95,k)*.62);}` })); m.renderOrder = 2; m.frustumCulled = false; return m;
}

export class Hull {
  constructor(u, x1 = H.x1) {
    const R = this.root = new THREE.Group(), S = [], C = [], X0 = H.x0, wallC = 0x33454d, ribC = 0x74868a, add = (g, ...o) => S.push([g, ...o]); this.u = Object.assign(u, { uI: { value: V() }, uLv: { value: 1 }, uVa: { value: L.valves.map(p => V(...p)) }, uHd: { value: new THREE.Vector4(-99, -99, -99, -99) }, uPx: { value: new THREE.Vector2(1, 1) } });
    // ---- 箭壳后半圈：内壁、外皮，环形的肋、纵向的长桁 ----
    add(back([[x1, Ri], [T.x - .9, Ri]], 72), wallC, .35, .55); add(back([[T.x - .9, Ri], [X0, Ri]], 48), 0x2a3438, .3, .7); add(back([[X0, H.r], [x1, H.r]], 72), 0xd9dcd6, .1, .42);
    const ribs = []; for (let x = Math.ceil((T.x + .35) / .62) * .62; x < x1 - .22; x += .62) ribs.push(x); const tee = (x, k = 1) => [[x + .018 * k, Ri], [x + .018 * k, Ri - .10 * k], [x + .055 * k, Ri - .10 * k], [x + .055 * k, Ri - .125 * k], [x - .055 * k, Ri - .125 * k], [x - .055 * k, Ri - .10 * k], [x - .018 * k, Ri - .10 * k], [x - .018 * k, Ri]];
    const HR = -3.42; ribs.forEach(x => { const k = Math.abs(x - HR) < .2 ? 1.5 : 1; add(hard(tee(x, k), 64), ribC, .5, .45); for (const s of [1, -1]) C.push(shapeOf(tee(x, k).map(([a, b]) => [a, b * s]))); });
    for (let a = -78; a <= 78; a += 12) { add(bar(x1 - .08 - T.x - .1, .022, .06, (x1 - .08 + T.x + .1) / 2, a, Ri - .03), 0x55666b, .5, .5); add(bar(x1 - .08 - T.x - .1, .06, .012, (x1 - .08 + T.x + .1) / 2, a, Ri - .062), 0x5f7075, .5, .45); }
    // ---- 线槽和管路：几束，用卡子固定在肋上 ----
    const run = (a, xs, n, r, cols, d = .16) => { for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * r * 2.3 / Ri / D; add(tube(xs.map((x, j) => on(x, b + (j % 2 ? .5 : -.4), Ri - d - (j % 2 ? .012 : 0)).toArray()), r, 60, 7), cols[i % cols.length], .15, .55); } ribs.forEach(x => x > xs[0] && x < xs[xs.length - 1] && add(bar(.05, n * r * 2.5, r * 2 + .03, x, a, Ri - d), 0x8b979a, .8, .35)); }, X = (a, b, n = 12) => Array.from({ length: n }, (_, i) => lerp(a, b, i / (n - 1)));
    run(31, X(-3.95, 1.32), 5, .024, [0x1c2224, 0x8a4a22, 0x1c2224, 0x49565a, 0x23292b]); run(-27, X(-3.95, 1.32), 4, .028, [0x23292b, 0x3d5d68, 0x1c2224, 0x6d5a2c]); run(54, X(-3.95, .9), 3, .034, [0x7d898c, 0x646f72, 0x7d898c]); run(-54, X(-3.95, .2), 2, .044, [0x59707a, 0x7d898c]);
    // ---- 仪器盒、舱灯 ----
    for (const [x, a, w, h] of [[-2.18, 6, .72, .56], [-1.52, -9, .40, .44], [-2.80, -12, .36, .40], [-.32, 44, .34, .30]]) { add(bar(w, h, .20, x, a, Ri - .16), 0x39474a, .4, .5); add(bar(w * .82, h * .70, .02, x, a, Ri - .27), 0x4d5d60, .4, .4); for (let i = 0; i < 3; i++) add(bar(.05, .05, .05, x - w * .28 + i * w * .28, a - h * .55 / Ri / D, Ri - .20), 0x99a3a4, .9, .3); }
    const lamp = LAMP.map((p, i) => { const q = p.clone(), g = new THREE.BoxGeometry(.34, .055, .05); const a = Math.atan2(q.y, -q.z); g.rotateX(a); g.translate(q.x, q.y, q.z); add((() => { const b = new THREE.BoxGeometry(.44, .13, .05); b.rotateX(a); b.translate(q.x, q.y * 1.03, q.z * 1.03); return b; })(), 0x20282a, .6, .5); return g; }); const lm = new THREE.Mesh(mg(lamp), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.6, 1.12) })); R.add(lm);
    // ---- 隔热毯：喷管后面那一段，一格一格鼓起来 ----
    { const a = 1.18, b = x1 - .10, nx = Math.round((b - a) / .035), na = 150, g = back(Array.from({ length: nx + 1 }, (_, i) => [lerp(b, a, i / nx), Ri]), na), p = g.attributes.position, q = V(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const an = Math.atan2(q.y, -q.z), k = Math.pow(Math.abs(Math.sin((q.x - a) / .31 * Math.PI) * Math.sin(an * 9.5)), .45), w = Math.sin(q.x * 37 + an * 23) * Math.sin(an * 41 - q.x * 19) * .008, r = Ri - .135 - .085 * k - w * k; p.setXYZ(i, q.x, r * Math.sin(an), -r * Math.cos(an)); } g.computeVertexNormals(); add(g, 0x6e5a2e, .8, .36); }
    // ---- 推力架、气瓶和泵的支架 ----
    for (const a of [56, 19, -19, -56]) { const p = on(HR, a, Ri - .17); add(tube([[-1.10, 0, -.02], p.toArray()], .038, 2, 10), 0x2f393c, .8, .45); add(bar(.20, .16, .07, HR, a, Ri - .16), 0x7d898c, .8, .4); }
    for (const [x, y] of [[-.16, .16], [.16, .16], [0, -.2]]) add(tube([[L.gas[0] + x, y, -.24], [L.gas[0] + x * 2.6, y * 2, -Ri + .1]], .022, 2, 8), 0x59666a, .8, .4); for (const p of L.pumps) for (const s of [1, -1]) add(tube([[p[0] + .16 * s, p[1] * .98, -.50], [p[0] + .34 * s, p[1] * 1.12, -Math.sqrt(Ri * Ri - 1.254 * p[1] * p[1]) + .06]], .036, 2, 8), 0x4b585b, .8, .45);
    // ---- 燃料箱：切开，里外两面，防晃的隔板，吸到箱底的管子 ----
    const tx = []; for (let i = 0; i <= 14; i++) tx.push(T.x - DOME + DOME * Math.sin(i / 14 * TAU / 4)); const fx = tx.map(x => T.x0 + T.x - x).reverse(), all = [...fx, ...tx], prof = (r, d) => all.map((x, i) => [x + (x > T.x - DOME ? -d * (x - T.x + DOME) / DOME : x < T.x0 + DOME ? d * (T.x0 + DOME - x) / DOME : 0), tr(x, r)]);
    const po = prof(T.r, 0), pi = prof(TI, .05); add(back(po, 64), 0xc9cfcb, .3, .45); add(back(pi.slice().reverse(), 64), 0x5d7681, .55, .42); C.push(shapeOf([...po, ...pi.slice().reverse()]), shapeOf([...po, ...pi.slice().reverse()].map(([x, y]) => [x, -y])));
    for (const x of [-5.05, -5.75, -6.45, -7.15]) { add(hard([[x + .02, TI], [x + .02, TI - .16], [x - .02, TI - .16], [x - .02, TI]]), 0x7f959e, .6, .4); for (const s of [1, -1]) C.push(rect(x - .02, x + .02, s * (TI - .16), s * TI)); }
    add(tube([[T.x - .24, .95, -.02], [-4.58, .93, -.06], [-4.72, .72, -.08], [-4.74, 0, -.08], [-4.74, -TI + .16, -.08]], .10, 40, 12), 0xa9b6ba, .9, .3); for (const s of [1, -1]) { const g = axis([[T.x - .15, .13], [T.x - .15, .215], [T.x - .07, .215], [T.x - .07, .13]], 0, TAU, 28); g.translate(0, .95 * s, 0); add(g, 0xaab6b9, .9, .3); }
    // 箱子和箭壳之间：一圈实心的撑环，几处小撑
    for (const x of [T.x - DOME - .02, -6.1, -7.6]) { add(hard([[x + .05, Ri], [x + .05, T.r], [x - .05, T.r], [x - .05, Ri]], 64), 0x6f7d80, .6, .45); for (const s of [1, -1]) C.push(rect(x - .05, x + .05, s * T.r, s * Ri)); }
    // ---- 前面没切开的箭体和头锥：只有标题画面看得到 ----
    const N = H.nose, og = []; for (let i = 0; i <= 18; i++) { const k = i / 18; og.push([lerp(N, N + 6.5, k), H.r * Math.pow(Math.sin(k * TAU / 4), .84)]); } add(axis([...og, [X0, H.r]], 0, TAU, 72), 0xd9dcd6, .1, .42);
    for (const [a, b, c] of [[X0 - 1.0, X0 - .45, 0x5e9fbc], [X0 - 1.25, X0 - 1.1, 0x2c3234], [N + 6.6, N + 6.8, 0x2c3234], [N + 9.2, N + 10.4, 0x5e9fbc]]) add(axis([[a, H.r + .006], [b, H.r + .006]], 0, TAU, 72), c, .1, .42);
    // 剖到这里为止：前面的箭体横着切一刀，露出箭壳、燃料箱两圈切面和油的横断面
    const half = (a, b, x) => { const g = new THREE.RingGeometry(a, b, 48, 1, -TAU / 4, TAU / 2); g.rotateY(TAU / 4); g.translate(x, 0, 0); const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.abs(q.getZ(i))); return g; }; C.push(half(Ri, H.r, X0 + .02), half(TI, T.r, X0 + .02)); add(half(T.r, Ri, X0), 0x10171a, .3, .7); add(half(.001, TI, X0), 0x35474f, .3, .6);
    // ---- 切面：上下各一道，尾部收成半圈 ----
    for (const s of [1, -1]) C.push(rect(X0, x1, s * Ri, s * H.r)); C.push(hard([[x1, H.r], [x1, Ri - .05], [x1 - .10, Ri - .06], [x1 - .10, Ri]], 72));
    const hull = mesh(batch(S), hullMat(u), false), cut = mesh(mg(C), cutMat(u), false); cut.position.z = .003; this.cut = cut; R.add(hull, cut);
    // ---- 遮光板：箭壳上下两侧不露星空和地球，只在尾巴后面渐渐放开。标题画面没有它，开局跟着镜头渐渐盖上 ----
    const sh = this.shade = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { x1: { value: x1 }, k: { value: 1 } }, vertexShader: 'varying float x;void main(){vec4 p=modelMatrix*vec4(position,1.);x=p.x;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying float x;uniform float x1,k;void main(){gl_FragColor=vec4(.0035,.0062,.0085,k*(1.-smoothstep(x1-.1,x1+1.3,x)));}' })); sh.position.set(-10, 0, -H.r - .1); sh.renderOrder = -1; R.add(sh);
    // ---- 液体和冷气 ----
    const W = T.x - X0, mid = (T.x + X0) / 2, top = at(new THREE.PlaneGeometry(W, TI), mid, 0, -TI / 2, -TAU / 4), end = at(new THREE.PlaneGeometry(TI, TI * 2), X0 + .012, 0, TI / 2 - .03, 0, TAU / 4), face = new THREE.Mesh(mg([at(new THREE.PlaneGeometry(W, TI * 2), mid, 0, -.02), end]), liquid(u, true)), lid = new THREE.Mesh(top, liquid(u, false)); lid.renderOrder = 1; face.renderOrder = 1.5; lid.frustumCulled = face.frustumCulled = false; R.add(lid, face, fog(u));
  }
  frame(G, F0) { const s = G.sim, u = this.u, k = this.shade.material.uniforms.k.value = clamp(G.state === 'menu' ? 1 - G.ct : G.time / 1.2); this.shade.visible = k > .01; const q = G.state === 'play' && G.hud && G.hud.box && G.hud.box.solid, a = q && q[0], b = q && q[6] || a; if (a) { const px = G.w / G.pw; u.uHd.value.set(Math.min(a.l, b.l), Math.max(a.r, b.r), Math.min(a.t, b.t) + 6, G.cur || !(s.hot > .5) ? a.b : b.b - 34); u.uPx.value.set(px, G.h); } else u.uHd.value.set(-999, -900, -999, -900); u.uI.value.set(...s.ice); u.uLv.value = lerp(-TI * .93, TI * .84, clamp(s.fuel / F0)); }
}
