// 机器的样子。灰盒用简单形状拼；做精细模型时只换这个文件，名字和方法留着，别处就不用改
import { THREE, V, TAU, box, cyl, tube, lathe, at, mg, ext, mesh, grp, gearPts, hole, disc, clamp, lerp, sm } from '../kit.js';
import { L, N, polar } from './layout.js';
const Z = (r, h, n = 32, z = 0, r2 = r) => at(cyl(r, h, n, r2), 0, 0, z, TAU / 4), cos = Math.cos, sin = Math.sin;
const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const spin = (g, a) => (g.rotateZ(a), g), put = (g, x, y, z = 0) => (g.translate(x, y, z), g);
const gear = (r, n, h, t, bore, holes = 0) => { const s = new THREE.Shape(gearPts(r, n, h)); hole(s, 0, 0, bore); for (let i = 0; i < holes; i++) { const a = i / holes * TAU; hole(s, cos(a) * r * .60, sin(a) * r * .60, r * .185); } return put(ext(s, t, .010, 20), 0, 0, -t / 2); };
const arc = (P, r, a, b) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) / .05)); for (let i = 0; i <= n; i++) P.push(new THREE.Vector2(cos(lerp(a, b, i / n)) * r, sin(lerp(a, b, i / n)) * r)); return P; };
const loop = (r, r2, A, hw) => { const P = [], S = [...A].sort((a, b) => a - b); S.forEach((a, i) => { const b = S[(i + 1) % S.length] + (i === S.length - 1 ? TAU : 0), d = Math.asin(hw / r), e = Math.asin(hw / r2); arc(P, r, a + d, b - d); P.push(new THREE.Vector2(cos(b - e) * r2, sin(b - e) * r2), new THREE.Vector2(cos(b + e) * r2, sin(b + e) * r2)); }); return P; }; // 一圈带豁口的圆，豁口里走锁栓
const glow = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.58,roughness,smoothstep(.25,1.,vColor.r));').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*vec3(.10,.092,.07)*smoothstep(.5,1.2,vColor.r);'); }; return m; }; // 一圈栓是同一份模型，亮暗写在每根自己的颜色里：越暗越哑
const coil = (r, l, n, w) => new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t) { return V(cos(t * n * TAU) * r, sin(t * n * TAU) * r, t * l); } })(), n * 14, w, 6);

