// 助手：跟着玩家到处修机器的小机器人。
// 只依赖 three，不引用任何一台机器的代码，哪台机器的页面都能直接用：
//   const m = mountMate(el); m.mood('calm' | 'alert' | 'panic' | 'joy'); m.talk(秒);
// el 有多大就画多大；el 看不见时不渲染。多处挂载共用一个 WebGL 画布。
// 分两层：Actor 算表情、眼神、说话和小动作，Look 是造型。换模型只换 Look，换名字只改 NAME。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 触屏设备算手机
const lite = typeof matchMedia === 'function' && matchMedia('(hover:none) and (pointer:coarse)').matches;
// 助手叫什么只在这里定义：台词、胸牌、读屏文字都从这里取
export const NAME = '垫片';
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
// 自己的随机数，不碰 Math.random，免得影响游戏那边可复现的测试
let seed = 20261; const rnd = (a = 0, b = 1) => { seed = (seed * 1664525 + 1013904223) >>> 0; return a + (b - a) * seed / 4294967296; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ================= 几何小工具 =================
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
const box = (w, h, d, r = .04, s = 3) => new RoundedBoxGeometry(w, h, d, s, r);
const cyl = (r, h, n = 32, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const lathe = (p, n = 48) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n);
const tube = (p, r, n = 24, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), n, r, m);
const mg = L => mergeGeometries(L.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
const mesh = (g, m, o = {}) => { const q = new THREE.Mesh(g, m); q.castShadow = o.cast !== false; q.receiveShadow = o.recv !== false; return q; };
const grp = (...c) => { const g = new THREE.Group(); c.forEach(x => g.add(x)); return g; };
const washer = (r, r0, h) => lathe([[r0, -h / 2], [r - .015, -h / 2], [r, -h / 2 + .015], [r, h / 2 - .015], [r - .015, h / 2], [r0 + .012, h / 2], [r0, h / 2 - .012], [r0, -h / 2]], 56);
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ================= 材质 =================
const GLSL = `varying vec3 vP; uniform vec3 uH; uniform float uW;
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+1.),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+3.1)*.25+vn(p*4.1+7.7)*.125+vn(p*8.3+1.3)*.0625;}
`;
// 搪瓷漆：棱角处磕掉漆露出铁，凹处积一点油泥。half 是所在零件的半长宽高，用来判断哪里是棱
function paint(color, half, wear = 1, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: .46, clearcoat: .55, clearcoatRoughness: .28, ...o });
  m.onBeforeCompile = s => {
    s.uniforms.uH = { value: V(...half) }; s.uniforms.uW = { value: wear };
    s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = GLSL + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 mq=abs(vP)/uH; float mx=max(mq.x,max(mq.y,mq.z)),mn=min(mq.x,min(mq.y,mq.z)),md=mq.x+mq.y+mq.z-mx-mn;
        float n1=fbm(vP*4.2+2.),n2=fbm(vP*15.),ed=smoothstep(.70,.90,md);
        float ch=smoothstep(.0,.035,ed*.30+n1*.62+n2*.42-.80+(uW-1.)*.12), rim=smoothstep(-.05,.0,ed*.30+n1*.62+n2*.42-.80+(uW-1.)*.12)*(1.-ch);
        float sc=smoothstep(.985,1.,vn(vec3(vP.x*3.+vP.y*38.,vP.y*2.-vP.x*9.,vP.z*3.)))*.35*uW, gr=smoothstep(.42,.64,fbm(vP*2.3+9.))*.22;
        diffuseColor.rgb*=.92+.22*n1; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.5,.44),gr+rim*.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.63,.62),sc); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.30,.29,.28),vec3(.22,.12,.07),n2*.9),ch);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*(.78+.55*n2)+gr*.5,.5,ch);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.85,ch);');
  };
  m.customProgramCacheKey = () => 'mate-paint'; return m;
}
const metal = (color, roughness, o) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, ...o });
const matte = (color, roughness = .8, o) => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness, ...o });

// 眼睛是两只压力表：奶白表盘、刻度、红区；黑玻璃“瞳孔”压在表芯上
const dialTex = () => canvas(512, 512, (g, w) => {
  const c = w / 2; g.translate(c, c); g.fillStyle = '#f4ead2'; g.fillRect(-c, -c, w, w);
  const sh = g.createRadialGradient(0, 0, c * .5, 0, 0, c); sh.addColorStop(0, 'rgba(120,80,30,0)'); sh.addColorStop(1, 'rgba(110,74,30,.42)'); g.fillStyle = sh; g.fillRect(-c, -c, w, w);
  const A = q => (135 + q * 270) * DEG; g.lineWidth = 30; g.strokeStyle = '#d8371c'; g.beginPath(); g.arc(0, 0, 206, A(.8), A(1)); g.stroke(); g.strokeStyle = '#4c8f6a'; g.beginPath(); g.arc(0, 0, 206, A(.22), A(.55)); g.stroke();
  g.strokeStyle = '#1c1a17'; g.lineCap = 'butt'; for (let i = 0; i <= 40; i++) { const a = A(i / 40), L = i % 5 ? 20 : 40; g.lineWidth = i % 5 ? 5 : 10; g.beginPath(); g.moveTo(Math.cos(a) * 224, Math.sin(a) * 224); g.lineTo(Math.cos(a) * (224 - L), Math.sin(a) * (224 - L)); g.stroke(); }
});
const plateTex = () => canvas(512, 256, (g, w, h) => { g.fillStyle = '#e9dfc6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#24201b'; g.lineWidth = 8; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = '#24201b'; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = 150; do g.font = `900 ${z}px "Noto Sans SC","PingFang SC",sans-serif`; while (g.measureText(NAME).width > w - 90 && (z -= 6) > 40); g.fillText(NAME, w / 2, h / 2 + 8); });
const ragTex = () => canvas(256, 256, (g, w) => { g.fillStyle = '#b3281a'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(244,234,210,.75)'; g.lineWidth = 9; for (const k of [40, 64, 168, 192]) { g.beginPath(); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); } g.fillStyle = 'rgba(40,16,8,.35)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(rnd(0, w), rnd(0, w), rnd(4, 26), rnd(3, 14), rnd(0, 3), 0, TAU); g.fill(); } for (let i = 0; i < w; i += 3) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; g.fillRect(i, 0, 1, w); g.fillRect(0, i, w, 1); } });
const puffTex = () => canvas(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });

