// 渡鸦的标记，和它留在火箭上的东西。第 2 场的黑盒子、第 3 场的断爪、第 4 场的断爪和大屏，用的是同一个标记
import { THREE, V, TAU, mesh, grp, cyl, at, cvTex } from '../kit.js';
import { grey, metal, lamp } from './ship.js';

// 画在 100×100 的格子里：一只侧着的渡鸦，嘴朝右
export function bird(g, x, y, s, c) { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); g.fillStyle = c; g.beginPath(); g.moveTo(4, 74); g.lineTo(34, 42); g.quadraticCurveTo(46, 20, 66, 24); g.lineTo(98, 36); g.lineTo(76, 46); g.quadraticCurveTo(74, 66, 50, 74); g.lineTo(20, 94); g.lineTo(32, 72); g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(66, 35, 4.5, 0, TAU); g.fill(); g.restore(); }
let T; const tex = () => { if (T && !T.gone) return T; const c = document.createElement('canvas'); c.width = c.height = 128; bird(c.getContext('2d'), 64, 64, 112, '#f2ead8'); T = cvTex(c, 1, true); T.gone = false; const d = T.dispose.bind(T); T.dispose = () => { T.gone = true; d(); }; return T; };
export function decal(size) { const m = mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex(), transparent: true, depthWrite: false, opacity: .9 }), false); m.renderOrder = 2; return m; }

// 弯钩：从根上往外拱，尖朝里收
export function horn(a, r, l, w) { const P = new THREE.QuadraticBezierCurve3(V(Math.cos(a) * r * .3, Math.sin(a) * r * .3, l), V(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, l * .7), V(Math.cos(a) * r * .55, Math.sin(a) * r * .55, 0)), g = new THREE.TubeGeometry(P, 10, w, 6), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 - Math.floor(i / 7) / 10 * .82, c = P.getPoint(Math.floor(i / 7) / 10); q.setXYZ(i, c.x + (q.getX(i) - c.x) * k, c.y + (q.getY(i) - c.y) * k, c.z + (q.getZ(i) - c.z) * k); } g.computeVertexNormals(); return g; }

// 主爪断在壳上的那一截：半根弯钩，根上一块圆盖印着标记，边上一盏小灯。skin 把材质过一道（第 4 场要能用探针照穿）
export const CLAW = [-6.02, -.02, -1.12];
export function claw(skin = m => m) {
  const bulb = skin(lamp()), g = grp(mesh(horn(TAU * .37, .40, .40, .085), skin(metal(0xaeb6ba, .95, .26, 1.8)), false), mesh(at(cyl(.20, .12, 24), 0, 0, .40, TAU / 4), skin(grey()), false), mesh(at(new THREE.TorusGeometry(.20, .020, 8, 30), 0, 0, .46), skin(metal(0x2a3236, .8, .35, 1.6)), false)), d = decal(.25), eye = mesh(new THREE.SphereGeometry(.036, 14, 10), bulb, false);
  skin(d.material); d.position.set(-.02, -.01, .465); eye.position.set(.13, .13, .46); g.add(d, eye); g.position.set(...CLAW); g.userData.bulb = bulb; return g;
}
export const blink = t => Math.sin(t * 3.2) > .1 ? 5 : .25;
