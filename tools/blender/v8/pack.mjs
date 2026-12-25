// 把 ../build/v8 里的原始网格减面、量化、用 meshopt 压缩，写成 assets/v8 下的 .json，格式和 ../pack.mjs 一样，用 js/kit.js 的 loadMesh 读
// 出两份：mesh_s 是中模，先下载、手机一直用；mesh 是电脑后台换上的高模。两份里都带一档粗模，给影子和远处用
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer';
const here = path.dirname(fileURLToPath(import.meta.url)), B = path.join(here, '../build/v8'), out = path.join(here, '../../../assets/v8'); await E.ready; await S.ready; S.useExperimentalFeatures = true;
const bin = (k, a, T) => { const b = fs.readFileSync(path.join(B, `${k}_${a}.bin`)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
function blob(id, pos, want, sz, old) { // 小件的粗模：按格子并点
  for (let c = sz / 40; c < sz / 2.5; c *= 1.18) { const at = new Map(), to = i => { const k = [0, 1, 2].map(e => Math.floor(pos[i * 3 + e] / c + .5)).join(); if (!at.has(k)) at.set(k, i); return at.get(k); }, o = [], seen = new Set(); for (let e = 0; e < id.length; e += 3) { const t = [to(id[e]), to(id[e + 1]), to(id[e + 2])]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; const k = [...t].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); o.push(...t); } if (o.length / 3 <= want) return o.length > 11 ? o : old; } return old;
}
const CLOSE = /^(piston|shard|lead|clamp|tens|flange|cap|filler|chainc|nut|lever|spring|damper|link)$/, TOOL = /^(sk|gl|wa|tl|tll)$/; // 凑近看的小件少削一点
function build(atlases, file, small) {
  const nodes = {}, prims = [], P = [], N = [], U = [], I = [], L = []; let vo = 0, io = 0, lo = 0; const seen = new Map(), cnt3 = {};
  for (const at of atlases) {
    const man = JSON.parse(fs.readFileSync(path.join(B, `mesh_${at}.json`))), v = bin('v', at, Float32Array), n = bin('n', at, Float32Array), u = bin('u', at, Float32Array), ix = bin('i', at, Uint32Array);
    for (const [name, L0] of Object.entries(man.nodes)) nodes[name] = { a: at, p: L0.map(q => {
      const key = at + q.v; if (!seen.has(key)) {
        const pos = v.slice(q.v * 3, (q.v + q.n) * 3), nor = n.slice(q.v * 3, (q.v + q.n) * 3), uv = u.slice(q.v * 2, (q.v + q.n) * 2); let id = ix.slice(q.i, q.i + q.c); const at5 = new Float32Array(q.n * 5); for (let i = 0; i < q.n; i++) { at5.set(nor.subarray(i * 3, i * 3 + 3), i * 5); at5.set(uv.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
        const sz = S.getScale(pos, 3), cut = (src, k, err, w, F = []) => src.length < 150 ? src : S.simplifyWithAttributes(src, pos, 3, at5, 5, [w, w, w, w * 1.8, w * 1.8], null, Math.floor(src.length * k / 3) * 3, err / sz, F)[0], c = CLOSE.test(name), t = TOOL.test(name), reps = q.t.length; // err 是模型单位里的绝对误差，大件小件一个标准
        const sk = at === 'c' && /^(skin|skino|skinw|primer|cutr)$/.test(q.mat) && sz > 4, rd = name === 'block' && /^(copper|liner|mach)$/.test(q.mat) && sz > .8; // 车壳和贴在上面的色带要一起弯，不减；缸口要圆，少减
        if (!sk) id = cut(id, t ? .45 : .55, c || t ? .0010 : .0018, .6); if (small && !sk) id = cut(id, rd ? .75 : name === 'link' ? .36 : c ? .56 : t ? .36 : at === 'c' ? .34 : .36, rd ? .0016 : c ? .0034 : t ? .0050 : at === 'c' ? .0090 : .0070, c ? .35 : .25);
        let lod = cut(id, small ? .16 : .06, name === 'car' ? .050 : .034, .03, ['Prune']); if (lod.length > 90 && sz < .6 && !/^(piston|rod|crank)$/.test(name)) lod = blob(id, pos, Math.max(12, Math.floor(lod.length / 3 * (reps > 6 ? .22 : .40))), sz, lod); // 螺栓、铆钉这些，影子里只要形状像
        if (sz < .13 && reps > 3 && /^(car|block|head)$/.test(name)) lod = id.slice(0, 3); // 成排的小铆钉、小螺栓，影子里看不出来
        lod = Uint32Array.from(lod); id = Uint32Array.from(id); const [remap, cnt] = E.reorderMesh(id, true, true), id2 = id, lod2 = lod.map(i => remap[i]), p2 = new Float32Array(cnt * 3), n2 = new Float32Array(cnt * 3), u2 = new Float32Array(cnt * 2);
        for (let i = 0; i < q.n; i++) { const r = remap[i]; if (!(r < cnt)) continue; p2.set(pos.subarray(i * 3, i * 3 + 3), r * 3); n2.set(nor.subarray(i * 3, i * 3 + 3), r * 3); u2.set(uv.subarray(i * 2, i * 2 + 2), r * 2); }
        const lo3 = [1e9, 1e9, 1e9], hi3 = [-1e9, -1e9, -1e9]; for (let i = 0; i < p2.length; i++) { lo3[i % 3] = Math.min(lo3[i % 3], p2[i]); hi3[i % 3] = Math.max(hi3[i % 3], p2[i]); } const sc = Math.max(1e-6, ...hi3.map((h, i) => h - lo3[i])) / 16383;
        const qp = new Uint16Array(cnt * 4), qn = new Float32Array(cnt * 4), qu = new Uint16Array(cnt * 2); for (let i = 0; i < cnt; i++) { for (let k = 0; k < 3; k++) { qp[i * 4 + k] = Math.round((p2[i * 3 + k] - lo3[k]) / sc); qn[i * 4 + k] = n2[i * 3 + k]; } for (let k = 0; k < 2; k++) qu[i * 2 + k] = Math.round(Math.min(1, Math.max(0, u2[i * 2 + k])) * 16383); }
        P.push(qp); N.push(qn); U.push(qu); I.push(id2.map(i => i + vo)); L.push(lod2.map(i => i + vo)); prims.push({ v: vo, n: cnt, i: io, c: id2.length, l: lo, d: lod2.length, o: lo3.map(x => +x.toFixed(5)), s: +sc.toPrecision(7) }); seen.set(key, prims.length - 1); vo += cnt; io += id2.length; lo += lod2.length;
      } const pr = prims[seen.get(key)]; (cnt3[name] ||= [0, 0])[0] += pr.c / 3 * q.t.length; cnt3[name][1] += pr.d / 3 * q.t.length; const t = q.t.map(m => m.every((x, i) => Math.abs(x - [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0][i]) < 1e-6) ? 0 : m); return { g: seen.get(key), m: q.mat, ...(t.length === 1 && !t[0] ? {} : { t }) };
    }) };
  }
  const cat = (T, L) => { const n = L.reduce((a, b) => a + b.length, 0), o = new T(n); let k = 0; for (const x of L) { o.set(x, k); k += x.length; } return o; }, u8 = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const streams = [E.encodeVertexBuffer(u8(cat(Uint16Array, P)), vo, 8), E.encodeVertexBuffer(E.encodeFilterOct(cat(Float32Array, N), vo, 8, 10), vo, 8), E.encodeVertexBuffer(u8(cat(Uint16Array, U)), vo, 4), E.encodeIndexBuffer(u8(cat(Uint32Array, I)), io, 4), E.encodeIndexBuffer(u8(cat(Uint32Array, L)), lo, 4)];
  const b = Buffer.concat(streams), j = JSON.stringify({ v: vo, i: io, l: lo, s: streams.map(x => x.length), prims, nodes, b: b.toString('base64') }); fs.writeFileSync(path.join(out, file), j); console.log(file, `${(j.length / 1e6).toFixed(2)} MB`, Object.entries(cnt3).map(([k, [a, b]]) => `${k} ${a | 0}/${b | 0}`).join('  '));
}
for (const [t, s] of [['', 0], ['_s', 1]]) build(['e', 'm', 'c'], `mesh${t}.json`, s);