// ================= 表情 =================
// lu / ll 上下眼皮边缘的仰角；ti 眼皮内角下压；pu 瞳孔大小；nd 指针；mc 嘴角；mo 张嘴；mj 抖动的锯齿；L / R 两只手的位置
const MOOD = {
  calm: { lu: 40, ll: -66, ti: .02, pu: 1, nd: .34, mw: .33, mc: .10, mo: .0, mj: 0, px: .02, rz: 0, by: 0, L: [-1.02, .40, .30], R: [1.02, .40, .30], bc: [1, .55, .12], bi: .5, bf: 0 },
  alert: { lu: 66, ll: -60, ti: .15, pu: .9, nd: .70, mw: .27, mc: -.03, mo: .045, mj: 0, px: .10, rz: -.05, by: .02, L: [-1.0, .52, .42], R: [1.34, 1.42, .62], bc: [1, .5, .06], bi: 2.2, bf: 5 },
  panic: { lu: 88, ll: -84, ti: -.34, pu: .52, nd: 1.0, mw: .33, mc: -.12, mo: .22, mj: .035, px: -.08, rz: 0, by: .03, L: [-1.30, 2.02, .55], R: [1.30, 2.02, .55], bc: [1, .08, .03], bi: 4, bf: 13 },
  joy: { lu: 84, ll: -13, ti: -.06, pu: 1.16, nd: .46, mw: .40, mc: .13, mo: .26, mj: 0, px: -.10, rz: .045, by: .05, L: [-1.42, 2.0, .25], R: [1.42, 2.25, .25], bc: [.5, 1, .35], bi: 1.6, bf: 0 },
};
const NUM = ['lu', 'll', 'ti', 'pu', 'nd', 'mw', 'mc', 'mo', 'mj', 'px', 'rz', 'by', 'bi'];

