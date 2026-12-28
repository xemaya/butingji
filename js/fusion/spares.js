// 递过来的新零件长什么样，只给右边那张小图用
import { THREE, at, mg } from '../kit.js';
import { chip } from './body.js';
export function spares(K) {
  const tile = new THREE.Group(), c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.push(at(chip(.248, .232, .055, .012), (i - 1) * .256, (j - 1) * .240, .02)); tile.add(new THREE.Mesh(chip(.78, .73, .035, .01).translate(0, 0, -.02), new THREE.MeshStandardMaterial({ color: 0x8b959b, metalness: .8, roughness: .35 })), new THREE.Mesh(mg(c), new THREE.MeshStandardMaterial({ color: 0xefe8d6, roughness: .35 }))); tile.rotation.set(-.2, .5, 0); tile.userData.name = '新砖'; void K;
  return { tile };
}
