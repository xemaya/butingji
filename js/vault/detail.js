// 材质在本地生成，近看才看得见细节。全景保留大齿环和三只钟的轮廓。
import { THREE, TAU, V, cvTex } from '../kit.js';
import { L } from './layout.js';

export function finish(M, base) {
  // 薄油膜只影响反光。把底材的黑白差压小，远处仍然看成一个大面。
  const surface = (input, opacity) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fafafa'; ctx.fillRect(0, 0, 256, 256);
    ctx.globalAlpha = opacity;
    ctx.drawImage(input.image, 0, 0, 256, 256);
    return cvTex(c, .27);
  };
  const oil = surface(base.cast.map, .23), polish = surface(base.dark.roughnessMap, .45);
  for (const k of ['brass', 'bronze', 'face', 'jamb', 'cut', 'steel', 'plate', 'iron', 'pipe']) {
    const m = M[k];
    m.roughnessMap = polish;
    m.roughness = Math.min(1, m.roughness * 1.13);
    m.map = oil;
  }
  M.jamb.color.set(0x526364); M.dark.color.set(0x1a282d);
  M.plate.color.set(0x31464b); M.face.color.set(0x384a4f);
  M.brass.color.set(0xcca35d); M.brass.roughness = .42;
  M.rib.color.set(0x213136); M.steel.color.set(0xb8c0c4);
  M.seam.color.set(0x1e2e34); M.concrete.color.set(0x4e5955);
  M.drawer.color.set(0x241e1b); M.line.color.set(0x221f1b);
  M.floor.color.set(0x291d18); M.drawer.emissive.set(0x090707);

  // 上下相连的宽竖板。横向大块明暗分开，不在背景上重复小图案。
  const m = document.createElement('canvas'); m.width = 128; m.height = 512;
  const g = m.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  for (const [at, c] of [[0,'#2b4246'],[.25,'#56808a'],[.48,'#506d70'],[.79,'#27383a'],[1,'#2b4246']]) grad.addColorStop(at, c);
  g.fillStyle = grad; g.fillRect(0, 0, 128, 512);
  const map = cvTex(m, .091, true); map.offset.set(.4, .53);
  M.plate.color.set(0xc3d0cb); M.plate.map = map;
  M.plate.roughnessMap = null; M.plate.roughness = .77;
}

export function dialFace(material) {
  const c = document.createElement('canvas'); c.width = c.height = 384;
  const g = c.getContext('2d'); g.translate(192, 192); g.rotate(-TAU / 4);
  const ivory = g.createRadialGradient(-60, -48, 10, 0, 0, 193);
  ivory.addColorStop(0, '#fff8d8'); ivory.addColorStop(.72, '#f9e9bf'); ivory.addColorStop(.95, '#c0965e'); ivory.addColorStop(1, '#573819');
  g.fillStyle = ivory; g.fillRect(-192, -192, 384, 384);
  g.strokeStyle = '#735b36'; g.lineWidth = 2;
  for (const r of [142, 160, 168]) {
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  }
  g.fillStyle = '#412b17'; g.font = 'bold 38px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) {
    g.save(); g.rotate(i * TAU / 60);
    if (i % 5 === 0) g.fillRect(-3, -160, 6, 27);
    else g.fillRect(-1, -160, 2, 11);
    g.restore();
  }
  for (const n of [1, 2, 4, 8, 10, 11]) {
    g.fillText(n, 109 * Math.sin(n * TAU / 12), -109 * Math.cos(n * TAU / 12));
  }
  // CylinderGeometry 的表盘是朝 +Z 的上盖，自带完整的正向圆形 UV。
  material.color.set(0xb7b19c);
  material.map = cvTex(c, 1, true);
}

export function lampBeam(b) {
  // 锥体沿灯罩到座位的方向。接近边缘时光线变薄，越靠近灯罩越亮。
  const p = V(...L.lamp), foot = V(L.seat[0], L.wall.floor, L.seat[2] + .3);
  const shaft = new THREE.CylinderGeometry(.17, 1.28, p.distanceTo(foot), 32, 1, true);
  const beam = new THREE.Mesh(shaft, new THREE.ShaderMaterial({
    uniforms: { warm: { value: .1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float edge;varying float y; void main(){vec4 v=modelViewMatrix*vec4(position,1.);edge=max(.0,dot(normalize(normalMatrix*normal),normalize(-v.xyz)));y=uv.y;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform float warm;varying float edge;varying float y;void main(){gl_FragColor=vec4(vec3(1.,.59,.27),warm*edge*edge*(.15+y*y)*smoothstep(.0,.2,y));}',
  }));
  beam.position.lerpVectors(p, foot, .5);
  beam.quaternion.setFromUnitVectors(V(0,1,0), p.sub(foot).normalize());
  b.root.add(beam); b.beam = beam.material.uniforms.warm;
}
