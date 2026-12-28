// 渡鸦的东西：头像（黑鸟红底，和己方的话一眼分得开），和环背后那根通向他们楼里的黑缆。第三场最后看见，第四场剪断
import { THREE, V, TAU, at, cyl, mg } from '../kit.js';
import { chip } from './body.js';
import { TOWER, CROW } from './city.js';
import { axes, deg } from './layout.js';
import { U } from './glsl.js';
export const RAVEN = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" fill="#7d1f1a"/><circle cx="80" cy="80" r="70" fill="#a92b22"/><path transform="translate(17 32)" d="${CROW}" fill="#0b0708"/></svg>`);
export const raven = (text, on) => ({ name: '渡鸦', face: RAVEN, text, mood: 'calm', on });
export const CUTA = deg(72), JOINT = axes(CUTA); // 黑缆搭在环上的哪个角度
const LINE = [JOINT.at(4.12, .66), JOINT.at(4.42, .86), JOINT.at(5.1, .92), JOINT.at(6.7, 1.0), JOINT.at(8.8, .5), JOINT.at(12.7, -.9), V(5.4, -3.4, -26), V(7.4, -4.6, -46), V(9.2, -3.4, -66), V(TOWER.x - .6, .2, TOWER.z + 2.7)];
export class BlackCable {
  constructor(K) {
    const root = this.root = new THREE.Group(), c = this.curve = new THREE.CatmullRomCurve3(LINE, false, 'catmullrom', .4), L = c.getLength(); this.u = { uL: { value: L }, uRv: { value: 1 }, uCut: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...this.u }, vertexShader: 'varying vec2 vU;varying vec3 vN,vE;void main(){vU=uv;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-v.xyz);gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec2 vU;varying vec3 vN,vE;uniform float uL,uT,uRv,uCut;void main(){float x=vU.x*uL,r=abs(dot(normalize(vN),normalize(vE))),f=fract(x/3.1-uT*.62),h=pow(f,9.)*smoothstep(1.,.95,f);float rib=.75+.25*smoothstep(.2,.5,abs(fract(x*7.)-.5));vec3 c=vec3(.012,.012,.014)*rib+vec3(.17,.19,.21)*pow(1.-r,2.6)*rib+vec3(3.6,.34,.18)*h*uRv*(.35+.65*r);gl_FragColor=vec4(c,1.);}` });
    const near = this.near = new THREE.Mesh(new THREE.TubeGeometry(c, 260, .135, 12), m); near.frustumCulled = false; root.add(near);
    // 搭在环上的那一头：铸铁座，两道红箍
    const X = JOINT, M = (g, k) => { const q = new THREE.Mesh(g, k); q.applyMatrix4(new THREE.Matrix4().makeBasis(X.t.clone().negate(), V(0, 1, 0), X.n).setPosition(X.at(4.12, .56))); q.userData.keep = 1; root.add(q); return q; }; this.red = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .13, .08) });
    M(mg([chip(.50, .20, .40, .02), at(cyl(.20, .22, 24), 0, .12, -.04, TAU / 4)]), K.iron); M(mg([-.19, .19].map(x => at(cyl(.035, .06, 6), x, .12, .10))), K.bright); M(at(cyl(.165, .05, 24), 0, .27, -.22, 1.1), this.red);
  }
  dispose() { this.near.geometry.dispose(); this.near.material.dispose(); }
}
