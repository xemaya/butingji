// 江对岸老城的一栋旧楼，正脸朝着桥。看完九楼那扇窗，再拉回江两岸
// 只画窗：窗帘、窗台上一盆花，里面一盏灯。不画人
import { THREE, V, at, cyl, mg, clamp } from '../kit.js';
import { chip } from './body.js';
import { U } from './glsl.js';
const C = V(-4.6, -15, -75), FH = .74, NF = 11, NC = 6, CW = .74, FRONT = C.z + 1.35; // 楼心、层高、几层、几列、开间、正脸在哪
export const WIN = V(C.x + (4 - 2.5) * CW, C.y + 8.5 * FH + .05, FRONT);              // 九楼右起第二扇
export class OldTown {
  constructor() {
    const root = this.root = new THREE.Group(), B = (w, h, d, x, y, z) => at(chip(w, h, d, Math.min(w, h, d) * .12), x, y, z), add = (g, m) => { const q = new THREE.Mesh(g, m); root.add(q); return q; }, W = NC * CW + .5, H = NF * FH + .6;
    // 只靠路灯和窗里的光照亮：墙面自己写一个很小的着色器，越往下越暖
    const wall = this.wall = new THREE.ShaderMaterial({ uniforms: { ...U, k: { value: 0 } }, vertexShader: 'varying vec3 p,n;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p,n;uniform float k;float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}float s(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=vec2(abs(n.x)>.5?p.z:p.x,p.y);float y=p.y+15.,g=s(q*vec2(3.,.7))*.35+s(q*11.)*.18+.55,st=smoothstep(.0,.03,abs(fract(q.y/.185)-.5)-.46);vec3 c=vec3(.105,.090,.078)*g*(1.-.35*st);c*=.45+.55*max(n.z,0.)+.35*max(n.y,0.);vec3 l=vec3(.16,.20,.27)*.55+vec3(1.9,1.10,.48)*k*(.30+1.1*exp(-y*.55))*(.35+.65*max(n.z,0.));gl_FragColor=vec4(c*l*2.4,1.);}` });
    const G = [B(W, H, 2.6, C.x, C.y + H / 2, C.z)]; for (let f = 1; f <= NF; f++) G.push(B(W + .06, .06, .10, C.x, C.y + f * FH + .02, FRONT + .02)); G.push(B(W + .16, .16, 2.8, C.x, C.y + H + .05, C.z), B(1.2, .9, 1.1, C.x - 1.1, C.y + H + .5, C.z - .3)); for (const x of [-1, 0, 1]) G.push(B(.10, H, .10, C.x + x * (W / 2 - .06), C.y + H / 2, FRONT + .03));
    add(mg(G), wall);
    // 窗：窗框、窗台、护栏、几台空调
    const fr = [], rail = [], X = i => C.x + (i - 2.5) * CW, Y = f => C.y + (f + .5) * FH + .05, P = []; for (let f = 0; f < NF; f++) for (let i = 0; i < NC; i++) { const x = X(i), y = Y(f), z = FRONT; P.push([x, y, f, i]); fr.push(B(.50, .035, .05, x, y + .235, z + .02), B(.50, .035, .05, x, y - .235, z + .02), B(.03, .47, .05, x - .235, y, z + .02), B(.03, .47, .05, x + .235, y, z + .02), B(.022, .47, .04, x, y, z + .025)); fr.push(B(.58, .03, .14, x, y - .265, z + .06)); if ((i * 7 + f * 5) % 4 === 0 && !(f === 8 && i === 4)) fr.push(B(.26, .20, .15, x + .02, y - .40, z + .09)); if ((i * 3 + f * 11) % 5 === 1 && !(f === 8 && i === 4)) for (let j = -3; j <= 3; j++) rail.push(at(cyl(.007, .40, 5), x + j * .072, y - .04, z + .10)); }
    this.frame_ = add(mg(fr), new THREE.MeshBasicMaterial({ color: new THREE.Color(.030, .034, .038) })); add(mg(rail), new THREE.MeshBasicMaterial({ color: new THREE.Color(.018, .020, .024) }));
    // 别家的窗：一扇一扇亮
    const g = new THREE.PlaneGeometry(.46, .45), pm = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'attribute vec4 s;varying vec4 q;varying vec2 u;void main(){u=uv;q=s;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 q;varying vec2 u;uniform float k;void main(){float on=smoothstep(q.x*.8,q.x*.8+.12,k)*step(.24,q.y);vec3 t=mix(vec3(1.35,.86,.42),vec3(.95,1.05,1.05),step(.74,q.z));float cur=smoothstep(q.w,q.w+.03,abs(u.x-.5)*2.),f=.72+.28*sin(u.x*52.+q.z*9.);vec3 c=vec3(.016,.022,.032)+vec3(.03,.045,.06)*pow(1.-u.y,3.);c=mix(c,t*(.20+.55*u.y+.25*q.z)*mix(1.,.62*f,cur),on);gl_FragColor=vec4(c,1.);}' });
    const L = P.filter(q => !(q[2] === 8 && q[3] === 4)), im = this.panes = new THREE.InstancedMesh(g, pm, L.length), a = new Float32Array(L.length * 4), m = new THREE.Matrix4(); let sd = 11; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647; L.forEach((q, i) => { im.setMatrixAt(i, m.makeTranslation(q[0], q[1], FRONT + .012)); a.set([R(), R(), R(), .25 + R() * .6], i * 4); }); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); root.add(im);
    // 那一扇：窗帘拉开一半，里面一盏黄灯
    const w = this.win = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, uT: U.uT }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float k,uT;void main(){vec2 p=u;float sw=.012*sin(uT*.9+p.y*3.),op=mix(.03,.27,smoothstep(.1,1.,k))+sw*(1.-p.y);float x=abs(p.x-.5),cl=smoothstep(op,op+.012,x-.03*sin(p.y*5.)*(1.-p.y)),fold=.5+.5*sin((x-op)*88.+2.*sin(p.y*4.));
vec3 room=mix(vec3(.52,.27,.10),vec3(1.05,.64,.27),smoothstep(.0,.9,p.y));vec2 l=p-vec2(.56,.70);float shade=smoothstep(.115,.105,abs(l.x)/(1.-l.y*2.2))*step(-.055,l.y)*step(l.y,.06);room+=vec3(2.6,1.65,.72)*exp(-dot(l,l)*26.)*.8;room=mix(room,vec3(3.6,2.5,1.25),shade);room+=vec3(.0)*x;float cord=step(abs(l.x),.004)*step(.06,l.y);room*=1.-.7*cord;
float shelf=step(p.y,.30)*step(.28,p.y)*step(p.x,.44),bk=step(.30,p.y)*step(p.y,.30+.06+.05*step(.5,fract(p.x*17.)))*step(p.x,.42)*step(.30,p.x);room=mix(room,vec3(.20,.09,.035),max(shelf,bk*.8));
vec3 cloth=mix(vec3(.62,.25,.12),vec3(1.35,.70,.34),fold)*(.42+.75*exp(-pow(p.y-.66,2.)*5.)*exp(-pow(x-.22,2.)*14.)+.16);vec3 c=mix(room,cloth,cl);float e=smoothstep(.0,.25,k);c=mix(vec3(.016,.022,.032)+vec3(.018)*cl*fold,c,e);
// 沿窗框结的霜从玻璃中央慢慢退到四角，雨丝顺着窗往下走。
vec2 edge=abs(p-.5)*2.;
float rim=pow(max(edge.x,edge.y),1.6);
float seed=fract(sin(dot(floor(p*113.),vec2(41.37,73.7)))*773.13);
float vein=.5+.5*cos(86.*(p.y+p.x*.53)+2.*sin(p.y*26.));
float ice=(.52+.36*rim+.18*vein+.09*seed)*(1.-smoothstep(.2+.34*rim, .56+.42*rim,k));
float water=.5+.5*sin(57.*p.x+2.6*sin(31.*p.x+2.*p.y));
c=mix(c,vec3(.39,.63,.76)*(.85+.27*seed),min(.89,ice));
c+=vec3(.19,.28,.35)*pow(water,18.)*sin(3.14*k)*(.5+.5*cos(19.*p.y+uT*3.));
gl_FragColor=vec4(c,1.);}` });
    const T = add(new THREE.PlaneGeometry(.46, .45), w); T.position.set(WIN.x, WIN.y, FRONT + .010);
    // 窗台上的花盆，叶子被屋里的灯照亮一条边
    this.pot = new THREE.MeshBasicMaterial({ color: 0x0a0a0a }); this.leaf = new THREE.MeshBasicMaterial({ color: 0x050a06, side: THREE.DoubleSide }); add(at(cyl(.045, .07, 18), WIN.x + .13, WIN.y - .215, FRONT + .075), this.pot); const lf = []; for (let i = 0; i < 11; i++) { const g2 = new THREE.PlaneGeometry(.028, .115, 1, 4), p = g2.attributes.position; for (let j = 0; j < p.count; j++) { const v = p.getY(j) / .115 + .5; p.setX(j, p.getX(j) * Math.sin(Math.PI * (.12 + v * .86))); p.setZ(j, v * v * .045); p.setY(j, v * .115); } g2.computeVertexNormals(); lf.push(g2.rotateY(i * 2.4).translate(WIN.x + .13, WIN.y - .19 + (i % 3) * .008, FRONT + .075)); } add(mg(lf), this.leaf);
    // 窗里漏到窗台和墙上的光
    const gm = this.glow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){vec2 d=max(abs(u)-vec2(.19,.18),0.);gl_FragColor=vec4(vec3(1.2,.66,.26)*k*.40*exp(-length(d)*5.5)*step(.001,length(d)),1.);}' }), gp = add(new THREE.PlaneGeometry(2.4, 2.4), gm); gp.position.set(WIN.x, WIN.y, FRONT + .13);
    root.traverse(o => o.frustumCulled = false);
  }
  // k 这一片亮了几成；w 那扇窗亮几成
  frame(k, w) { this.wall.uniforms.k.value = clamp(k, .06, 1.2); this.panes.material.uniforms.k.value = k; this.win.uniforms.k.value = w; this.glow.uniforms.k.value = w; this.pot.color.setRGB(.02 + .16 * w, .016 + .075 * w, .012 + .035 * w); this.leaf.color.setRGB(.012 + .11 * w, .025 + .16 * w, .012 + .045 * w); this.frame_.material.color.setRGB(.030 + .05 * k, .034 + .04 * k, .038 + .02 * k); }
}
