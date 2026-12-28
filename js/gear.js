import {piston} from './workpiece.js';
// 新六件工具（2026-12-26 定稿），和小机器人一套：米白外壳、墨绿、黑胶，一条青色灯。以后每台机器都用这一套
//   0 冲击扳手 1 机械抓钳 2 焊割枪 3 液氮枪 4 X光探针 5 气压枪，顺序固定
// 分工：太热的归液氮枪，挡视线的归气压枪，看不见的才用X光探针，拿出来装进去都归抓钳。一处最多三步
//
//   await loadGear(on); const L = buildGear(); const ic = gearIcons(r, L, env); new Hand({ tools: L, table: GEAR, cam })
//   机器闲下来再调 loadGear.sharpen()，显卡断线后调 loadGear.again()
//
// 模型由 tools/blender/kit6/game.py 生成。工作点在原点，手柄朝 +x；手枪式的握把朝 -y。会动的部分在 userData.mv，js/hand.js 会动它们：
//   led 状态灯的颜色    sock 套筒，只有它转，枪身不跟着手指转    f 三个爪子 mid inn body hose 伸缩    hot tip arc 烧红、火口、蓝火
//   t 扳机    pist oil 活塞和里面的油
// userData.pose 是拿着时的样子 { tilt 翘起, tx 滚, spin 真就跟着手指转 }，机器自己摆位置时照着用
// X光探针：机器画自己的透视画面时把 userData.mv.view 收起来，画在 userData.win 那么大的框里（中心就是工作点，单位和模型一样）
import { THREE, TAU, V, grp, phone, nodeGeo, part, pbr } from './kit.js';
import { shelf } from './tools.js';
import { makeProbe } from './instrument.js';
export const IW = 0, GR = 1, TO = 2, LN = 3, XR = 4, PU = 5;
export const GEAR = [ // fire: 'ask' 焊的时候算电焊；机器把 G.fire 设成真，就算烧（切、烧红），声音和震动跟着换
  { name: '冲击扳手', by: 'turn', verb: '画圈拧', col: '#e8ecdf' }, { name: '机械抓钳', by: 'drag', verb: '夹住拖', col: '#ffd23a' }, { name: '焊割枪', by: 'trace', fire: 'ask', verb: '沿线划', col: '#8fe6ff' },
  { name: '液氮枪', by: 'paint', verb: '来回涂', col: '#7fd0ff' }, { name: 'X光探针', by: 'scan', verb: '滑着找', col: '#74e4f2' }, { name: '气压枪', by: 'pump', verb: '拉是吸，推是打', col: '#e2a04a' }];