export class Body {
  constructor(M) {
    const base = this.root = new THREE.Group(), root = this.leaf = new THREE.Group(), S = {}, S2 = {}, add = (k, ...g) => (S[k] ||= []).push(...g), add2 = (k, ...g) => (S2[k] ||= []).push(...g), own = (m, ...g) => { const o = mesh(mg(g), m.isMaterial ? m : M[m]); root.add(o); return o; }; base.add(root); // leaf 是门板和它上面的一切，赢了以后绕着左边的门轴打开
    // 画面要静，一次只亮一处：正在摇的那根栓和红色拨块最亮，齿环次之，其余金属哑光压暗，洞里最暗，背景只留大块面
    Object.assign(M, { cut: std(0x9a7426, .1, .6, { emissive: 0x3a2800, emissiveIntensity: .35 }), concrete: std(0x69706d, 0, 1, { emissive: 0x181c1b }), plate: std(0x43544b, .35, .62), seam: std(0x35443c, .35, .65), jamb: std(0x6a7772, .75, .54), face: std(0x4a5551, .75, .58), rib: std(0x26322d, .4, .7), deep: std(0x141c19, .3, .8), iron: std(0x747d7b, .9, .52), bronze: std(0x75603a, .9, .54), dial: std(0xaea78e, 0, .6), ink: std(0x15191a, .2, .5), rust: std(0x5a3b29, .4, .8), drawer: std(0x342e26, 0, .95, { emissive: 0x0d0b09 }), line: std(0x2f2a23, 0, .95), floor: std(0x30271f, 0, .9), crate: std(0x4a3323, 0, .85), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.9, 1.7) }), shade: std(0x5c211a, .1, .7), shirt: std(0xe6dfcb, 0, .8), vest: std(0x4a5f72, 0, .8), pants: std(0x5a4c40, 0, .85), skin: std(0xd59a70, 0, .6), hair: std(0x2b1d14, 0, .8), money: std(0x4c8a58, 0, .75), band: std(0xe8dfc4, 0, .7), wire: std(0xc87a48, 1, .4, { emissive: 0x3a1606 }), shine: std(0xe9eeee, 1, .2), bar: glow(std(0xffffff, 1, .3)), spare: glow(std(0xffffff, .15, .42)) });
    M = { ...M, brass: std(0xd9ae5c, 1, .40, { emissive: 0x3a2604, emissiveIntensity: .25 }), alu: std(0x7f8986, .9, .5), dark: std(0x232b28, .7, .6), steel: std(0xa9b1b1, 1, .40), enamel: std(0x40544a, .3, .6), red: std(0xd8301f, .1, .40, { emissive: 0x5a0c04, emissiveIntensity: .6 }), pipe: std(0xa9643e, .55, .55), cap: std(0x7c241b, .1, .55), blade: std(0x6f7a77, .5, .75) }; this.M = M; const B = L.bolt, W = L.wall, J = L.jamb, all = [...L.ang, ...L.spare], zD = L.door;
    this.walls(add, W, J, all); this.door(add2, zD, all, add); this.room(add, W);
    for (const [D, g] of [[S, base], [S2, root]]) for (const k in D) { const o = mesh(mg(D[k]), M[k], !['dial', 'rust', 'deep', 'rib', 'floor', 'plate', 'seam', 'concrete', 'drawer', 'line'].includes(k)); o.receiveShadow = k !== 'drawer' && k !== 'line'; g.add(o); } // 小东西和背板不投影子，省一半三角形

    // ---- 会动的 ----
    const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, M[m], n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; }, rx = g => { g.rotateZ(-TAU / 4); return g; }; // 沿 +x 的圆柱
    // 锁栓是粗圆钢，端头倒角，根部铣平。扳它的是贴着齿环的一片短扁钢，一头钉在门上，一头扣着栓的根部；栓伸缩时它跟着摆
    const bar = lathe([[0, 0], [B.r - .02, 0], [B.r, .02], [B.r, B.l - .10], [B.r - .075, B.l], [0, B.l]], 36); this.bolts = inst(mg([rx(bar.clone())]), 'bar', N);
    const eye = (x, y = 0) => put(Z(.105, .07, 24), x, y, 0); this.arm = .44; this.flips = inst(mg([put(box(this.arm, .15, .06, .012), this.arm / 2, 0, 0), eye(0), eye(this.arm)]), 'iron', N); this.pins = inst(mg([put(Z(.055, .13, 16), 0, 0, .02), put(Z(.055, .13, 16), this.arm, 0, .02)]), 'bronze', N);
    this.spares = inst(mg([rx(bar)]), 'spare', 2); this.tips = inst(mg([put(rx(lathe([[0, 0], [B.r + .004, 0], [B.r + .004, .06], [B.r - .073, .162], [0, .162]], 36)), B.l - .16, 0, 0)]), 'bar', 2); this.lit = Array(N + 2).fill(0); this.hue = new THREE.Color();
    // 弯了的那片：从中间折开的两截，敲一下直一点
    this.bent = grp(mesh(mg([put(box(.25, .15, .06, .012), .115, 0, 0), eye(0)]), M.steel.clone()), grp(mesh(mg([put(box(.25, .15, .06, .012), .105, 0, 0), eye(.22)]), M.steel.clone()))); this.bent.children[1].position.x = .22; root.add(this.bent); this.o = new THREE.Object3D();
    const R = L.ring, rg = disc(R.out), P = gearPts(R.r, R.n, .040); rg.holes.push(new THREE.Path(P)); for (let i = 0; i < 12; i++) hole(rg, cos((i + .5) / 12 * TAU) * 1.655, sin((i + .5) / 12 * TAU) * 1.655, .040);
    this.ring = grp(mesh(put(ext(rg, R.h, .012, 90), 0, 0, -R.h / 2), M.brass), mesh(mg([put(box(.17, .30, .20, .025), 0, R.out - .04, .13), put(Z(.055, .30, 20), 0, R.out + .04, .16)]), M.red)); this.ring.position.z = R.z; root.add(this.ring);
    const G = L.gears, place = (o, g, z) => { o.position.set(g.x, g.y, z); root.add(o); return o; };
    this.big = place(grp(mesh(gear(G.big.r, G.big.n, .030, .08, .06, 5), M.brass), mesh(put(gear(G.pin.r, G.pin.n, .036, .20, .05), 0, 0, -.19), M.steel), mesh(Z(.055, .5, 18), M.bright)), G.big, .0); this.mid = place(grp(mesh(gear(G.mid.r, G.mid.n, .030, .09, .05), M.steel), mesh(Z(.05, .24, 16), M.bright)), G.mid, .0);
    this.arb = place(grp(mesh(gear(G.arb.r, G.arb.n, .030, .12, .03), M.steel), mesh(Z(.075, .16, 20, .10), M.brass), mesh(at(box(.095, .095, .20, .008), 0, 0, .24), M.shine)), G.arb, .0);
    // 三只定时钟：盘、针、摆轮
    this.clocks = L.clocks.map(([x, y]) => { const r = L.clockR, h = mesh(mg([put(box(.026, r * .62, .012, .004), 0, r * .26, .108), put(Z(.028, .03, 14), 0, 0, .11)]), M.ink), bal = grp(mesh(mg([put(new THREE.TorusGeometry(.085, .013, 8, 28), 0, 0, 0), box(.16, .018, .012, .004)]), M.wire)); bal.position.set(0, -r * .44, .112);
      const face = mesh(mg([Z(r * .86, .02, 40, .085)]), M.dial.clone()), marks = mesh(mg(Array.from({ length: 4 }, (_, i) => { const a = i / 4 * TAU; return put(spin(box(.075, .024, .008, .002), a), cos(a) * r * .72, sin(a) * r * .72, .100); })), M.ink), g = grp(mesh(at(lathe([[r * .84, 0], [r, 0], [r, .13], [r * .93, .165], [r * .84, .13]], 48), 0, 0, 0, TAU / 4), M.brass), face, marks, h, bal, mesh(mg([put(Z(.05, .10, 6), 0, r * .52, .13)]), M.shine)); g.position.set(x, y, .06); root.add(g); return { g, h, bal, face, a: x * 2, t: 0 }; });
    // 玻璃片：黄铜框夹着，两根细线从框上拽住两根备用栓
    const [px, py, pz] = L.Pane, pw = .80, ph = .66, fr = [put(box(pw + .10, .07, .09, .015), 0, ph / 2, 0), put(box(pw + .10, .07, .09, .015), 0, -ph / 2, 0), put(box(.07, ph, .09, .015), pw / 2, 0, 0), put(box(.07, ph, .09, .015), -pw / 2, 0, 0)];
    this.glass = mesh(box(pw - .04, ph - .04, .035, .004), new THREE.MeshPhysicalMaterial({ color: 0xbfe6dc, metalness: 0, roughness: .05, transparent: true, opacity: .30, depthWrite: false, envMapIntensity: 2.4, emissive: 0x0b2a24 }), false); this.pane = grp(this.glass, mesh(mg(fr), M.brass)); this.pane.position.set(px, py, pz); root.add(this.pane); this.lines = new THREE.Group(); this.pane.add(this.lines);
    this.tooth = grp(mesh(mg([put(box(.40, .11, .10, .02), .06, 0, 0), put(Z(.10, .18, 22), -.12, 0, 0), put(spin(box(.13, .13, .10, .015), TAU / 8), .27, 0, 0)]), M.steel.clone())); this.tooth.position.set(px, py, -.14); root.add(this.tooth);
    const wire = (a, m) => tube([[px + (m > 0 ? .44 : -.44), py - .20, .02], ...(m > 0 ? [[px + .72, py - .02, .0]] : [[0, -1.36, .02], [-.62, -1.42, .02], [-1.45, -1.05, .10], [-1.72, -.62, .08]]), polar(a, 1.92, .0)], .013, 40, 6); this.wires = own('wire', wire(L.spare[0], 1), wire(L.spare[1], -1));
    // 棘爪和它的弹簧
    { const [x, y] = L.Pawl; this.pawl = grp(mesh(mg([put(spin(box(.34, .085, .09, .02), -.5), .10, -.05, 0), put(Z(.062, .16, 18), -.03, .02, 0)]), M.steel.clone())); this.pawl.position.set(x, y, L.Pawl[2] - .06); root.add(this.pawl); this.spring = mesh(at(coil(.045, .30, 7, .013), 0, 0, 0, -TAU / 4), M.shine); this.hook = V(x - .02, y + .02, .04); this.spring.position.copy(this.hook); root.add(this.spring); }
    // 齿环的油杯、门的缓冲缸：都有一截看得见油位的玻璃管
    const level = (x, y, z, r, h, to) => { const o = mesh(cyl(r, h, 20), std(0xd98a1e, 0, .35, { emissive: 0x301600 }), false); o.geometry.translate(0, h / 2, 0); o.position.set(x, y, z); to.add(o); return o; }; this.oil = level(L.Oil[0], L.Oil[1] - .10, L.Oil[2] + .02, .078, .22, root); this.damp = level(L.Damper[0], L.Damper[1] - .19, L.Damper[2] - .02, .085, .38, base);
    for (const [g, to] of [[put(cyl(.095, .24, 24), L.Oil[0], L.Oil[1] + .01, L.Oil[2] + .02), root], [put(cyl(.105, .40, 24), L.Damper[0], L.Damper[1], L.Damper[2] - .02), base]]) to.add(mesh(g, M.glass, false));
    // 风扇、堵住风口的一沓钞票
    { const [x, y, z] = L.Fan; const bl = Array.from({ length: 5 }, (_, i) => { const g = box(.36, .19, .02, .008); g.rotateX(.55); return spin(put(g, .23, 0, 0), i / 5 * TAU); }); this.fan = grp(mesh(mg(bl), M.blade), mesh(mg([Z(.10, .13, 24, .02), Z(.052, .10, 6, .12)]), M.brass.clone())); this.fan.position.set(x, y, z + .02); base.add(this.fan); }
    this.cash = grp(mesh(mg([[-.02, -.05, .1], [.05, .03, -.15], [-.05, .09, .32]].map(([a, b, r], i) => put(spin(box(.40, .20, .05, .01), r), a, b, i * .055))), M.money.clone()), mesh(mg([[-.02, -.05, .1], [.05, .03, -.15], [-.05, .09, .32]].map(([a, b, r], i) => put(spin(box(.07, .206, .054, .004), r), a, b, i * .055 + .001))), M.band)); this.cash.position.set(...L.Vent); base.add(this.cash);
    this.split = new THREE.Group(); base.add(this.split); // 气管上的裂口
    const mark = new THREE.TextureLoader().load('assets/crew/ring-e.svg');
    mark.colorSpace = THREE.SRGBColorSpace;
    this.copper = grp(
      mesh(new THREE.TorusGeometry(.146, .028, 8, 48), std(0xcb8140, .65, .29, { emissive: 0x632700 }), false),
      mesh(put(new THREE.PlaneGeometry(.373, .373), 0, 0, .03), new THREE.MeshBasicMaterial({ map: mark, transparent: true, toneMapped: false }), false)
    );
    root.add(this.copper); this.copper.visible = false;
    this.boss = own(std(0xc49551, .85, .33), put(Z(.13, .06, 28), 0, -.10, .046));
    this.reset();
  }
  // 门框、墙、墙的切面
  walls(add, W, J, all) {
    const s = new THREE.Shape([[-34, -12], [W.cut, -12], [W.cut, 9], [-34, 9]].map(p => new THREE.Vector2(...p))); hole(s, 0, 0, J.out - .02); add('plate', put(ext(s, W.t, 0, 72), 0, 0, -W.t));
    const f = disc(J.out); f.holes.push(new THREE.Path(loop(J.in, J.sock, all, L.bolt.r + .028))); add('jamb', put(ext(f, .62, .012, 90), 0, 0, -.42)); const g = disc(J.out); hole(g, 0, 0, J.in); add('deep', put(ext(g, W.t - .5, 0, 72), 0, 0, -W.t + .02));
    add('dark', ...all.map(a => spin(put(box(.06, L.bolt.r * 2 + .10, .40, .01), J.sock + .02, 0, -.10), a)), put(ext(hole(disc(J.out + .02), 0, 0, J.in + .01), .02, 0, 72), 0, 0, -.44));
    add('cut', put(ext(hole(disc(J.out + .045), 0, 0, J.out), .05, .006, 90), 0, 0, .0));
    // 外墙一整片，只留一条板缝和一排稀的铆钉，颜色和墙差不多
    add('seam', put(box(.04, 14, .02, .004), -4.6, 0, .005), ...Array.from({ length: 7 }, (_, i) => put(new THREE.SphereGeometry(.045, 10, 6), -4.86, -3.3 + i * 1.1, .0)));
    // 墙的切面：斜着切一刀，才看得见有多厚。两层钢板夹着素混凝土，露出三根钢筋断头；前面一条黄边
    const T = Math.hypot(W.t, W.slant), th = -Math.atan2(W.slant, W.t), on = g => (g.rotateY(th), put(g, W.cut, 0, 0));
    add('concrete', on(put(box(.04, 18, T - .3, .002), 0, 0, -T / 2))); add('jamb', on(put(box(.07, 18, .17, .004), 0, 0, -.12)), on(put(box(.07, 18, .17, .004), 0, 0, -T + .12))); add('cut', on(put(box(.09, 18, .05, .01), 0, 0, .0)));
    for (const [y, u] of [[2.15, .34], [.62, .68], [-1.55, .40]]) add('rust', on(at(cyl(.085, .20, 18), .06, y, -T * u, 0, 0, TAU / 4))); // 钢筋断头
  }
  // 门板：背板、筋、螺栓孔、门边一圈的切面
  door(add, D, all, add0) {
    const b = disc(D.rim + .06); add('deep', put(ext(b, .10, 0, 90), 0, 0, D.back - .10)); const A = [...all].sort((a, b) => a - b), hw = L.bolt.r + .035;
    A.forEach((a, i) => { const e = A[(i + 1) % A.length] + (i === A.length - 1 ? TAU : 0), d = Math.asin(hw / D.rim), Q = arc(arc([], D.rim + .055, a + d, e - d), D.rim, e - d, a + d), P = arc(arc([], D.r, a + d, e - d), D.rim, e - d, a + d); add('face', put(ext(new THREE.Shape(P), D.z - D.back - .05, .006, 8), 0, 0, D.back)); add('cut', put(ext(new THREE.Shape(Q), .03, .005, 8), 0, 0, D.z - .045)); });
    for (let i = 0; i < 14; i++) { const a = (i + .0) / 14 * TAU; add('rib', spin(put(box(.62, .10, .22, .02), 2.13, 0, D.back + .10), a)); } add('rib', put(ext(hole(disc(1.92), 0, 0, 1.80), .16, .01, 72), 0, 0, D.back), put(ext(hole(disc(1.40), 0, 0, 1.28), .10, .01, 72), 0, 0, D.back)); for (let i = 0; i < 6; i++) add('rib', spin(put(box(1.2, .10, .10, .02), .68, 0, D.back + .05), i / 6 * TAU + .26));
    // 栓的导座；托着齿环的四只滚轮；油杯和油管；钟架；齿轮夹板；玻璃片的底座
    const R = L.bolt.r, z0 = L.bolt.z, strap = () => { const s = new THREE.Shape(); s.absarc(0, 0, R + .055, 0, Math.PI, false); s.lineTo(-R - .055, -.16); s.lineTo(-R - .012, -.16); s.lineTo(-R - .012, 0); s.absarc(0, 0, R + .012, Math.PI, 0, true); s.lineTo(R + .012, -.16); s.lineTo(R + .055, -.16); const g = put(ext(s, .15, .008, 20), 0, 0, -.075); g.rotateX(TAU / 4); g.rotateZ(TAU / 4); return put(g, 2.52, 0, z0); }; // 拱朝玩家，套在栓上
    for (const a of all) add('bronze', spin(strap(), a)); for (const a of [.62, 2.42, 3.86, 5.52]) add('iron', put(Z(.10, .22, 24), cos(a) * 1.33, sin(a) * 1.33, L.ring.z), put(Z(.045, .34, 12), cos(a) * 1.33, sin(a) * 1.33, L.ring.z));
    const [ox, oy, oz] = L.Oil; add('alu', put(Z(.46, .20, 48), 0, -.10, -.42)); add('bronze', put(Z(.36, .16, 48), 0, -.10, -.26)); add('brass', put(cyl(.12, .05, 24), ox, oy - .13, oz + .02), put(cyl(.11, .06, 24), ox, oy + .15, oz + .02), put(box(.13, .30, .10, .02), ox, oy, oz - .13)); add('iron', put(Z(.15, .30, 32), 0, -.10, -.14)); add('wire', tube([[ox - .02, oy - .16, oz], [ox - .10, oy - .34, .10], [1.70, .02, .0], [1.60, -.02, -.12]], .022, 24, 8));
    add('alu', put(ext(((s) => { const P = [[-1.10, .62], [1.10, .62], [1.10, .98], [-1.10, .98]].map(p => new THREE.Vector2(...p)); return new THREE.Shape(P); })(), .05, .03, 4), 0, 0, -.02)); for (const [x, y] of L.clocks) add('bronze', put(Z(L.clockR + .03, .06, 48), x, y, .03));
    const g = L.gears; add('alu', put(spin(box(.92, .13, .05, .03), TAU / 4), g.big.x, g.big.y - .40, .115), put(box(.50, .13, .05, .03), g.mid.x + .17, g.mid.y, .115)); add('shine', put(Z(.045, .05, 6), g.big.x, g.big.y + .0, .15), put(Z(.04, .05, 6), g.mid.x, g.mid.y, .15));
    const [px, py] = L.Pane; add('dark', put(box(1.02, .88, .10, .03), px, py, -.32)); add('iron', put(box(.05, .74, .12, .01), px - .49, py, .0), put(box(.05, .74, .12, .01), px + .49, py, .0));
    // 缓冲缸：一头在门框上，一头在墙上
    const [dx, dy, dz] = L.Damper; add0('alu', put(box(.30, .70, .12, .03), dx, dy, dz - .30)); add0('cap', put(cyl(.13, .10, 28), dx, dy + .24, dz - .02), put(cyl(.13, .10, 28), dx, dy - .24, dz - .02)); add0('iron', put(cyl(.05, .46, 16), dx, dy + .50, dz - .02), put(cyl(.05, .46, 16), dx, dy - .50, dz - .02), put(box(.26, .16, .34, .02), dx, dy + .78, dz - .16), put(box(.26, .16, .34, .02), dx, dy - .78, dz - .16));
  }
  // 金库里面：保险箱格子、灯、等着的人，右上角是排风
  room(add, W) {
    const zb = L.room.back, xr = L.room.right, x0 = -4.4, w = xr - x0, bx = (...a) => new THREE.BoxGeometry(...a); const dz = -W.t - zb, wr = xr - W.cut; add('floor', put(box(w, .2, dz, .01), x0 + w / 2, W.floor - .1, zb + dz / 2), put(box(wr, .2, 6.4, .01), W.cut + wr / 2, W.floor - .1, 0)); add('drawer', put(box(.2, 14, 9, .01), xr + .1, 2, zb + 4.5)); 
    const cw = .93, ch = .62, top = W.top + 3, hh = top - W.floor; add('drawer', put(bx(w, hh, .06), x0 + w / 2, W.floor + hh / 2, zb + .03)); for (let x = x0 + .5; x < xr; x += cw) add('line', put(bx(.03, hh, .01), x, W.floor + hh / 2, zb + .062)); for (let y = W.floor + .5; y < top; y += ch) add('line', put(bx(w, .03, .01), x0 + w / 2, y, zb + .062)); // 一墙保险箱合成一片，只剩淡淡的格线
    // 等着的人：坐在木箱上
    const [sx, sy, sz] = L.seat; add('crate', put(box(.92, .62, .7, .02), sx, W.floor + .31, sz)); this.man = new THREE.Group(); this.man.position.set(sx, W.floor + .62, sz); const m = this.man, J = (k, ...g) => { const o = mesh(mg(g), this.M[k]); m.add(o); return o; };
    // 往前倾着坐，胳膊肘撑在膝盖上，两手握在一起，抬头看着门
    const limb = (a, b, r, r2 = r) => { const p = V(...a), q = V(...b), d = q.clone().sub(p), l = d.length(), g = lathe([[0, -r], [r * .7, -r * .7], [r, 0], [r2, l], [r2 * .7, l + r2 * .7], [0, l + r2]], 16); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate(...a), g; };
    const body = lathe([[0, -.10], [.20, -.08], [.235, .08], [.22, .26], [.255, .46], [.27, .58], [.20, .69], [.09, .74], [0, .75]], 24); body.scale(1, 1, .66); at(body, 0, .08, -.02, .42); J('vest', body); J('pants', limb([-.12, .03, .02], [-.20, .06, .56], .125, .095), limb([.12, .03, .02], [.20, .06, .56], .125, .095), limb([-.20, .05, .57], [-.21, -.50, .52], .09, .062), limb([.20, .05, .57], [.23, -.50, .60], .09, .062));
    J('ink', put(box(.13, .09, .30, .04), -.21, -.575, .60), put(box(.13, .09, .30, .04), .23, -.575, .68)); J('shirt', limb([-.25, .66, .26], [-.27, .27, .50], .078, .062), limb([.25, .66, .26], [.27, .27, .50], .078, .062), limb([-.27, .27, .50], [-.09, .30, .74], .06, .046), limb([.27, .27, .50], [.09, .30, .74], .06, .046), at(cyl(.088, .07, 18, .075), 0, .79, .29, .42)); J('skin', put(new THREE.SphereGeometry(.062, 12, 10), -.035, .31, .79), put(new THREE.SphereGeometry(.062, 12, 10), .045, .325, .79));
    const skull = new THREE.SphereGeometry(.15, 28, 20); skull.scale(.90, 1.14, 1.02); const crown = new THREE.SphereGeometry(.163, 28, 18, 0, TAU, 0, TAU * .27); crown.scale(.93, 1.10, 1.04); at(crown, 0, .02, -.012, -.62); const fringe = new THREE.SphereGeometry(.07, 14, 10); fringe.scale(1.5, .55, .8); // 头发盖住头顶和后脑勺，额头露出来
    const h = this.head = grp(mesh(mg([put(skull, 0, .15, 0), put(cyl(.062, .16, 14), 0, -.02, -.02), put(new THREE.SphereGeometry(.03, 8, 6), -.137, .13, -.005), put(new THREE.SphereGeometry(.03, 8, 6), .137, .13, -.005), put(new THREE.SphereGeometry(.024, 8, 6), 0, .125, .155)]), this.M.skin), mesh(mg([put(crown, 0, .15, 0), at(fringe, .035, .285, .095, .5, 0, -.25)]), this.M.hair)); h.position.set(0, .84, .34); m.add(h); this.root.add(m); m.rotation.y = -.25; m.scale.setScalar(1.3);
    const [ex, ey, ez] = L.lamp; add('dark', put(cyl(.018, 3, 8), ex, ey + 1.7, ez)); add('shade', put(cyl(.48, .26, 32, .12), ex, ey + .16, ez)); add('lamp', put(new THREE.SphereGeometry(.14, 20, 14), ex, ey, ez));
    // 排风扇的方壳、风口、送气的铜管
    const [fx, fy, fz] = L.Fan, [vx, vy, vz] = L.Vent, s = new THREE.Shape([[-.62, -.62], [.62, -.62], [.62, .62], [-.62, .62]].map(p => new THREE.Vector2(...p))); hole(s, 0, 0, .50); add('enamel', put(ext(s, .34, .02, 40), fx, fy, fz - .24)); add('dark', put(Z(.50, .02, 40), fx, fy, fz - .24)); add('iron', put(new THREE.TorusGeometry(.52, .03, 10, 60), fx, fy, fz + .13));
    add('enamel', put(box(1.0, .74, .44, .03), vx + .10, vy, vz - .28), put(box(1.0, .40, .34, .02), (fx + vx) / 2, fy, fz - .16), put(box(.42, 2.6, .34, .02), fx, fy + 1.9, fz - .16)); add('dark', ...[-1, 0, 1].map(i => put(box(.78, .07, .05, .01), vx + .10, vy + i * .18, vz - .03)));
    const [lx, ly, lz] = L.Leak; add('pipe', tube([[fx - .40, fy - .5, fz - .1], [lx + .02, fy - .72, lz], [lx, ly + .5, lz], [lx, ly, lz], [lx, ly - .7, lz], [lx, W.floor + .3, lz], [lx + .3, W.floor + .1, lz - .4]], .085, 60, 16)); add('bronze', put(cyl(.12, .10, 20), lx, ly + .62, lz), put(cyl(.12, .10, 20), lx, ly - .62, lz)); for (const y of [ly + .8, ly - .85]) add('iron', put(box(.5, .07, .16, .02), lx - .24, y, lz));
    // 灯只照着等的人和他周围一小圈；warm 平时不亮，门打开时才把整个金库照暖
    const lt = this.light = new THREE.SpotLight(0xffbf7a, 48, 9, .60, .8, 1.6); lt.position.set(ex, ey - .05, ez + .5); lt.target.position.set(sx, W.floor + .9, sz); this.root.add(lt, lt.target); const warm = this.warm = new THREE.PointLight(0xffb469, 0, 14, 1.7); warm.position.set(1.5, .6, -2.6); this.root.add(warm);
  }

  // ---- 状态 ----
  reset() { this.pane.visible = true; this.tooth.rotation.z = 0; this.pane.position.set(...L.Pane); this.wires.visible = true; this.cash.visible = false; this.bend = -1; this.bendK = 0; this.spring.position.copy(this.hook); this.spring.rotation.set(0, 0, 0); this.oilV = this.dampV = 1; for (const o of this.hot || []) o.material.emissive.setRGB(0, 0, 0); this.hot = []; this.clear(this.lines); this.clear(this.split); this.pop = 0; this.lit.fill(0)[0] = 1; }
  clear(g) { for (const c of [...g.children]) { g.remove(c); c.geometry.dispose(); } }
  frame(G) { // 每帧：把局面画出来
    { const a = -1.15 * sm(0, 1, G.state === 'win' ? G.door : 0), px = -3.0; this.leaf.rotation.y = a; this.leaf.position.set(px - px * cos(a), 0, px * sin(a)); this.leaf.updateMatrixWorld(); }
    const s = G.sim, o = this.o, B = L.bolt, q = clamp(s.q), jig = a => q > .35 ? (q - .35) * a * sin(G.now * 71 + a * 900) : 0; // 门震起来，栓在孔里抖
    const seat = (m, i, a, r, z, dz = 0) => { o.position.set(cos(a) * r, sin(a) * r, z); o.rotation.set(0, 0, a + dz); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    const pr = 1.90, pa = .20, arm = (a, r, out) => { const x = cos(a - pa) * pr, y = sin(a - pa) * pr; return [x, y, Math.atan2(sin(a) * r - y, cos(a) * r - x)]; }, lay = (m, i, [x, y, w], k = 1) => { o.position.set(x, y, -.105); o.rotation.set(0, 0, w); o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    this.bent.visible = this.bend >= 0; L.ang.forEach((a, k) => { const u = G.inn(k), r = B.in - B.go * u + jig(.012 + k * .0007); seat(this.bolts, k, a, r, B.z); const p = arm(a, r + .06), bad = k === this.bend; lay(this.flips, k, p, bad ? 0 : 1); lay(this.pins, k, p, bad ? 0 : 1); if (bad) { const b = this.bendK * .95; this.bent.position.set(p[0], p[1], -.02 + .10 * this.bendK); this.bent.rotation.z = p[2] - b * .55; this.bent.children[1].rotation.z = b; } });
    L.spare.forEach((a, k) => { const u = 1 - G.spareOut(k), r = B.in - B.go * u + jig(.02); seat(this.spares, k, a, r, B.z); seat(this.tips, k, a, r, B.z); }); for (const m of [this.bolts, this.flips, this.pins, this.spares, this.tips]) m.instanceMatrix.needsUpdate = true;
    // 谁亮谁暗：正在退的那根最亮，弹出来的备用栓次之，其余压暗
    { const now = G.state === 'win' ? -1 : Math.floor(s.out + .06), d = Math.min(1, G.dtm * 7), H = this.hue; for (let k = 0; k < N + 2; k++) { const l = this.lit[k] += ((k === now ? 1 : 0) - this.lit[k]) * d; if (k < N) this.bolts.setColorAt(k, H.setRGB(lerp(.19, 1.12, l), lerp(.205, 1.09, l), lerp(.20, 1.0, l))); else { const i = k - N, v = Math.max(l, G.spareOut(i) * .4); this.spares.setColorAt(i, H.setRGB(lerp(.105, .8, v), lerp(.016, .035, v), lerp(.012, .015, v))); this.tips.setColorAt(i, H.setScalar(lerp(.22, 1.2, v))); } } for (const m of [this.bolts, this.spares, this.tips]) m.instanceColor.needsUpdate = true; }
    const t = G.dog(), th = t; this.ring.rotation.z = th; this.big.rotation.z = th * 8 + .09; this.mid.rotation.z = -th * 8 * 32 / 12; this.arb.rotation.z = th * 32;
    this.clocks.forEach((c, k) => {
      if (G.ticks(k)) {
        c.t += G.dtm;
        c.a += G.dtm * (G.see ? k === G.oddIndex ? 2.6 : -2.6 : -.35);
      }
      c.h.rotation.z = c.a;
      c.bal.rotation.z = sin(c.t * TAU * 1.1) * 1.9;
      if (G.see) c.face.material.emissive.setRGB(.30, .245, .15);
      else if (this.wasSeeing) c.face.material.emissive.set(0);
    });
    this.wasSeeing = G.see;
    this.copper.visible = G.state === 'play' && G.spied && !G.hasRing;
    if (this.copper.visible && !G.hasRing && G.cur?.constructor.name !== 'Copper') this.copper.position.set(...L.clocks[G.oddIndex], .36);
    this.fan.rotation.z -= s.spin * G.dtm * 26; const wob = s.spin * (G.has('Fan') ? .035 : 0); this.fan.position.set(L.Fan[0] + sin(G.now * 47) * wob, L.Fan[1] + cos(G.now * 41) * wob, L.Fan[2] + .02);
    this.oil.scale.y = Math.max(.03, this.oilV); this.damp.scale.y = Math.max(.03, this.dampV); this.wires.visible = G.wired(); const k = clamp(s.air / 60); this.light.intensity = 48 * (.45 + .55 * k) * Math.min(1, G.glow); this.warm.intensity = G.state === 'win' ? 46 * G.door : 0; this.head.rotation.set(-.10 + .04 * sin(G.now * .9), .25 * sin(G.now * .23), 0); this.man.scale.y = 1.3 + .013 * sin(G.now * (1.5 + (1 - k)));
  }
}
