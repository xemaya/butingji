// 和主界面说话。机器页放在主界面的 iframe 里，两边同源，用 postMessage；单独打开时没有主界面，这些都不做事
//   发给主界面：{ from, type }，type 有 load（带 p，0 到 1）、ready、showend、done（带 hard、rank、score）、exit、next
//   主界面发来：start（带 hard）、show、stop
const up = parent !== window ? parent : null, to = location.origin === 'null' ? '*' : location.origin; // 装进 app 以后可能没有来源，只能写 *；发出去的只有评级和分数
export const host = {
  inside: !!up, id: '',
  send(type, d) { if (up) up.postMessage({ from: this.id, type, ...d }, to); },
  // 只听主界面的。fn 按 type 取
  open(id, fn) { this.id = id; addEventListener('message', e => { const m = e.data; if (up && e.source === up && m && typeof m.type === 'string' && Object.hasOwn(fn, m.type)) fn[m.type](m); }); },
};
