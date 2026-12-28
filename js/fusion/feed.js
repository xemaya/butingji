// 电缆。环上只有一份电，往哪边去全看这里的光点：
//   送电：光点沿母线往窗边跑，出窗，进城。稳环：光点掉头，钻进抱着环的十六只线圈
// 光点是拖着尾巴的一颗，头朝着走的方向，所以停在一帧里也看得出往哪边
import { THREE, V, TAU } from '../kit.js';
import { U } from './glsl.js';
import { BUS, BUSY, OUT, R } from './layout.js';
const VS = `varying vec2 vU;varying vec3 vN,vE;void main(){vU=uv;vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
vec4 v=modelViewMatrix*p;vN=normalize(normalMatrix*n);vE=normalize(-v.xyz);gl_Position=projectionMatrix*v;}`;
// uL 这根多长，uGap 两颗光点隔多远，uDir 光点沿 uv 往前走对应哪一档，uAmp 这根现在通不通
const FS = `varying vec2 vU;varying vec3 vN,vE;uniform float uL,uGap,uDir,uSpeed,uPh,uFl,uKick,uGo,uCo,uHalo;uniform int uWho;
void main(){float x=vU.x*uL,amp=uWho==0?max(uGo,uCo):uWho==1?uGo:uCo,go=uFl*uDir,f=fract(x/uGap-uPh*uDir*uSpeed),t=go>0.?f:1.-f,h=pow(t,7.)*smoothstep(1.,.95,t)+.16*pow(t,2.);
float r=abs(dot(normalize(vN),normalize(vE)));vec3 warm=vec3(2.9,1.75,.62),cold=vec3(.42,1.55,2.9),c=mix(cold,warm,smoothstep(-.4,.4,uFl));float live=amp*smoothstep(.0,.35,abs(uFl));
if(uHalo>.5){gl_FragColor=vec4(c*h*live*pow(r,2.2)*(.62+1.3*uKick),1.);return;}
vec3 base=vec3(.020,.026,.032)+vec3(.05,.07,.085)*pow(1.-r,2.)+c*.05*live;gl_FragColor=vec4(base+(c*h*2.3+vec3(1.4)*pow(t,26.)*step(t,.985))*live*(.55+.45*r)*(1.+1.4*uKick),1.);}`;
export class Feed {
  constructor() {
    const root = this.root = new THREE.Group();
    const wire = (g, L, who, o = {}, n) => { for (const halo of [0, 1]) { const m = new THREE.ShaderMaterial({ uniforms: { ...U, uL: { value: L }, uGap: { value: o.gap || 1.9 }, uDir: { value: o.dir || 1 }, uSpeed: { value: o.speed || 1.25 }, uHalo: { value: halo }, uWho: { value: who } }, vertexShader: VS, fragmentShader: FS, ...(halo ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}) }), q = n ? new THREE.InstancedMesh(g[halo], m, n.length) : new THREE.Mesh(g[halo], m); if (n) n.forEach((M, i) => q.setMatrixAt(i, M)); q.frustumCulled = false; if (halo) q.renderOrder = 5; root.add(q); } };
    const pair = (c, r, n, m = 8) => [new THREE.TubeGeometry(c, n, r, m), new THREE.TubeGeometry(c, n, r * 2.7, m)];
    // 母线：从正前方分左右两半，都往正后方跑
    for (const s of [1, -1]) { const P = []; for (let i = 0; i <= 40; i++) { const a = -TAU / 4 + s * i / 40 * TAU / 2; P.push(V(Math.cos(a) * BUS, BUSY, -Math.sin(a) * BUS)); } wire(pair(new THREE.CatmullRomCurve3(P), .062, 120), TAU / 2 * BUS, 0); }
    // 出窗的两根：翻过栏杆，穿过窗台，落到街上
    this.out = OUT.map(a => { const c = Math.cos(a), s = -Math.sin(a), at = (r, y) => V(c * r, y, s * r), k = Math.sign(c), P = [at(BUS, BUSY), at(6.1, .74), at(6.9, .92), at(8.6, .40), at(10.8, -.72), at(12.6, -1.25), at(14.2, -2.9), V(k * 6.2, -8.4, -17.5), V(k * 2.6, -13.2, -23), V(k * .5, -14.75, -30)], q = new THREE.CatmullRomCurve3(P, false, 'catmullrom', .4); wire(pair(q, .085, 110), q.getLength(), 1, { gap: 2.3, speed: 1.5 }); return q; });
    // 进线圈的：从母线抬起来，搭到线圈外侧的铜排上
    { const c = new THREE.CatmullRomCurve3([V(BUS, BUSY, 0), V(BUS - .10, .50, 0), V(5.02, .64, 0), V(4.72, .60, 0), V(R + 1.44, .40, 0), V(R + 1.42, .12, 0)]), M = Array.from({ length: 16 }, (_, i) => new THREE.Matrix4().makeRotationY((i + .5) / 16 * TAU)); wire(pair(c, .045, 26, 7), c.getLength(), 2, { gap: 1.05, dir: -1, speed: 1.5 }, M); }
  }
}
