// 六件工具用公用的新六件（../gear.js），顺序固定：0 冲击扳手 1 机械抓钳 2 焊割枪 3 液氮枪 4 X光探针 5 气压枪
export { GEAR as TOOLS, IW, GR, TO, LN, XR, PU } from '../gear.js';
// 冲击扳手怎么换档。speed 画得快自己冲起来，画慢了退回轻拧；tap 手里已经是扳手，再点一下它换一档
// 真手机上快慢分不清，就把下面这个字改成 tap；先试一下可以在地址后面加 ?shift=tap
const Q = new URLSearchParams(location.search).get('shift');
export const SHIFT = Q === 'tap' || Q === 'speed' ? Q : 'speed';
export const FAST = { up: 1.9, down: 1.25, wait: .10 }; // 一秒几圈：超过 up 才冲起来，慢到 down 才退回去，中间留宽，不会来回跳；要连着快 wait 秒才算
