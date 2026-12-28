// 白瓷砖、顶箍和弧形排气管沿用原机体尺寸。另接风机、绞盘与江北泵站的检修屏。
import { THREE, V, TAU, clamp, lerp, damp, at, cyl, mg, lathe, tube } from '../kit.js';
import { chip } from './body.js';
import { R, FACE, axes, polar, deg, angle } from './layout.js';
import { Ep, wrap } from './ep.js';
import { U } from './glsl.js';
import { PlantParts } from './e2-parts.js';
export const TILE=deg(201.5), PORT=deg(342.3), SEG=deg(59), SHOE=angle(1), TR=R+FACE+.012;
export const near=(a,w,h,y)=>({at:polar(a,3.60,y),w,h,n:V(-Math.cos(a)*.78,.66,Math.sin(a)*.78)});
const glowM = (c, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), ...o });

export class Stage extends Ep {
  constructor(G){
    super(G,2);
    Object.assign(this,{th:.12,jet:0,open:0,press:0,loose:false,lk:false,solid:false});
    this.build();
    this.parts=new PlantParts(this);
  }
  effects(dt){this.parts.frame(dt);}
  build() {
    const G=this.G, K_ = G.body.K, add = (g, m, o = this.root) => { const q = new THREE.Mesh(g, m); m.userData.keep = Object.values(K_).includes(m); o.add(q); return q; }, set = (x, r, y) => { const m = new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n); m.setPosition(x.at(r, y)); return m; };
    // 砖：后面是空槽，前面一块白瓷护板，顶上一只压板和螺栓
    const X = axes(TILE), face = (m, r, y) => { m.applyMatrix4(set(X, r, y)); return m; }; face(add(mg([chip(.92, .90, .05, .01), at(chip(.92, .05, .16, .01), 0, -.44, .06)]), K_.iron), TR + .02, .02); const pipes = [-.24, 0, .24].map(y => at(cyl(.035, .78, 12), 0, y, .035, 0, 0, TAU / 4)); face(add(mg(pipes), K_.lead), TR + .01, .02);
    const slab = () => { const g = new THREE.Group(), cells = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cells.push(at(chip(.248, .232, .055, .012), (i - 1) * .256, (j - 1) * .240, .02)); g.add(new THREE.Mesh(mg([chip(.78, .73, .035, .01).translate(0, 0, -.02)]), K_.steel), new THREE.Mesh(mg(cells), K_.white)); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X.t.clone().negate(), V(0, 1, 0), X.n)); return g; };
    const pos = X.at(TR - .04, .02); this.bad = slab(); this.bad.position.copy(pos); this.slab = slab(); this.slab.visible = false; this.root.add(this.bad, this.slab); this.iconTile = this.slab;
    // 裂纹：黑缝里透着亮，压上热斑就烧白
    this.crackM = glowM([.02, .01, .01]); const L = [[[-.34, .30], [-.20, .16], [-.05, .20], [.06, .02], [.22, -.02], [.34, -.20]], [[-.05, .20], [.02, .36]], [[.06, .02], [-.08, -.18], [-.02, -.35]], [[-.20, .16], [-.36, .02]]]; const ck = L.map(q => tube(q.map(([x, y]) => [x, y, .052]), .011, 20, 5)); this.bad.add(new THREE.Mesh(mg(ck), this.crackM)); this.heatM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0 }); const hz = new THREE.Mesh(new THREE.PlaneGeometry(.80, .75), this.heatM); hz.position.z = .062; this.bad.add(hz);
    this.frostM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: new THREE.Color(.75, .92, 1.05), opacity: 0 }); const fz = new THREE.Mesh(new THREE.PlaneGeometry(.80, .75), this.frostM); fz.position.z = .060; this.bad.add(fz);
    face(add(mg([chip(.40, .07, .16, .012), at(chip(.40, .16, .03, .008), 0, -.09, .085)]), K_.iron), TR - .05, .455); this.bolt = add(mg([at(new THREE.CylinderGeometry(.062, .066, .05, 6), 0, 0, 0, TAU / 4), at(cyl(.085, .016, 20), 0, 0, -.026, TAU / 4)]), K_.bright); face(this.bolt, TR - .15, .475); this.bolt.matrix.decompose(this.bolt.position, this.bolt.quaternion, this.bolt.scale);
    // 排热口：外墙顶上一只铸铁壳，斜盖朝着环，一道卡箍，粗管往外走，顶上冒汽
    const Y = axes(PORT), box = new THREE.Group(); box.applyMatrix4(set(Y, 4.42, .50)); this.root.add(box); const M = (g, m, o = box) => { const q = new THREE.Mesh(g, m); o.add(q); return q; };
    M(mg([chip(.96, .40, .50, .03).translate(0, .16, -.10), chip(1.10, .06, .62, .015).translate(0, .0, -.06), ...[-.46, .46].map(x => chip(.08, .30, .56, .012).translate(x, .14, -.07))]), K_.iron); M(mg([-.42, -.14, .14, .42].map(x => at(cyl(.028, .03, 6), x, .045, .22))), K_.bright);
    const throat = new THREE.Group(); throat.position.set(0, .30, .10); throat.rotation.x = -.62; box.add(throat); M(at(lathe([[.24, -.05], [.33, -.05], [.33, .10], [.29, .10], [.27, .08], [.24, .08]].reverse(), 40), 0, 0, 0, TAU / 4), K_.steel, throat); this.mouthM = glowM([.01, .012, .016]); M(at(cyl(.25, .01, 36), 0, 0, -.02, TAU / 4), this.mouthM, throat);
    const lid = this.lid = new THREE.Group(); lid.position.set(0, .30, .10); throat.add(lid); M(mg([at(lathe([[0, .02], [.27, .02], [.31, .05], [.31, .09], [.20, .13], [0, .15]].reverse(), 40), 0, -.30, -.02, TAU / 4), chip(.12, .10, .08, .01).translate(0, .02, 0)]), K_.steel, lid); M(mg([0, 1, 2].map(i => at(chip(.30, .035, .02, .005), 0, -.30, .125, 0, 0, i * TAU / 6))), K_.amber, lid);
    const band = this.band = new THREE.Group(); throat.add(band); M(at(new THREE.TorusGeometry(.335, .030, 8, 48), 0, 0, .10), K_.lead, band); M(mg([chip(.09, .12, .09, .012).translate(-.05, -.36, .10), chip(.09, .12, .09, .012).translate(.07, -.36, .10)]), K_.iron, band); this.nut = M(mg([at(new THREE.CylinderGeometry(.052, .056, .06, 6), 0, 0, 0, TAU / 4)]), K_.bright, band); this.nut.position.set(.01, -.37, .19);
    const duct = add(tube([[4.72, .62, 0], [5.4, .66, 0], [6.4, .60, 0], [7.6, .62, 0], [8.3, 1.2, 0], [8.4, 2.6, 0], [8.4, 4.6, 0]], .20, 60, 18), K_.pipe); duct.rotation.y = PORT; const cowl = add(at(lathe([[.20, -.3], [.30, 0], [.42, .16], [.42, .22], [.34, .20], [.22, 0], [.16, -.3]].reverse(), 32), 8.4, 4.7, 0), K_.steel); cowl.geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(PORT)); this.vent = polar(PORT, 8.4, 4.9); const fl = add(mg([5.1, 6.1, 7.1].map(r => at(cyl(.25, .07, 24), r, .64, 0, 0, 0, TAU / 4))), K_.iron); fl.rotation.y = PORT;
    this.root.updateMatrixWorld(true); this.boltP = this.nut.getWorldPosition(V()); this.mouth = throat.getWorldPosition(V()); this.out = axes(PORT).n.clone().multiplyScalar(.6).add(V(0, .85, 0)).normalize();
    // 白刻痕：排热口前面四十度，刻在墙顶上。热斑进来，一格一格点亮
    this.ticks = []; for (let i = 0; i < 13; i++) { const a = PORT + .06 + (SEG - .06) * i / 12, m = add(chip(i % 3 ? .10 : .17, .014, .045, .004), glowM([.8, .8, .76])); m.position.copy(polar(a, R + 1.0, .515)); m.rotation.y = a; m.userData.a = a; this.ticks.push(m); }
  }
  frame(dt) {
    const G=this.G, s = this.s, p = s.spot, T = this.tile, h = this.th, on = p && Math.abs(wrap(p.a - TILE)) < .30 ? 1 : 0, t = U.uT.value, hot = clamp(Math.max(h, 0)), m = this.alertBrick ? .7 + .3 * Math.sin(t * 18) : 0; this.flare = damp(this.flare || 0, on, 8, dt);
    this.crackM.color.setRGB(.02 + hot * hot * 3.2 + this.flare * 4 + m * 3, .01 + hot * hot * .55 + this.flare * 2.2 + m * .7, .01 + hot * .05 + this.flare * .9); this.heatM.color.setRGB(hot * hot * .55 + m * .9, hot * hot * .08 + m * .13, .01 * hot); this.frostM.opacity = h < 0 ? .5 * clamp(-h * 3) : 0;
    this.lid.rotation.x = -1.9 * this.open; this.band.visible = true; if (this.loose) this.band.position.z = damp(this.band.position.z, -.06, 6, dt); const j = this.jet > 0 ? clamp(this.jet) : 0, l = this.lk ? .5 : 0; this.mouthM.color.setRGB(.01 + l * .6 + j * 5, .012 + l * 1.2 + j * 4.4, .016 + l * 2.4 + j * 3.6);
    const seg = this.loose && p ? this.ahead(PORT) : 9; for (const q of this.ticks) { const lit = this.loose ? seg < SEG && this.ahead(q.userData.a) > TAU - SEG ? 1 : .32 : this.calm ? .3 : .16; q.material.color.setRGB(.9 * (.4 + lit * 2.6), .9 * (.4 + lit * 2.6), .85 * (.4 + lit * 2.4)); }
    this.effects(dt);
    if (G.paused) return; const J = this.mouth, d = this.out; if (this.lk && Math.random() < dt * 40) G.fx.add({ ty: 1, x: J.x, y: J.y, z: J.z, vx: d.x * 3, vy: d.y * 3, vz: d.z * 3, s0: .22, s1: .06, life: .4, c: [.5, 1.3, 3], a: .8 });
    if (this.loose && s.tight && Math.random() < dt * 12 * this.press) G.fx.steam(J, 1, { vx: d.x, vy: d.y * 1.2, vz: d.z, s0: .05, s1: .25, a: .22 });
    if (this.jet > 0) { // 口子里一股白气，管子顶上再冲出一大团
      const w = clamp(this.jet / 1.2), hot = clamp((this.jet - 3.3) / .7); for (let i = 0; i < 3; i++) { const v = 3 + Math.random() * 5; G.fx.add({ x: J.x, y: J.y, z: J.z, vx: d.x * v * .5 + (Math.random() - .5) * .9, vy: v * .8, vz: d.z * v * .5 + (Math.random() - .5) * .9, s0: .14, s1: 1.0, life: .9, dr: 1.6, c: [.62 + hot * 3, .70 + hot * 2.2, .76 + hot * 1.2], a: .34 * w }); }
      if (this.jet < 3.8) for (let i = 0; i < 3; i++) { const q = this.vent, v = 2.6 + Math.random() * 4.2; G.fx.add({ x: q.x, y: q.y, z: q.z, vx: (Math.random() - .5) * 1.5 - .5, vy: v, vz: (Math.random() - .5) * 1.5, s0: .35, s1: 2.9, life: 2.2, dr: .9, c: [.78, .80, .82], a: .42 * w }); }
    }
  }

}