// ================= 造型 =================
// 换模型就换这个类，外面不用动。约定：
//   脚底在 y = 0，面朝 +z；scene 里自带灯光；size 是取景：半宽 w、半高 h、画面中心的高度 y
//   pose(p) 每一小步调一次，把这一刻的样子摆到自己的零件上，用不到的可以不管：
//     mood 神情  t 时间  dt 这一步多久  cm 动作幅度（系统设了减弱动态时变小）  s 表情数值，见 MOOD
//     tk 在不在说话 0–1  syl 这个音节张多大 0–1  pan 慌  joy 高兴  gx gy 往哪看 -1–1  bk 眨眼 0–1
//     hop 跳多高  hv 起落速度  sq 落地压扁  br 呼吸  kick 刚变神情时的一颤  hands 左右两只手的位置
//     lamp 灯的颜色和亮度  is(名字) 小动作做到几成：look 张望 tilt 歪头 hand 抬手看 tap 点脚 ant 晃天线  side 往哪边
class Look {
  constructor() {
    this.size = { w: 1.74, h: 1.93, y: 1.76 }; const s = this.scene = new THREE.Scene(), root = this.root = new THREE.Group(); s.add(root);
    const blue = 0x1f6390, cream = 0xe6dabd, M = this.M = { steel: metal(0xc4c8c8, .3), claw: new THREE.MeshStandardMaterial({ color: 0xb4baba, metalness: .72, roughness: .42 }), dark: metal(0x3a3f42, .5), brass: metal(0xd6a84e, .3), rub: matte(0x14171a, .72), red: matte(0xb9281a, .42), leather: matte(0x5b3418, .62), wood: matte(0xe0a92e, .5), rag: matte(0xffffff, .92, { map: ragTex(), side: THREE.DoubleSide }), hole: matte(0x0b0d0e, .9) };
    // ---- 脚：两只马蹄磁铁，吸在哪儿就站在哪儿 ----
    const U = new THREE.Shape(); U.moveTo(-.25, 0); U.lineTo(-.25, .20); U.absarc(0, .20, .25, Math.PI, 0, true); U.lineTo(.25, 0); U.lineTo(.115, 0); U.lineTo(.115, .20); U.absarc(0, .20, .115, 0, Math.PI, false); U.lineTo(-.115, 0); U.closePath();
    const ug = at(new THREE.ExtrudeGeometry(U, { depth: .30, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 3, curveSegments: 24 }), 0, .1, -.15), tip = mg([-1, 1].map(k => at(box(.150, .125, .345, .02), k * .1825, .063, 0)));
    this.feet = [-1, 1].map(k => { const f = grp(mesh(ug, M.red), mesh(tip, M.steel), mesh(mg([at(cyl(.075, .22), 0, .60, 0), at(washer(.12, .05, .04), 0, .55, 0)]), M.dark)); f.position.set(k * .34, 0, .06); f.rotation.y = k * .22; root.add(f); return f; });
    // ---- 身子：一只小油桶，腰上皮带，挂一串垫圈 ----
    const body = this.body = new THREE.Group(); body.position.y = .98; root.add(body);
    body.add(mesh(lathe([[0, -.42], [.44, -.42], [.53, -.38], [.56, -.30], [.575, 0], [.56, .24], [.50, .36], [.36, .42], [0, .42]], 56), paint(blue, [.60, .42, .60], .8)), mesh(mg([at(lathe([[.578, -.05], [.602, -.04], [.602, .04], [.578, .05]], 56), 0, .15, 0), at(lathe([[.555, -.03], [.585, -.02], [.585, .02], [.555, .03]], 56), 0, -.32, 0)]), M.steel));
    body.add(mesh(at(lathe([[.57, -.075], [.605, -.07], [.605, .07], [.57, .075]], 56), 0, -.17, 0), M.leather), mesh(mg([at(box(.17, .19, .05, .02), 0, -.17, .60)]), M.brass));
    const pl = mesh(at(box(.52, .27, .05, .02), .06, .075, .575), [0, 1, 2, 3].map(() => M.steel).concat(new THREE.MeshStandardMaterial({ map: plateTex(), roughness: .5 }), M.steel)); body.add(pl);
    const ring = this.ring = grp(mesh(new THREE.TorusGeometry(.10, .013, 8, 28), M.steel)); [[-.05, -.15, .2], [.03, -.17, -.25], [.09, -.12, .5]].forEach(([x, y, r], i) => ring.add(mesh(at(washer(.095 - i * .012, .042, .024), x, y, .02 - i * .02, TAU / 4, r, 0), i === 1 ? M.brass : M.steel))); ring.position.set(-.42, -.27, .44); ring.rotation.y = -.6; body.add(ring);
    { const w = new THREE.Shape(); w.absarc(0, 0, .10, .5, TAU - .5, false); w.lineTo(.02, -.035); w.lineTo(.02, .035); w.closePath(); const g = mg([at(new THREE.ExtrudeGeometry(w, { depth: .035, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }), 0, 0, -.017, 0, 0, TAU / 4), at(box(.06, .34, .035, .012), 0, -.24, 0)]), q = mesh(g, M.steel); q.position.set(.44, -.05, .44); q.rotation.set(.0, .75, -.12); body.add(q); }
    // ---- 脖子上系一块擦机布 ----
    const rag = this.rag = new THREE.Group(); rag.position.y = 1.42; root.add(rag); const rg = new THREE.TorusGeometry(.43, .125, 14, 64), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), a = Math.atan2(y, x), k = 1 + .10 * Math.sin(a * 7) + .05 * Math.sin(a * 13 + 1); rp.setXYZ(i, x * (1 + .03 * Math.sin(a * 9)), y * (1 + .03 * Math.sin(a * 9)), rp.getZ(i) * k * .85); } rg.computeVertexNormals(); rag.add(mesh(at(rg, 0, 0, 0, TAU / 4), M.rag));
    this.tails = [-1, 1].map(k => { const g = new THREE.PlaneGeometry(.30, .46, 8, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - .23, t = -y / .46; p.setXYZ(i, x * (.35 + t * .85) + k * t * .08, y * .82 + Math.abs(x) * t * .5, .05 * Math.sin(x * 16 + k) * (.3 + t) + t * .06); } g.computeVertexNormals(); const m = mesh(g, M.rag); m.position.set(-.36 + k * .06, -.03, .42); m.rotation.set(-.12, -.62, k * .30 - .12); rag.add(m); return m; }); rag.add(mesh(at(new THREE.SphereGeometry(.105, 18, 12), -.36, 0, .42), M.rag));
    root.add(mesh(at(cyl(.20, .34, 24), 0, 1.46, 0), M.rub));
    // ---- 头：一只搪瓷仪表箱 ----
    const h = this.head = new THREE.Group(); h.position.y = 2.32; root.add(h); const W = 2.14, H = 1.46, D = 1.34, hg = box(W, H, D, .30, 8), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); hp.setXYZ(i, x * (1 - .045 * y), y + .05 * (1 - (x / 1.07) ** 2) * (y > 0 ? 1 : 0), z + (z > 0 ? .05 * (1 - (x / 1.07) ** 2) : 0)); }
    const zf = D / 2 + .035; h.add(mesh(hg, paint(blue, [W / 2, H / 2, D / 2], 1)));
    h.add(mesh(mg([at(box(1.98, .045, .05, .02), 0, -.235, zf - .02), ...[[-.9, .52], [.9, .52], [-.88, -.52], [.88, -.52]].map(([x, y]) => at(new THREE.SphereGeometry(.042, 14, 8), x, y, zf - .055 * Math.abs(x)))]), M.steel));
    h.add(mesh(tube([[-.48, .70, 0], [-.44, .92, 0], [-.2, 1.0, 0], [.2, 1.0, 0], [.44, .92, 0], [.48, .70, 0]], .05, 40, 12), M.steel), mesh(at(cyl(.085, .52, 24), 0, 1.0, 0, 0, 0, TAU / 4), M.rub));
    h.add(mesh(mg([-1, 1].flatMap(k => [at(cyl(.30, .10, 36), k * 1.07, .0, 0, 0, 0, TAU / 4), at(cyl(.21, .22, 36), k * 1.13, .0, 0, 0, 0, TAU / 4)])), M.dark), mesh(mg([-1, 1].map(k => at(washer(.25, .10, .06), k * 1.22, 0, 0, 0, 0, TAU / 4))), M.steel), mesh(mg([-1, 1].map(k => at(cyl(.10, .08, 6), k * 1.27, 0, 0, 0, 0, TAU / 4))), M.brass));
    // 眼睛
    const dial = new THREE.MeshStandardMaterial({ map: dialTex(), roughness: .55, emissive: 0xffe9c0, emissiveIntensity: .16 }); dial.emissiveMap = dial.map; const R = .44, lidG = new THREE.SphereGeometry(R * 1.03, 40, 20, 0, TAU, 0, Math.PI / 2), lidI = new THREE.SphereGeometry(R * .985, 40, 20, 0, TAU, 0, Math.PI / 2), lidM = paint(blue, [.6, .6, .6], .4), lipG = at(new THREE.TorusGeometry(R * 1.008, .020, 10, 48), 0, 0, 0, TAU / 4);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 2.4, depthWrite: false }), pm = new THREE.MeshPhysicalMaterial({ color: 0x080a0c, roughness: .12, clearcoat: 1, clearcoatRoughness: .03 }), sp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.eyes = [-1, 1].map(k => {
      const e = new THREE.Group(); e.position.set(k * .50, .20, zf - .03); h.add(e); e.add(mesh(at(washer(.545, .43, .09), 0, 0, .015, TAU / 4), M.steel), mesh(at(new THREE.CircleGeometry(.45, 48), 0, 0, .02), dial, { cast: false }));
      const pup = grp(mesh(at(new THREE.SphereGeometry(.205, 32, 20), 0, 0, 0).scale(1, 1, .5), pm)); pup.position.z = .06; const s1 = mesh(at(new THREE.CircleGeometry(.055, 20), -.072, .078, .118), sp, { cast: false, recv: false }), s2 = mesh(at(new THREE.CircleGeometry(.024, 16), .066, -.066, .108), sp, { cast: false, recv: false }); pup.add(s1, s2);
      const nd = mesh(mg([at(box(.022, .30, .012, .005), 0, .20, 0)]), M.red, { cast: false }); nd.position.z = .045; const up = grp(mesh(lidG, lidM), mesh(lidI, M.dark), mesh(lipG, M.steel)), lo = grp(mesh(lidG, lidM), mesh(lidI, M.dark), mesh(lipG, M.steel)), lids = grp(up, lo); up.children[1].material.side = THREE.DoubleSide; lo.scale.setScalar(.985); e.add(pup, nd, lids, mesh(at(new THREE.SphereGeometry(R * .97, 32, 16, 0, TAU, 0, Math.PI / 2), 0, 0, .0, TAU / 4), glass, { cast: false, recv: false })); return { e, pup, nd, up, lo, lids, k };
    });
    // 嘴：一格暗窗里的灯丝
    h.add(mesh(at(box(1.02, .40, .07, .035), 0, -.485, zf - .035), M.steel), mesh(at(box(.93, .31, .02, .008), 0, -.485, zf + .002), M.hole, { cast: false })); this.fil = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.05, .30), side: THREE.DoubleSide }); this.filF = new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, .13, .03), side: THREE.DoubleSide }); const strip = n => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); const ix = []; for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); return g; };
    this.mouth = new THREE.Group(); this.mouth.position.set(0, -.485, zf + .018); [this.lipU, this.lipL, this.lipF] = [this.fil, this.fil, this.filF].map((m, i) => { const q = new THREE.Mesh(strip(32), m); q.frustumCulled = false; q.position.z = i === 2 ? 0 : .004; this.mouth.add(q); return q; }); h.add(this.mouth);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: 0xff7a20, blending: THREE.AdditiveBlending, transparent: true, opacity: .2, depthWrite: false })); this.glow.scale.set(1.3, .62, 1); this.glow.position.set(0, -.485, zf + .06); h.add(this.glow);
    // 天线和警示灯；耳朵后面别一支铅笔
    const an = this.ant = new THREE.Group(); an.position.set(1.10, .22, -.05); an.rotation.z = -.16; h.add(an); an.add(mesh(mg([at(cyl(.055, .10, 20), 0, .03, 0), at(cyl(.016, .62, 10), 0, .36, 0), ...[.1, .15, .2].map(y => at(new THREE.TorusGeometry(.036, .012, 8, 20), 0, y, 0, TAU / 4))]), M.steel)); this.lampM = new THREE.MeshStandardMaterial({ color: 0x40160a, roughness: .25, emissive: 0xff7a1a, emissiveIntensity: 1 }); an.add(mesh(at(new THREE.SphereGeometry(.095, 24, 16), 0, .74, 0), this.lampM), mesh(at(washer(.075, .02, .03), 0, .655, 0), M.brass)); this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow.material.map, color: 0xff7a1a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.halo.position.y = .74; an.add(this.halo);
    const pen = grp(mesh(at(cyl(.052, .98, 6), 0, 0, 0), M.wood), mesh(at(cyl(.052, .15, 6, .012), 0, .565, 0), matte(0xe6c79a)), mesh(at(cyl(.02, .05, 6, .004), 0, .635, 0), M.rub), mesh(at(cyl(.055, .10, 16), 0, -.53, 0), M.steel), mesh(at(cyl(.05, .09, 16), 0, -.62, 0), M.red)); pen.position.set(-1.13, .30, .30); pen.rotation.set(1.22, 0, .10); h.add(pen);
    // ---- 胳膊：波纹管，手是开口扳手 ----
    const cw = new THREE.Shape(), r0 = .20, r1 = .095; { const a = 38 * DEG; cw.moveTo(Math.sin(a) * r0, Math.cos(a) * r0); cw.absarc(0, 0, r0, TAU / 4 - a, TAU / 4 + a, true); cw.lineTo(-r1 * .98, .13); cw.lineTo(-r1 * .98, 0); cw.absarc(0, 0, r1 * .98, Math.PI, TAU, false); cw.lineTo(r1 * .98, .13); cw.closePath(); }
    const hand = mg([at(new THREE.ExtrudeGeometry(cw, { depth: .10, bevelEnabled: true, bevelSize: .014, bevelThickness: .014, bevelSegments: 3, curveSegments: 24 }), 0, .16, -.05)]), cuff = mg([at(cyl(.10, .14, 24, .085), 0, -.04, 0)]), rib = new THREE.TorusGeometry(.068, .026, 10, 22), n = 15;
    this.arms = [-1, 1].map(k => { const a = { k, n, sh: V(k * .52, 1.12, .05), p: V(), hose: new THREE.InstancedMesh(rib, M.rub, n), hand: grp(mesh(hand, M.claw), mesh(cuff, paint(cream, [.12, .12, .12], .6))) }; a.hose.castShadow = a.hose.receiveShadow = true; a.hose.frustumCulled = false; root.add(a.hose, a.hand, mesh(at(new THREE.SphereGeometry(.13, 22, 14), k * .53, 1.12, .04), M.steel)); return a; });
    // ---- 蒸汽、脚下的影子 ----
    this.puffs = Array.from({ length: 10 }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow.material.map, color: 0xdfe9ea, transparent: true, opacity: 0, depthWrite: false })); p.t = 9; root.add(p); return p; });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .9), new THREE.MeshBasicMaterial({ map: this.glow.material.map, color: 0x000000, transparent: true, opacity: .5, depthWrite: false })); sh.rotation.x = -TAU / 4; sh.position.set(0, .004, .05); root.add(sh);
    // ---- 灯光：左上冷色主光，右后方一束炉火似的暖光 ----
    const key = new THREE.DirectionalLight(0xeaf4f4, 2.5); key.position.set(-3.2, 6, 5.2); key.target.position.set(0, 1.6, 0); key.castShadow = true; key.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024); Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 14 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 4; const rim = new THREE.DirectionalLight(0xff9a4a, 2.6); rim.position.set(4.2, 2.4, -3.2); rim.target.position.set(0, 1.8, 0); this.warm = new THREE.PointLight(0xff7a2a, 0, 2.6, 1.6); this.warm.position.set(0, 1.75, 1.5); s.add(key, key.target, rim, rim.target, this.warm);
  }
  pose({ t, dt, cm, s, tk, syl, pan, joy, gx, gy, bk, hop, hv, sq, br, kick, hands, lamp, is, side }) {
    const R = this.root; R.position.y = hop * .55; R.scale.set(1 + sq * .5, 1 - sq + br, 1 + sq * .5); R.rotation.y = .10 * Math.sin(t * .37) * cm - .06; R.position.x = pan * Math.sin(t * 47) * .012 * cm;
    // 头
    const H = this.head; H.position.y = 2.32 + s.by + syl * .012 + br; H.rotation.set(s.px - gy * .10 + syl * .05 - tk * .02 + Math.sin(t * 1.3) * .015 * cm, gx * .26 + Math.sin(t * .53) * .04 * cm, s.rz * Math.sin(t * (joy ? 5.2 : .9) + .8) * (joy ? 1.5 : 1) - is('tilt') * .20 * side + pan * Math.sin(t * 39) * .016 * cm + tk * Math.sin(t * 3.1) * .03);
    // 眼皮、瞳孔、指针
    for (const e of this.eyes) { const lu = lerp(s.lu, -34, bk), ll = lerp(s.ll, -36, bk); e.up.rotation.x = -lu * DEG; e.lo.rotation.x = (180 - ll) * DEG; e.lids.rotation.z = e.k * s.ti; const wob = pan * .02 * cm; e.pup.position.set(gx * .15 + Math.sin(t * 51 + e.k) * wob, gy * .13 + Math.cos(t * 43) * wob, .055); e.pup.scale.setScalar(s.pu * (1 + .03 * Math.sin(t * 1.7))); e.nd.position.set(e.pup.position.x * .3, e.pup.position.y * .3, .035); e.nd.rotation.z = -(clamp(s.nd + Math.sin(t * 13 + e.k) * .012 + syl * .06 + pan * Math.sin(t * 33) * .03, 0, 1.06) * 270 - 135) * DEG; }
    // 灯丝
    const n = 32, mo = Math.max(0, s.mo + syl * (.10 + .08 * joy)), mw = s.mw * (1 - syl * .10), J = s.mj + tk * .010, hw = .021, pu = this.lipU.geometry.attributes.position, pl = this.lipL.geometry.attributes.position, pf = this.lipF.geometry.attributes.position; let ox = 0, ou = 0, ol = 0; for (let i = 0; i <= n; i++) { const x = i / n * 2 - 1, b = 1 - x * x, jg = J * Math.sin(x * 15 + t * 31) * (b * .7 + .3), base = s.mc * (x * x - .45) + jg, yu = base + mo * .34 * b, yl = base - mo * .66 * Math.sqrt(b), X = x * mw; if (!i) { ox = X - .01; ou = yu; ol = yl; } const sl = (y, oy) => { const dx = X - ox || .001, dy = y - oy, L = Math.hypot(dx, dy) || 1; return [-dy / L * hw, dx / L * hw]; }, a = sl(yu, ou), c = sl(yl, ol); pu.setXYZ(i * 2, X + a[0], yu + a[1], 0); pu.setXYZ(i * 2 + 1, X - a[0], yu - a[1], 0); pl.setXYZ(i * 2, X + c[0], yl + c[1], 0); pl.setXYZ(i * 2 + 1, X - c[0], yl - c[1], 0); pf.setXYZ(i * 2, X, yu, 0); pf.setXYZ(i * 2 + 1, X, yl, 0); ox = X; ou = yu; ol = yl; } pu.needsUpdate = pl.needsUpdate = pf.needsUpdate = true; const hot = 1 + syl * .7 + .04 * Math.sin(t * 60); this.fil.color.setRGB(2.4 * hot, 1.05 * hot, .30 * hot); this.glow.material.opacity = .13 + syl * .20 + mo * .5; this.warm.intensity = .5 + syl * 1.6 + mo * 4;
    // 警示灯
    const bi = lamp.v; this.lampM.emissive.setRGB(...lamp.c); this.lampM.emissiveIntensity = .15 + bi; this.halo.material.color.setRGB(...lamp.c); this.halo.material.opacity = clamp(bi * .22, 0, .8); this.halo.scale.setScalar(.36 + bi * .10); this.ant.rotation.z = -.16 + Math.sin(t * 9) * .02 * cm + kick * Math.sin(t * 34) * .22 + is('ant') * Math.sin(t * 26) * .16 + pan * Math.sin(t * 40) * .07 * cm;
    // 胳膊
    this.arms.forEach((a, i) => { a.p.copy(hands[i].p); this.arm(a); });
    // 衣角、垫圈串、脚
    this.tails.forEach((m, i) => { m.rotation.x = -.12 + Math.sin(t * 2.3 + i) * .05 * cm - hv * .05 + pan * Math.sin(t * 19 + i) * .10; }); this.ring.rotation.z = Math.sin(t * 2.9) * .05 * cm + kick * Math.sin(t * 15) * .25 + hv * .04; this.feet[1].rotation.x = -is('tap') * Math.max(0, Math.sin(t * 11)) * .32; this.body.rotation.z = Math.sin(t * .9) * .015 * cm;
    // 慌的时候两耳冒汽
    this.pt = (this.pt || 0) - dt; if (pan && this.pt < 0) { const p = this.puffs.find(p => p.t > 1); if (p) { p.t = 0; p.k = rnd() < .5 ? -1 : 1; p.vx = p.k * rnd(.5, .85); this.pt = .11; } } for (const p of this.puffs) { p.t += dt * 1.25; if (p.t > 1) { p.material.opacity = 0; continue; } const q = 1 - (1 - p.t) ** 2; p.position.set(p.k * 1.20 + p.vx * q * .26, 2.50 + q * .62, .1); p.scale.setScalar(.14 + q * .40); p.material.opacity = .62 * (1 - p.t) * Math.min(1, p.t * 9); }
  }
  // 从肩到手的一节波纹管
  arm(a) { const p0 = a.sh, p3 = a.p, k = a.k; _b.copy(p0).add(_a.set(k * .42, -.10, .10)); _c.copy(p3).add(_a.set(k * .22, -.36, .02)); const up = p3.y > 1.2; if (!up) _c.copy(p3).add(_a.set(k * .16, .34, -.02)); const B = (u, o) => { const w = 1 - u; return o.set(0, 0, 0).addScaledVector(p0, w * w * w).addScaledVector(_b, 3 * w * w * u).addScaledVector(_c, 3 * w * u * u).addScaledVector(p3, u * u * u); }, P = V(), Q = V(); for (let i = 0; i < a.n; i++) { const u = i / (a.n - 1); B(u, P); B(Math.min(1, u + .02), Q).sub(B(Math.max(0, u - .02), _a)).normalize(); _q.setFromUnitVectors(Zz, Q); a.hose.setMatrixAt(i, _m.compose(P, _q, One)); } a.hose.instanceMatrix.needsUpdate = true; a.hand.position.copy(p3); a.hand.quaternion.setFromUnitVectors(Yy, Q); }
}

