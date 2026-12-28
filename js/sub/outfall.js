// 第二场船外的东西：断掉的排污管线和水泥管墩、一股一股冲过来的绿水、吸绿水的刻度管。竖着的管口在 sea.js 的 Outfall
import { THREE, V, clamp, damp, mg, at, cyl, box } from '../kit.js';
import { stone, block } from './stone.js';

const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: .9, ...o }), bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const add = (p, g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; p.add(o); return o; };

// ---------- 管墩：一大块水泥，上头托着一截锈管子，两头都断了 ----------
// 细分过的方块，边角磕掉一点。贴图和石头是同一套
function slab(w, h, d, seed) {
  const g = new THREE.BoxGeometry(w, h, d, 10, 20, 8), a = g.attributes.position, r = Math.min(w, d) * .16, q = (x, m) => { const e = m / 2 - r; return Math.abs(x) > e ? Math.sign(x) * (Math.abs(x) - e) : 0; };
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), u = q(x, w), v = q(y, h), t = q(z, d), l = Math.hypot(u, v, t), k = l > r ? r / l : 1, j = 1 + .10 * Math.sin(x * 7 + seed) * Math.sin(y * 5.3 + seed * 2) * Math.sin(z * 6.1); a.setXYZ(i, x - u + u * k * j, y - v + v * k * j, z - t + t * k * j); } g.computeVertexNormals(); return g;
}
export class Piers {
  constructor(root, n) {
    const con = stone({ tone: [2.3, 2.25, 2.05], sc: .20 }), rust = std(0x7a4322, .35, .72, { emissive: 0x160a04, emissiveIntensity: .8 }), dk = std(0x1a1512, .2, .9, { side: THREE.BackSide }), yl = std(0xd7a31c, .1, .6, { emissive: 0x3a2800, emissiveIntensity: .12 }), st = stone({ tone: [1, 1.02, .98] });
    this.p = Array.from({ length: n }, (_, i) => {
      const o = new THREE.Group(); root.add(o); add(o, slab(1.7, 7.4, 2.3, i + 1), con).position.set(0, -.55, -2.35); add(o, slab(2.7, 1.3, 2.9, i + 7), con).position.set(0, -3.75, -2.35); // 墩身、底座
      add(o, mg([at(bx(1.76, .16, 2.36), 0, 1.35, -2.35), at(bx(1.76, .16, 2.36), 0, .75, -2.35)]), yl); // 两道黄箍，远看也认得是管墩
      const R = 1.02, L = 4.6 + (i % 3) * .8, x0 = (i % 2 ? -.5 : .4), pipe = new THREE.CylinderGeometry(R, R, L, 30, 6, true); pipe.rotateZ(Math.PI / 2); const a = pipe.attributes.position; for (let j = 0; j < a.count; j++) { const x = a.getX(j), e = Math.abs(x) / (L / 2); if (e > .9) a.setX(j, x * (1 - .16 * Math.abs(Math.sin(j * 2.7 + i)))); } pipe.computeVertexNormals(); // 断口参差
      const y = 3.7; add(o, pipe, rust).position.set(x0, y, -2.35); add(o, pipe.clone(), dk).position.set(x0, y, -2.35); add(o, mg([-1, 1].map(k => at(new THREE.TorusGeometry(R + .04, .09, 8, 30), x0 + k * L * .27, y, -2.35, 0, Math.PI / 2, 0))), rust);
      block(o, st, V(1.6, -3.7, -1.5), [.7, .5, .6], 3 + i % 3, 8); block(o, st, V(-1.7, -3.8, -1.2), [.5, .4, .5], 1 + i % 3, 8); return o;
    });
  }
  put(i, x) { const o = this.p[i]; o.position.x = x; o.visible = Math.abs(x) < 24; }
}

