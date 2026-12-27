// V8 的整机：模型和贴图由 tools/blender/v8 生成，这里只管装配和运动。用之前先 await Body.load()。零件名和坐标跟灰盒时一样，都从 layout.js 来
// 近的一排缸体剖开了外侧，看得见活塞和连杆；远的一排缸盖是同一份模型照镜子；水箱、皮带、链条在左边车头这头
import { THREE, V, TAU, clamp, lerp, damp, rnd, mod, mesh, grp, tex, cvTex, loadMesh, nodeGeo, part, lod, ext, mg, at, cyl, Atlas, pbr, phone } from '../kit.js';
import L from './layout.js';
import { G } from './game.js';
import { BK } from './space.js';
import { Parts } from './parts.js';
import { Mech, GL, mark, lift, FIRE, EXH } from './mech.js';
import { Seams } from '../chain.js'; import { uW, CUT, shell, inner, plate } from '../xray.js';
const LN = L.lean * Math.PI / 180, STD = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o }), ADD = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
export const mob = phone || /[?&]phone\b/.test(location.search), GY = -2.30; // 手机档；地面高度
const M4 = () => new THREE.Matrix4(), NB = M4().makeRotationX(LN), FB = M4().makeRotationX(-LN), YUP = V(0, 1, 0), ZUP = V(0, 0, 1);
const hull = P => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = Q => { const r = []; for (const p of Q) { while (r.length > 1 && X(r[r.length - 2], r[r.length - 1], p) <= 0) r.pop(); r.push(p); } r.pop(); return r; }; return [...h(P), ...h(P.reverse())]; };
// 绕几个轮子走一圈的路线，和 tools/blender/v8/pose.py 的 loopP 一样。at(s) 给出走了 s 以后在哪 [z, y]
function loop(C) { const P = hull(C.flatMap(([z, y, r]) => Array.from({ length: 180 }, (_, i) => [z + Math.cos(i / 180 * TAU) * r, y + Math.sin(i / 180 * TAU) * r]))); P.push(P[0]); const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = S[S.length - 1]; let j = 0; return { len, at(s, o) { s = mod(s, len); if (S[j] > s) j = 0; while (j < S.length - 2 && S[j + 1] < s) j++; const k = (s - S[j]) / (S[j + 1] - S[j] || 1); o[0] = lerp(P[j][0], P[j + 1][0], k); o[1] = lerp(P[j][1], P[j + 1][1], k); return o; } }; }
const PITCH = .085, RC = .1082, cn = BK(0, 0, 2.18, 0), cf = BK(1, 0, 2.18, 0), CHAIN = loop([[cn.z, cn.y, .2165], [cf.z, cf.y, .2165], [0, 0, RC]]), [bx, by, bz] = L.belt, BELT = loop([[0, 0, L.damperR - .010], [-.30, 1.16, .262], [bz, by, .152], [-.95, .62, .160]]);
let A = null;

export class Body {
  static async load(on) { if (A) return A; const d = 'assets/v8', a = { e: new Atlas(d, 'e'), m: new Atlas(d, 'm'), c: new Atlas(d, 'c') }, [j] = await Promise.all([loadMesh(d + '/mesh_s.json', on), ...Object.values(a).map(x => x.put('_s', on))]); return A = { j, ...a, g: {} }; }
  static async sharpen(big = !mob && (navigator.deviceMemory || 8) >= 8) { // 先能玩，再把清晰的一张张换上。手机一直用中模
    if (!A || A.done) return; A.done = true; if (!mob) await loadMesh('assets/v8/mesh.json').then(j => { A.j = j; for (const k in A.g) nodeGeo(j, k, null, A.g[k]); A.g.headv && tag(A.g.headv); for (const k of ['head', 'block']) A.g[k] && mark(j, k, A.g[k]); }).catch(() => { });
    const go = (k, t, x) => A[k].put(t, null, [x]).catch(() => { }); for (const x of ['base', 'nrm', 'orm']) for (const k of ['e', 'm', 'c']) await go(k, mob ? '_m' : '', x); A.hi = 1; if (big) for (const k of ['e', 'm']) for (const x of ['base', 'nrm']) await go(k, '_x', x);
  }
  static again() { return Promise.all(['e', 'm', 'c'].map(k => A[k].again())); } // 显存被收走以后重新上传
  static get at() { return A; } static geo(n) { return A.g[n] ||= nodeGeo(A.j, n); }

