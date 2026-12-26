// 手里的工具，两套，各六件。工作点在原点，手柄朝 +x；拿在手里时整体跟着指针走
//   前两台：TOOLS   loadTools   buildTools     扳手 钳子 焊枪 冷却 油壶 铁锤
//   V8：    TOOLS6  loadTools6  buildTools6    扳手 钳子 电焊 热割枪 冷风枪 润滑剂
// 12 月 26 日定稿的新六件在 js/gear.js，以后都用那一套，这两套等各台机器换完就删
// 两套各有自己的模型和贴图，一台机器只下载用到的那一套。icons(r, 模型, 环境) 两套都能拍图标
// 精细版由 tools/blender/tools.py 生成：先 await loadTools6()，buildTools6 就用它；没载入就退回下面拼出来的简版
import { THREE, TAU, V, box, cyl, tube, at, mg, ext, lathe, mesh, grp, hole, disc, phone, loadMesh, nodeGeo, part, Atlas, pbr } from './kit.js';
export const WR = 0, PL = 1, WD = 2, CO = 3, OI = 4, HM = 5;
export const TOOLS = [
  { name: '扳手', verb: '画圈拧', col: '#e8ecdf' }, { name: '钳子', verb: '夹住拖', col: '#ffd23a' }, { name: '焊枪', verb: '沿缝走', col: '#8fe6ff' },
  { name: '冷却', verb: '按住喷', col: '#a9f0e4' }, { name: '油壶', verb: '跟住滴', col: '#e2a04a' }, { name: '铁锤', verb: '踩点敲', col: '#ff8a66' }];
export const TOOLS6 = [ // by 是平常的手势，某一处要换（热割枪烧热时按住），机器在那一处自己写 mode。fire 是会烧的：js/feel.js 看到它，描线、按住都用火的声音和震动
  { name: '扳手', by: 'turn', verb: '画圈拧', col: '#e8ecdf' }, { name: '钳子', by: 'drag', verb: '夹住拖', col: '#ffd23a' }, { name: '电焊', by: 'trace', verb: '沿缝走', col: '#8fe6ff' },
  { name: '热割枪', by: 'trace', fire: true, verb: '沿线切', col: '#ff8a4a' }, { name: '冷风枪', by: 'hold', verb: '按住吹', col: '#a9f0e4' }, { name: '润滑剂', by: 'fill', verb: '按到线', col: '#e2a04a' }];
