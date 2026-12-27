// 第三场的结尾：雪岭从桨底下擦过去，那边是亮着灯的山谷。镜头留在真机器上，天空、云、太阳用现成的
//   const p = new Pass(scene, () => 还在演吗)     每帧 p.step(t, dawn)，t 是抬头以后第几秒
// 都是真的地形：雪岭、山谷、岭上刮起的雪三张网格，加起来 9488 个三角形；细纹来自一张 128 见方、开局用代码算出来的小图。村子的灯和雪粒是两组点
import { THREE, clamp, sm } from './kit.js';
export const OVER = 1.15; // 第几秒雪顶正在桨底下
const SUN = 'vec3(.735,.36,-.575)';

// 能四方连续的小图：r 高低，g b 往哪边斜，a 一团一团的云
let tile; function noise() {
  if (tile) return tile; const N = 128, hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const val = (x, y, p, s) => { const X = x / N * p, Y = y / N * p, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = (m, n) => hash((i + m) % p, (j + n) % p, s); return (a(0, 0) * (1 - u) + a(1, 0) * u) * (1 - v) + (a(0, 1) * (1 - u) + a(1, 1) * u) * v; };
  const H = new Float32Array(N * N), D = new Uint8Array(N * N * 4), at = (x, y) => H[(y + N) % N * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = val(x, y, 5, 1) * .40 + (1 - Math.abs(val(x, y, 9, 2) * 2 - 1)) * .26 + val(x, y, 19, 3) * .19 + val(x, y, 41, 4) * .15;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = val(x, y, 3, 7) * .5 + val(x, y, 7, 8) * .3 + val(x, y, 15, 9) * .2; D.set([H[y * N + x] * 255, clamp(.5 + (at(x - 1, y) - at(x + 1, y)) * 2.6) * 255, clamp(.5 + (at(x, y - 1) - at(x, y + 1)) * 2.6) * 255, c * 255], (y * N + x) * 4); }
  tile = new THREE.DataTexture(D, N, N); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.magFilter = THREE.LinearFilter; tile.minFilter = THREE.LinearMipmapLinearFilter; tile.generateMipmaps = true; tile.anisotropy = 4; tile.needsUpdate = true; return tile;
}