// ================= 共用画布 =================
const stage = {
  init() {
    if (this.r) return this.r; const c = document.createElement('canvas'), r = this.r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, powerPreference: 'low-power' }); r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor(0, 0); this.c = c; this.w = this.h = 0;
    // 反射环境：一间小工棚，头顶两条灯管，左边一扇窗，右边炉火
    const s = new THREE.Scene(), P = (w, h, x, y, z, col, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }; s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(.05,.045,.04),vec3(.20,.24,.25),smoothstep(-.4,.9,p.y));gl_FragColor=vec4(c,1.);}' }))); P(9, 1.1, -2, 9, 3, 0xf4fbff, 13); P(9, 1.1, 2, 9, -2, 0xf4fbff, 9); P(5, 7, -10, 3, 5, 0xbfd9e2, 3.2); P(4, 4, 11, 0, -1, 0xff8a3a, 4); P(12, 3, 0, -8, 6, 0x9aa04a, .5); P(9, 5, -3, 3, 12, 0xdfe8ea, .85);
    const g = new THREE.PMREMGenerator(r); this.env = g.fromScene(s, .02).texture; g.dispose(); return r;
  },
  // 画到左下角一块，再拷给各自的 2D 画布
  draw(m, w, h, cv) { const r = this.r; if (w > this.w || h > this.h) { this.w = Math.max(w, this.w); this.h = Math.max(h, this.h); r.setSize(this.w, this.h, false); } r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true); r.render(m.scene, m.cam); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const g = cv.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(this.c, 0, this.h - h, w, h, 0, 0, w, h); },
};

