// 标题画面的布景：一间暗下来的手术室，一盏无影灯照着正在转的机器。开修时灯往上收走，瓷砖墙化成雷雨云，镜头不断
import { THREE, V, TAU, at, cyl, tube, lathe, mg, mesh, grp } from './kit.js';
export class Stage {
  constructor(scene, sky) {
    this.scene = scene; this.sky = sky; this.col = new THREE.Color(.95, 1, .97); const root = this.root = new THREE.Group(); scene.add(root);
    const white = new THREE.MeshStandardMaterial({ color: 0xd9dfda, metalness: .1, roughness: .34 }), dark = new THREE.MeshStandardMaterial({ color: 0x1d2524, metalness: .7, roughness: .45 }), steel = new THREE.MeshStandardMaterial({ color: 0xc9ced0, metalness: 1, roughness: .3 }), hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 2.3, 2.24) }), rim = new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, .64, .62) });
    // 灯盘：一大六小，灯面朝 -Y，中间是可以拧的无菌手柄
    const H = this.head = new THREE.Group(), dome = lathe([[0, .62], [.7, .58], [1.55, .40], [2.02, .12], [2.06, -.06], [1.98, -.12]], 72), face = lathe([[0, -.02], [1.98, -.12]], 72), rings = [], cups = [], bulbs = []; const pod = (x, z, r) => { rings.push(at(new THREE.TorusGeometry(r, .035, 10, 48), x, -.14, z, TAU / 4)); cups.push(at(new THREE.CylinderGeometry(r, r * .86, .05, 48), x, -.13, z)); bulbs.push(at(cyl(r * .80, .05, 40), x, -.16, z)); };
    pod(0, 0, .50); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + TAU / 12; pod(Math.cos(a) * 1.30, Math.sin(a) * 1.30, .50); }
    H.add(mesh(dome, white, false), mesh(face, dark, false), mesh(mg(rings), steel, false), new THREE.Mesh(mg(cups), rim), new THREE.Mesh(mg(bulbs), hot), mesh(at(lathe([[0, -.62], [.10, -.60], [.13, -.5], [.10, -.22], [.17, -.14]], 24), 0, 0, 0), white, false));
    // 吊臂：灯盘外的半圆叉，再接两节弯臂伸出画面
    H.add(mesh(mg([at(new THREE.TorusGeometry(2.22, .085, 12, 48, TAU / 2), 0, .02, 0), at(cyl(.15, .3, 20), 2.14, .02, 0, 0, 0, TAU / 4), at(cyl(.15, .3, 20), -2.14, .02, 0, 0, 0, TAU / 4)]), white, false)); root.add(H);
    this.arm = grp(mesh(mg([tube([[0, 0, 0], [0, .7, -.1], [.5, 1.3, -.4], [2.2, 2.6, -1.2], [5.4, 4.6, -2]], .15, 40, 14), at(new THREE.SphereGeometry(.27, 24, 16), 0, .06, 0)]), white, false)); root.add(this.arm);
    // 光柱
    const g = new THREE.CylinderGeometry(1.9, 5.2, 1, 64, 1, true); g.translate(0, -.5, 0); this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 1 } }, vertexShader: 'varying float h;varying vec3 n,v;void main(){h=-position.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float h;varying vec3 n,v;uniform float a;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(vec3(.62,.80,.78)*f*pow(max(1.-h,.0001),1.6)*.20*a,1.);}' })); root.add(this.beam);
    // 墙：深绿瓷砖，灯打出一片亮
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), new THREE.ShaderMaterial({ depthWrite: false, transparent: true, uniforms: { a: { value: 1 }, c: { value: new THREE.Vector2(0, 0) }, r: { value: 11 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform vec2 c;uniform float r,a;float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 q=p/1.55;vec2 f=abs(fract(q)-.5),w=fwidth(q)*1.1+.012;float j=max(smoothstep(.5-w.x,.5,f.x),smoothstep(.5-w.y,.5,f.y));float d=length((p-c)*vec2(1.,.86))/r,k=exp(-d*d*1.35);vec3 col=mix(vec3(.0035,.0062,.0060),vec3(.062,.098,.088),k);col*=.88+.24*h(floor(q));col*=1.-.42*j;gl_FragColor=vec4(col,a);}` })); this.wall.position.set(0, 0, -7); this.wall.renderOrder = -9; root.add(this.wall);
    this.k = 1; this.D = V(1.6, 10, 6.4).normalize();
  }
  // k：1 是标题画面，0 是飞行中
  fade(k) { this.k = k; this.root.visible = k > .002; this.wall.material.uniforms.a.value = k; this.beam.material.uniforms.a.value = k * k; const up = (1 - k) * 7; this.head.position.copy(this.p).add(V(0, up, 0)); this.arm.position.copy(this.head.position).add(this.o); this.beam.visible = k > .3; if (this.sky.rain) this.sky.rain.visible = k < .98; this.sky.ru.a.value *= 1 - k; }
  // 灯光：在主画面算好的灯上，按 k 换成从无影灯那边打下来
  light(L) { const k = this.k; if (k < .002) return; const l = (o, p, b) => { o[p] += (b - o[p]) * k; }; l(this.scene, 'environmentIntensity', .40); l(L.key, 'intensity', 4.2); l(L.rim, 'intensity', 1.2); L.key.color.lerp(this.col, k); L.key.position.lerp(L.key.target.position.clone().addScaledVector(this.D, 14), k); L.key.updateMatrixWorld(); }
  // 灯挂在 p，照向 q
  place(p, q, s = 1) { const n = q.clone().sub(p), L = n.length(); this.p = p.clone(); this.head.position.copy(p); this.head.scale.setScalar(s); this.head.quaternion.setFromUnitVectors(V(0, -1, 0), n.clone().normalize()); this.o = V(0, 2.2 * s, 0).applyQuaternion(this.head.quaternion); this.arm.position.copy(p).add(this.o); this.arm.scale.setScalar(s); this.beam.position.copy(p); this.beam.quaternion.copy(this.head.quaternion); this.beam.scale.set(s, L * 1.25, s); this.wall.material.uniforms.c.value.set(q.x, q.y); }
}