// 载入一套：先上小图和中模，sharpen 再在后台换清楚的，again 是显卡断线后重来
export const shelf = (id, file) => {
  const d = 'assets/tools/', load = async on => { if (load.D) return load.D; const a = new Atlas('assets/tools', id), [m] = await Promise.all([loadMesh(d + file + '_s.json', on), a.put('_s', on)]); return load.D = { m, a, g: {} }; };
  load.sharpen = async () => { const D = load.D; if (D && !D.done) { D.done = true; if (!phone) await loadMesh(d + file + '.json').then(m => Object.keys(D.g).forEach(k => nodeGeo(m, k, null, D.g[k]))).catch(() => { }); for (const k of phone ? ['base', 'nrm'] : ['nrm', 'base', 'orm']) await D.a.put(phone ? '_m' : '', null, [k]).catch(() => { }); } };
  load.again = () => load.D ? load.D.a.again() : null; return load;
};
export const loadTools = shelf('d', 'mesh'), loadTools6 = shelf('e', 'mesh6');
// 会动的部分单独成件，挂在 userData.mv 里给 js/hand.js 用。数字是转轴位置，和 tools/blender/tools.py 的 PIV 一致
const PIV = [{ h: [0, 0, 0] }, { a: [.56, 0, 0], b: [.56, 0, 0] }, { n: [0, 0, 0] }, { n: [.74, 0, .158], t: [.84, .150, 0] }, { t: [1.155, .135, 0] }, {}];
const PIV6 = [PIV[0], PIV[1], PIV[2], { t: [1.0575, .7145, .1358] }, { t: [1.030, -.180, 0] }, PIV[4]];
// 出火、出风的口子：位置和朝向。做成 mv.tip，火苗、风直接挂上去，+x 就是往外喷的方向
const TIP = { 3: [[.0336, .104, .05], [-.2924, -.947, -.1331]], 4: [[.32, 0, 0], [-1, 0, 0]] };
const tip = (g, i) => { if (!TIP[i]) return; const o = g.userData.mv.tip = new THREE.Object3D(); o.position.set(...TIP[i][0]); o.quaternion.setFromUnitVectors(V(1, 0, 0), V(...TIP[i][1])); g.add(o); };
// 会烧红的材质：where 是着色器里的一段，算出每一点红多少
const hot = (a, where, key) => { const m = pbr(a), f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('totalEmissiveRadiance+=uGlow;', `totalEmissiveRadiance+=uGlow*${where};`); }; m.customProgramCacheKey = () => key; return m; };
const nozzle = a => hot(a, 'smoothstep(.36,.07,vO.x)', 'pbrn'), burner = a => hot(a, 'smoothstep(.26,.02,distance(vO,vec3(.034,.104,.05)))', 'pbrb');
// 按节点名拼一套
const fine = (D, name, piv) => { const m = pbr(D.a), G = k => D.g[k] = nodeGeo(D.m, k); return piv.map((q, i) => { const g = grp(part(G(name + i), m, false)), mv = g.userData.mv = {}; for (const k in q) { const o = mv[k] = part(G(name + i + k), i === WD ? nozzle(D.a) : m, false); o.position.set(...q[k]); g.add(o); if (i === WD) mv.glow = o.material.u.uGlow.value; } g.userData.i = i; return g; }); };
export function buildTools(M) { const D = loadTools.D; return D ? fine(D, 'tool', PIV) : plain(M); }
// 热割枪多两样：mv.hot 是割嘴烧红的颜色（0 是凉的，烧透约 2.3, .46, .05，js/hand.js 会改它），mv.tip 是火口。冷风枪的 mv.tip 是喇叭口
export function buildTools6(M) {
  const D = loadTools6.D; let L; if (D) { L = fine(D, 'six_', PIV6); const o = L[3].children[0]; o.material = burner(D.a); L[3].userData.mv.hot = o.material.u.uGlow.value; } else { const P = plain(M), Q = plain6(M); L = [P[0], P[1], P[2], Q[0], Q[1], P[4]]; }
  L.forEach((g, i) => { delete g.userData.i; /* icons 见到 5 会当成锤子侧着放 */ g.userData.mv = g.userData.mv || {}; tip(g, i); }); return L;
}
// 简版，精细版没下全时顶上
function plain6(M) {
  const X = (g, x, y, z = 0) => at(g, x, y, z, 0, 0, TAU / 4), q = (o, w) => tube([[.10, .42 + o * .3, .08], [.22 + o * .2, .60 + o, .10], [.45, .64 + o, .11], [.95, .57 + o, .12]], w, 24, 10), L = [], z = M.copper.clone(); z.emissive = new THREE.Color(0, 0, 0);
  L.push(grp(mesh(q(.08, .034), M.steel), mesh(q(-.08, .034), M.copper), mesh(tube([[.034, .104, .05], [.10, .33, .08]], .045, 4, 12), z), mesh(mg([at(box(.30, .15, .13, .04), .12, .42, .08, 0, 0, -.1), X(cyl(.09, .36, 20), 1.02, .57, .12)]), M.brass), mesh(X(cyl(.105, .85, 20), 1.62, .50, .12), M.black), mesh(tube([[1.02, .72, .13], [1.3, .74, .13], [1.95, .66, .13]], .034, 16, 8), M.red))); L[0].userData.mv = { hot: z.emissive };
  const w = M.ceramic.clone(); w.color.set(0xd6ecf2); w.roughness = .5;
  L.push(grp(mesh(X(lathe([[0, 0], [.11, 0], [.12, .10], [.17, .24], [.24, .32], [.22, .33], [0, .10]], 32), .65, 0), w), mesh(mg([X(cyl(.15, .28, 24), .8, 0), at(cyl(.24, .30, 32), 1.13, .02, 0, TAU / 4)]), M.steel), mesh(at(cyl(.16, .34, 32), 1.13, .02, 0, TAU / 4), M.brass), mesh(tube([[1.3, -.27, 0], [1.8, -.89, 0]], .10, 6, 14), M.black))); return L;
}
function plain(M) {
  const L = [], X = (g, x = 0, y = 0, z = 0) => at(g, x, y, z, 0, 0, TAU / 4);
  { const s = disc(.27); const h = new THREE.Path(); for (let i = 0; i < 6; i++) h[i ? 'lineTo' : 'moveTo'](Math.cos(-i * TAU / 6) * .15, Math.sin(-i * TAU / 6) * .15); h.closePath(); s.holes.push(h); const e = disc(.17); hole(e, 0, 0, .09); L.push(grp(mesh(mg([at(ext(s, .12, .02), 0, 0, -.06), at(ext(e, .10, .02), 1.72, 0, -.05), at(box(1.36, .15, .09, .03), .93, 0, 0), at(box(1.0, .07, .115, .02), .93, 0, 0)]), M.bright))); }
  { const g = grp(); for (const s of [-1, 1]) g.add(mesh(mg([tube([[0, s * .015, 0], [.18, s * .08, 0], [.42, s * .05, 0], [.56, -s * .03, 0]], .05, 16, 10), at(box(.16, .05, .11, .02), .06, s * .035, 0)]), M.steel), mesh(tube([[.56, -s * .03, 0], [.8, -s * .13, 0], [1.2, -s * .2, 0], [1.75, -s * .13, 0]], .068, 24, 12), M.red)); g.add(mesh(at(cyl(.1, .16, 24), .54, 0, 0, TAU / 4), M.brass)); L.push(g); }
  { const g = grp(mesh(tube([[0, 0, 0], [.12, .02, .03], [.3, .12, .06], [.62, .12, .06]], .035, 20, 10), M.copper), mesh(mg([X(cyl(.07, .14, 16), .66, .12, .06), X(cyl(.11, .62, 24), 1.04, .12, .06), at(cyl(.045, .16, 6), .92, .26, .06), at(cyl(.045, .16, 6), 1.12, .26, .06)]), M.brass), mesh(mg([X(cyl(.095, .5, 20), 1.58, .12, .06)]), M.black), mesh(tube([[1.8, .12, .06], [2.1, .05, .1], [2.4, -.25, .3], [2.6, -.9, .5]], .05, 24, 10), M.red)); L.push(g); }
  { const w = M.ceramic.clone(); w.color.set(0x9fd8d2); w.roughness = .3; const g = grp(mesh(mg([X(cyl(.03, .3, 12), .62, 0, 0), X(cyl(.075, .12, 16), .8, 0, 0)]), M.brass), mesh(X(lathe([[0, 0], [.2, 0], [.25, .05], [.25, .92], [.2, 1.02], [.1, 1.1], [0, 1.1]], 36), 1.95, 0, 0), w), mesh(X(cyl(.256, .2, 36), 1.32, 0, 0), M.dark), mesh(tube([[.82, .05, 0], [.9, .28, 0], [1.2, .36, 0]], .03, 12, 8), M.steel)); L.push(g); }
  { const g = grp(mesh(tube([[0, 0, 0], [.3, .1, 0], [.8, .16, 0], [1.05, .02, 0]], .028, 24, 10), M.bright), mesh(at(lathe([[0, 0], [.34, 0], [.36, .04], [.34, .12], [.12, .42], [.07, .52], [0, .52]], 40), 1.42, -.42, 0, 0, 0, .35), M.copper), mesh(tube([[1.52, .02, 0], [1.9, .05, 0], [1.98, -.2, 0], [1.68, -.36, 0]], .035, 20, 8), M.brass)); L.push(g); }
  { const g = grp(mesh(mg([at(cyl(.17, .2, 28, .15), 0, 0, .1, TAU / 4), at(cyl(.11, .26, 24), 0, 0, .3, TAU / 4), at(box(.24, .22, .22, .05), .0, 0, .42), at(new THREE.SphereGeometry(.13, 20, 14), 0, 0, .58)]), M.steel), mesh(mg([X(cyl(.055, 1.7, 14, .07), .9, 0, .42)]), M.wood)); L.push(g); }
  L.forEach((g, i) => { g.userData.i = i; g.traverse(o => { if (o.isMesh) { o.castShadow = false; } }); }); return L;
}
// 图标上热割枪带一朵火，蓝芯橙边，小到五十像素也不会和电焊看混
function flare(g, n, o) {
  const at = x => { const p = o.localToWorld(V(x, 0, 0)); return [(p.x + 1) * n / 2, (1 - p.y) * n / 2]; }, [x, y] = at(-.02), [u, v] = at(.46), l = Math.hypot(u - x, v - y); g.save(); g.translate(x, y); g.rotate(Math.atan2(v - y, u - x));
  for (const [k, w, c] of [[1, .32, ['255,196,96,.95', '255,136,40,.95', '255,92,20,.75', '255,70,10,0']], [.60, .16, ['236,250,255,1', '120,205,255,1', '52,130,255,.95', '40,90,255,0']]]) { const L = l * k, W = l * w, d = g.createLinearGradient(0, 0, L, 0); c.forEach((q, i) => d.addColorStop([0, .4, .75, 1][i], `rgba(${q})`)); g.fillStyle = d; g.beginPath(); g.moveTo(0, -W * .55); g.bezierCurveTo(L * .25, -W * 1.25, L * .6, -W * .8, L, 0); g.bezierCurveTo(L * .6, W * .8, L * .25, W * 1.25, 0, W * .55); g.closePath(); g.fill(); }
  g.restore();
}
// 工具栏图标：用同一套模型和灯光拍一张
export function icons(r, L, env) {
  const s = new THREE.Scene(), n = 176, c = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20); c.position.set(0, 0, 8); s.environment = env; s.environmentIntensity = 1.1; const k = new THREE.DirectionalLight(0xffffff, 2.6); k.position.set(-3, 5, 6); s.add(k); const rt = new THREE.WebGLRenderTarget(n, n, { samples: 4 }), px = new Uint8Array(n * n * 4), out = [], b = new THREE.Box3();
  for (const t of L) { const h = new THREE.Group(); h.add(t); h.rotation.z = -.72; s.add(h); const was = [t.position.clone(), t.quaternion.clone(), t.scale.clone()]; t.position.set(0, 0, 0); t.quaternion.identity(); if (t.userData.i === HM) t.rotation.x = -1.1; t.scale.setScalar(1); h.position.set(0, 0, 0); h.updateMatrixWorld(true); b.setFromObject(h); const fire = t.userData.mv && t.userData.mv.hot && t.userData.mv.tip; if (fire) b.expandByPoint(fire.localToWorld(V(.46, 0, 0))); const q = b.getCenter(V()), z = b.getSize(V()), sc = 1.84 / Math.max(z.x, z.y); h.scale.setScalar(sc); h.position.set(-q.x * sc, -q.y * sc, 0); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, c); r.readRenderTargetPixels(rt, 0, 0, n, n, px); r.setRenderTarget(null);
    const cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, j = ((n - 1 - y) * n + x) * 4, a = px[j + 3]; for (let e = 0; e < 3; e++) im.data[i + e] = 255 * Math.pow(Math.min(1, px[j + e] / 255 * 1.15), 1 / 2.1); im.data[i + 3] = a; } g.putImageData(im, 0, 0); if (fire) { h.updateMatrixWorld(true); flare(g, n, fire); } out.push(cv.toDataURL()); s.remove(h); h.remove(t); t.position.copy(was[0]); t.quaternion.copy(was[1]); t.scale.copy(was[2]); }
  rt.dispose(); return out;
}
