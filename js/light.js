// 主灯和它的影子。影子范围跟着镜头收紧，近景才有清楚的接触阴影
import { THREE, V, phone } from './kit.js';
export const SUN = V(-5, 7, 9).normalize();
export function rig(scene) {
  const n = phone ? 1024 : 2048, key = new THREE.DirectionalLight(0xcfe6ea, 2.6); key.castShadow = true; key.shadow.mapSize.set(n, n); key.shadow.radius = 2.2; const rim = new THREE.DirectionalLight(0x9fc8dc, 0); rim.position.set(7, 4, -7); scene.add(key, key.target, rim); aim({ key }, V(), 5.6); return { key, rim };
}
export function aim({ key }, p, R, dir = SUN) { // p 看向哪里，R 要照顾到的半径
  const c = key.shadow.camera; R = Math.max(1.4, Math.min(6, R)); key.target.position.copy(p); key.position.copy(p).addScaledVector(dir, 14); key.target.updateMatrixWorld(); if (Math.abs(c.right - R) > .02 || c.near !== 3) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 3; c.far = 24; c.updateProjectionMatrix(); } key.shadow.bias = -.00012 * R; key.shadow.normalBias = .0045 * R;
}