// 地形的高低。x 左右，y 前后：正的朝着镜头这边。雪岭的岭线在 y = 0 上下，山谷在它那边
const LAND = `uniform float T,Y;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float rg(vec2 p){float a=.55,s=0.;for(int i=0;i<4;i++){s+=a*(1.-abs(n2(p)*2.-1.));p=mat2(1.6,1.2,-1.2,1.6)*p+5.3;a*=.47;}return s;}
float bell(float v){return exp(-v*v);}
float ridge(vec2 p){float x=p.x,q=p.y+3.*sin(x*.11+1.)+3.*(n2(vec2(x*.21,4.))-.5);
 float c=3.6*bell((x+6.)/8.5)+2.6*bell((x-20.)/11.)+2.4*bell((x+33.)/12.)-3.6+1.3*(n2(vec2(x*.42,9.))-.5);
 float e=sqrt(q*q+.30)-.55;return c-(q>0.?e*.50:e*.95)+(rg(p*vec2(.095,.055)+2.)-.62)*min(abs(q)*.55+.35,8.);}
float mid(float s){return 24.*sin(s*.0125+2.2)+7.*sin(s*.031);}
float vale(vec2 p){float w=abs(p.x-mid(p.y));return -45.+52.*smoothstep(13.,105.,w)*(.25+.95*rg(p*.017+3.))+1.6*(n2(p*.08)-.5);}
// 远过镜头裁剪距离的也要画出来，深浅次序不变
vec4 far(vec4 c){float d=c.w;if(d>50.)c.z=(.998+.0019*(1.-50./d))*d;return c;}`;
const VS = fn => `${LAND}varying vec3 w,nn;varying vec2 l;varying float d;void main(){l=position.xz;float h=${fn}(l),e=${fn === 'ridge' ? '.5' : '3.'};nn=normalize(vec3(h-${fn}(l+vec2(e,0.)),e,h-${fn}(l+vec2(0.,e))));w=vec3(l.x,h+Y,l.y+T);d=distance(w,cameraPosition);gl_Position=far(projectionMatrix*viewMatrix*vec4(w,1.));}`;
const LIT = `uniform float dawn,t,o;uniform sampler2D map;varying vec3 w,nn;varying vec2 l;varying float d;
vec3 haze(vec3 v){float s=pow(max(dot(v,normalize(vec3(.42,.02,-.9))),0.),8.);return mix(vec3(.085,.115,.125),mix(vec3(.150,.200,.300),vec3(1.05,.62,.36),.03+.66*s),dawn);}`;
// 雪岭：受光面暖，背光面冷；陡的地方露石头；越近越虚
const RF = `${LIT}void main(){float b=smoothstep(26.,9.,d)*4.5;vec4 a=texture2D(map,l*.021,b),c=texture2D(map,l*vec2(.074,.105)+a.gb*.10,b),f=texture2D(map,l*.31,b);
 vec3 n=normalize(nn+vec3(a.g-.5,0.,a.b-.5)*1.5+vec3(c.g-.5,0.,c.b-.5)*.95+vec3(f.g-.5,0.,f.b-.5)*.45);
 float r,k=dot(n,${SUN}),s=smoothstep(-.06,.85,k),rock=smoothstep(.60,.46,n.y+(a.a-.5)*.40+(c.r-.5)*.22)*smoothstep(8.,18.,d);
 vec3 al=mix(vec3(.80,.84,.90),vec3(.055,.050,.050)*(.6+f.r),rock);r=smoothstep(.0,.5,dawn);vec3 sun=mix(vec3(.42,.48,.48),vec3(2.9,1.62,.82),r),sky=mix(vec3(.10,.135,.15),vec3(.115,.185,.34),r);
 vec3 q=al*(sky*(.55+.45*n.y)*(.75+.5*c.r)+sun*s*(.82+.36*f.r));q+=(1.-rock)*sun*.16*pow(max(1.-abs(dot(n,normalize(cameraPosition-w))),0.),4.);
 q=mix(q,haze(normalize(w-cameraPosition)),1.-exp(-d*d*.00011));gl_FragColor=vec4(q,o*smoothstep(128.,84.,d)*smoothstep(3.,9.,d));}`;
// 山谷：谷底还在影子里，两边山坡的上半截已经晒到；雪地、林子、一条河，贴着谷底一层薄雾
const VF = `${LIT}uniform float Y;float mid(float s){return 24.*sin(s*.0125+2.2)+7.*sin(s*.031);}
void main(){vec4 a=texture2D(map,l*.0083),c=texture2D(map,l*.041+a.gb*.1),f=texture2D(map,l*.19);float h=w.y-Y;vec3 n=normalize(nn+vec3(a.g-.5,0.,a.b-.5)*1.1+vec3(c.g-.5,0.,c.b-.5)*.9);
 float s=smoothstep(-.04,.8,dot(n,${SUN}))*smoothstep(-30.,-10.,h+(a.r-.5)*16.),tr=smoothstep(.45,.64,a.a+(c.r-.5)*.35+(f.r-.5)*.22)*smoothstep(-3.,-18.,h);
 vec3 al=mix(vec3(.74,.80,.88)*(.8+.4*c.r),vec3(.028,.046,.056)*(.5+f.r),tr*.92),sun=vec3(2.7,1.40,.68)*dawn,sky=mix(vec3(.06,.09,.11),vec3(.070,.110,.205),dawn);
 vec3 q=al*(sky*(.5+.5*n.y)+sun*s),v=normalize(w-cameraPosition);float rv=smoothstep(2.6,1.7,abs(l.x-mid(l.y)-9.*sin(l.y*.045))+(c.r-.5)*1.6);q=mix(q,haze(reflect(v,vec3(0.,1.,0.)))*.75,rv*.9);
 vec3 z=haze(v);float m=smoothstep(-24.,-45.,h)*smoothstep(.30,.72,texture2D(map,l*.0062+vec2(t*.010,t*.004)).a+.12*c.a)*smoothstep(50.,190.,d);
 q=mix(q,z*vec3(.95,1.05,1.20)+vec3(.02,.03,.05)*dawn,m*.72);q=mix(q,z,1.-exp(-d*.0017));gl_FragColor=vec4(q,o*smoothstep(560.,330.,d));}`;
