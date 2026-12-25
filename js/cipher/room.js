// 机器待着的小屋子：灰泥墙、木地板、拉紧的窗帘。左边一扇拉紧的窗帘，外面的世界只有中间那条缝，天一点点亮，在地板和柜顶上打出一条光；右边一盏吊灯
// 省着画：墙、地、窗帘并成一份，不投影；缝是一块自己发光的板
import { THREE, V, TAU, clamp, lerp, sm, box, cyl, at, tube } from '../kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { L } from './layout.js';
const C = new THREE.Color(), dye = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); C.set(c); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const glow = f => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform vec3 c;void main(){${f}}` }); // 一片发光的贴片，不受灯照
export class Room {
  constructor(scene) {
    const P = [], z = L.wall, B = L.box, fl = L.floor, add = (g, c) => P.push(dye(g, c)), pl = (w, h, x, y, zz, rx = 0, ry = 0) => at(new THREE.PlaneGeometry(w, h), x, y, zz, rx, ry);
    add(pl(64, 18, 0, fl + 9, z), 0x6c7468); add(at(box(64, 1.7, .10, .01), 0, fl + .85, z + .05), 0x513a28); add(at(box(64, .09, .16, .01), 0, fl + 1.72, z + .08), 0x7c5836); add(pl(64, 26, 0, fl, z + 13, -TAU / 4), 0x6a4a30);
    for (let i = 0; i < 40; i++) add(at(box(.02, .012, 26, .002), -24 + i * 1.2, fl + .004, z + 13), 0x35241a); // 地板缝
    for (let i = 0; i < 30; i++) add(at(box(.025, 1.6, .02, .003), -18 + i * 1.2, fl + .82, z + .11), 0x412c1c);
    for (const x of [B.l + .5, B.r - .5]) for (const zz of [-.25, -1.25]) add(at(box(.24, .26, .24, .03), x, fl + .13, zz), 0x2a2f31); // 柜脚
    // 右边：挂钩上一件大衣，前面一把椅背，头顶一盏吊灯
    add(at(box(1.5, .16, .07, .02), 8.7, 1.75, z + .08), 0x6b4629); for (let i = 0; i < 3; i++) add(at(cyl(.03, .20, 8), 8.2 + i * .5, 1.70, z + .18, TAU / 4), 0xb08f4c); { const g = at(new THREE.CylinderGeometry(.20, .50, 2.2, 14), 0, 0, 0); g.scale(1, 1, .38); add(at(g, 8.7, .55, z + .32), 0x3d4a3a); }
    for (const x of [7.15, 8.05]) add(at(box(.09, 2.3, .09, .02), x, fl + 1.15, -1.7), 0x6e4526); for (const y of [2.12, 1.72, 1.32]) add(at(box(.86, .16, .06, .02), 7.6, fl + y, -1.7), 0x7f522e); add(at(box(1.05, .09, .95, .03), 7.6, fl + 1.02, -1.25), 0x7f522e);
    const LX = 7.7, LY = 3.0; add(at(new THREE.CylinderGeometry(.10, .52, .34, 24, 1, true), LX, LY, -2.0), 0x2f6b4e); add(at(cyl(.015, 3, 6), LX, LY + 1.6, -2.0), 0x1c1c1c);
    const M = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .5 }), merge = Q => { for (const g of Q) for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); const m = new THREE.Mesh(mergeGeometries(Q), M()); m.receiveShadow = true; return m; }; scene.add(merge(P));
    const pool = (w, h, x, y, zz, rx, r, g, b) => { const m = new THREE.Mesh(at(new THREE.PlaneGeometry(w, h), x, y, zz, rx), glow('float d=length((u-.5)*2.);gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6),1.);')); m.material.uniforms.c.value.setRGB(r, g, b); scene.add(m); return m; }; // 暖光圈：墙上一片，地上一片
    pool(9, 7.4, LX - .3, .9, z + .13, 0, .36, .22, .095); pool(11, 7, LX - 1.6, fl + .02, .4, -TAU / 4, .22, .13, .06); pool(17, 6, .2, fl + .021, 1.6, -TAU / 4, .085, .055, .03); const b = new THREE.Mesh(at(new THREE.SphereGeometry(.13, 14, 10), LX, LY - .14, -2.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1.2), toneMapped: false })); scene.add(b);

    // 窗帘：两片褶子，中间留一条缝。整扇一起左右挪，看全机时那条缝总露在柜子左边
    const w = this.win = new THREE.Group(), H = 7.2, y = fl + H / 2 + .02, Q = [], drape = (x0, x1) => { const g = new THREE.PlaneGeometry(x1 - x0, H, 48, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .13 * Math.sin((p.getX(i) + x0) * 9.5) + .05 * Math.sin((p.getX(i) + x0) * 23)); g.computeVertexNormals(); Q.push(dye(at(g, (x0 + x1) / 2, y, z + .42), 0x6d4450)); }; drape(-1.7, -.11); drape(.11, 1.7); Q.push(dye(at(cyl(.05, 4.0, 12), 0, fl + H, z + .45, 0, 0, TAU / 4), 0xa98a4a)); w.add(merge(Q)); scene.add(w);
    this.sky = new THREE.Mesh(at(new THREE.PlaneGeometry(.9, H), 0, y, z + .2), new THREE.MeshBasicMaterial({ toneMapped: false })); w.add(this.sky); // 缝后面的天
    const beam = (g, f) => { const m = new THREE.Mesh(g, glow(f)); m.renderOrder = 2; return m; }, side = 'float x=abs(u.x-.5)*2.;'; this.ray = beam(at(new THREE.PlaneGeometry(1.7, H), 0, y, z + .75), side + 'gl_FragColor=vec4(c*exp(-x*x*7.)*smoothstep(0.,.1,u.y),1.);'); w.add(this.ray);
    { const g = new THREE.BufferGeometry(), a = [-.10, z + .45, .10, z + .45, .1, 6.2, 2.1, 6.2]; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([a[0], fl + .03, a[1], a[2], fl + .03, a[3], a[4], fl + .03, a[5], a[6], fl + .03, a[7]]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]), 2)); g.setIndex([0, 2, 1, 1, 2, 3]); this.floor = beam(g, 'float x=abs(u.x-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.55,x)*(.35+.65*u.y),1.);'); this.floor.frustumCulled = false; w.add(this.floor); } // 地板上那条光，越往前越宽
    this.top = beam(at(new THREE.PlaneGeometry(5.2, B.d + .2), B.l + 2.5, B.t + .115, -B.d / 2, -TAU / 4), 'float d=abs(u.y-.35-.30*u.x);gl_FragColor=vec4(c*smoothstep(.26,.14,d)*(1.-u.x),1.);'); scene.add(this.top); // 柜顶上那条
    this.day = new THREE.DirectionalLight(0xa9a4dc, 0); this.day.position.set(-9, 5, -1.5); scene.add(this.day, this.day.target); this.slide(-7.2); this.set(0);
  }
  slide(x) { this.win.position.x = x; }
  set(k) { // 天亮了几成：深蓝 → 淡紫 → 橙白
    k = clamp(k); const a = C.setRGB(.10, .14, .30).clone(), b = new THREE.Color(.56, .50, .95), d = new THREE.Color(2.4, 1.75, 1.15), c = k < .65 ? a.lerp(b, sm(0, .65, k)) : b.lerp(d, sm(.65, 1, k)); this.sky.material.color.copy(c); const u = (m, v) => m.material.uniforms.c.value.copy(c).multiplyScalar(v); u(this.ray, .12 + .40 * k); u(this.floor, .05 + .50 * k); u(this.top, .10 + .80 * k); this.day.color.copy(c).multiplyScalar(1 / Math.max(c.r, c.g, c.b)); this.day.intensity = 3.2 * k * k; this.k = k;
  }
}