export const loadGear = shelf('g', 'gear');
// 下面的数字由 game.py 打印出来
const FING = [[[.5695, 0, .187], [0, 1, 0]], [[.5695, -.1619, -.0935], [0, -.5, .866]], [[.5695, .1619, -.0935], [0, -.5, -.866]]], FIRE = [[.1121, .1435, 0], [-.6157, -.788, 0]], NOZ = [[.272, 0, 0], [-1, 0, 0]], TRIG = [1.3898, -.306, 0], OIL = .935;
export const REACH = .62, STROKE = .72; // 抓钳能伸多长；活塞一个来回走多长（模型单位）
const LED = 13, SCR = 15, N = 32, POSE = [{ tilt: .92, tx: 0 }, { tilt: .20, tx: 0 }, { tilt: .12, tx: 0 }, { tilt: .42, tx: 0 }, { tilt: .10, tx: 0 }, { tilt: .30, tx: 0 }];
const skin = (a, own) => { const m = pbr(a), f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('totalEmissiveRadiance+=uGlow;', `totalEmissiveRadiance+=${own ? 'uGlow*smoothstep(.34,.02,distance(vO.xy,vec2(.1121,.1435)))' : `uGlow*step(abs(vMapUv.x-${((LED + .5) / N).toFixed(5)}),.012)+diffuseColor.rgb*step(${(SCR / N).toFixed(5)},vMapUv.x)*mix(.85,.22,step(${(19 / N).toFixed(5)},vMapUv.x))`};`); }; m.customProgramCacheKey = () => own ? 'gearh' : 'gear'; return m; };
export function buildGear() {
  const D = loadGear.D; if (!D) throw new Error('先 await loadGear()'); const S = skin(D.a), G = k => D.g[k] = D.g[k] || nodeGeo(D.m, k), glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .04, transparent: true, opacity: .14, depthWrite: false, envMapIntensity: 2.4 });
  const P = (k, m = S, at) => { const o = part(G('gear' + k), m, false); if (at) { o.position.set(...at); o.geometry.userData.moved || (o.geometry.translate(-at[0], -at[1], -at[2]), o.geometry.userData.moved = 1); } return o; };
  const L = GEAR.map((_, i) => {
    if(i===XR){
      const instrument=makeProbe();
      Object.assign(instrument.userData,{i6:i,pose:POSE[i]});
      return instrument;
    }
    const m = skin(D.a), g = grp(); g.userData.i6 = i; g.userData.pose = POSE[i]; const mv = g.userData.mv = { led: m.u.uGlow.value }, put = (k, at, q = m) => { const o = P(i + k, q, at); g.add(o); return o; };
    if (i === GR) { mv.body = put(''); mv.mid = put('m'); mv.inn = put('i'); mv.hose = put('x'); mv.f = FING.map(([p, a], k) => { const o = put('f' + k, p); o.userData.ax = V(...a); return o; }); } else put('');
    if (i === IW) mv.sock = put('s');
    if (i === TO) { const h = skin(D.a, 1); put('n', null, h); mv.hot = h.u.uGlow.value; mv.arc = 1; }
    if (i === LN) { mv.t = put('t', TRIG); mv.t.userData.push = 1; put('l'); const c = put('g', null, glass); c.renderOrder = 6; }
    if (i === PU) { mv.pist = put('p');
      // 各章可以自己摆枪，瞄准的是渲染出的把手，不依赖某个固定镜头的像素长度。
      const rod=mv.pist, tip=V();
      if(!rod.geometry.boundingBox)rod.geometry.computeBoundingBox();
      const x=rod.geometry.boundingBox.max.x-.052;
      rod.onBeforeRender=(_r,_scene,cam)=>{
        if(!cam.isPerspectiveCamera)return;
        tip.set(x,0,0).applyMatrix4(rod.matrixWorld).project(cam);
        piston.u=(tip.x+1)*.5;piston.v=(1-tip.y)*.5;
        piston.visible=Math.abs(tip.x)<1.07&&Math.abs(tip.y)<1.07;
      };
      mv.oil = put('l', [OIL, 0, 0]); mv.oil.material = skin(D.a); const c = put('g', null, glass); c.renderOrder = 6; }
    const T = i === TO ? FIRE : i === LN ? NOZ : null; if (T) { const o = mv.tip = new THREE.Object3D(); o.position.set(...T[0]); o.quaternion.setFromUnitVectors(V(1, 0, 0), V(...T[1])); g.add(o); } mv.led.setRGB(.05, .52, .66); return g; }); return L;
}
// 工具栏图标。长的几件斜着放，缩到五十像素也看得清
const SET = [[0, .45, .12], [.66, .45, .12], [.80, .30, .12], [0, .45, .12], [0, .015, .02], [.56, .40, .12]];
export function gearIcons(r, L, env, n = 176) {
  const s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20); c.position.set(0, 0, 8); s.environment = env; s.environmentIntensity = 1.15; const k = new THREE.DirectionalLight(0xfff6e8, 2.6), k2 = new THREE.DirectionalLight(0x9fe8ec, .9); k.position.set(-3, 5, 6); k2.position.set(5, 1, 2); s.add(k, k2); const rt = new THREE.WebGLRenderTarget(n, n, { samples: 4 }), px = new Uint8Array(n * n * 4), b = new THREE.Box3(), was = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
  const out = L.map((t, i) => { const h = new THREE.Group(), o = t.parent, [z, y, x] = SET[i], sv = [t.position.clone(), t.quaternion.clone(), t.scale.clone(), t.visible]; h.add(t); s.add(h); t.visible = true; t.position.set(0, 0, 0); t.scale.setScalar(1); t.quaternion.setFromEuler(new THREE.Euler(x, y, z, 'ZYX')); h.updateMatrixWorld(true);
    b.makeEmpty(); const w = V(); t.traverse(q => { if (q.isMesh && q.visible && q.geometry.attributes.position.count > 200 && !q.material.uniforms) { const p = q.geometry.attributes.position; for (let e = 0; e < p.count; e += 7) b.expandByPoint(w.fromBufferAttribute(p, e).applyMatrix4(q.matrixWorld)); } }); const q = b.getCenter(V()), z2 = b.getSize(V()), sc = 1.86 / Math.max(z2.x, z2.y); h.scale.setScalar(sc); h.position.set(-q.x * sc, -q.y * sc, 0);
    r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, c); r.readRenderTargetPixels(rt, 0, 0, n, n, px); const cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), im = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const e = (y * n + x) * 4, j = ((n - 1 - y) * n + x) * 4; for (let f = 0; f < 3; f++) im.data[e + f] = 255 * Math.pow(Math.min(1, px[j + f] / 255 * 1.15), 1 / 2.1); im.data[e + 3] = px[j + 3]; } g.putImageData(im, 0, 0);
    s.remove(h); h.remove(t); if (o) o.add(t); t.position.copy(sv[0]); t.quaternion.copy(sv[1]); t.scale.copy(sv[2]); t.visible = sv[3]; return cv.toDataURL(); });
  r.setRenderTarget(was); r.setClearColor(cc, ca); rt.dispose(); return out;
}
