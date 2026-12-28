// 车站和一列车：高架从右边过来，进站。第三场它滑进站时把一股电还回来，第四场它起步时猛拉一把
import { THREE, V, TAU, at, mg, damp, clamp } from '../kit.js';
const B = (w, h, d, x, y, z) => at(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z), HALL = V(18.6, -4.6, -37), Y = -4.0;
export class Rail {
  constructor() {
    const root = this.root = new THREE.Group(), flat = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) }), add = (g, m, o = root) => { const q = new THREE.Mesh(g, m); o.add(q); return q; }; this.x = 40; this.v = 0; this.beam = 0; this.pos = HALL.clone();
    const dark = flat([.030, .040, .052]), edge = flat([.10, .13, .155]); add(mg([B(64, .55, 2.6, 42, Y - .75, -37), ...Array.from({ length: 9 }, (_, i) => B(.8, 10.4, 1.1, 14 + i * 7, -15, -37))]), dark); add(mg([B(64, .10, .10, 42, Y - .22, -35.7), B(64, .10, .10, 42, Y - .22, -38.3)]), edge);
    // 站房：一排拱，拱里是灯
    this.lamp = flat([0, 0, 0]); this.sign = flat([0, 0, 0]); const A = [], G = []; for (let i = 0; i < 5; i++) { const x = HALL.x - 5.2 + i * 2.6; A.push(at(new THREE.TorusGeometry(1.18, .13, 6, 18, TAU / 2), x, Y + 1.35, -35.3), B(.24, 1.5, .24, x - 1.2, Y - .1, -35.3)); G.push(at(new THREE.CircleGeometry(1.05, 18, 0, TAU / 2), x, Y + 1.35, -38.6), at(new THREE.PlaneGeometry(2.1, 1.4), x, Y + .65, -38.6)); }
    add(mg([...A, B(13.4, .22, 3.8, HALL.x, Y + 2.6, -37)]), edge); add(mg(G), this.lamp); add(mg([at(new THREE.PlaneGeometry(3.4, .5), HALL.x, Y + 3.15, -35.0)]), this.sign);
    const T = this.train = new THREE.Group(); this.win = flat([1.6, 1.25, .75]); this.head = flat([0, 0, 0]); add(mg(Array.from({ length: 5 }, (_, i) => B(4.5, 1.35, 1.35, i * 4.75, 0, 0))), flat([.055, .075, .095]), T); const W = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) W.push(at(new THREE.PlaneGeometry(.5, .5), i * 4.75 - 1.75 + j * .7, .85, .69)); add(mg(W), this.win, T); add(mg([at(new THREE.SphereGeometry(.17, 10, 8), -2.3, .45, .35), at(new THREE.SphereGeometry(.17, 10, 8), -2.3, .45, -.35)]), this.head, T);
    this.cone = new THREE.Mesh(at(new THREE.ConeGeometry(1.5, 11, 20, 1, true), 5.5, 0, 0, 0, 0, TAU / 4).translate(-13.2, .4, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(0) } }, vertexShader: 'varying float u;varying vec3 n,e;void main(){u=uv.y;vec4 v=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-v.xyz;gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float u;varying vec3 n,e;uniform vec3 c;void main(){float f=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(c*pow(u,2.4)*pow(f,2.)*.8,1.);}' })); T.add(this.cone); T.position.set(this.x, Y - .2, -37); root.add(T); root.traverse(o => o.frustumCulled = false);
  }
  // k 站房亮几成；glow 车里亮不亮；beam 车头灯
  frame(dt, k, glow = 1, beam = 0) { this.beam = damp(this.beam, beam, 7, dt); this.lamp.color.setRGB(.05 + 1.9 * k, .035 + 1.35 * k, .02 + .75 * k); this.sign.color.setRGB(.05 + .7 * k, .10 + 2.0 * k, .10 + 1.5 * k); this.win.color.setRGB(.05 + 1.6 * glow, .05 + 1.2 * glow, .05 + .7 * glow); const b = this.beam; this.head.color.setRGB(.1 + 6 * b, .1 + 5.4 * b, .1 + 4 * b); this.cone.material.uniforms.c.value.setRGB(1.3 * b, 1.1 * b, .75 * b); this.train.position.x = this.x; }
}
export { clamp };
