// 第二场结尾追上来的无人回收船。第三场同一只船，主爪甩脱后随船翻走。
import { THREE, TAU, mesh, grp, box, cyl, tube, at, mg, lathe } from '../kit.js';

export const metal = (color, metalness, roughness, envMapIntensity) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity });
export const dark = () => metal(0x2f373c, .7, .34, 1.8), grey = () => metal(0x5a656b, .7, .4, 1.5), lamp = () => new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2a10, emissiveIntensity: 3.2 });

export function raven(bk = dark(), gy = grey(), red = lamp()) {
  // 静态件按材质合批。信号灯独占一个材质，追击、锁定、脱钩共用同一个闪烁时钟。
  const Q = TAU / 4, plate = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const shell = [box(3.65, .58, 1.64, .16), at(box(2.8, .24, 1.5, .10), 0, -.24, 0)];
  const casing = [at(box(2.44, .34, 1.2, .1), -.1, .41, 0)];
  const chrome = [], brass = [], lumes = [];
  for (const sign of [-1, 1]) {
    // 两端的变截面罩筒、锁箍、散热栅和凹进去的喷口。车身翻转时能看到筒内的二次反光。
    const axis = (g, x) => at(g, x * sign, .075, .7, 0, 0, -sign * Q);
    casing.push(axis(lathe([[0, -.56], [.21, -.55], [.31, -.39], [.32, .07], [.28, .16], [.28, .43]], 24), 1.55));
    shell.push(axis(lathe([[.27, .13], [.32, .22], [.32, .43], [.28, .55], [.225, .55], [.13, .22], [0, .21]], 24), 1.55));
    for (const x of [1.22, 1.56, 1.86, 2.08])
      chrome.push(axis(new THREE.TorusGeometry(x > 2 ? .275 : .317, .022, 6, 24).rotateX(Q), x));
    brass.push(axis(cyl(.325, .065, 24), 1.33));
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      shell.push(at(plate(.19, .024, .04), sign * 1.74, .075 + Math.cos(a) * .31, .70 + Math.sin(a) * .31, a));
    }
    casing.push(at(plate(.61, .15, .93), sign * 1.19, .32, -.08, 0, 0, -sign * .24));
    chrome.push(tube([[.32 * sign, .12, .77], [.53 * sign, .28, .88], [.78 * sign, .33, .83], [1.13 * sign, .21, .8]], .032, 9, 6));
    for (let i = 0; i < 3; i++)
      shell.push(at(plate(.047, .175, .035), sign * (.58 + i * .13), .397, .605, 0, 0, -sign * .32));
    casing.push(at(cyl(.19, .17, 12, .24), sign * .96, -.35, .1));
  }
  for (const z of [-.6, .6]) chrome.push(at(plate(1.35, .035, .05), 0, -.356, z));
  // 长条信号灯压在装甲缝里，单独留一条冷色高光，拉远也能读出三次红闪。
  for (const x of [-.71, 0, .71]) {
    casing.push(at(plate(.646, .35, .056), x, -.055, .831));
    shell.push(at(plate(.57, .176, .05), x, -.04, .875));
    lumes.push(at(plate(.46, .061, .018), x, -.041, .902));
    chrome.push(at(plate(.55, .021, .036), x, .059, .906));
    for (const dx of [-.25, .25]) {
      chrome.push(at(cyl(.023, .017, 6), x + dx, -.185, .867, Q));
      brass.push(at(plate(.05, .085, .036), x + dx, -.275, .783, 0, 0, -.44));
    }
  }
  casing.push(at(cyl(.22, .22, 12, .13), 0, -.41, .1), at(cyl(.12, .19, 10, .071), .9, .61, 0));
  chrome.push(at(cyl(.028, .60, 8), .9, .952, 0));
  brass.push(at(cyl(.055, .09, 8), .9, 1.18, 0));
  lumes.push(at(new THREE.SphereGeometry(.065, 10, 6), .9, 1.26, 0));
  const batch = (list, material) => mesh(mg(list), material, false);
  return grp(batch(shell, bk), batch(casing, gy), batch(chrome, metal(0xaeb7b8, .88, .29, 2)),
    batch(brass, metal(0xb48842, .6, .37, 1.7)), batch(lumes, red));
}
