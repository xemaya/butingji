// 递过来的新零件长什么样，只给右边那张小图用
import { THREE, at, mg, cyl } from '../kit.js';
import { chip } from './body.js';
export function spares(K) {
  const tile = new THREE.Group(), c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.push(at(chip(.248, .232, .055, .012), (i - 1) * .256, (j - 1) * .240, .02)); tile.add(new THREE.Mesh(chip(.78, .73, .035, .01).translate(0, 0, -.02), new THREE.MeshStandardMaterial({ color: 0x8b959b, metalness: .8, roughness: .35 })), new THREE.Mesh(mg(c), new THREE.MeshStandardMaterial({ color: 0xefe8d6, roughness: .35 }))); tile.rotation.set(-.2, .5, 0); tile.userData.name = '新砖'; void K;
  const blade=new THREE.Group(),sensor=new THREE.Group();
  const add=(o,c,...parts)=>o.add(new THREE.Mesh(mg(parts),new THREE.MeshStandardMaterial({color:c,metalness:.62,roughness:.32})));
  const rim=(r,l,z)=>at(cyl(r,l,24),0,0,z,Math.PI/2);
  add(blade,0xd69849,...[-1,1].map(dx=>chip(.103,.72,.082,.008).translate(.133*dx,0,0)));
  add(blade,0xbd4427,chip(.566,.152,.254,.016).translate(0,-.264,.046));
  add(blade,0xe4d5ae,chip(.454,.116,.228,.015).translate(0,.192,.02));
  blade.rotation.set(-.21,.51,.46);blade.userData.name='闸刀片';
  add(sensor,0x4b6578,chip(.617,.52,.32,.053),rim(.213,.127,.211));
  add(sensor,0xe7b14f,rim(.223,.045,.275));
  add(sensor,0x092439,rim(.176,.079,.3));
  add(sensor,0x49d9f3,rim(.104,.041,.354));
  sensor.rotation.set(-.33,-.61,.28);sensor.userData.name='探头';
  return {tile,blade,sensor};
}