// ================= 动作 =================
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _t = V(), Zz = V(0, 0, 1), Yy = V(0, 1, 0), One = V(1, 1, 1), ptr = { x: 0, y: 0, t: -99 };
const calmMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;
class Actor {
  constructor() {
    this.look = new Look(); this.scene = this.look.scene; this.scene.environment = stage.env; this.scene.environmentIntensity = .62; this.cam = new THREE.PerspectiveCamera(20, 1, 1, 40); this.m = 'calm'; this.s = {}; this.v = {}; for (const k of NUM) { this.s[k] = MOOD.calm[k]; this.v[k] = 0; } this.bc = MOOD.calm.bc.slice(); this.t = rnd(0, 9); this.talk = 0; this.talkN = 0; this.bl = 0; this.nb = 1.5; this.gz = { x: 0, y: 0, tx: 0, ty: 0, n: 0 }; this.act = null; this.na = 5; this.hop = 0; this.hv = 0; this.kick = 0; this.sq = 0; this.hands = [-1, 1].map(k => ({ k, p: V(k * 1, .4, .3), v: V() }));
  }
  setMood(m) { if (!MOOD[m]) return; if (m !== this.m) { this.m = m; this.bl = Math.max(this.bl, .16); this.kick = 1; this.act = null; this.na = rnd(4, 8); if (m === 'joy' || m === 'panic') this.hv = m === 'joy' ? 2.7 : 1.9; } }
  step(dt) {
    this.t += dt; const t = this.t, s = this.s, v = this.v, T = MOOD[this.m], cm = calmMotion ? .25 : 1; this.talk = Math.max(0, this.talk - dt); const tk = this.talkN = lerp(this.talkN, this.talk > 0 ? 1 : 0, 1 - Math.exp(-dt * 14));
    for (const k of NUM) { const st = k === 'lu' || k === 'll' ? 190 : 120, a = (T[k] - s[k]) * st - v[k] * 17; v[k] += a * dt; s[k] += v[k] * dt; } for (let i = 0; i < 3; i++) this.bc[i] = lerp(this.bc[i], T.bc[i], 1 - Math.exp(-dt * 8)); this.kick *= Math.exp(-dt * 5);
    // 说话的节奏：每秒七八个音节，中间有停顿
    const syl = tk * clamp(.5 + .55 * Math.sin(t * 23) * Math.sin(t * 7.1 + 1) + .35 * Math.sin(t * 41)), pan = this.m === 'panic' ? 1 : 0, joy = this.m === 'joy' ? 1 : 0;
    // 小动作：张望、歪头、抬手看看、点点脚
    if (this.act) { this.act.t += dt; if (this.act.t > this.act.d) this.act = null; } else if (this.m === 'calm' && !calmMotion && (this.na -= dt) < 0) { this.na = rnd(4, 9); const k = ['look', 'tilt', 'hand', 'tap', 'ant'][Math.floor(rnd(0, 5))]; this.act = { k, t: 0, d: k === 'hand' ? 2.6 : 1.8, s: rnd() < .5 ? -1 : 1 }; } const A = this.act, ak = A ? Math.sin(clamp(A.t / A.d) * Math.PI) ** .6 : 0, is = k => A && A.k === k ? ak : 0;
    // 跳一下，落地有弹性
    this.hv -= 13 * dt; this.hop += this.hv * dt; if (this.hop <= 0) { if (this.hv < -1) this.sq = Math.min(.16, -this.hv * .05); this.hop = 0; this.hv = joy && this.t % 1.6 < dt && !calmMotion ? 2.1 : 0; } this.sq *= Math.exp(-dt * 9);
    // 眼神：手边有动静就看过去，没有就自己四处看
    const g = this.gz; if (performance.now() / 1000 - ptr.t < 3 && this.rect) { const b = this.rect, dx = ptr.x - (b.left + b.width / 2), dy = ptr.y - (b.top + b.height * .35), L = Math.hypot(dx, dy) || 1, k = Math.min(1, L / 260); g.tx = dx / L * k; g.ty = -dy / L * k; g.n = .6; } else if ((g.n -= dt) < 0) { g.n = pan ? rnd(.12, .4) : rnd(.7, 2.6); const f = rnd() < .45 ? 0 : 1; g.tx = rnd(-1, 1) * f * .8; g.ty = rnd(-.7, .6) * f * .7; } if (is('look')) { g.tx = A.s * (A.t < A.d / 2 ? 1 : -1); g.ty = .1; } if (is('hand')) { g.tx = .5; g.ty = -.75; } const gk = 1 - Math.exp(-dt * 20); g.x = lerp(g.x, g.tx, gk); g.y = lerp(g.y, g.ty, gk);
    // 眨眼
    if (this.bl > 0) this.bl -= dt; else if ((this.nb -= dt) < 0) { this.bl = .16; this.nb = rnd() < .18 ? .22 : pan ? rnd(.6, 1.6) : rnd(2, 5.2); } const bk = this.bl > 0 ? Math.sin(clamp(1 - this.bl / .16) * Math.PI) : 0;
    // 警示灯
    const bl = T.bf ? clamp(.5 + .9 * Math.sin(t * T.bf)) : .75 + .25 * Math.sin(t * 1.6), bi = s.bi * bl;
    // 两只手要去的地方，带一点弹性
    for (const a of this.hands) { const q = a.k < 0 ? T.L : T.R; _t.set(...q); if (is('hand') && a.k > 0) _t.lerp(_a.set(.78, 1.02, .98), ak); if (joy) { _t.y += Math.sin(t * 9.5 + a.k) * .13 * cm; _t.x += Math.cos(t * 9.5 + a.k) * .05 * cm; } if (pan) { _t.x += Math.sin(t * 21 + a.k) * .03 * cm; _t.y += Math.cos(t * 25) * .03 * cm; } if (this.m === 'calm') _t.y += Math.sin(t * 2.1 + a.k * .6) * .02 * cm; if (tk > .01 && !pan) { const w = this.m === 'alert' ? .10 : .20; _t.y += tk * (w * (a.k > 0 ? 1.5 : .8) + Math.sin(t * 6.3 + a.k) * .06); _t.z += tk * .16; } _t.y += s.by; a.v.addScaledVector(_a.copy(_t).sub(a.p), 95 * dt).multiplyScalar(Math.exp(-dt * 13)); a.p.addScaledVector(a.v, dt); }
    this.look.pose({ mood: this.m, t, dt, cm, s, tk, syl, pan, joy, gx: g.x, gy: g.y, bk, hop: this.hop, hv: this.hv, sq: this.sq, br: Math.sin(t * 2.1) * .012 * cm, kick: this.kick, hands: this.hands, lamp: { c: this.bc, v: bi }, is, side: A ? A.s : 1 });
  }
  frame(w, h) { const c = this.cam, a = w / h; c.aspect = a; const T = Math.tan(c.fov * DEG / 2), z = this.look.size, d = Math.max(z.h / T, z.w / T / a); c.position.set(-.25, z.y + .32, d); c.lookAt(0, z.y, 0); c.updateProjectionMatrix(); }
}