// 村子的灯：远的小、糊、隔着雾，近的亮。深浅往镜头挪一点，光晕的下半截才不会被地面切平
const LV = `${LAND}attribute vec3 k;uniform float t,px;varying float a,s;varying vec3 c;void main(){vec2 l=position.xz;vec3 w=vec3(l.x,vale(l)+Y+k.x*.5+.5,l.y+T);float d=distance(w,cameraPosition),r=mix(.75,1.25,k.x);
 s=smoothstep(120.,330.,d);gl_Position=far(projectionMatrix*viewMatrix*vec4(w,1.));vec4 q=far(projectionMatrix*viewMatrix*vec4(w+normalize(cameraPosition-w)*min(d*.14,40.),1.));gl_Position.z=q.z/q.w*gl_Position.w;gl_PointSize=clamp(px*r*(3.9+3.*s)/d,3.,px*.06);a=mix(1.25,.42,s)*(.86+.14*sin(t*(3.+5.*k.y)+k.y*40.))*smoothstep(.0,.6,k.z+.55);c=mix(vec3(3.6,1.75,.55),vec3(3.1,2.3,1.35),step(.8,k.y));}`;
const LF = `uniform float o;varying float a,s;varying vec3 c;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float g=exp(-r*r*mix(26.,7.,s))+.13*(1.-r)*(1.-r);gl_FragColor=vec4(c*g*a*o,1.);}`;
// 雪旗：风从岭线上刮起来的一道薄雪，跟着岭线走
const BV = `${LAND}varying vec2 l;varying float v,d;void main(){float x=position.x;v=position.y;float s=-3.*sin(x*.11+1.)-3.*(n2(vec2(x*.21,4.))-.5),n=n2(vec2(x*.17,2.));vec3 w=vec3(x-v*(3.+3.*n),ridge(vec2(x,s))+Y-.2+v*(1.+2.6*n*n),s+T+v*2.);l=vec2(x,v);d=distance(w,cameraPosition);gl_Position=far(projectionMatrix*viewMatrix*vec4(w,1.));}`;
const BF = `uniform float dawn,t,o;uniform sampler2D map;varying vec2 l;varying float v,d;void main(){float a=texture2D(map,vec2(l.x*.040+v*.18+t*.45,v*.22-t*.30)).a,b=texture2D(map,vec2(l.x*.13+v*.62+t*1.3,v*.55-t*.9)).r,g=smoothstep(.40,.86,a*.62+b*.50)*pow(max(1.-v,0.),2.2)*smoothstep(0.,.06,v+.02)*smoothstep(96.,60.,d)*smoothstep(4.,14.,d)*o*.85;gl_FragColor=vec4(mix(vec3(.40,.46,.48),vec3(2.1,1.45,.98),smoothstep(0.,.5,dawn))*(.55+.7*b)*g,g);}`;
// 雪粒：从岭上扬起来往镜头扑，越近越大越虚
const SV = `attribute vec3 k;uniform float t,px,T,Y;varying float a,b;void main(){float g=t-(${OVER.toFixed(2)}-.42+k.x*.62),z=-26.+g*(66.+30.*k.y);vec3 w=vec3(position.x*(.55+g*.5)-g*7.,Y+1.+position.y*3.+g*(5.+13.*k.z)+.5*sin(t*9.+k.x*30.),z);vec4 v=viewMatrix*vec4(w,1.);float d=-v.z;b=smoothstep(14.,4.,d);
 a=step(0.,g)*smoothstep(0.,.12,g)*smoothstep(1.,3.,d)*smoothstep(1.1,.6,g)*mix(.95,.30,b);gl_Position=projectionMatrix*v;gl_PointSize=a<=0.?0.:min(px*(.06+.13*k.z*k.z)*(1.+2.4*b)/max(d,1.)*2.,px*.16);if(a<=0.)gl_Position=vec4(0.,0.,-2.,1.);}`;
const SF = `uniform float o,dawn;varying float a,b;void main(){float r=length(gl_PointCoord*2.-1.),g=exp(-r*r*mix(5.,2.6,b))*(1.-r)*a*o*1.5;gl_FragColor=vec4(mix(vec3(.55,.62,.64),vec3(1.5,1.18,.92),dawn)*g,g);}`;