  constructor(env) {
    if (!A) throw Error('先 await Body.load()'); const root = this.root = grp(), n = this.n = {}, geo = Body.geo; this.fl = new Float32Array(8); this.heat = 0; this.fr = [0, 1].map(() => ({ r: 0, h: 0 })); // fr：两个排气法兰锈了几成、烧红几成
    // ---- 材质：三套图集。缸里点火的光、排气管烧红、车架灯条发光，都写在着色器里，不多画一次 ----
    const more = (a, un = {}, key = '', code = 'totalEmissiveRadiance+=uGlow;', o = {}) => { const m = pbr(a, { mat: o }), f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, un); s.fragmentShader = s.fragmentShader.replace('uniform sampler2D dt;', `uniform sampler2D dt;${Object.keys(un).map(k => `uniform ${un[k].value.isVector4 ? 'vec4' : 'float'} ${k};`).join('')}`).replace('totalEmissiveRadiance+=uGlow;', code).replace('mix(.36*', 'mix(.13*').replace('*.11*sM)', '*.05*sM)').replace('(dD.b-.5)*.20', '(dD.b-.5)*.09'); }; m.customProgramCacheKey = () => 'pbr-v8-' + key; return m; }; // 机加工面上的细颗粒压轻，不然像砂纸
    const U = this.k = { uF: { value: new THREE.Vector4() }, uT: { value: new THREE.Vector4() }, uX: { value: 0 }, uL: { value: 2.6 }, uO: { value: 0 }, uM: { value: 99 }, uW, uG: { value: new THREE.Vector4() }, uS: { value: 0 }, uV: { value: new THREE.Vector4() }, uB: { value: -9 } }, me = this.mech = new Mech(this, BELT.len), W = me.u, ca = Math.cos(LN).toFixed(5), sa = Math.sin(LN).toFixed(5);
    this.mE = me.plates(more(A.e, { uF: U.uF, uT: U.uT, uO: U.uO, uC: W.uC, uD: W.uD }, 'e', `{float bt=${ca}*vO.y+${sa}*vO.z,bo=-${sa}*vO.y+${ca}*vO.z;vec4 bq=vec4(${L.near.map(x => x.toFixed(2)).join()}),bd=sqrt((vO.x-bq)*(vO.x-bq)+bo*bo),bi=smoothstep(.44,.405,bd)*step(uT,vec4(bt))*step(bt,1.93)*uF;float bh=smoothstep(.95,1.93,bt),bc=min(min(bd.x,bd.y),min(bd.z,bd.w));totalEmissiveRadiance+=mix(vec3(1.5,.26,.03),vec3(3.6,1.75,.62),bh*bh)*(.25+1.15*bh)*dot(bi,vec4(1.))*(.35+diffuseColor.rgb);totalEmissiveRadiance+=vec3(1.,.97,.92)*diffuseColor.rgb*uO*step(.36,bc)*step(bc,.425)*step(bt,1.925)*exp((bt-1.93)*1.9)*(.55+.45*smoothstep(-.3,.4,bo));${GL.block}}`));
    this.mX = more(A.e, { uX: U.uX, uW: U.uW, uR: W.uR, uQ: W.uQ }, 'x', CUT + GL.exh + 'diffuseColor.rgb*=vec3(.84,1.02,1.16);totalEmissiveRadiance+=vec3(1.1,.095,.008)*pow(max(0.,uX-.62),1.5)*smoothstep(-.45,1.05,vO.y)*(.35+.9*diffuseColor.r);'); this.mC = more(A.c, { uL: U.uL }, 'c', 'roughnessFactor=max(roughnessFactor,.44+.38*smoothstep(2.55,2.80,vO.y)+.22*smoothstep(2.38,2.44,vO.z)+.40*metalnessFactor*(1.-smoothstep(.05,.10,diffuseColor.g)));totalEmissiveRadiance+=vec3(1.,.93,.82)*uL*step(abs(vO.y+.992),.016)*step(abs(vO.z-1.70),.030)*step(abs(vO.x-.1),1.81);', { side: THREE.DoubleSide }); this.mC.u.uTint.value.setScalar(.68); // 车壳是一层薄皮，两面都要画
    this.mM = more(A.m); this.mP = more(A.m, { uJ: W.uJ }, 'p', GL.rod + 'totalEmissiveRadiance+=uGlow;'); this.mP.u.uTint.value.setScalar(1.12); this.mQ = more(A.m, {}, 'q', GL.pist + 'totalEmissiveRadiance+=uGlow;'); this.mQ.u.uTint.value.setScalar(1.5); const zero = { value: new THREE.Vector4() }, HD = (g, far) => me.heads(more(A.e, { uF: far ? zero : U.uF, uC: far ? zero : W.uC, uD: far ? zero : W.uD, uW: U.uW, uG: g, uS: U.uS }, 'h', CUT + `if(uG.x>.001||uG.z>.001||uG.y>.001){float fz=vO.z+max(0.,.735-vO.y)*1.25;vec2 q=vec2(vO.x,fz-.52);if(vO.y>.42&&fz>.05){float w1=sin(q.x*11.+sin(q.y*9.)*1.4)*sin(q.y*14.+sin(q.x*7.)*1.2),w2=sin(q.x*31.+q.y*17.)*sin(q.y*37.-q.x*13.);float b=.47-length(q*vec2(1.,1.42))+w1*.045+w2*.012,co=floor(q.x*13.),hx=fract(sin(co*91.7)*437.5),px=abs(fract(q.x*13.)-.5);b=max(b,min(.30+hx*.26-q.y,min((.40-px)*.16,.36-abs(q.x)))*step(.12,q.y));float full=smoothstep(0.,.012,b),d=b-(1.-uG.x)*.56,m=smoothstep(0.,.014,d)*step(.001,uG.x),th=smoothstep(0.,.10,d);float so=full*uG.z*(.55+.45*w1);diffuseColor.rgb*=1.-.80*so;roughnessFactor=mix(roughnessFactor,.92,so);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.42,.34),full*(1.-m)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*vec3(.20,.12,.07),vec3(.010,.007,.005),th),m);roughnessFactor=mix(roughnessFactor,.10,m);metalnessFactor*=1.-m;vec3 ro=normalize(nonPerturbedNormal+vec3(sin(q.x*26.+uS*1.3)*.07+smoothstep(.05,0.,d)*q.x*.9,cos(q.y*23.-uS*1.1)*.07-smoothstep(.05,0.,d)*q.y*.9,0.));normal=normalize(mix(normal,ro,m*.92));float fr=smoothstep(uG.w+.05,uG.w-.12,length(q*vec2(1.,1.4))/.47);totalEmissiveRadiance+=vec3(2.4,.72,.10)*uG.y*fr*m*(.55+.45*sin(uS*31.+q.x*23.)*sin(uS*23.-q.y*31.));totalEmissiveRadiance+=vec3(.42,.12,.02)*uG.y*fr*smoothstep(.75,.0,length(q))*(.8+.2*sin(uS*37.));}}{vec4 bq=vec4(${L.near.map(x => x.toFixed(2)).join()}),bd=sqrt((vO.x-bq)*(vO.x-bq)+(vO.z-${L.half.toFixed(2)})*(vO.z-${L.half.toFixed(2)}));totalEmissiveRadiance+=vec3(2.6,.95,.22)*(.03+diffuseColor.rgb*.9)*dot(smoothstep(.43,.30,bd)*uF,vec4(1.))*smoothstep(.20,.04,vO.y);}` + GL.head()), far ? zero : W.uN); this.mH = HD(U.uG); this.mHf = HD({ value: new THREE.Vector4() }, 1); // 点火时燃烧室里也亮。罩子上的油画在材质里，uG：还剩几成油、火多大、熏黑几成、火跑到多远。远的一排不会有油
    this.mV = more(A.e, { uF: U.uF, uM: U.uM, uW: U.uW, uB: U.uB }, 'hv', `bool iW=all(lessThan(abs(gl_FragCoord.xy-uW.xy),uW.zw));if(abs(vO.x-uM)<.150&&vO.z>.44&&vO.z<.80||iW&&abs(vK-uB)<.5||!iW&&vK<-1.5)discard;if(iW)totalEmissiveRadiance+=(diffuseColor.rgb*.5+.05)*pow(saturate(normal.z),2.2);`); this.mF = [0, 1].map(() => shell(more(A.m))); this.mN = shell(more(A.m));
    { const f = this.mV.onBeforeCompile; this.mV.onBeforeCompile = s => { f(s); s.uniforms.uV = U.uV; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aV;varying float vK;uniform vec4 uV;').replace('vO=position;', 'vO=position;vK=aV.x;if(aV.x>=0.)transformed-=vec3(0.,.9759,.2182)*aV.y*uV[int(aV.x*.5)];'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;'); }; } // 排气门跟着曲轴开合：aV 是第几根、跟着动几成 // 缸盖上的气门：断掉的那只不画。两个法兰各用各的材质，锈了、烧红了只变自己
    // mP 曲轴和连杆，稍亮一点；mQ 活塞，最亮

    this.film = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6).translate(0, .79, .603), new THREE.ShaderMaterial({ uniforms: { uW: U.uW }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec4 uW;varying vec2 p;void main(){vec2 e=abs(gl_FragCoord.xy-uW.xy)/max(vec2(1.),uW.zw);float d=max(e.x,e.y);if(d>1.)discard;gl_FragColor=vec4(vec3(.012,.040,.050)*(1.3-.5*smoothstep(0.,.9,p.y))+vec3(.02,.10,.12)*pow(d,7.),1.);}' })); this.film.visible = false; // 方屏里垫在气门后面的底板
    // ---- 不动的：缸体、排气管、整个车头 ----
    for (const k of ['head', 'block']) mark(A.j, k, geo(k)); root.add(this.block = part(geo('block'), this.mE), this.exh = part(geo('exh'), this.mX), this.car = part(geo('car'), this.mC));
    const near = this.near = grp(), head = this.head = grp(part(geo('head'), this.mH), part((tag(geo('headv')), geo('headv')), this.mV)); this.crook = mesh(bent(geo('headv')), this.mV, false); this.crook.matrixAutoUpdate = false; this.crook.frustumCulled = false; this.crook.visible = false; this.cam = mesh(camshaft(), inner(STD(0xb4bcc0, .55, .58, { envMapIntensity: .9 })), false); this.cam.position.set(0, .448, .721); this.cam.visible = false; head.add(this.film, this.crook, this.cam); near.rotation.x = LN; near.add(head); root.add(near); head.position.set(0, L.deck, -L.half);
    // 停机检查时其余气门也静止。探针里的弯杆单独染暖黄，不能把相邻弹簧一起点亮。
    const bentValve = this.crook.material = this.mV.clone();
    bentValve.onBeforeCompile = this.mV.onBeforeCompile;
    bentValve.customProgramCacheKey = this.mV.customProgramCacheKey;
    bentValve.color.set(0xffc04a); bentValve.emissive.set(0xffa21c);
    bentValve.emissiveIntensity = 1.3; bentValve.metalness = .1; bentValve.map = null;
    head.add(this.pipe = pipe()); this.pipe.visible = false; this.duct = { x: 0, q: 0 };
    const hf = this.headF = part(geo('head'), this.mHf); hf.matrixAutoUpdate = false; hf.matrix.makeTranslation(.2, 0, 0).multiply(M4().makeScale(1, 1, -1)).multiply(NB).multiply(M4().makeTranslation(0, L.deck, -L.half)); root.add(hf);
    // ---- 一样的零件一次画完：活塞、连杆、链节、点火线帽 ----
    const many = (name, c, m, cast = true) => { const o = lod(new THREE.InstancedMesh(geo(name), m, c)); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(o); return o; };
    root.add(n.crank = grp(part(geo('crank'), this.mP))); this.pis = many('piston', 4, this.mQ); this.rods = many('rod', 8, this.mP); this.nl = 2 * Math.round(CHAIN.len / (2 * PITCH)); this.link = many('link', this.nl / 2, this.mM, false); this.boots = many('lead', 8, this.mB = more(A.m, { uW: U.uW }, 'b', CUT + 'diffuseColor.rgb*=vI.rgb;totalEmissiveRadiance+=uGlow;')); /* 每只自己的颜色，烧断的压黑 */ for (let i = 0; i < 8; i++) { this.boots.setColorAt(i, new THREE.Color(1, 1, 1)); this.rods.setColorAt(i, new THREE.Color(1, 0, 0)); if (i < 4) this.pis.setColorAt(i, new THREE.Color(0, 0, 0)); } // 连杆和活塞的颜色不是颜色，是传给着色器的数，见 mech.js 的 GL
    // ---- 缸里的火和喇叭口的光 ----
    const glow = (g, c, vc = false) => { const o = new THREE.InstancedMesh(g, ADD({ color: 0xffffff, vertexColors: vc }), c); o.frustumCulled = false; for (let i = 0; i < c; i++) o.setColorAt(i, new THREE.Color(0)); root.add(o); return o; };
    const fg = new THREE.CylinderGeometry(.372, .372, 1, 24, 8, true), fp = fg.attributes.position, fc = new Float32Array(fp.count * 3); for (let i = 0; i < fp.count; i++) { const h = (fp.getY(i) + .5) ** 2; fc.set([.22 + 1.1 * h, .10 + 1.45 * h, .04 + 1.9 * h], i * 3); } fg.setAttribute('color', new THREE.BufferAttribute(fc, 3)); this.gas = glow(fg, 4, true); { const R = [[0, 0, 1], [.094, .004, .8], [.114, .085, .42], [.142, .147, .24], [.180, .181, .10]], lg = new THREE.LatheGeometry(R.map(([r, y]) => new THREE.Vector2(r, y)), 20), lc = new Float32Array(lg.attributes.position.count * 3); for (let i = 0; i < lc.length; i++) lc[i] = R[(i / 3 | 0) % R.length][2]; lg.setAttribute('color', new THREE.BufferAttribute(lc, 3)); this.lips = glow(lg, 8, true); this.lips.material.side = THREE.DoubleSide; this.lips.material.forceSinglePass = true; } // 贴着喇叭内壁的一层光：底下亮，越往口上越淡
    // 喇叭从节气门座 (x, 1.27, ±.25) 往上往外伸，歪 .10 弧度。光贴着喇叭内壁，烟从口上冒：原来两样都低了 .41，藏在管子里，从外面看不见
    this.mouth = [...L.near.map(x => [x + .34, .245, .10]), ...L.far.map(x => [x + .28, -.265, -.10])].map(([x, z, a], k) => { const at = h => V(x, 1.27 + Math.cos(a) * h, z + Math.sin(a) * h); this.lips.setMatrixAt(k, M4().makeRotationX(a).setPosition(at(.598))); return at(.80); });
    // ---- 车头这边：链轮、皮带、皮带轮、减振盘、水箱芯 ----
    const one = (name, node = name, cast = false) => { const g = n[name] = grp(part(geo(node), this.mM, cast)); root.add(g); return g; };
    one('sprN', 'spr').position.set(-2.36, cn.y, cn.z); one('sprF', 'spr').position.set(-2.36, cf.y, cf.z); one('damper', 'damper', true).position.set(...L.damper); one('pump', 'pump', true).position.set(-2.62, 1.16, -.30); one('alt', 'alt', true).position.set(-2.62, .62, -.95); one('tpul').position.set(bx - .03, by, bz);
    this.belt = mesh(ribbon(), STD(0xffffff, 0, .62, { map: this.bt = beltTex(), envMapIntensity: .8 })); this.belt.castShadow = false; root.add(this.belt); // 链条和皮带在罩子里，影子看不出来，省下来
    const [y0, y1] = L.rad.y, [z0, z1] = L.rad.z, fh = y1 - y0 - .36, fw = z1 - z0 - .06, fin = (f, s) => { const t = tex(128, f, 1, s); t.repeat.set(fw / .20, fh / .20); return t; }, H = (x, y) => { const v = mod(y / 64, 1), u = x / 128 * 12; return v < .24 ? .62 + .38 * Math.sin(v / .24 * Math.PI) : .42 * Math.abs(mod(u + (v > .62 ? .5 : 0), 1) - .5) * 2; }; // 横着的扁管，中间密密的翅片
    this.core = mesh(new THREE.BoxGeometry(.17, fh, fw), STD(0xffffff, .85, .42, { map: fin((x, y) => { const h = H(x, y), t = mod(y / 64, 1) < .24; return t ? [.60, .61, .62] : [.10 + h * .55, .10 + h * .56, .11 + h * .57]; }, true), normalMap: fin((x, y) => { const k = 1.7, a = (H(x - 1, y) - H(x + 1, y)) * k, b = (H(x, y - 1) - H(x, y + 1)) * k; return [clamp(.5 + a * .5), clamp(.5 - b * .5), .92]; }) }), false); this.core.position.set(L.rad.x, (y0 + y1) / 2, 0); root.add(this.core);
    // ---- 会坏、会动的小零件 ----
    const face = (name, node, p, d) => { const g = one(name, node); g.position.copy(p); g.quaternion.setFromUnitVectors(ZUP, d.normalize()); return g; }; L.clamp.forEach((c, i) => { const d = V(-.35, .35, .87).normalize(); face('clamp' + i, 'clamp', V(...c).addScaledVector(d, .15), d); }); face('tens', 'tens', V(bx - .12, by, bz), V(-1, 0, 0)); L.header.forEach((x, j) => { face('flange' + j, 'flange', BK(0, x, 2.02, .55), V(-.2, .1, 1)); n['flange' + j].children[0].material = this.mF[j]; });
    one('cap', 'cap', true).position.set(...L.cap).add(V(0, -.03, 0)); one('filler', 'filler', true).position.set(...L.oil); one('chainc').position.set(...L.chain); one('lever');
    { const g = n.mud = grp(), [map, nm] = mudTex(); this.mudm = STD(0xffffff, 0, .55, { map, normalMap: nm, transparent: true, depthWrite: false, envMapIntensity: .8 }); const o = mesh(new THREE.PlaneGeometry(1.7, 1.55), this.mudm, false); o.rotation.y = -TAU / 4; g.add(o); g.position.set(...L.mud); g.visible = false; root.add(g); } // 甩上来的泥，一张贴片
    for (let k = 0; k < 8; k++) { const b = k > 3 ? 1 : 0, x = (b ? L.far : L.near)[k % 4], g = n['lead' + k] = grp(); if (b) { g.position.copy(BK(1, x, ...L.lead)); g.quaternion.setFromUnitVectors(YUP, BK(1, 0, .25, -1).normalize()); } else { g.position.copy(BK(0, x, ...L.coil)); g.quaternion.setFromUnitVectors(YUP, BK(0, 0, 1, 0)); } g.userData.p0 = g.position.clone(); g.userData.q0 = g.quaternion.clone(); root.add(g); } // 只当把手用，样子由 boots 一次画完
    { const g = one('spring'); g.position.set(...L.spring); g.userData.p0 = g.position.clone(); g.userData.q0 = g.quaternion.clone(); }
    L.nut.forEach((x, i) => { const g = n['nut' + i] = grp(part(geo('nut'), this.mN)); g.position.set(x, L.cover + .02 - L.deck, L.half); g.rotation.x = -TAU / 4; head.add(g); });
    this.p = new Parts(root, env, { map: this.bt, len: BELT.len, at: BELT.at });
    this.seams = new Seams(root);
    // 已焊好的外壳不能遮住探针里的内层冷却管。
    shell(this.seams.b.material);
    this.seams.b.material.color.setHex(0x798086);

    root.updateMatrixWorld(true); this.sites = [BK(0, -1.25, L.deck + .62, L.duct[1]), BK(0, 1.25, L.deck + .62, L.duct[1]), V(...L.clamp[0]), V(...L.clamp[1]), V(...L.belt), ...L.core.map(p => V(...p)), V(...L.mud), V(...L.cap), V(...L.chain), V(...L.oil), V(...L.spring), V(L.lever[0], L.lever[1] + .3, L.lever[2]), V(L.lever[0], L.lever[1] - .4, L.lever[2]), V(L.damper[0], L.damperR, 0), V(L.damper[0], -.2, 0), ...L.near.flatMap(x => { const h = BK(0, x, ...L.coil); return [h, h.clone().add(V(...L.loose))]; }), ...L.far.flatMap(x => { const h = BK(1, x, ...L.lead); return [h, h.clone().add(V(...L.loose))]; }), ...L.nut.map(x => BK(0, x, L.cover + .1, 0)), ...L.header.map(x => BK(0, x, 2.02, L.pipe[1])), V(0, -.2, .6)];
  }
  hull() { const P = []; for (const x of [L.rad.x - .25]) for (const y of L.rad.y) for (const z of L.rad.z) P.push(V(x, y, z)); for (const x of [-2.2, 2.35]) for (const b of [0, 1]) for (const o of [-.4, .5]) P.push(BK(b, x, L.cover + .1, o)); for (const x of [-2.2, 2.6]) for (const z of [-.8, 1.25]) P.push(V(x, -.95, z)); P.push(V(...L.cap).add(V(0, .1, 0)), V(L.lever[0] + .2, .5, L.lever[2]), V(2.1, 2.1, .1)); return P; }
  // 近排第 k 缸的活塞升到几成，1 是到顶
  dl(k, b = 0) { return this.mech.ang + L.throw[k] * Math.PI / 180 - (b ? -LN : LN); } rise(k) { return (Math.cos(this.dl(k)) + 1) / 2; }
  top(k) { const d = this.dl(k), z = L.crank * Math.sin(d); return L.crank * Math.cos(d) + Math.sqrt(L.rod ** 2 - z * z) + L.crown; } // 活塞顶在缸里多高
  seat() { return this.head.localToWorld(V(this.p.sx, .06, .625)); } // 掀开的缸盖上，空着的那个气门位
  fire(k, v) { this.mech.fire(k, v); } // 这一下多大劲先记着，画出来的曲轴转到了才闪（见 mech.js）
  // 探针的屏开着时，里面看得见什么：valve 气门，duct 水管，空的就是没开。屏开在哪由 ../xray.js 管
  window(kind) { const va = kind === 'valve', du = this.pipe; this.film.visible = this.crook.visible = this.cam.visible = va; du.visible = kind === 'duct'; if (du.visible) { const u = du.u; u.t.value = G.now % 600; u.X.value = du.jet.position.x = this.duct.x; u.q.value = this.duct.q; du.jet.visible = this.duct.q > .02; } this.k.uB.value = va ? this.p.jk * 2 + 1 : -9; if (!va) return; const m = this.crook.matrix, d = this.dl(this.p.jk), b = .014 * Math.max(0, Math.cos(d) - .9) * 10; /* 活塞顶上来，碰它一下 */ m.makeTranslation(this.p.sx + .002, .205 - .105 + b, .672).multiply(this.m1 ||= M4().makeRotationZ(-.42)); this.crook.updateMatrixWorld(true); }
  oil(a, fire = 0, soot = 0, far = 0) { this.k.uG.value.set(a, fire, soot, far); } // 罩子上的油：a 还剩几成，fire 烧得多大，soot 熏黑几成，far 火跑到多远
  rust(j, r, h, c = 0) { const f = this.fr[j]; f.r = r; f.h = h; f.c = c; } // r 锈了几成，h 多烫，c 烧黑了几成
  icons() { return this.p.icons(Body.geo, this.mM); }
  mud(v) { this.n.mud.visible = v > .01; this.mudm.opacity = clamp(v * 1.3); this.n.mud.scale.set(1, .55 + .45 * v, .55 + .45 * v); }
  reset() { this.seams.clear(); this.mud(0); this.oil(0); this.duct.q = 0; for (let k = 0; k < 8; k++) { const g = this.n['lead' + k]; g.position.copy(g.userData.p0); g.userData.burn = 0; } this.n.spring.position.copy(this.n.spring.userData.p0); this.n.spring.visible = true; this.fr.forEach(f => f.r = f.h = f.c = 0); this.fl.fill(0); this.p.reset(); this.mech.reset(); }
  frame(dt) { // 每帧摆好会动的零件
    // 只在修外部零件时压低后面活塞和连杆的反光。判断活塞行程时恢复全亮。
    const shade=G.state==='play' && G.cur && !G.headOpen && G.view!=='head';
    this.backlight=damp(this.backlight??1,shade?.49:1,9,dt);
    this.mP.u.uTint.value.setScalar(1.12*this.backlight);
    this.mQ.u.uTint.value.setScalar(1.50*this.backlight);
    const m = G.m, n = this.n, s = G.sim, play = G.state === 'play' || G.state === 'win', o = this.o ||= new THREE.Object3D(), t0 = this.t0 ||= M4(), q = this.q ||= [0, 0], w = this.w ||= [0, 0], col = this.col ||= new THREE.Color(), r = L.crank, U = this.k, me = this.mech, T = me.T; me.step(dt);
    const put = (I, i, x, y, z, rx, B) => { o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.setScalar(1); o.updateMatrix(); I.setMatrixAt(i, B ? t0.multiplyMatrices(B, o.matrix) : o.matrix); };
    for (let k = 0; k < 8; k++) { const b = k > 3 ? 1 : 0, i = k % 4, d = this.dl(i, b), c = r * Math.cos(d), z = r * Math.sin(d), t = c + Math.sqrt(L.rod ** 2 - z * z), B = b ? FB : NB; put(this.rods, k, (b ? L.far : L.near)[i], c, z, Math.atan2(-z, t - c), B); const f = this.fl[k] *= Math.exp(-dt * 13 * G.slow); this.rods.setColorAt(k, col.setRGB(1, me.jh, 0));
      if (!b) { put(this.pis, i, L.near[i], t, 0, 0, B); const a = t + L.crown, h = Math.max(.02, L.deck - a), on = f > .02 && L.deck - a > .03 && !(m.open > .1); U.uF.value.setComponent(i, m.open > .1 ? 0 : f); U.uO.value = .95 * clamp(m.open * 1.6 - .5) ; U.uT.value.setComponent(i, a - .02); o.position.set(L.near[i], a + h / 2, 0); o.rotation.set(0, 0, 0); o.scale.set(1, on ? h : 1e-4, 1); o.updateMatrix(); this.gas.setMatrixAt(i, t0.multiplyMatrices(B, o.matrix)); { const g = on ? f : 0; this.gas.setColorAt(i, col.setRGB(1.7 * g, .56 * g, .12 * g)); } this.pis.setColorAt(i, col.setRGB(T[i], me.W[i], m.open > .1 ? 0 : f)); }
      { const g = me.lp[k] * 3.4 + T[k] * .80; this.lips.setColorAt(k, col.setRGB(g * 1.5, g * .55, g * .16)); } }
    for (let i = 0; i < 4; i++) U.uV.value.setComponent(i, lift(me.cyc - lobe(i)) * clamp(1 - m.open * 8)); this.cam.rotation.x = .22 + TAU * me.cyc; // 排气门让凸轮压着开合：凸轮轴转得比曲轴慢一半
    for (const I of [this.rods, this.pis, this.gas]) I.instanceMatrix.needsUpdate = true; this.gas.instanceColor.needsUpdate = this.pis.instanceColor.needsUpdate = this.rods.instanceColor.needsUpdate = this.lips.instanceColor.needsUpdate = true;
    this.belt.visible = !m.snap; this.belt.position.set(0, m.slack * Math.sin(G.now * 61) * .025, m.slack * Math.sin(G.now * 47) * .02);
    { const p = CHAIN.len / this.nl, s0 = -me.ang * RC, e = this.link.instanceMatrix.array; for (let i = 0; i < this.nl / 2; i++) { CHAIN.at(s0 + i * 2 * p, q); CHAIN.at(s0 + i * 2 * p + p, w); const dz = w[0] - q[0], dy = w[1] - q[1], l = Math.hypot(dz, dy) || 1, y = dy / l, z = dz / l; const a = i * 16; e[a] = e[a + 3] = e[a + 4] = e[a + 7] = e[a + 9] = e[a + 10] = e[a + 11] = 0; e[a + 1] = y; e[a + 6] = -y; e[a + 2] = e[a + 5] = z; e[a + 8] = -1; e[a + 12] = -2.36; e[a + 13] = q[1]; e[a + 14] = q[0]; e[a + 15] = 1; } this.link.instanceMatrix.needsUpdate = true; }
    this.head.rotation.x = -m.open * 1.22; if (m.open > .001 || this.up) { this.up = m.open > .001; this.head.updateWorldMatrix(true, false); for (let k = 0; k < 4; k++) { const g = n['lead' + k], u = g.userData; u.l0 ||= u.p0.clone().applyMatrix4(NB.clone().multiply(M4().makeTranslation(0, L.deck, -L.half)).invert()); if (!this.up) { g.position.copy(u.p0); g.quaternion.copy(u.q0); } else { g.position.copy(u.l0).applyMatrix4(this.head.matrixWorld); g.quaternion.setFromRotationMatrix(this.head.matrixWorld); } } } for (const i of [0, 1]) n['nut' + i].position.y = L.cover + .02 - L.deck + m['nut' + i] * .13; const [x, y, z] = L.lever; n.lever.position.set(x, y + lerp(.24, -.24, m.lever), z);
    for (let k = 0; k < 8; k++) { const g = n['lead' + k]; const b = g.userData.burn || 0; g.scale.setScalar(b >= 1 ? 0 : 1); g.updateMatrix(); this.boots.setMatrixAt(k, g.matrix); this.boots.setColorAt(k, b ? col.setRGB(.10, .085, .08) : col.setRGB(1, 1, 1)); } this.boots.instanceMatrix.needsUpdate = this.boots.instanceColor.needsUpdate = true; // 烧断的线是黑的
    this.fr.forEach((f, j) => { const u = this.mF[j].u, h = f.h; f.h = G.rv ? 0 : Math.max(0, h - dt * (f.r ? .05 : .22)); /* 修好以后很快凉下来 */ const c = f.c || 0; u.uTint.value.setRGB(lerp(lerp(1, .62, f.r), .16, c), lerp(lerp(1, .33, f.r), .13, c), lerp(lerp(1, .19, f.r), .12, c)); u.uGlow.value.setRGB(4.2 * h ** 1.7, 2.6 * h ** 3.4, .60 * h ** 6); }); /* 亮黄 → 橙 → 暗红 → 黑 */ U.uM.value = this.p.miss ? this.p.sx : 99;
    this.seams.tuck(G.m.open > .01); this.seams.step(dt * G.slow); U.uS.value = G.now % 600;
    this.p.frame(dt); if (G.rv) this.fl.fill(0);
    const hw = this.hw ?? (G.state === 'menu' ? .5 : .25 + .6 * s.thr * (1 - .5 * s.bend) + clamp(s.T - .7) * 2.4); this.heat = damp(this.heat, hw, 1.6, dt); U.uX.value = this.heat;
  }
}
// 罩子里的水管：横着走，水往车头流。X 是漏的地方，q 漏多少：过了漏点水就细了。只有探针照着时才画
function pipe() {
  const R = .085, u = { uW, t: { value: 0 }, X: { value: 0 }, q: { value: 0 } }, vs = 'varying vec3 p,n,N,E;void main(){p=position;n=normal;vec4 m=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;E=-m.xyz;gl_Position=projectionMatrix*m;}', S = (f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'uniform vec4 uW;uniform float t,X,q;varying vec3 p,n,N,E;' + f, ...o });
  const g = new THREE.CylinderGeometry(R, R, 4.2, 22, 1).rotateZ(TAU / 4), stub = mg([-1.98, -1, 0, 1, 1.98].map(x => at(new THREE.CylinderGeometry(.05, .05, .5, 14, 1, true), x, -.27, 0)));
  // 中空金属管的透视层。把管壁、压接环和内部带气泡的冷却液分开读。
  const water=S(`
    void main(){
      float h=dot(normalize(n),vec3(0.,${Math.cos(LN).toFixed(4)},${(-Math.sin(LN)).toFixed(4)}));
      float face=abs(dot(normalize(N),normalize(E)));
      float rim=pow(1.-face,2.);
      float branch=1.-smoothstep(X-.07,X+.07,p.x);
      float stress=q*branch;
      float along=fract(p.x+0.5)-.5;
      float joint=1.-smoothstep(.035,.065,abs(along));
      float seam=1.-smoothstep(.002,.009,abs(abs(along)-.046));
      float grain=sin(160.*p.x+10.*h)*.03+cos(94.*h)*.025;
      float layer=mix(1.2,-.3,stress)+.066*stress*sin(p.x*28.+t*9.);
      float liquid=1.-smoothstep(layer-.12,layer+.12,h);
      float noise=fract(7.1*(p.x+t*(.46-.22*stress))+.2*sin(h*15.+t*7.));
      float flow=exp(-noise*3.)*smoothstep(.00,.17,noise)*(.43+.57*cos(h*11.+p.x*4.+t));
      vec3 tint=vec3(.037,.19,.265)*(1.+.76*face)+vec3(.14,.36,.45)*flow;
      vec3 c=mix(vec3(.007,.027,.038),tint,liquid);
      c+=vec3(.48,.65,.72)*(rim*.95+.11*pow(max(0.,1.-abs(h-.62)),11.));
      c=mix(c,vec3(.41,.57,.62)*(.23+.5*face+.36*rim+grain),joint*.65);
      c+=vec3(.48,.62,.68)*seam*.70;
      float crack=abs(h-.62-.22*sin(p.x*47.)-.10*sin(p.x*113.));
      c*=1.-.92*(1.-smoothstep(.025,.12,crack))*step(abs(p.x-X),.15)*smoothstep(.02,.2,q);
      gl_FragColor=vec4(c,1.);
    }`);
  const steel=S(`void main(){
    float f=abs(dot(normalize(N),normalize(E)));
    float a=1.-smoothstep(.012,.022,abs(p.y+.15));
    gl_FragColor=vec4(vec3(.027,.081,.10)+vec3(.33,.49,.56)*(pow(1.-f,1.4)+.43*a+.17*f),1.);
  }`);
  const back=plate(9,2.6),jet=S(`
    float h(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}
    void main(){
      vec2 e=abs(gl_FragCoord.xy-uW.xy)/max(vec2(1.),uW.zw);
      if(max(e.x,e.y)>1.)discard;
      vec2 a=p.xy/.42;
      float y=a.y,w=.029+y*.29;
      float x=(a.x-.09*y*y)/w;
      if(abs(x)>2.)discard;
      float jet=exp(-2.6*x*x)*(1.-smoothstep(.21,.94,y));
      vec2 cell=vec2(x*9.,y*13.-t*17.);
      cell.y-=h(vec2(floor(cell.x),2.))*9.;
      vec2 j=fract(cell)-.5;
      float drop=1.-smoothstep(.041,.126,length(j*vec2(1.,.38)));
      float mist=h(floor(a*vec2(146.,168.)-vec2(0.,t*45.)));
      float spray=(1.-smoothstep(.53,1.85,abs(x)))*(1.-smoothstep(.45,.99,y));
      float flow=(jet*(1.26+.71*mist)+spray*(.19*mist+drop*.87))*q;
      gl_FragColor=vec4(vec3(.63,.88,1.)*flow,1.);
    }`,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  back.geometry.rotateX(-TAU / 4).translate(0, -.20, .15); const M = (g, m, o = 0) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; return q; }, o = grp(M(g, water), M(stub, steel), back), j = o.jet = M(new THREE.PlaneGeometry(.84, .42).translate(0, .21, 0), jet, 5); j.rotation.x = -.62; j.position.set(0, .05, .06); o.add(j); o.position.set(0, .62, L.duct[1] + L.half); o.u = u; return o;
}
// 凸轮轴：只在探针照着时看得见。桃子尖离轴心 .20，圆的那边 .07，所以气门最多开 .13
const lobe = i => FIRE(i) + EXH; // 第 i 缸排气的桃子尖在一个循环的哪一刻正对着气门：点火后转过 96 度开，252 度开到头，407 度关
function camshaft() { const s = new THREE.Shape(), P = [], a = Math.acos(.035 / .165), arc = (y, r, f, t, n) => { for (let i = 0; i <= n; i++) { const q = lerp(f, t, i / n); P.push([Math.sin(q) * r, y - Math.cos(q) * r]); } }; arc(-.165, .035, -a, a, 14); arc(0, .070, a, TAU - a, 26); P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return mg([at(cyl(.043, 4.0, 18), 0, 0, 0, 0, 0, TAU / 4), ...L.near.map(x => at(cyl(.062, .10, 20), x, 0, 0, 0, 0, TAU / 4)), ...L.near.flatMap((x, i) => [-.172, .172].map(o => { const g = ext(s, .070, .006, 12); g.translate(0, 0, -.035); g.rotateY(TAU / 4); g.rotateX(-TAU * lobe(i)); g.translate(x + o, 0, 0); return g; }))]); }
// 缸盖上八根排气门：哪些点是第几根的、跟着动几成。气门头、杆、压盖整个动，弹簧上头动下头不动，座圈和导管不动。换成细模以后要再标一次
function tag(g) {
  const L = A.j.nodes.headv.p, n = g.attributes.position.count, v = new Float32Array(n * 2).fill(-1), y = g.attributes.position; let o = 0, k = -1, b = 0; for (const q of L) { const c = A.j.prims[q.g].n * (q.t ? q.t.length : 1); if (q.m === 'valvx') { k++; b = 0; } const w = q.m === 'valvx' ? 1 : q.m === 'bright' ? b++ ? 2 : 1 : q.m === 'steel' ? b++ > 2 ? 1 : 0 : q.m === 'bronze' ? 0 : -1;
    for (let i = o; i < o + c; i++) if (w >= 0) { v[i * 2] = k; v[i * 2 + 1] = w < 2 ? w : clamp((((y.getY(i) - .062) * .9759 + (y.getZ(i) - .635) * .2182) - .2) / .105); } o += c; }
  g.setAttribute('aV', new THREE.BufferAttribute(v, 2)); return g;
}
// 坏的那根：从第一缸右边那根取出头、杆、弹簧、压盖，原点挪到导管中间，摆的时候再歪过去
function bent(g) { const a = g.attributes, x = g.index, I = [], [s, c] = g.userData.hi; for (let i = s; i < s + c; i += 3) { const p = x.getX(i); if (a.aV.getX(p) === 1) I.push(p, x.getX(i + 1), x.getX(i + 2)); } const o = new THREE.BufferGeometry(), M = new Map(), P = [], N = [], T = [], J = I.map(i => { if (!M.has(i)) { M.set(i, M.size); P.push(a.position.getX(i) + 1.328, a.position.getY(i) - .205, a.position.getZ(i) - .672); N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); T.push(a.uv.getX(i), a.uv.getY(i)); } return M.get(i); }); for (const [n, q, k] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['aV', P.flatMap((_, i) => i % 3 ? [] : [-2, 0]), 2]]) o.setAttribute(n, new THREE.Float32BufferAttribute(q, k)); o.setIndex(J); return o; }
// 皮带：一圈扁带子，里面有槽，外面印着记号
function ribbon() { const n = 130, w = .098, S = [[-w / 2, 0], [-w / 2, .030], [w / 2, .030], [w / 2, 0], ...Array.from({ length: 10 }, (_, i) => [w / 2 - w * (i + .5) / 10, -.012 * (i % 2)]), [-w / 2, 0]], P = [], N = [], T = [], I = [], a = [0, 0], b = [0, 0], c = [0, 0]; for (let j = 0; j < S.length - 1; j++) { const [x0, h0] = S[j], [x1, h1] = S[j + 1], l = Math.hypot(x1 - x0, h1 - h0), nx = -(h1 - h0) / l, nh = (x1 - x0) / l, v = P.length / 3; for (let i = 0; i <= n; i++) { const s = i / n * BELT.len; BELT.at(s - .02, a); BELT.at(s + .02, b); BELT.at(s, c); const dz = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dz, dy), oz = dy / q, oy = -dz / q; for (const [x, h, t] of [[x0, h0, 0], [x1, h1, 1]]) { P.push(-2.62 + x, c[1] + oy * h, c[0] + oz * h); N.push(nx, oy * nh, oz * nh); T.push(i / n * 9, j === 1 ? .5 + t * .5 : .1 + t * .2); } if (i < n) { const e = v + i * 2; I.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; }
const CV = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; };
function beltTex() { return cvTex(CV(512, 64, g => { g.fillStyle = '#1c1e1f'; g.fillRect(0, 0, 512, 64); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < .5 ? '60,60,58' : '6,7,8'},${R() * .5})`; g.fillRect(R() * 512, R() * 64, 1 + R() * 14, 1); } g.fillStyle = '#d9d2bd'; g.font = '700 20px B612, sans-serif'; g.textBaseline = 'middle'; g.fillText('V8  6PK', 40, 17); g.fillStyle = '#d9a43a'; g.fillRect(300, 6, 12, 22); g.fillRect(322, 6, 4, 22); }), 1, true); } // canvas 上半截是外面
// 泥：先堆出高低，再算颜色和法线。中间糊得厚，边上甩成点子，往下淌几道
function mudTex() {
  const n = 256, H = new Float32Array(n * n); let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, L0 = Array.from({ length: 4096 }, R), N = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, A = a * a * (3 - 2 * a), B = b * b * (3 - 2 * b), g = (p, q) => L0[(q & 63) * 64 + (p & 63)]; return lerp(lerp(g(i, j), g(i + 1, j), A), lerp(g(i, j + 1), g(i + 1, j + 1), A), B); };
  const D = Array.from({ length: 90 }, () => { const a = R() * TAU, d = 66 + R() * 56; return [128 + Math.cos(a) * d, 122 + Math.sin(a) * d * .84, 1.2 + R() * R() * 7, 1 + R() * .8]; }), W = Array.from({ length: 13 }, () => [62 + R() * 132, 130 + R() * 34, 26 + R() * 66, 2 + R() * 3.4]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - 128, (y - 122) * 1.16) / 108, a = N(x / 34, y / 34) * .6 + N(x / 13 + 9, y / 13) * .4, b = N(x / 5 + 20, y / 5) * .6 + N(x / 2.2, y / 2.2 + 7) * .4; let h = clamp((1.02 - d + (a - .5) * 1.25) * 2.6); h = h * (.45 + a * .55) + (h > 0 ? (b - .5) * .34 * h : 0); for (const [u, v, r, e] of D) { const q = 1 - ((x - u) / r) ** 2 - ((y - v) / (r * e)) ** 2; if (q > 0) h = Math.max(h, Math.sqrt(q) * .5); } for (const [u, v, l, w] of W) if (y > v && y < v + l + w) { const k = (y - v) / l, q = 1 - ((x - u - Math.sin(y * .07 + u) * 1.6) / (w * (k > .86 ? 1.25 : 1 - k * .35))) ** 2; if (q > 0) h = Math.max(h, Math.sqrt(q) * (.34 + .22 * k) * (y > v + l ? 1 - (y - v - l) / w : 1)); } H[y * n + x] = Math.max(0, h); }
  const at = (x, y) => H[clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1)], C = CV(n, n, g => { const im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = at(x, y), i = (y * n + x) * 4, w = clamp(N(x / 21 + 5, y / 21) * 1.7 - .45), k = .62 + h * .42 + (N(x / 1.7, y / 1.7) - .5) * .22; im.data[i] = lerp(92, 146, w) * k; im.data[i + 1] = lerp(66, 116, w) * k; im.data[i + 2] = lerp(43, 82, w) * k; im.data[i + 3] = clamp(h * 9) * 255; } g.putImageData(im, 0, 0); });
  return [cvTex(C, 1, true), tex(n, (x, y) => { const j = n - 1 - y, a = (at(x - 1, j) - at(x + 1, j)) * 3.2, b = (at(x, j - 1) - at(x, j + 1)) * 3.2; return [clamp(.5 + a * .5), clamp(.5 - b * .5), .82]; })];
}
