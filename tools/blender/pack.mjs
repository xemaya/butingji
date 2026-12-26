// 把 build/ 里的原始网格量化、减面、用 meshopt 压缩，写成 assets 下的 .json（二进制转 base64，公开链接也能取）
// 用法：node pack.mjs   每套出两份：_s 是中模，先下载、手机一直用；另一份是电脑后台换上的高模。两份里都带一档粗模，共用顶点，给影子和手机远景用
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer';
const here = path.dirname(fileURLToPath(import.meta.url)), B = path.join(here, 'build'), out = path.join(here, '../../assets'); await E.ready; await S.ready; S.useExperimentalFeatures = true;
const bin = (k, a, T) => { const b = fs.readFileSync(path.join(B, `${k}_${a}.bin`)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
// 按格子并点：格子由小到大试，直到面数够少
function blob(id, pos, want, sz, old) {
  for (let c = sz / 40; c < sz / 2.5; c *= 1.18) { const at = new Map(), to = i => { const k = [0, 1, 2].map(e => Math.floor(pos[i * 3 + e] / c + .5)).join(); if (!at.has(k)) at.set(k, i); return at.get(k); }, o = [], seen = new Set(); for (let e = 0; e < id.length; e += 3) { const t = [to(id[e]), to(id[e + 1]), to(id[e + 2])]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; const k = [...t].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); o.push(...t); } if (o.length / 3 <= want) return o.length > 11 ? o : old; } return old;
}
function build(atlases, file, small) {
  const nodes = {}, prims = [], P = [], N = [], U = [], I = [], L = []; let vo = 0, io = 0, lo = 0; const seen = new Map();
  for (const at of atlases) {
    const man = JSON.parse(fs.readFileSync(path.join(B, `mesh_${at}.json`))), v = bin('v', at, Float32Array), n = bin('n', at, Float32Array), u = bin('u', at, Float32Array), ix = bin('i', at, Uint32Array);
    for (const [name, L0] of Object.entries(man.nodes)) nodes[name] = { a: at, p: L0.map(q => {
      const key = at + q.v; if (!seen.has(key)) {
        let pos = v.slice(q.v * 3, (q.v + q.n) * 3), nor = n.slice(q.v * 3, (q.v + q.n) * 3), uv = u.slice(q.v * 2, (q.v + q.n) * 2), id = ix.slice(q.i, q.i + q.c);
        if (q.mat === 'barrel') for (let i = 0; i < pos.length; i += 3) { const r = Math.hypot(pos[i], pos[i + 2]); if (r < .4276) { pos[i] *= .441 / r; pos[i + 2] *= .441 / r; } } // 散热片根部往外让一点，减面后的弦才不会穿进缸里
        const at5 = new Float32Array(q.n * 5); for (let i = 0; i < q.n; i++) { at5.set(nor.subarray(i * 3, i * 3 + 3), i * 5); at5.set(uv.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
        // 散热片是带缺口的圆环，通用减面会把缺口连起来；它本来就是规整网格，按角度隔几行留一行
        const fin = q.mat === 'barrel' && q.n > 300, row = i => { const t = Math.atan2(pos[i * 3 + 2], pos[i * 3]) - Math.PI / 2 - .545; return Math.round(((t % 6.283185 + 6.283185) % 6.283185) / ((6.283185 - 1.09) / 50)) % 60; };
        const thin = m => { const R = Array.from({ length: q.n }, (_, i) => row(i)), K = r => r % m === 0 || r === 50, to = new Uint32Array(q.n), rad = i => Math.hypot(pos[i * 3], pos[i * 3 + 2]); for (let i = 0; i < q.n; i++) { to[i] = i; if (K(R[i])) continue; let k = Math.min(50, Math.round(R[i] / m) * m), best = 1e9; for (let e = 0; e < q.n; e++) { if (R[e] !== k) continue; const d = Math.abs(rad(e) - rad(i)) * 30 + Math.abs(pos[e * 3 + 1] - pos[i * 3 + 1]) * 60 + Math.abs(nor[e * 3 + 1] - nor[i * 3 + 1]) + Math.hypot(uv[e * 2] - uv[i * 2], uv[e * 2 + 1] - uv[i * 2 + 1]) * 8; if (d < best) { best = d; to[i] = e; } } } const o = []; for (let e = 0; e < id.length; e += 3) { const A = to[id[e]], B = to[id[e + 1]], C = to[id[e + 2]]; if (A !== B && B !== C && A !== C) o.push(A, B, C); } return Uint32Array.from(o); };
        const sz = S.getScale(pos, 3), cut = (src, k, err, w) => src.length < 180 ? src : S.simplifyWithAttributes(src, pos, 3, at5, 5, [w, w, w, w * 1.8, w * 1.8], null, Math.floor(src.length * k / 3) * 3, (q.mat === 'liner' ? err * .16 : err) / sz, [])[0]; // 缸套紧贴散热片，削多了会被顶穿； err 是模型单位里的绝对误差，大件小件一个标准
        const tool = file[0] === 't', f3 = fin && thin(3), f6 = fin && thin(6); id = cut(id, tool ? .4 : .55, tool ? .0012 : .0015, .6); if (small) id = fin ? f3 : cut(id, tool ? .27 : .46, tool ? .0060 : .0045, tool ? .20 : .35); let lod = fin ? f6 : cut(id, small ? .3 : .15, tool ? .008 : name === 'door' ? .004 : name === 'cyl' ? .013 : .02, .08);
        if (!fin && lod.length > 108 && sz < .5 && !/^(frame|bolt6|knob|prop|planet|sun|cap|ring)$/.test(name)) lod = blob(id, pos, Math.max(20, Math.floor(lod.length / 3 * (sz < .2 ? .25 : .42))), sz, lod); // 螺栓、卡子这些小件，远看只剩两三个像素，形状像就行
        lod = Uint32Array.from(lod); id = Uint32Array.from(id); // reorderMesh 会就地改 id，两份必须分开
        const [remap, cnt] = E.reorderMesh(id, true, true); const id2 = id, lod2 = lod.map(i => remap[i]); const p2 = new Float32Array(cnt * 3), n2 = new Float32Array(cnt * 3), u2 = new Float32Array(cnt * 2);
        for (let i = 0; i < q.n; i++) { const r = remap[i]; if (!(r < cnt)) continue; /* 映射表可能比顶点数短 */ p2.set(pos.subarray(i * 3, i * 3 + 3), r * 3); n2.set(nor.subarray(i * 3, i * 3 + 3), r * 3); u2.set(uv.subarray(i * 2, i * 2 + 2), r * 2); }
        const lo3 = [1e9, 1e9, 1e9], hi3 = [-1e9, -1e9, -1e9]; for (let i = 0; i < p2.length; i++) { lo3[i % 3] = Math.min(lo3[i % 3], p2[i]); hi3[i % 3] = Math.max(hi3[i % 3], p2[i]); } const sc = Math.max(1e-6, ...hi3.map((h, i) => h - lo3[i])) / 16383;
        const qp = new Uint16Array(cnt * 4), qn = new Float32Array(cnt * 4), qu = new Uint16Array(cnt * 2); for (let i = 0; i < cnt; i++) { for (let k = 0; k < 3; k++) { qp[i * 4 + k] = Math.round((p2[i * 3 + k] - lo3[k]) / sc); qn[i * 4 + k] = n2[i * 3 + k]; } for (let k = 0; k < 2; k++) qu[i * 2 + k] = Math.round(Math.min(1, Math.max(0, u2[i * 2 + k])) * 16383); }
        P.push(qp); N.push(qn); U.push(qu); I.push(id2.map(i => i + vo)); L.push(lod2.map(i => i + vo)); prims.push({ v: vo, n: cnt, i: io, c: id2.length, l: lo, d: lod2.length, o: lo3.map(x => +x.toFixed(5)), s: +sc.toPrecision(7) }); seen.set(key, prims.length - 1); vo += cnt; io += id2.length; lo += lod2.length;
      } const t = q.t.map(m => m.every((x, i) => Math.abs(x - [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0][i]) < 1e-6) ? 0 : m); return { g: seen.get(key), m: q.mat, ...(t.length === 1 && !t[0] ? {} : { t }) };
    }) };
  }
  const cat = (T, L) => { const n = L.reduce((a, b) => a + b.length, 0), o = new T(n); let k = 0; for (const x of L) { o.set(x, k); k += x.length; } return o; }, u8 = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const streams = [E.encodeVertexBuffer(u8(cat(Uint16Array, P)), vo, 8), E.encodeVertexBuffer(E.encodeFilterOct(cat(Float32Array, N), vo, 8, 10), vo, 8), E.encodeVertexBuffer(u8(cat(Uint16Array, U)), vo, 4), E.encodeIndexBuffer(u8(cat(Uint32Array, I)), io, 4), E.encodeIndexBuffer(u8(cat(Uint32Array, L)), lo, 4)];
  const b = Buffer.concat(streams), j = JSON.stringify({ v: vo, i: io, l: lo, s: streams.map(x => x.length), prims, nodes, b: b.toString('base64') }); fs.writeFileSync(path.join(out, file), j); console.log(file, `顶点 ${vo} 面 ${io / 3} 低模 ${lo / 3} | ${streams.map(x => (x.length / 1e3 | 0) + 'k').join(' ')} | ${(j.length / 1e6).toFixed(2)} MB`);
}
if (process.argv[2] === 'gear') { for (const [t, s] of [['', 0], ['_s', 1]]) build(['g'], `tools/gear${t}.json`, s); process.exit(); } // 新六件，见 kit6/game.py
for (const [t, s] of [['', 0], ['_s', 1]]) { build(['a', 'b', 'c'], `engine/mesh${t}.json`, s); build(['d'], `tools/mesh${t}.json`, s); build(['e'], `tools/mesh6${t}.json`, s); }
