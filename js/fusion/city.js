// 环后面的大窗和窗外的城。城分八片，哪片亮、亮到几成都由 sim 的 show 说了算：一栋一栋地亮，亮满的那一下冲亮再落回来
// 正中一条大街，电从窗下进城就沿着它往前跑，过桥就是江对岸的老城。渡鸦大楼有自己的电，全城黑了它也亮着
import { THREE, V, TAU, at, mg, mesh, clamp } from '../kit.js';
import { chip } from './body.js';
import { U } from './glsl.js';
export const RIVER = [-68, -58], TOWER = V(10.6, -15, -84), HOSPITAL = V(12.6, -15, -45);
const H = 'float h1(float n){return fract(sin(n)*43758.5453);}float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}';
// 某一处在城里第几片：按从窗口望出去的方向分，正中再按江这边、江那边分
const LOTS = 'uniform float uD[8];uniform float uCity,uT;int lot(vec2 q){float d=max(1.,-q.y),t=atan(q.x,d)*57.2958;if(t<-38.)return 0;if(t<-21.)return 1;if(t>38.)return 7;if(t>21.)return 6;if(d>63.)return t<0.?3:4;return t<0.?2:5;}float lamp(vec2 q){return uD[lot(q)];}';
export const lotOf = (x, z) => { const d = Math.max(1, -z), t = Math.atan2(x, d) * 57.2958; return t < -38 ? 0 : t < -21 ? 1 : t > 38 ? 7 : t > 21 ? 6 : d > 63 ? t < 0 ? 3 : 4 : t < 0 ? 2 : 5; };
// 渡鸦的标：和别章同一只黑鸟的侧影
export const CROW = 'M3 25 C9 15 18 11 29 11 C35 3 50 2 58 11 C64 19 74 23 85 30 C98 38 109 48 124 63 L110 60 L118 71 L101 64 L105 73 L89 66 C84 68 80 69 76 69 L78 82 L87 86 L69 86 L74 83 L71 70 L64 70 L63 82 L70 86 L53 86 L59 83 L58 69 C45 65 36 54 34 43 L28 42 L32 37 L26 35 L29 31 L10 34 L25 27 C17 25 10 25 3 25 Z';
const crow = k => { const s = new THREE.Shape(), T = CROW.match(/[MCLZ]|-?[\d.]+/g); let i = 0, c = ''; const n = () => +T[i++] * k, y = () => -T[i++] * k; while (i < T.length) { if (/[A-Z]/.test(T[i])) c = T[i++]; if (c === 'Z') break; if (c === 'M') s.moveTo(n(), y()); else if (c === 'L') s.lineTo(n(), y()); else s.bezierCurveTo(n(), y(), n(), y(), n(), y()); } return s; };
// 雪只落在窗外。每片屋顶的白汽跟该区送电进度走，失电时跟着熄掉。
function winter(root) {
  const flake = new Float32Array(5200 * 3);
  for (let i = 0; i < flake.length; i += 3) {
    flake[i] = ((i * .7548777) % 1) * 136 - 68;
    flake[i + 1] = ((i * .5698403) % 1) * 45;
    flake[i + 2] = -16 - ((i * .61803398) % 1) * 91;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(flake, 3));
  root.add(new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: U.uT },
    vertexShader: `uniform float uT; varying float fade;
      void main(){
        vec3 p=position;
        float speed=2.6+1.2*fract(p.z*.39);
        p.y=mod(p.y-speed*uT,45.)-16.;
        p.x+=1.8*sin(uT*1.4+p.z)+p.y*.49;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(68./max(.1,-v.z),1.,4.);
        fade=.72*(1.-smoothstep(8.,45.,-v.z))*smoothstep(.2,3.,-v.z);
      }`,
    fragmentShader: `varying float fade; void main(){
      gl_FragColor=vec4(.80,.91,1.,fade*(1.-smoothstep(.13,.52,length(gl_PointCoord-.5))));
    }`
  })));
  // 供暖管线沿江分布，整条街的白汽用同一批点绘制。
  const puffs = [], ids = [], heat=new Float32Array(8);
  for (const [x,y,z] of [[-33,-7,-37], [-17,-8,-39], [-9,-5,-46], [11,-4,-45],
    [18,-8,-38], [33,-6,-39], [-4.5,-6.7,-75], [7,-6,-70]]) {
    for (let i = 0; i < 22; i++) {
      puffs.push(x,y,z);ids.push(lotOf(x,z),i/22);
    }
  }
  const clouds = new THREE.BufferGeometry();
  clouds.setAttribute('position',new THREE.Float32BufferAttribute(puffs,3));
  clouds.setAttribute('idPhase',new THREE.Float32BufferAttribute(ids,2));
  root.add(new THREE.Points(clouds, new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{uD:{value:heat},uT:U.uT},
    vertexShader: `uniform float uD[8],uT;attribute vec2 idPhase;varying float haze;
      void main(){
        float f=fract(idPhase.y+uT*.22+position.x);
        vec3 p=position+vec3(-f*f*4.+.22*sin(idPhase.y*58.+uT)*f,f*4.7,0.);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((220.+855.*f)/max(.1,-v.z),1.,52.);
        haze=smoothstep(.8,1.,uD[int(idPhase.x)])*(1.-f)*.37;
      }`,
    fragmentShader: `varying float haze;void main(){
      gl_FragColor=vec4(.77,.82,.89,haze*(1.-smoothstep(.03,.5,length(gl_PointCoord-.5))));
    }`
  })));
  return heat;
}

