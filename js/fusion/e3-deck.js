import { THREE, V, TAU, clamp, lerp, damp, at, cyl, mg, box, tube, grp } from '../kit.js';
import { Fault, Weld, WELD, CHILL, qt } from '../chain.js';
import { Xray, shell, inner, plate } from '../xray.js';
import { GR, IW, XR } from '../gear.js';
import { chip } from './body.js';
import { axes, deg, polar } from './layout.js';
import { Rail } from './rail.js';
import { BlackCable, CUTA } from './raven.js';
import { Ep, A } from './ep.js';
import { U } from './glsl.js';
import { G } from './game.js';
const LR = 4.42, LY = .68, HALF = .062;                                  // 环上那圈接线：半径、高度；断口留多宽（弧度）
export const A0 = deg(157.5), B0 = deg(-22.5), C0 = deg(67.5), TRAY = deg(19); // 左后、右前两处看得见的断口；正后偏右一段在盖子里
const glowM = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) });
const near = (a, w, h, y) => ({ at: polar(a, 4.18, y), w, h, n: V(-Math.cos(a) * .72, .72, Math.sin(a) * .72) });

// ---- 看得见的断头：夹回来，焊牢 ----
export class Cut extends Weld {
  constructor(E, side, a, label) {
    const x = axes(a), m = side > 0 ? 1 : -1; super({ E, side, label, x3: x, size: .16, w: 1.4, fix: 7, steps: [{ k: GR, m: 'fit', h: '把断头拖回接口', t: [3, 6, 11] }, { ...WELD, v: 26, h: '沿铜缝焊牢' }, { ...CHILL, h:'来回喷，冷却焊缝' }] }, [-.21, -.13, -.04, .05, .13, .21].map((k, i) => x.at(LR - .115, LY + (i % 2 ? .035 : -.02), k)), 1, .016);
    this.pos = x.at(LR, LY); this.off = x.t.clone().multiplyScalar(-.46 * m).add(V(0, .20, 0)).addScaledVector(x.n, .26); this.end = E.ends[side > 0 ? 0 : 1]; this.put(null);
  }
  hole() { return this.st ? super.hole() : this.pos.clone(); } a() { return this.st ? super.a() : this.jaw ? this.jaw.clone() : this.pos.clone().add(this.off); }
  put(p) { if (this.st) return; const q = p || this.pos.clone().add(this.off); this.end.position.copy(q); this.end.rotation.z = p ? 0 : .34; } up() { super.up(); if (!this.st) { this.jaw = null; this.put(null); } }
  look() { return near(this.x3.a, 1.05, .70, .66); }
  left(i) { super.left(i); if (i === 0) { this.end.position.copy(this.pos); this.end.rotation.z = 0; this.split(); A.clang(.9); G.fx.spark(this.pos, 20, 3, [2, 4, 7]); } } gone() { super.gone(); A.seat(); }
}
// ---- 盖子里的：外面看不出来，探针找到松掉的那颗，再卸下盖板 ----
export class Inside extends Fault {
  constructor(E, k) {
    const x = axes(C0 + k * TRAY * .8); super({ E, blind: 1, label: '盖板下断了', x3: x, pos: x.at(LR, LY), size: .15, w: 1.8, fix: 8, steps: [{ k: XR, m: 'scan', h: '' }, { k: IW, m: 'turn', n: 1.7, dir:-1, h: '逆时针转，松开压盖' }] });
    this.x = new Xray(this, { kind: 'joint', pos: this.pos, half: .30, keep: .30, near: .5, pts: Array.from({ length: 9 }, (_, i) => polar(C0 + TRAY * (1 - i / 4), LR, LY)), hint: '蓝光进了盖子没出来，用探针找。', hint2: '找歪着冒火花的那一颗。', beat: v => { A.tn(90 + 60 * v, .10, .08 + .5 * v, 'sawtooth', 50, 0, 0, 1); A.nz(.04, 1200, 2, .1 + .3 * v); } });
  }
  part() { return this.E.loose; } look() { return near(this.x3.a, .95, .62, .66); } hint() { return this.blind ? [XR, '沿着盖子滑，亮了停住'] : super.hint(); }
  gone() { this.x.shut = 1; A.clang(.9); }
  upd(dt) { if (this.x.upd(dt)) { this.blind = 0; this.next(qt(this.x.tw, [6, 11, 18])); G.aim(this); } if (this.done) { if (this.x.o <= 0) this.dead = true; return; } super.upd(dt); }
}