export class Pass {
  constructor(scene, mine) {
    const u = this.u = Object.fromEntries(Object.entries({ T: -90, Y: -4, t: 0, dawn: 0, o: 0, px: 800, map: noise() }).map(([k, value]) => [k, { value }])), all = this.all = new THREE.Group(); all.userData.keep = 1; this.t = -1;
    const net = (nx, nz, X, Z) => { const p = new Float32Array((nx + 1) * (nz + 1) * 3), ix = []; for (let j = 0, q = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { p.set([X(i / nx * 2 - 1), 0, Z(j / nz)], q); q += 3; if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); return g; };
    const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e, add = (o, order) => { o.frustumCulled = false; o.renderOrder = order; o.userData.keep = 1; all.add(o); return o; }, mat = (vertexShader, fragmentShader, x = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, transparent: true, side: THREE.DoubleSide, ...x });
    add(new THREE.Mesh(net(48, 40, v => pow(v, 1.5) * 230, v => -640 + 622 * v ** .5), mat(VS('vale'), VF)), -3); const a = add(new THREE.Mesh(net(68, 38, v => pow(v, 1.35) * 78, v => { const q = v * 2 - 1; return pow(q, 1.6) * (q > 0 ? 44 : 52); }), mat(VS('ridge'), RF)), -2);
    // 灯：一条河两边三个村子，越远越少，路上零星几盏
    const mid = s => 24 * Math.sin(s * .0125 + 2.2) + 7 * Math.sin(s * .031), R = Math.random, L = [], K = [], put = (s, x) => { L.push(mid(s) + x, 0, s); K.push(R(), R(), R()); }; for (const [n, s, ds, dx] of [[46, -178, 26, 22], [34, -262, 26, 22], [28, -370, 34, 24]]) for (let i = 0; i < n; i++) { const g = (R() + R() + R()) / 1.5 - 1, h = (R() + R()) - 1; put(s + g * ds, h * dx + (h > 0 ? 3 : -3)); } for (let i = 0; i < 16; i++) put(-130 - i * 16, 6 * Math.sin(i));
    const pts = (p, k, m, o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(k), 3)); return add(new THREE.Points(g, m), o); }; pts(L, K, mat(LV, LF, { depthWrite: false, blending: THREE.AdditiveBlending }), -1);
    const air = { depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, flag = net(60, 4, v => v * 60, v => v), fp = flag.attributes.position; for (let i = 0; i < fp.count; i++) { fp.setY(i, fp.getZ(i)); fp.setZ(i, 0); } add(new THREE.Mesh(flag, mat(BV, BF, air)), -1);
    const p = [], k = []; for (let i = 0; i < 420; i++) { p.push((R() * 2 - 1) * 26, R(), 0); k.push(R(), R(), R()); } pts(p, k, mat(SV, SF, air), 7);
    // 点的大小按真正画的那张图的高度算；换了场、重来了，自己收起来。开场先空画一帧，着色器提前编好，结尾不卡
    a.onBeforeRender = (r, s, cam) => { const q = r.getRenderTarget(); u.px.value = (q ? q.height : r.domElement.height) * .5 * cam.projectionMatrix.elements[5]; if (this.t < 0 || !mine()) this.hide(); }; scene.add(all);
  }
  hide() { this.t = -1; this.u.o.value = 0; this.all.visible = false; }
  // 雪岭迎面冲过来，过了桨就慢下来，山谷缓缓往后走，十来秒停住（结算开着多久都不会走空）
  step(t, dawn) {
    const u = this.u, q = t - OVER - .1, v = 80; this.t = t; this.all.visible = true; u.o.value = clamp(t / .3); u.t.value = t; u.dawn.value = dawn;
    this.z = u.T.value = -3.6 + (q < 0 ? (t - OVER) * v : .1 * v + v * .42 * (1 - Math.exp(-q / .42)) + 27 * (1 - Math.exp(-q / 3))); u.Y.value = this.y = -3.4 - 6 * sm(.1, OVER, t) - 7 * sm(OVER, OVER + 1.3, t);
  }
}