export class City {
  constructor(K) {
    const root = this.root = new THREE.Group(), n = 1250, g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0);
    const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 vP,vS,vN;varying vec2 vC;varying float vD,vR,vL;${H}${LOTS}void main(){vec4 w=instanceMatrix*vec4(position,1.);vS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=position*vS;vN=normal;vC=instanceMatrix[3].xz;vR=fract(sin(dot(vC,vec2(12.9,78.2)))*43758.5);
float l=lamp(vC),k=h2(vC*.37+3.7)*.84+.05;vL=smoothstep(k-.05,k+.05,l)*(1.+1.6*max(0.,l-1.));vec4 v=modelViewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 vP,vS,vN;varying vec2 vC;varying float vD,vR,vL;uniform float uCity,uT;${H}
void main(){vec3 fog=vec3(.020,.042,.074);float on=vL;vec3 c=vec3(.007,.012,.019)+vec3(.010,.014,.020)*max(vN.y,0.);
if(abs(vN.y)<.5){vec2 q=vec2(abs(vN.x)>.5?vP.z:vP.x,vP.y)/vec2(.20,.27);vec2 i=floor(q),f=fract(q);vec2 aa=fwidth(q);float far=smoothstep(.55,1.3,max(aa.x,aa.y));float w=step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.80);float r=h2(i+vC*1.37+vN.xz*5.);float lit=step(.50+.26*vR,r);vec3 col=mix(vec3(1.45,.86,.36),vec3(.75,.98,1.25),step(.80,fract(r*37.+vR)));float v=mix(w*lit*(.45+1.2*fract(r*91.)),.30*(.64-.30*vR)+.04,far);c+=col*v*on*1.35*smoothstep(4.,30.,vD);
c+=vec3(1.1,.55,.18)*exp(-vP.y*1.3)*.17*on;c+=vec3(.012,.020,.032)*(1.-far*.5)*w*(1.-min(on,1.))*step(.8,r);}
else if(vN.y>.5){vec2 e=abs(vP.xz)/vS.xz;c+=vec3(1.6,.16,.08)*step(.975,vR)*step(length(vP.xz),.12)*step(.5,fract(uT*.6+vR*9.));}
c=mix(c,fog*mix(.35,1.,uCity),smoothstep(24.,128.,vD)*(1.-.55*min(on,1.)));gl_FragColor=vec4(c,1.);}` });
    const b = this.b = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647; let k = 0;
    const keep = [[HOSPITAL.x, HOSPITAL.z, 4.6, 4], [TOWER.x, TOWER.z, 5, 5], [-20, -46, 4.5, 4], [-4.6, -75, 5.6, 5]]; // 地标自己站的地方，和它们朝窗这面
    for (let i = 0; i < 5200 && k < n; i++) {
      const z = -17 - Math.pow(R(), 1.30) * 112, x = (R() * 2 - 1) * (24 - z * .82), ix = Math.round(x / 2.3), iz = Math.round(z / 2.3), gx = ix * 2.3, gz = iz * 2.3; if (ix % 5 === 0 || iz % 6 === 0 || gz > RIVER[0] - 1.6 && gz < RIVER[1] + 1.6) continue; if (keep.some(([a, c, w, d]) => Math.abs(gx - a) < w && gz - c < d + 5 && gz - c > -d)) continue;
      const low = gx > 3 && gx < 12 && gz > -82 && gz < -44, core = Math.exp(-((x - 9) ** 2) / 900 - ((z + 80) ** 2) / 900), near = gz > RIVER[1] ? 1 : 0, old = !near && gx < 0 && gx > -24, tall = near && R() > .72 ? 5 + R() * 7 : 0, h = old || low ? 1.6 + R() * 2.4 : 1.4 + R() * 3.4 + tall + core * (3 + R() * 13) * (R() > .35 ? 1 : .3); b.setMatrixAt(k++, M.compose(V(gx + (R() - .5) * .5, -15, gz + (R() - .5) * .5), new THREE.Quaternion(), V(1.2 + R() * .75, h, 1.2 + R() * .75)));
    }
    b.count = k; b.frustumCulled = false; root.add(b);
    // 地面：路灯连成的街，中间一条大街跑着送进城的光点；江面映着两岸的灯，一座桥横过去
    const gd = new THREE.Mesh(new THREE.PlaneGeometry(320, 200), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 w;varying float d;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;vec4 v=viewMatrix*q;d=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec3 w;varying float d;uniform float uPh,uGo;${H}${LOTS}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 fog=vec3(.020,.042,.074);float l=lamp(w.xz),on=min(l,1.)*(1.+1.2*max(0.,l-1.));vec2 a=abs(fract(w.xz/vec2(11.5,13.8)+.5)-.5)*vec2(11.5,13.8);float st=exp(-a.x*2.4)+exp(-a.y*2.4);vec3 c=vec3(.004,.007,.011);float dots=smoothstep(.30,.0,length(vec2(a.x,(fract(w.z*.62)-.5)*1.6)))+smoothstep(.30,.0,length(vec2(a.y,(fract(w.x*.62)-.5)*1.6)));
float water=smoothstep(${RIVER[0].toFixed(1)}-.2,${RIVER[0].toFixed(1)}+.2,w.z)*smoothstep(${RIVER[1].toFixed(1)}+.2,${RIVER[1].toFixed(1)}-.2,w.z),deck=smoothstep(1.25,1.15,abs(w.x));c+=vec3(1.3,.66,.22)*(st*.20+dots*.62)*on*mix(.9,1.5,smoothstep(.5,1.,uCity))*(1.-water*(1.-deck));
if(water>.01){float up=lamp(vec2(w.x,${(RIVER[0] - 4).toFixed(1)})),dn=lamp(vec2(w.x,${(RIVER[1] + 6).toFixed(1)})),r=n(vec2(w.x*2.6+sin(w.z*3.+uT)*.10,w.z*.35+uT*.12));vec3 q=vec3(.006,.013,.022)+vec3(1.2,.66,.26)*pow(r,3.)*(up*.55*smoothstep(${RIVER[1].toFixed(1)},${RIVER[0].toFixed(1)},w.z)+dn*.18);c=mix(c,q,water*(1.-deck));float rail=smoothstep(.16,.02,abs(abs(w.x)-1.15));c+=vec3(1.5,.92,.42)*rail*water*(.35+1.3*step(.6,fract(w.z*.8)))*max(.10,min(up,1.));}
float av=exp(-w.x*w.x*9.)*step(w.z,-29.),f=fract(-w.z/5.5-uPh*.9),t=pow(f,6.);c+=vec3(2.9,1.75,.62)*av*(t*2.6*uGo+.05);
c=mix(c,fog*mix(.35,1.,uCity),smoothstep(34.,150.,d)*(1.-.4*min(on,1.)));gl_FragColor=vec4(c,1.);}` })); gd.rotation.x = -TAU / 4; gd.position.set(0, -15, -100); root.add(gd);
    // 天：贴着地平线一线冷光，云底被城灯映亮
    const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float uCity,uT;${H}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 r=normalize(d);float y=r.y+.09;vec2 q=r.xz/max(y+.10,.06);float c=n(q*1.1+uT*.01)*.6+n(q*2.7)*.3+n(q*6.)*.1;vec3 k=mix(vec3(.020,.042,.074)*mix(.35,1.,uCity),vec3(.004,.009,.020),smoothstep(-.02,.42,y));k+=vec3(.060,.046,.034)*uCity*smoothstep(.35,.8,c)*exp(-max(y,0.)*5.);gl_FragColor=vec4(k,1.);}` })); sky.renderOrder = -10; root.add(sky);
    // 大窗：竖梃和横梁，把外面的城框住
    const fr = [], RW = 12.5; for (let i = -7; i <= 7; i++) { const a = TAU / 4 + i * .165; fr.push(at(chip(.16, 9.6, .10, .02), 0, 0, 0).translate(RW, 1.6, 0).rotateY(a)); if (i < 7) for (const y of [-1.76, 3.4]) fr.push(at(chip(.10, y < 0 ? .50 : .07, RW * .166, .012), 0, 0, 0).translate(RW, y, 0).rotateY(a + .0825)); }
    root.add(mesh(mg(fr), K.deep, false)); this.marks();
  }
  // 几处认得出来的：医院（白楼、红十字、门廊），水厂（两只圆罐），渡鸦大楼（自己有电，顶上一只红鸟）
  marks() {
    const root = this.root, wall = (c, k) => new THREE.ShaderMaterial({ uniforms: { ...U, uC1: { value: new THREE.Color(...c) }, uK: k }, vertexShader: 'varying vec3 p,n;varying float d;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=normal;vec4 v=modelViewMatrix*vec4(position,1.);d=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec3 p,n;varying float d;uniform vec3 uC1;uniform float uK,uCity;${H}void main(){vec3 c=vec3(.016,.022,.030)*(1.+n.y);if(abs(n.y)<.5){vec2 q=vec2(abs(n.x)>.5?p.z:p.x,p.y+15.)/vec2(.34,.46),i=floor(q),f=fract(q);float w=step(.16,f.x)*step(f.x,.84)*step(.30,f.y)*step(f.y,.78),r=h2(i+7.),h=p.y+15.;w*=1.-.55*step(abs(f.x-.5),.03);vec3 tone=mix(uC1,vec3(1.25,.92,.55),step(.62,fract(r*7.)));c+=tone*w*step(.30,r)*(.18+.85*pow(fract(r*17.),1.6))*smoothstep(r*.8,r*.8+.12,uK);c+=vec3(.05,.058,.062)*(.35+.65*step(.30,f.y))*(.4+.6*exp(-h*.22))*(.35+uK);c+=vec3(.95,.62,.30)*exp(-h*1.1)*.30*uK;}c=mix(c,vec3(.02,.042,.074)*mix(.35,1.,uCity),smoothstep(24.,150.,d)*.6);gl_FragColor=vec4(c,1.);}` }), B = (w, h, d, x, y, z) => at(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z);
    const glow = (g, c) => { const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); q.userData.c = c; root.add(q); return q; };
    // 医院
    const h = HOSPITAL; this.kH = { value: 0 }; root.add(new THREE.Mesh(mg([B(5.2, 8.6, 3, h.x, h.y, h.z), B(2.6, 11.4, 2.6, h.x + .8, h.y, h.z - .4), B(7.4, 3.2, 3.6, h.x, h.y, h.z + .3)]), wall([1.15, 1.25, 1.15], this.kH)));
    this.cross = glow(mg([B(1.5, .5, .1, h.x + .8, h.y + 9.7, h.z + .98), B(.5, 1.5, .1, h.x + .8, h.y + 9.2, h.z + .98)]), [3.4, .35, .25]); this.gate = glow(mg([B(2.6, .07, 1.3, h.x - 1, h.y + 1.16, h.z + 2.7), ...[-.75, -.25, .25, .75].map(x => B(.42, .92, .05, h.x - 1 + x, h.y, h.z + 2.14))]), [2.3, 1.75, 1.0]); this.sign = glow(mg([B(.62, .2, .08, h.x - 1, h.y + 1.62, h.z + 3.1), B(.2, .62, .08, h.x - 1, h.y + 1.41, h.z + 3.1)]), [4.4, .42, .30]);
    root.add(new THREE.Mesh(mg([B(2.9, .13, 1.5, h.x - 1, h.y + 1.24, h.z + 2.7), ...[-1.3, 1.3].map(x => B(.09, 1.2, .09, h.x - 1 + x, h.y, h.z + 3.35))]), new THREE.MeshBasicMaterial({ color: 0x0c1216 })));
    { const m = this.pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){float r=length(u);gl_FragColor=vec4(vec3(1.1,.72,.36)*k*.55*pow(max(0.,1.-r),2.),1.);}' })); m.rotation.x = -TAU / 4; m.position.set(h.x - 1, h.y + .04, h.z + 4.2); root.add(m); }
    // 门口停着一辆救护车
    const am = [h.x + 1.9, h.z + 3.7]; root.add(new THREE.Mesh(mg([B(1.15, .58, .52, am[0], h.y + .12, am[1]), B(.34, .40, .50, am[0] - .74, h.y + .12, am[1])]), new THREE.MeshBasicMaterial({ color: 0x2c3438 })), new THREE.Mesh(mg([B(.9, .09, .54, am[0], h.y + .36, am[1])]), new THREE.MeshBasicMaterial({ color: 0x8c2014 }))); this.bea = glow(mg([B(.22, .09, .3, am[0] - .2, h.y + .70, am[1])]), [.4, 1.2, 5.0]);
    // 水厂
    this.kP = { value: 0 }; const tank = [-1.5, 1.5].map(x => at(new THREE.CylinderGeometry(1.25, 1.35, 4.6, 24), -20 + x, -12.7, -46)); root.add(new THREE.Mesh(mg([...tank, B(5.4, 2.0, 2, -20, -15, -43.6)]), wall([.55, 1.1, 1.35], this.kP))); this.pump = glow(mg([-1.5, 1.5].map(x => at(new THREE.TorusGeometry(1.28, .06, 6, 32), -20 + x, -10.4, -46, TAU / 4))), [.5, 2.0, 2.6]);
    // 渡鸦大楼：uK 从下往上亮到第几成
    const t = TOWER, tm = this.tower = new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: 1 } }, vertexShader: 'varying vec3 p,n;varying float d;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=normal;vec4 v=modelViewMatrix*vec4(position,1.);d=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec3 p,n;varying float d;uniform float uK,uCity;${H}void main(){vec3 c=vec3(.010,.012,.018)*(1.+n.y);float y=(p.y+15.)/28.;if(abs(n.y)<.5){vec2 q=vec2(abs(n.x)>.5?p.z:p.x,p.y+15.)/vec2(.42,.62),i=floor(q),f=fract(q);float w=step(.10,f.x)*step(f.x,.90)*step(.26,f.y)*step(f.y,.78),on=step((i.y+.5)*.62/28.,uK);c+=mix(vec3(1.35,.42,.28),vec3(1.3,1.0,.85),step(.62,h2(i)))*w*on*(.12+.95*pow(h2(i+3.),2.));c+=vec3(1.7,.10,.06)*on*step(.90,fract(q.y/7.));c+=vec3(.9,.08,.05)*on*smoothstep(.96,1.,abs(fract(p.x*.1923)-.5)*2.)*.5;}c=mix(c,vec3(.02,.042,.074)*mix(.35,1.,uCity),smoothstep(24.,170.,d)*.35);gl_FragColor=vec4(c,1.);}` });
    root.add(new THREE.Mesh(mg([B(5.2, 19, 5.2, t.x, t.y, t.z), B(4.0, 25, 4.0, t.x, t.y, t.z), B(2.6, 28, 2.6, t.x, t.y, t.z)]), tm));
    this.bird = glow(new THREE.ShapeGeometry(crow(.032), 8).translate(t.x - 2.05, t.y + 23.6, t.z + 2.12), [5.2, .34, .18]); { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 4.2), new THREE.MeshBasicMaterial({ color: 0x060304 })); p.position.set(t.x, t.y + 22.2, t.z + 2.06); root.add(p); };
    this.heating=winter(root); this.rk = 1;
  }
  // rk：渡鸦大楼还亮着几成
  frame(dt, s) {
    const D = U.uD.value;
    for(let i=0;i<8;i++){
      const h=s.heating?.[i]??D[i];
      this.heating[i]+=(Math.min(1,h)-this.heating[i])*(1-Math.exp(-dt*4));
    }
    const set = (m, k) => { const c = m.userData.c, v = .03 + k; m.material.color.setRGB(c[0] * v, c[1] * v, c[2] * v); }; this.kH.value = Math.min(1, s.lotK ? s.lotK(5) : D[5]); this.kP.value = Math.min(1, D[1]); set(this.cross, Math.max(.22, Math.min(1.5, this.kH.value * 1.1))); const op = this.kH.value > .9 ? 1 : 0; set(this.gate, op); set(this.sign, op || .3); this.pool.material.uniforms.k.value = op; set(this.bea, .5 + .5 * Math.sin(U.uT.value * 9)); set(this.pump, D[1]);
    this.tower.uniforms.uK.value = this.rk; set(this.bird, clamp((this.rk - .72) * 4));
  }
}