// 环上的两段铜排、检修槽、飞轮和窗外的实景。检修灯和供电线都跟随对应开关。
export class WinterDeck extends Ep {
  // ---- 模型 ----
  build() {
    const K_ = G.body.K, add = (g, m, o = this.root) => { const q = new THREE.Mesh(g, m); m.userData.keep = Object.values(K_).includes(m); q.frustumCulled = false; o.add(q); return q; }, set = (a, r = LR, y = LY) => { const x = axes(a); return new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(r, y)); }, put = (g, a, m, r, y) => add(g.applyMatrix4(set(a, r, y)), m);
    // 一圈接线，分左右两半，都从正后方往前走。uv.x 是走了几成；断口那里留空
    this.wires = [1, -1].map((s, i) => { const P = []; for (let k = 0; k <= 60; k++) P.push(polar(Math.PI / 2 + s * k / 60 * Math.PI, LR, LY)); const u = { ...U, uR: { value: 0 }, uB: { value: new THREE.Vector2(Math.abs((i ? B0 : A0) - Math.PI / 2) / Math.PI, HALF / Math.PI * 1.5) }, uB0: { value: 1 } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying float u;varying vec3 vN,vE,w;void main(){u=uv.x;w=position;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-v.xyz);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float u;varying vec3 vN,vE,w;uniform float uR,uB0,uT,uCity,uP;uniform vec2 uB;void main(){if(uB0>.5&&abs(u-uB.x)<uB.y)discard;float r=abs(dot(normalize(vN),normalize(vE))),on=smoothstep(uR+.006,uR-.012,u)*step(.004,uR),f=fract(u*15.-uT*2.2),h=pow(f,4.);vec3 c=vec3(.16,.075,.035)*(.25+.75*r)*(.55+.6*uCity)+vec3(.40,.30,.22)*pow(r,9.)*.55;c+=on*(vec3(.16,.62,1.5)*(.5+.6*r)+vec3(1.1,2.2,3.0)*h*r);c+=on*vec3(2.4,3.2,3.8)*smoothstep(.022,.0,uR-u);gl_FragColor=vec4(c,1.);}' }); m.uniforms.uB = u.uB; const q = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 200, .072, 10), m); return q; });
    const gl = this.halos = [1, -1].map((s, i) => { const P = []; for (let k = 0; k <= 60; k++) P.push(polar(Math.PI / 2 + s * k / 60 * Math.PI, LR, LY)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uR: this.wires[i].material.uniforms.uR }, vertexShader: 'varying float u;varying vec3 vN,vE;void main(){u=uv.x;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-v.xyz);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float u;varying vec3 vN,vE;uniform float uR;void main(){float r=abs(dot(normalize(vN),normalize(vE))),on=smoothstep(uR+.006,uR-.012,u)*step(.004,uR);gl_FragColor=vec4(vec3(.10,.42,1.05)*pow(r,2.6)*on*(.55+1.6*smoothstep(.05,0.,uR-u)),1.);}' }); const q = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 200, .22, 10), m); q.renderOrder = 5; return q; }); void gl;
    // 托架：一格一只
    for (let i = 0; i < 32; i++) { const a = (i + .5) / 32 * TAU; if (Math.abs(a - A0) < .1 || Math.abs(a - (B0 + TAU)) < .1 || Math.abs(a - C0) < TRAY * 1.1) continue; put(mg([chip(.05, .16, .20, .008).translate(0, -.06, 0), at(cyl(.092, .045, 14), 0, 0, 0, 0, 0, TAU / 4)]), a, K_.iron); }
    // 两处断口：一边固定的铜接头，一边带着短线的活头
    this.ends = [[1, A0], [-1, B0]].map(([s, a]) => { const m = s > 0 ? 1 : -1, W = HALF * LR; put(mg([at(cyl(.105, .16, 18), W * 1.35 * m, 0, 0, 0, 0, TAU / 4)]), a, K_.copper); put(mg([chip(.70, .05, .30, .01).translate(0, -.17, 0), chip(.05, .14, .22, .008).translate(-.26, -.1, 0), chip(.05, .14, .22, .008).translate(.26, -.1, 0)]), a, K_.iron); const g = new THREE.Group(); g.applyMatrix4(set(a)); g.scale.setScalar(1); add(mg([at(cyl(.112, .40, 20), 0, 0, 0, 0, 0, TAU / 4)]), K_.copper, g); add(mg([-.13, .13].map(x => at(cyl(.124, .05, 20), x, 0, 0, 0, 0, TAU / 4))), K_.bright, g); add(at(cyl(.074, .20, 12), -m * .28, 0, 0, 0, 0, TAU / 4), K_.black, g); this.root.add(g); g.userData.home = g.position.clone(); return g; });
    // 盖子和里面一排接头
    const cover = K_.steel.clone(); cover.onBeforeCompile = K_.steel.onBeforeCompile; cover.customProgramCacheKey = K_.steel.customProgramCacheKey; shell(cover); const trim = K_.iron.clone(); trim.onBeforeCompile = K_.iron.onBeforeCompile; trim.customProgramCacheKey = K_.iron.customProgramCacheKey; shell(trim); const C = [], D = [], n = 9; for (let i = 0; i < n; i++) { const a = C0 + (i - (n - 1) / 2) / (n / 2) * TRAY, w = TRAY * 2 / n * LR * 1.02; C.push(chip(w, .30, .34, .02).applyMatrix4(set(a, LR, LY - .01))); if (i % 2 === 0) D.push(chip(.05, .34, .38, .008).applyMatrix4(set(a, LR, LY - .01)), at(cyl(.024, .03, 6), 0, .16, .08).applyMatrix4(set(a, LR, LY)), at(cyl(.024, .03, 6), 0, .16, -.08).applyMatrix4(set(a, LR, LY))); } add(mg(C), cover); add(mg(D), trim);
    this.inn = new THREE.Group(); this.root.add(this.inn); const std = (c, m = .7, r = .4) => inner(new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), [.30, .30, .28]), cu = std(0xc87a45), st = std(0xb8c2c8), bk = std(0x20262b, .2, .7); { const P = []; for (let k = 0; k <= 16; k++) P.push(polar(C0 + TRAY * 1.05 * (1 - k / 8), LR, LY - .02)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 60, .045, 8), bk, this.inn); }
    this.good = []; const J = () => mg([chip(.17, .10, .10, .012), at(cyl(.030, .06, 6), 0, .075, .0)]); this.J = J; this.cu = cu; this.st = st; const pl = plate(3.6, 1.5); pl.applyMatrix4(set(C0, LR + .18, LY)); this.inn.add(pl);
    // 水塔：泵站那片的记号，高得过前面的线圈
    { const o = V(-20, -13, -45), leg = []; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; leg.push(at(cyl(.11, 10.5, 6), o.x + Math.cos(a) * 1.0, o.y + 5.2, o.z + Math.sin(a) * 1.0)); } add(mg([...leg, at(new THREE.SphereGeometry(1.7, 24, 14), o.x, o.y + 11.6, o.z), at(cyl(1.72, .9, 24), o.x, o.y + 11.2, o.z)]), new THREE.MeshBasicMaterial({ color: 0x18242c })); this.tower = add(mg([at(new THREE.TorusGeometry(1.78, .09, 6, 36), o.x, o.y + 11.7, o.z, TAU / 4), at(new THREE.TorusGeometry(1.78, .09, 6, 36), o.x, o.y + 10.8, o.z, TAU / 4), at(new THREE.SphereGeometry(.2, 10, 8), o.x, o.y + 13.5, o.z)]), glowM([.05, .1, .12])); }
    this.rail = new Rail(); this.root.add(this.rail.root); this.cable = new BlackCable(K_); this.cable.root.visible = false; this.root.add(this.cable.root);
  }
  // 盖子里每隔一段一只接头，其中一只歪着
  placeLoose() {
    const bad = this.hid.x3.a, N = 7, put = (g, m, a, t = 0) => { const x = axes(a), q = new THREE.Mesh(g, m), M = new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(LR, LY + .01)); q.applyMatrix4(M); if (t) q.rotateZ(t); this.inn.add(q); return q; };
    for (let i = 0; i < N; i++) { const a = C0 + (i / (N - 1) * 2 - 1) * TRAY * .92; if (Math.abs(a - bad) < .075) continue; put(mg([chip(.19, .15, .12, .014)]), this.cu, a); put(at(new THREE.CylinderGeometry(.042, .046, .05, 6), 0, 0, .085, TAU / 4), this.st, a); }
    this.tilt = put(mg([chip(.19, .15, .12, .014)]), this.cu, bad, .42); this.tilt.position.y += .05; const g = new THREE.Group(), x = axes(bad); g.applyMatrix4(new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(LR - .10, LY + .02))); g.add(new THREE.Mesh(at(new THREE.CylinderGeometry(.052, .058, .06, 6), 0, 0, 0, TAU / 4), this.st)); this.inn.add(g); this.loose = g.children[0]; this.looseG = g;
  }
  frame(dt) {
    const s = this.s, w = this.wires; [0, 1].forEach(i => { w[i].material.uniforms.uR.value = this.reach[i]; w[i].material.uniforms.uB0.value = this.fit[i ? 2 : 0] || this.cuts && this.cuts[i].st > 0 ? 0 : 1; if (!this.dark) { this.ends[i].position.copy(this.ends[i].userData.home); w[i].material.uniforms.uB0.value = 0; } });
    const x = this.hid && this.hid.x; this.inn.visible = !!(x && x.win); if (this.tilt && this.hid.st === 1) { const k = this.hid.p; this.looseG.position.y = LY + .02 + .03 * (1 - k); } if (this.tilt && x && !this.hid.done && this.inn.visible && Math.random() < dt * 16) G.fx.spark(this.hid.pos, 2, 1.2, [6, 3, 1]);
    { const k = s.lots[0].on ? 1 : s.lots[0].v * .6; this.tower.material.color.setRGB(.06 + .5 * k, .12 + 2.1 * k, .15 + 2.8 * k); }

    const m=this.plant;
    m.rotor.rotation.y=G.body.wheel.rotation.y;
    const v=.38+.29*Math.cos(G.now*(this.rev<14?15:6));
    m.runner.color.setRGB(this.rev<14?3.5:.07,this.rev<14?.20:1.43,this.rev<14?.08:2.05);
    m.rim.rotation.z=lerp(-1.91,1.91,clamp(this.rev/120))+(this.rev<18?.11:.018)*Math.sin(this.t*36);
    m.jaw.position.x=-1.53-.36*clamp((this.brake?.st?this.brake.q:0)||+!!this.brake?.done);
    m.jaw.visible=!this.brake?.done;
    m.race.color.setRGB(.12+1.35*v, .18+.57*v, .075);
    m.pump.rotation.z+=dt*5.8*(s.lots[0].on?1:0);
    const train=this.rail, arriving=this.trainT||0;
    train.x=arriving?17.4+((this.trainFrom||38)-17.4)*Math.pow(1-clamp(arriving/2.74),2):
      this.railWindow==null?38:29+9*clamp(this.railWindow/11.5);
    train.frame(dt,s.lots[2].on?1:.12+v*.3,arriving?1:.18,arriving?clamp((train.x-17.4)/4):.19);
    if(arriving>0&&arriving<2.4&&Math.random()<dt*25)G.fx.spark(V(train.x,-2.43,-12.59),3,2.4,[7,4,1]);
    for(const [i,c] of m.lines.entries()){
      const o=s.lots[i], back=i===2&&this.back>0;
      c.mat.uniforms.light.value=back?2:o.on?1:o.v*.58;
      c.mat.uniforms.reverse.value=back?-1:1;
      c.tap.color.setRGB(o.on?.2:.45+v*2,o.on?2.4:.17+v*.11,o.on?1.08:.05);
    }
    m.cowl.visible=!!this.bypass;
    if(this.bypass){
      const hot=this.fit[2]?0:clamp((this.shunt?.st||0)*.45);
      m.jump.color.setRGB(.08+3.1*hot,.54-.32*hot,1.57-1.36*hot);
      m.cowl.position.y=this.fit[2]?0:.011*Math.sin(G.now*29);
    }
    if(this.fit[2]&&!this.bypass){
      this.ends[1].position.copy(this.ends[1].userData.home);this.ends[1].rotation.z=0;
    }
    const fire=this.seal&&!this.seal.done&&!s.tight;
    m.terminal.visible=!!this.seal;
    m.blade.color.setRGB(fire?2.36:.21,fire?1.58:.58,fire?.16:1.85);
    if(this.cable.root.visible){
      const t=clamp((G.ot-1.16)/4.64);
      m.surge.position.copy(this.cable.curve.getPointAt(t));
      m.surge.visible=t>0&&t<1;
      m.surge.scale.setScalar(.22+t*.46);
    }
    if(this.smokeAt&&!this.soot?.done&&Math.random()<dt*14)G.fx.smoke(this.smokeAt,1,.13,{vy:.44,vz:.16,a:.48,s1:.62,life:1.45});
    if(this.dark&&!this.brake?.done&&Math.random()<dt*12)G.fx.spark(V(-1.56,.23,.44),2,1.4,[5,2,.42]);
  }

  // 指针和追光都依附飞轮实物。表针和桨叶各有自己的转轴，维修触点留在静止机架上。
  buildDrive(){
    const K=G.body.K, root=this.root;
    const q=this.plant={rotor:grp(),runner:glowM([.06,1.42,2.7]),race:glowM([1.6,.3,.16]),
      jaw:grp(),pump:grp(),rim:grp(),cowl:grp(),jump:glowM([.16,.84,2.5]),
      terminal:grp(),blade:glowM([.11,.62,2.]),lines:[]};
    root.add(q.rotor,q.jaw,q.rim,q.pump,q.cowl,q.terminal);
    const put=(node,key,...list)=>{
      const mat=typeof key==='string'?K[key]:key;
      if(typeof key==='string')mat.userData.keep=1;
      const mesh=new THREE.Mesh(list.length===1?list[0]:mg(list),mat);node.add(mesh);return mesh;
    };
    const phase=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*TAU/n,i));
    const arc=(r,d,a=TAU)=>new THREE.TorusGeometry(r,d,7,56,a);
    const block=(x,y,z,w,h,d,a=0)=>at(chip(w,h,d,.013),x,y,z,0,0,a);
    const cylZ=(x,y,z,r,h,n=20)=>at(cyl(r,h,n),x,y,z,TAU/4);
    put(q.rotor,q.runner,...phase(3,a=>at(arc(1.48,.025,.73),0,.21,0,-TAU/4).rotateY(a)),
      ...phase(12,a=>block(1.298,.22,0,.14,.016,.03).rotateY(a)));
    put(q.rotor,'copper',...phase(9,a=>block(1.65,.21,0,.085,.04,.20).rotateY(a)));
    put(root,'iron',block(-1.85,.13,.32,.34,.51,.54),block(-1.82,.37,.30,.5,.15,.94),
      block(0,.41,.41,.74,.62,.25),block(1.77,.14,-.18,.33,.76,.52));
    q.jaw.position.set(-1.53,.32,.31);
    put(q.jaw,'copper',block(0,0,0,.23,.10,.71),block(.13,-.047,.02,.056,.15,.57));
    put(q.jaw,q.race,block(.08,.062,0,.07,.025,.54));
    const meter=V(0,.96,.51);
    put(root,'steel',cylZ(0,.96,.37,.306,.22,34),at(arc(.285,.028),0,.96,.508));
    put(root,'black',cylZ(0,.96,.486,.27,.025,32));
    put(root,q.runner,...Array.from({length:16},(_,i)=>block(0,.213,0,.014,.041,.018).rotateZ(-1.91+i*3.82/15).translate(...meter.toArray())));
    q.rim.position.copy(meter);put(q.rim,q.race,block(0,.086,.022,.025,.216,.021),cylZ(0,0,.029,.045,.055));
    put(root,'bright',cylZ(0,.44,.531,.237,.16,18),at(arc(.19,.026),0,.44,.63),
      tube([[-1.82,.42,-.21],[-1.48,.46,-.63],[0,.26,-.64],[1.69,.33,-.49]],.042));
    put(root,'copper',...[-1,1].map(i=>tube([[i*.09,.4,.52],[i*.26,.42,.53],[i*.44,.18,.50]],.026,13,7)));
    q.pump.position.set(-20,-1.44,-43.18);
    put(q.pump,'copper',...phase(6,a=>block(.48,.02,0,.75,.22,.064,.22).rotateZ(a)));
    put(q.pump,'steel',arc(.89,.063),cylZ(0,0,.02,.18,.12));
    put(root,'steel',...[-1,1].map(d=>tube([[-20+d*.88,-1.4,-43.85],[-20+d*1.51,-2.4,-43.53],[-20+d*1.51,-10.23,-44.24],[-20+d*1.51,-10.37,-45.42]],.135,22,9)));
    // 每条线从机上的接线柱出发，只有车站先接上，列车才会把亮点送回飞轮。
    const outlets=[[-2.96,1.14,-3.12],[-.16,1.13,-4.46],[2.94,1.14,-3.12]];
    for(const [i,p] of outlets.entries()){
      const [x,y,z]=p, dot=this.at3[i];
      const path=[V(x,y,z),V(x,y+.04,z-.75),V(x*1.2,1.22,-6.32),V(x*1.7,.92,-10.5),
        V(x*2.56,-.16,-16),V(dot.x*.92,dot.y-1.68,dot.z+4),dot.clone()];
      const curve=new THREE.CatmullRomCurve3(path);
      const mat=new THREE.ShaderMaterial({
        uniforms:{uT:U.uT,light:{value:0},reverse:{value:1}},
        vertexShader:'varying float x;void main(){x=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying float x;uniform float uT,light,reverse;
          void main(){float blink=pow(fract(x*9.-uT*3.36*reverse),5.);
          vec3 hi=reverse<0.?vec3(.25,3.9,2.1):vec3(2.1,1.15,.27);
          gl_FragColor=vec4(vec3(.045,.059,.064)+light*hi*(.22+blink),1.);}`});
      put(root,mat,new THREE.TubeGeometry(curve,94,.075,8));
      put(root,'iron',block(x,y-.11,z,.86,.41,.34),block(x,y-.31,z,.63,.28,.47));
      put(root,'steel',...[-1,1].map(k=>cylZ(x+.29*k,y-.06,z+.185,.062,.066,6)));
      const tap=glowM([1.7,.16,.05]);put(root,tap,block(x,y+.12,z+.064,.62,.05,.15));
      q.lines.push({mat,tap,pos:V(x,y-.024,z+.38)});
    }
    const bend=[[4.39,.68,.59],[3.86,1.12,.88],[2.72,1.31,.72],[2.21,1.16,1.01],
      [2.32,1.21,2.12],[3.00,.84,2.48],[3.67,.68,2.60]];
    put(q.cowl,'iron',tube(bend,.102,38,9));
    put(q.cowl,q.jump,tube(bend.map(([x,y,z])=>[x,y+.08,z+.067]),.044,38,7));
    q.terminal.position.set(0,1.07,-4.0);
    put(q.terminal,'iron',block(0,0,-.077,1.14,.62,.23));
    put(q.terminal,'copper',...[-1,1].map(k=>block(k*.238,0,.078,.46,.34,.08)));
    put(q.terminal,q.blade,block(-.4,-.218,.04,.17,.036,.05),block(.4,-.218,.04,.17,.036,.05));
    q.surge=put(root,glowM([4,1.45,.45]),new THREE.SphereGeometry(1,15,10));q.surge.visible=false;
  }
  gone(){this.cable.dispose();}
}
