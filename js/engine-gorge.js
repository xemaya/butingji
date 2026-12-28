// 第二场的岩桥、崖壁和飘带。镜头在机头前往后看：岩桥从头顶压过来，再往机器后面退下去
//   const g = new Gorge(G.sky.mesh 所在的场景);  g.step(dt, sim, wind)   wind 这会儿的风，正数往上托      用完 g.dispose()
import { THREE as T, clamp, damp } from './kit.js';
const DEEP = .55, TALL = .17, NEAR = .055; // 一米在画面里往后退多少、高多少。按真比例岩桥会远得看不见，缩过；离岩石多远缩得更狠，过了桥还看得见它
const VS = 'varying vec3 w;varying float z;varying vec3 n;void main(){vec4 q=modelMatrix*vec4(position,1.);w=position;n=normalize(mat3(modelMatrix)*normal);vec4 v=viewMatrix*q;z=-v.z;gl_Position=projectionMatrix*v;}';
const FS = `varying vec3 w;varying float z;varying vec3 n;uniform float s,o,cut,dk;uniform vec3 fog;
float h(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float v(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 p=w;p.z+=s;float a=v(p*vec3(.16,.42,.16)),b=v(p*vec3(.5,1.5,.5)+7.),c=v(p*2.3);
 if(cut>.5&&w.y>17.+9.*v(vec3(p.z*.09,2.,3.))+4.*v(vec3(p.z*.31,5.,1.)))discard;
 float r=a*.5+b*.33+c*.17;vec3 k=mix(vec3(.020,.026,.026),vec3(.105,.108,.090),smoothstep(.28,.74,r));k*=.55+.75*smoothstep(-.7,.9,n.y)+.35*smoothstep(.2,1.,n.z);k+=vec3(.07,.075,.06)*smoothstep(.62,.80,b)*smoothstep(-.2,.6,n.y);
 k=mix(k*dk,k*1.5+vec3(.05,.058,.044),smoothstep(.55,1.,n.y)*(1.-cut)*.6);gl_FragColor=vec4(mix(k,fog*mix(.34,1.,cut),smoothstep(14.,96.,z)*.92),o*smoothstep(102.,84.,z));}`;
export class Gorge {
  constructor(scene) {
    this.scene = scene; this.root = new T.Group(); this.root.userData.keep = 1; scene.add(this.root); this.u = { s: { value: 0 }, fog: { value: new T.Color(.105, .140, .130) } };
    const mat = cut => new T.ShaderMaterial({ uniforms: { s: this.u.s, fog: this.u.fog, o: { value: 1 }, cut: { value: cut }, dk: { value: cut ? 1 : .55 } }, vertexShader: VS, fragmentShader: FS, transparent: true, side: T.DoubleSide }); this.arch = null; this.mats = [mat(1), mat(0)];
    for (const k of [-1, 1]) { const g = new T.PlaneGeometry(124, 74, 40, 14), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setXYZ(i, k * (27 + 5 * Math.sin(x * .13 + k) * Math.sin(y * .11 + 2) + 7 * clamp((y + 8) / 30)), y - 8, x - 40); } g.computeVertexNormals(); const m = new T.Mesh(g, this.mats[0]); m.renderOrder = -3; m.frustumCulled = false; this.root.add(m); }
    // 飘带：绑在左边竹架上的一条红布，跟着风抬高、压低
    const N = this.N = 14, g = new T.PlaneGeometry(1, 1, N, 1); this.flag = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xd8432a, roughness: .8, side: T.DoubleSide, emissive: 0x5a1408 })); this.flag.frustumCulled = false; this.root.add(this.flag); this.w = 0; this.t = 0;
  }
  // 一座岩桥：中间拱薄、两头厚的一块石头。lo 到 hi 有多厚就画多厚，太厚的只画到看不见为止
  build(q) {
    const H = Math.min(26, (q.hi - q.lo) * TALL), D = (q.b - q.a) * DEEP * .8, g = new T.BoxGeometry(84, H, D, 46, 8, 14), a = g.attributes.position, f = (x, y, z) => Math.sin(x * .33 + z * .5 + q.a) * .55 + Math.sin(x * .81 + y * .9 + q.a * 2) * .32 + Math.sin(z * 1.1 + x * .27) * .4;
    for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const e = Math.abs(x) / 42, low = .5 - y / H, n = f(x, y, z); y += n * .8 - low * 15 * e ** 2.4 + (1 - low) * 3 * e * e; z += f(y, x, z) * 1.1; a.setXYZ(i, x, y + H / 2, z); }
    g.computeVertexNormals(); const m = new T.Mesh(g, this.mats[1]); m.frustumCulled = false; m.renderOrder = -2; m.userData.H = H; this.root.add(m); return m;
  }
  step(dt, s, wind) {
    this.t += dt; this.u.s.value = -(s.x * DEEP) % 4096; let near = 0;
    // 只备着眼前这一座
    const q = s.route.slabs.find(q => s.x < q.b + 190) || null; if (q !== this.q) { if (this.arch) { this.root.remove(this.arch); this.arch.geometry.dispose(); } this.q = q; this.arch = q ? this.build(q) : null; }
    if (q) { const m = this.arch, mid = (q.a + q.b) / 2, up = this.over = s.x < q.a - 30 ? s.alt < (q.lo + q.hi) / 2 : this.over ?? true, y = up ? Math.max(5.4, 5.4 + (q.lo - s.alt) * NEAR) : Math.min(-5.6, -5.6 + (q.hi - s.alt) * NEAR) - m.userData.H; m.position.set(0, this.y = s.x < q.a - 60 || this.y == null ? y : damp(this.y, y, 5, dt), (mid - s.x) * DEEP); m.visible = s.x > q.a - 90; near = up ? clamp(1 - Math.abs(s.x - mid) / 74) : 0; }
    this.shade = near; this.w = damp(this.w, wind, 3.4, dt); const P = this.flag.geometry.attributes.position, N = this.N, up = clamp(this.w / 5, -1.15, 1.15); for (let i = 0; i <= N; i++) { const u = i / N, L = 2.5, a = up * 1.15, r = L * u, wob = Math.sin(this.t * 13 - u * 7) * .13 * u * (1.5 - Math.abs(up) * .6), x = -4.62 - Math.cos(a) * r * .86, y = 1.75 + Math.sin(a) * r + wob, h = .17 * (1 - u * .35); P.setXYZ(i, x, y + h, .55 - r * .25 + wob); P.setXYZ(i + N + 1, x, y - h, .55 - r * .25 + wob * .7); } P.needsUpdate = true; this.flag.geometry.computeVertexNormals();
  }
  dispose() { this.scene.remove(this.root); this.root.traverse(o => o.geometry?.dispose()); this.mats.forEach(m => m.dispose()); this.flag.material.dispose(); }
}