// ---------- 冲过来的绿水：一前一后两片，墩子背后留出一道没有水流的空当 ----------
export class Surge {
  constructor(root) {
    const u = this.u = { t: { value: 0 }, a: { value: 30 }, b: { value: 40 }, k: { value: 0 }, g: { value: 1 }, w: { value: new THREE.Vector3(99, 99, 99) } };
    this.m = [[-1.75, 1], [1.9, .24]].map(([z, s], i) => {
      const m = add(root, new THREE.PlaneGeometry(44, 15), new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: { ...u, s: { value: s } }, vertexShader: 'out vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `in vec3 p;out vec4 o;uniform float t,a,b,k,g,s;uniform vec3 w;
        float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float wake(float x){return smoothstep(x+.3,x-.9,p.x)*smoothstep(x-10.,x-6.5,p.x)*smoothstep(3.3,2.1,abs(p.y+.35+.22*sin(p.x*1.3+t*3.)+.10*sin(p.x*3.1+t*5.)));}
        void main(){float e=n(vec2(p.y*.7,t*1.3+s*7.))*1.7+n(vec2(p.y*2.3,t*2.6))*.7,x=p.x+e;float d=smoothstep(a,a+2.2,x)*(1.-smoothstep(b-1.6,b+1.2,x));
        float q=n(vec2(p.x*.26+t*2.5,p.y*2.1+s*9.)),r=n(vec2(p.x*.55+t*4.6,p.y*5.2)),f=n(vec2(p.x*1.6+t*7.,p.y*13.)),v=.34*q+.46*r*r*1.5+.5*f*f*f;
        d*=1.-.90*max(wake(w.x),max(wake(w.y),wake(w.z)));d*=smoothstep(6.6,3.6,abs(p.y+.6));float lip=exp(-pow((x-a-1.1)*1.1,2.));
        vec3 c=mix(vec3(.045,.095,.105),vec3(.038,.150,.058),g)*(.42+1.7*v+.5*lip)+mix(vec3(.05,.12,.12),vec3(.10,.30,.055),g)*f*f*(.35+r);o=vec4(c,clamp(d*(.30+.95*v+.3*lip),0.,.90)*k*s);}`
      })); m.position.set(6, 0, z); m.renderOrder = i ? 5 : 1; return m;
    });
  }
  // x0、x1 这股水的头和尾在画面里的横坐标，wake 前面几座墩子在哪，left 水还有多绿
  step(dt, x0, x1, wakes, left, on, near = 0) { this.m[1].material.uniforms.s.value = .24 * (1 - .8 * near); const u = this.u; u.t.value += dt; u.a.value = x0; u.b.value = x1; u.g.value = clamp(left * 1.5); u.k.value = damp(u.k.value, on ? 1 : 0, 5, dt); u.w.value.set(...[0, 1, 2].map(i => wakes[i] ?? 99)); for (const m of this.m) m.visible = u.k.value > .01; }
}

// ---------- 刻度管：绿水沿着刻度往上升 ----------
export class Tube {
  constructor(root, clear = false) {
    const o = this.o = new THREE.Group(), H = .56, R = .105, st = std(0xd8dcdc, .9, .3); this.H = H; root.add(o); o.visible = false;
    add(o, cyl(R * .98, H, 18), new THREE.MeshBasicMaterial({ color: 0x0b1a1c, side: THREE.BackSide })); this.liq = add(o, at(cyl(R * .82, H, 18), 0, H / 2, 0), new THREE.MeshBasicMaterial({ color: clear ? new THREE.Color(.20, .93, 1.36) : new THREE.Color(.26, 1.54, .032) })); this.liq.position.y = -H / 2; add(o, mg([at(cyl(R + .025, .06, 18), 0, H / 2 + .02, 0), at(cyl(R + .025, .06, 18), 0, -H / 2 - .02, 0)]), st);
    const rim = new THREE.MeshBasicMaterial({ color: clear ? 0x6ae5ff : 0xb1f95d });
    add(o, cyl(R + .011, .032, 18), rim).position.y = H / 2 - .029;
    const glint = new THREE.MeshBasicMaterial({ color: 0xf1ffef });
    this.level = add(o, cyl(R * .84, .012, 18), glint);
    add(o, mg([box(.011,H * .83,.006,.003).translate(-.071,0,.083),
      ...Array.from({ length: 7 }, (_, i) => at(bx(i % 2 ? .04 : .075, .009, .005), .039, -H / 2 + H * (i + .6) / 8, R + .01))]), glint);
     const g = add(o, cyl(R, H, 18), std(0xcfe8ea, .1, .08, { transparent: true, opacity: .20, depthWrite: false })); g.renderOrder = 7; this.fill(0);
  }
  fill(k) { this.k = k; this.level.position.y = (k - .5) * this.H; this.level.visible = k > .01; this.liq.scale.y = Math.max(.02, k); this.liq.visible = k > .01; }
}
