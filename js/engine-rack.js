// 第三场的冷却架：刚抢下来的火花塞搁在上面冒烟，凉了才能用。手里有几只备件，数架子上的就行，不写数字
// 架子钉在屏幕右边，像机舱里的一块板；推近修东西时收起来
import { THREE, V, clamp, damp, sm, rnd, grp, mesh, TAU } from './kit.js';
import { G } from './game.js';
const S = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness }), D = 9, GAP = .56, MAX = 4;
export class Rack {
  constructor(scene, plug) {
    const iron = S(0x59666a, 1, .42), brass = S(0xb98a3c, 1, .34), ring = new THREE.TorusGeometry(.20, .040, 8, 26).rotateX(TAU / 4), g = this.g = new THREE.Group(), w = MAX * GAP;
    g.add(mesh(new THREE.BoxGeometry(w + .34, .15, .16), iron), mesh(new THREE.BoxGeometry(w + .34, .09, .13).translate(0, -.62, -.12), iron)); for (const k of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(.11, .92, .14).translate(k * (w + .26) / 2, -.24, -.08), iron), mesh(new THREE.CylinderGeometry(.045, .045, .05, 12).rotateX(TAU / 4).translate(k * (w + .26) / 2, .06, .09), brass));
    this.slots = Array.from({ length: MAX }, (_, i) => {
      const x = (i - (MAX - 1) / 2) * GAP, o = new THREE.Group(), mats = []; for (const q of plug.children) { const m = q.material.clone(); m.emissive = new THREE.Color(1, .16, .03); m.emissiveIntensity = 0; mats.push(m); const c = new THREE.Mesh(q.geometry, m); c.position.copy(q.position); c.rotation.copy(q.rotation); c.scale.copy(q.scale); o.add(c); }
      const box = new THREE.Box3().setFromObject(o), s = box.getSize(V()), c = box.getCenter(V()), h = Math.max(s.x, s.y, s.z); for (const q of o.children) q.position.sub(c); const p = grp(o); o.scale.setScalar(.98 / h); if (s.z >= h * .98) o.rotation.x = -TAU / 4; else if (s.x >= h * .98) o.rotation.z = TAU / 4; p.position.set(x, .20, .16); p.visible = false; g.add(p, mesh(ring.clone().translate(x, 0, .16), brass)); return { p, mats, heat: 0, on: false, pop: 0 };
    });
    g.traverse(o => { o.userData.keep = 1; o.castShadow = false; }); g.visible = false; scene.add(g); this.k = 0;
  }
  // list 架子上每一只还有多烫，0 到 1；多出来的不画
  step(dt, list, show) {
    const g = this.g; this.k = damp(this.k, show && list.length ? 1 : 0, 9, dt); g.visible = this.k > .02; if (!g.visible) return; const B = G.hud.box.solid, W = G.w, H = G.h, y = H - (H < 330 ? 50 : 74), x = W - Math.max(64, (W - B[3].r) * .42) + (1 - this.k) * 120;
    g.position.copy(G.wld(x, y, D)); g.quaternion.copy(G.cam.quaternion).multiply(this.q ??= new THREE.Quaternion().setFromEuler(new THREE.Euler(.24, -.30, .02))); g.scale.setScalar(Math.min(112, W * .15) / (MAX * GAP + .34) / (H / 2 / Math.tan(Math.PI / 10) / D)); g.updateMatrixWorld();
    this.slots.forEach((s, i) => { const on = i < list.length, h = on ? list[i] : 0; if (on && !s.on) s.pop = 1; s.on = on; s.pop = Math.max(0, s.pop - dt * 3.4); s.p.visible = on; s.p.position.y = .20 + .9 * sm(0, 1, s.pop); s.heat = h; for (const m of s.mats) m.emissiveIntensity = 1.5 * h * h; if (h > 0 && Math.random() < dt * 15) { const p = s.p.getWorldPosition(V()), u = g.scale.x; p.addScaledVector(V(0, 1, 0).applyQuaternion(g.quaternion), .5 * u); G.fx.smoke(p, 1, .34, { a: .30 + .25 * h, vx: rnd(-.10, .04), vy: rnd(.45, .75), vz: 0, w: .5, s0: .06 * u, s1: rnd(.34, .52) * u, life: rnd(.8, 1.3) }); } });
  }
  hide() { this.k = 0; this.g.visible = false; for (const s of this.slots) s.on = false; }
}

// 断了一截的桨。平时桨转成一片虚影，看不出少了什么；冰块砸中的那一下时间放慢，露出两片长的、一片短的，短的那头是毛口
export class Stub {
  constructor(scene) {
    const g = this.g = new THREE.Group(), dark = this.m = [new THREE.MeshStandardMaterial({ color: 0x1b2322, metalness: .5, roughness: .45, transparent: true }), new THREE.MeshStandardMaterial({ color: 0xe0a92c, metalness: .2, roughness: .5, transparent: true }), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.5), transparent: true })], ext = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    const blade = (r, torn) => { const s = new THREE.Shape(); s.moveTo(1, -.30); s.quadraticCurveTo(4, -.66, r, -.46); if (torn) for (const [x, y] of [[.36, -.30], [-.20, -.12], [.52, .06], [-.10, .22], [.22, .40]]) s.lineTo(r + x, y); else s.quadraticCurveTo(r + .42, 0, r, .46); s.quadraticCurveTo(4, .60, 1, .30); return s; };
    for (let i = 0; i < 3; i++) { const o = grp(new THREE.Mesh(ext(blade(i ? 8.3 : 5.5, !i), .10), dark[0])); if (i) { const t = new THREE.Shape(); t.moveTo(7.5, -.49); t.lineTo(7.9, -.47); t.lineTo(7.9, .47); t.lineTo(7.5, .49); o.add(new THREE.Mesh(ext(t, .13), dark[1])); } else { const L = [[5.5, -.46], [5.86, -.30], [5.3, -.12], [6.02, .06], [5.4, .22], [5.72, .40], [5.5, .46]]; o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map(p => V(p[0], p[1], .10)), false, 'catmullrom', 0), 60, .030, 5), dark[2])); } o.rotation.z = i * TAU / 3; g.add(o); }
    this.full=g.children[1].clone();this.full.rotation.z=0;g.add(this.full);
    g.traverse(o => { o.userData.keep = 1; o.frustumCulled = false; }); g.position.z = -3.6; g.visible = false; scene.add(g);
  }
  step(k, ang, cuts=0, pitch=0, whole=false) {
    this.g.visible=k>.02;if(!this.g.visible)return;
    this.g.rotation.z=-ang;this.full.visible=whole;this.g.children[0].visible=!whole;
    this.g.children.forEach((blade,i)=>{
      if(!i)return;
      const scale=cuts>=i?.66:1;
      blade.scale.x=scale;blade.rotation.x=pitch*.42;
    });
    for(const m of this.m)m.opacity=k;
  }
}
