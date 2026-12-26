/* 量一帧要多少毫秒、画了多少、下载了多少。只在本地用，不发布。任何一台机器都能用，只要页面上有 window.JH 的 r 和 frame。
   在机器页的控制台里：
     await import('/tools/probe.js'); await probe()              // 现在这个画面，连量 120 帧
     await probe({ n: 240, each: i => {} })                      // each 每帧之前调一次，可以拿来移镜头、摆故障
   每帧画完都等显卡真正做完再计时，所以预览窗口在后台时也准。手机档在地址后面加 ?phone。
   这是电脑上的数字，只能和预算比，代替不了真手机。 */
window.probe = async ({ n = 120, each } = {}) => {
  const { r, frame } = window.JH, gl = r.getContext(), px = new Uint8Array(4), T = [], C = [], K = [], auto = r.info.autoReset, hold = window.JH_HOLD; r.info.autoReset = false; window.JH_HOLD = true;
  const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), mid = a => a.sort((x, y) => x - y)[a.length >> 1];
  try { for (let i = -10; i < n; i++) { each && each(i); r.info.reset(); done(); const t = performance.now(); frame(1 / 60, true); done(); if (i >= 0) { T.push(performance.now() - t); C.push(r.info.render.calls); K.push(r.info.render.triangles); } if (i % 20 === 0) await new Promise(k => setTimeout(k)); } }
  finally { r.info.autoReset = auto; window.JH_HOLD = hold; }
  const s = performance.getEntriesByType('resource').filter(e => e.name.startsWith(location.origin)), mb = s.reduce((a, e) => a + e.encodedBodySize, 0) / 1048576, w = r.domElement, m = mid(T);
  return { 每帧毫秒: +m.toFixed(1), 最慢一成: +T[Math.floor(T.length * .9)].toFixed(1), 每帧绘制: mid(C), 三角形: mid(K), 贴图张数: r.info.memory.textures, 画布: `${w.width}×${w.height}`, 下载MB: +mb.toFixed(1), 文件数: s.length };
};