// ================= 对外接口 =================
const actors = []; let last = 0;
// 手机上省电：开口说话、神情刚变时每秒画 20 帧；平时停着不画，隔几秒醒来眨眨眼、看一看；慌的时候一直在冒汽，每秒 10 帧
const wake = (a, ms) => { a.up = Math.max(a.up || 0, performance.now() + ms); };
function asleep(a, now) { if (now < a.up || a.hop > .002) return false; if (a.m === 'panic') return a.sk = !a.sk; if (!a.nap) a.nap = now + rnd(2400, 5000); if (now < a.nap) return true; a.nap = 0; a.nb = .12; a.up = now + 1300; return false; }
function tick(now) {
  requestAnimationFrame(tick); if (now - last < (lite ? 48 : 30)) return; last = now;
  for (const a of actors) {
    if (now - (a.ck || -999) > 160) { a.ck = now; const e = a.el; a.vis = e.isConnected && e.clientWidth > 0 && (!e.checkVisibility || e.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })); if (a.vis) { a.rect = e.getBoundingClientRect(); const d = Math.min(lite ? 1.5 : 2, globalThis.devicePixelRatio || 1), w = Math.max(2, Math.round(e.clientWidth * d)), h = Math.max(2, Math.round(e.clientHeight * d)); if (w !== a.w || h !== a.h) { a.w = w; a.h = h; wake(a, 400); } } }
    if (!a.vis || (lite && asleep(a, now))) continue; const dt = Math.min(lite ? .1 : .05, (now - (a.at || now)) / 1000), n = Math.max(2, Math.ceil(dt / .025)); a.at = now; for (let i = 0; i < n; i++) a.step(dt / n); a.frame(a.w, a.h); stage.draw(a, a.w, a.h, a.cv);
  }
}
export function mountMate(el) {
  let a = null; try {
    stage.init(); a = new Actor(); a.el = el; a.cv = document.createElement('canvas'); a.cv.style.cssText = 'display:block;width:100%;height:100%'; a.cv.setAttribute('role', 'img'); a.cv.setAttribute('aria-label', `助手${NAME}`); el.replaceChildren(a.cv); if (!actors.length) { requestAnimationFrame(tick); addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now() / 1000; }, { passive: true, capture: true }); } actors.push(a);
  } catch (e) { console.warn('助手没画出来', e); } // 画不出来也不影响游戏
  return { name: NAME, mood(m) { if (!a) return; if (m !== a.m) wake(a, 2600); a.setMood(m); }, talk(s) { if (!a) return; a.talk = Math.max(0, s || 0); wake(a, a.talk * 1000 + 700); }, actor: a };
}
