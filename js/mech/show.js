// 标题和选场前的演示：铁脚压弯桥板，油缸顶起机身，火在后面追，主缆崩断。
// 走路的是单独一份规则，正式一局的桥、分数和故障都不碰。start / stop / leave / poster / draw 和前几台一致。
import { V, sm, lerp } from '../kit.js';
import { Reel, path, ease } from '../cinema.js';
import { Sim } from './sim.js';
import { S as A } from './audio.js';

const key = (K, E, R, X = 1) => ({ key: K, env: E, rim: R, exposure: X, keyColor: 0xffd9ae, rimColor: 0xff9a5c });
// 可复用的代表性机位。at 看向哪、n 从哪边看、d 多远、fov 视角、cover 窄屏时至少留多宽。首页、小标和海报都能直接取
export const VIEWS = {
  hero: { at: [-.1, 1.75, 0], n: [.62, .13, 1], d: 10.6, fov: 34, cover: 1.75, light: key(2.0, .62, 3.0) },
  icon: { at: [.1, 2.05, 0], n: [.78, .16, 1], d: 8.4, fov: 32, cover: 1.2, light: key(2.3, .78, 3.2, 1.06) },
  foot: { at: [1.6, .55, 1.3], n: [.75, .10, 1], d: 4.6, fov: 36, cover: 1.6, light: key(2.0, .5, 3.4) },
};
const shots = [
  { d: 4.4, f(k) { const q = ease(k, 1.5); return { at: path([[.6, 1.65, .4], [.4, 1.75, .2], [0, 1.85, 0]], q), n: path([[1, -.02, .55], [1, .04, .75], [.9, .10, 1]], q), d: lerp(9.6, 11.4, q), fov: 36, cover: 1.7, roll: -.03 * (1 - q), light: key(1.3 + .8 * q, .45, 3.6, .96), bloom: .7 }; }, tags: [[1.5, 4.0, '救生舱', [-.2, 3.25, 1.0], 1]] },
  { d: 4.2, f(k) { const q = ease(k, 1.3); return { at: path([[1.7, .75, 1.2], [2.0, .45, 1.2], [1.8, .5, 1.1]], q), n: path([[.7, .16, 1], [.55, .10, 1], [.3, .12, 1]], q), d: 4.9, fov: 36, cover: 1.7, light: key(2.0, .55, 3.2), ap: .5 }; }, tags: [[.3, 2.2, '右前脚', 'foot', 1]] },
  { d: 4.4, f(k) { const q = ease(k, 1.2); return { at: path([[-1.4, 1.75, 1.0], [0, 1.8, 1.0], [1.3, 1.85, 1.0]], q), n: path([[-.25, .06, 1], [.05, .05, 1], [.3, .05, 1]], q), d: 4.7, fov: 34, cover: 1.7, light: key(2.2, .6, 3.0), ap: .7 }; }, tags: [[.5, 2.0, '撑腿油缸', 'ram', -1]] },
  { d: 4.4, snap: .9, f(k, t) { const q = ease(k, 1.3), hit = Math.exp(-Math.abs(t - .95) * 3); return { at: path([[-1.8, 1.0, 0], [-1.2, 1.4, 0]], q), n: path([[-.25, .22, 1], [.25, .16, 1]], q), d: lerp(9.0, 9.8, q), fov: 38, cover: 1.8, shake: .8 * hit, light: key(1.7, .5, 4.0, .98), bloom: .85, flash: hit * .05 }; }, tags: [[1.4, 4.0, '主缆', 'cable', 1]] },
  { d: 5.4, f(k) { const q = ease(k, 1.6); return { at: path([[.8, 1.9, 0], [.2, 1.85, 0], [-.1, 1.75, 0]], q), n: path([[1, .05, .35], [.9, .08, .8], [.62, .13, 1]], q), d: lerp(8.0, 11.6, q), fov: 35, cover: 1.75, light: key(2.0, .62, 3.2), bloom: .6 }; }, tags: [] },
];
export class Show extends Reel {
  constructor(G, end, context) { super(G, end, context, shots); }
  // 新的一份规则和一座新桥；十三格长，走不到头
  setup() { const G = this.G, s = new Sim(false, 1); s.travel -= 5; for (const k in s.plant) s.plant[k].b -= 5; s.burn = s.travel - 5.2; this.view = Object.create(G); this.view.sim = s; G.body.reset(1); this.entered = true; G.body.frame = (v, dt) => G.body.step(dt, v.sim, G.now); this.snapped = false; }
  open() { A.eng && A.start?.(); }
  restore() { this.G.body.reset(this.G.ep || 1); }
  animate(s, dt, cut) {
    const S = this.view.sim, t = this.t; S.v = 118; S.over = Math.min(S.over, .55); S.step(dt); S.over *= 1 - dt * .3; S.burn = S.travel - 5.2;
    if (S.phase === 'stand' && S.pt > .25 && t > .5) S.brace();
    if (S.phase === 'raised') { S.ready = true; S.swayT = 0; if (S.pt > (this.i ? .15 : 1.7) && !(this.i === 0)) S.release(); }
    if (this.shots[this.i].snap && !this.snapped && this.lt > this.shots[this.i].snap) { this.snapped = true; this.G.body.world.part(3); S.dip = .5; S.shake = 1; A.snap(); }
    for (const e of S.events) { if (e === 'press' || e === 'brace') A.pump(e === 'brace'); if (e === 'land') { A.stomp(1); this.dust(S); } if (e === 'stomp') A.stomp(.6); } S.events.length = 0;
    s.shake = Math.max(s.shake || 0, S.shake * .7); const f = S.feet.rf, L = this.G.body.mech.legs.rr, live = { foot: () => V(f.x, f.y + .5, f.z), ram: () => V(0, 1.1, .4).applyMatrix4(L.shin.matrixWorld), cable: () => V(-5.6, 1.35 + .021 * (S.travel - 6.6) ** 2, -2.57) };
    s.tags = (this.shots[this.i].tags || []).map(g => live[g[3]] ? [...g.slice(0, 3), live[g[3]], g[4]] : g);
  }
  dust(S) { const f = S.feet[S.lead]; for (let i = 0; i < 6; i++) this.G.fx.smoke(V(f.x, .1, f.z), 1, .3, { vx: (i - 2.5) * .5, vy: .3, vz: .5, life: .8, s1: .8, a: .22 }); }
  hero(t) { const h = VIEWS.hero, w = .08 * Math.sin(t * .22); return { ...h, n: [h.n[0] + w, h.n[1], h.n[2]], x: .715, y: .53, cover: 2.9, bloom: .55 }; }
  finishFrame() { const G = this.G, r = this.context.r; G.body.world.px.value = r.domElement.height / 270 * 5; }
}
