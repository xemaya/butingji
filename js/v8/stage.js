// 夜里的赛道和灯：路面、护墙、铁丝网、看台灯只从两侧和车头前面露出来；灯的位置和 tools/blender/v8/still.py 一致，标杆图也用这一套
import { THREE, V, TAU, clamp, lerp, damp, mod, cvTex, grp } from '../kit.js';
import { rig, aim } from '../light.js';
import { G } from './game.js';
import L from './layout.js';
import { GY, mob } from './body.js';
import { Rival } from './rival.js';
import { garage } from './garage.js';
const NOISE = 'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
// 反射环境：几块看不见的大灯箱，夜空和路面是暗的
function env(r) {
  const s = new THREE.Scene(), add = (w, h, c, k, p, q = V(), e = .2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { c: { value: new THREE.Color(...c).multiplyScalar(k) }, e: { value: new THREE.Vector2(e * Math.min(w, h) / w, e * Math.min(w, h) / h) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform vec2 e;void main(){vec2 k=smoothstep(0.,1.,min(u,1.-u)/e);gl_FragColor=vec4(c*k.x*k.y,1.);}' })); m.position.copy(p); m.lookAt(q); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;${NOISE}
void main(){vec3 q=normalize(d);float y=q.y,a=atan(q.x,q.z);vec3 c=mix(vec3(.030,.044,.062),vec3(.014,.022,.034),smoothstep(0.,.8,y));c=mix(vec3(.030,.031,.034)*(.7+.6*n(vec2(a*6.,y*22.))),c,smoothstep(-.05,.02,y));float g=smoothstep(0.,.05,y)*smoothstep(.42,.05,y);vec2 k=vec2(a*24.,y*46.),f=fract(k)-.5;c+=g*step(.76,h(floor(k)))*exp(-dot(f*vec2(.8,2.),f*vec2(.8,2.))*9.)*mix(vec3(1.,.55,.22),vec3(.45,.68,1.),step(.62,h(floor(k)+9.)))*2.2;gl_FragColor=vec4(c,1.);}` })));
  add(9, 5, [.72, .85, 1], 3.6, V(-8, 9, 8)); add(14, 1.2, [1, .78, .5], 6, V(1, 9, -5), V(0, 1, 0)); add(1.6, 10, [.9, .95, 1], 4.5, V(-11, 3, 3)); add(6, 1.1, [1, .95, .88], 11, V(-.6, -3.2, 9), V(), .35); add(9, 1.0, [.6, .8, 1], 3, V(8, 5, -8)); add(3, 6, [.8, .88, 1], 1.6, V(12, 3, 7));
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .006).texture; p.dispose(); return t;
}
export class Night {
  static env = env;
  constructor(scene) {
    this.bay=garage(scene,GY); this.scene = scene; const K = this.K = rig(scene); K.key.color.set(.88, .95, 1); K.key.shadow.radius = 2.6; K.rim.color.set(.62, .80, 1); K.rim.position.set(6, 3.5, -6);
    this.street = new THREE.DirectionalLight(0xffc48a, 0); // 头顶的暖光；一盏盏扫过去的路灯也是它
    this.pit = new THREE.SpotLight(0xffeedd, 0, 9, .52, .85, 1.4); this.pit.position.set(-.6, -1.15, 5.2); this.pit.target.position.set(.05, .62, .5); // 下前方专门照活塞、连杆、曲轴的一盏
    this.cam = new THREE.PointLight(0xfff4e4, 0, 9, 1.6); scene.add(this.street, this.street.target, this.pit, this.pit.target, this.cam); this.c0 = new THREE.Color(.62, .80, 1); this.c1 = new THREE.Color(1, .93, .82); // 近景跟着镜头的一盏；轮廓光平时发青，后车追上来就换成它的大灯
    // ---- 路和看台：两块大平面，花纹全在着色器里算，跟着速度拉长 ----
    const U = this.u = Object.fromEntries(Object.entries({ r: 0, b: .3, v: 1, k: 0, e: 1, s: 0, cx: V(), finish: 99 }).map(([k, value]) => [k, { value }])), VS = 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', H = `varying vec3 w;uniform float r,b,v,k,e,s,finish;uniform vec3 cx;${NOISE}\nfloat bx(float x,float c,float w){return clamp((w+b-abs(x-c))/(2.*b+.001),0.,1.)*min(1.,w/(b+.001)+step(b,w));}float sq(float x,float f,float q){float a=fract(x*f),m=max(.012,b*f);return smoothstep(.5-q*.5-m,.5-q*.5+m,a)*(1.-smoothstep(.5+q*.5-m,.5+q*.5+m,a));}\n`; // b 是一格快门里跑过的距离：花纹顺着它糊开
    const road = this.road = new THREE.Mesh(new THREE.PlaneGeometry(120, 26).rotateX(-TAU / 4), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: H + `void main(){float x=w.x-r,z=w.z;float g=n(vec2(x*.12,z*9.))*.6+n(vec2(x*.5,z*34.))*.4;vec3 c=mix(vec3(.010,.012,.014),vec3(.040,.043,.047),smoothstep(.3,.7,g));
float ln=smoothstep(.12,.07,abs(z+6.2));c=mix(c,vec3(.44,.44,.40),ln*.8);float cb=smoothstep(8.2,8.25,-z)*smoothstep(9.7,9.65,-z);c=mix(c,mix(vec3(.36,.34,.30),vec3(.34,.030,.016),sq(x,.22,.5)),cb);c=mix(c,vec3(.006,.010,.008)*(.6+g),smoothstep(9.7,9.8,-z));
// 过起终点时棋盘格从前轮下掠过。近景的标记仍服从车速，不按镜头或回合时间跳变。
if(abs(w.x-finish)<1.6 && abs(z)<10.0){
  float flag=mod(floor((w.x-finish)/.8)+floor(z/.8),2.0);
  c=mix(c,mix(vec3(.009),vec3(.61,.6,.5),flag),.90);
}
vec3 vw=normalize(w-cx);float gl=pow(1.-abs(vw.y),3.);float a=fract((w.x-r)*.055)-.5;vec3 li=vec3(.75,.95,1.15)*.55;li+=vec3(1.7,1.32,.86)*s*exp(-a*a*26.)*exp(-abs(z+2.)*.10);li+=vec3(.9,.76,.58)*.6*exp(-pow((z+10.)*.24,2.));
float bm=smoothstep(26.,-6.,w.x)*exp(-pow((z-4.6)*.42,2.))+smoothstep(4.,-30.,w.x)*exp(-pow((z+5.6-w.x*.06)*.30,2.));li+=vec3(5.2,4.7,3.7)*k*k*bm;c*=li;c+=gl*(.5+.7*g)*(vec3(.020,.028,.038)+vec3(.30,.19,.09)*s*exp(-a*a*34.)*.5+vec3(.55,.48,.36)*k*k*bm*.4);
vec2 q=max(vec2(max(-7.1-w.x,w.x-60.),max(-5.-w.z,w.z-2.55)),0.);float d=length(q);c*=mix(.16,1.,smoothstep(0.,1.1,d));c=mix(c,vec3(.006,.009,.013),smoothstep(16.,46.,abs(w.x)));gl_FragColor=vec4(c*e,1.);}` })); road.position.y = GY; scene.add(road);
    const back = this.bg = new THREE.Mesh(new THREE.PlaneGeometry(420, 40), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: H + `void main(){float x=w.x-r,y=w.y-(${GY.toFixed(2)});vec3 c;
vec3 d=(w-cx)/abs(w.z-cx.z);vec3 f=w+d*11.;float fx=f.x-r*.94,fy=f.y;c=mix(vec3(.008,.017,.025),vec3(.013,.024,.032),smoothstep(10.,0.,fy));float st=smoothstep(9.5,8.5,fy);c+=st*vec3(.003,.006,.008)*n(vec2(fx*.4,fy*5.));
for(int i=0;i<3;i++){float o=float(i),kx=mix(.21,.44,o*.5),ky=mix(.95,1.75,o*.5);vec2 q=vec2((fx+o*3.7+floor((fy+o*.9)*ky)*1.37)*kx,(fy+o*.9)*ky),id=floor(q);float q0=h(id+o*17.),q1=h(id+7.),q2=h(id+11.);vec2 p=(fract(q)-.5-vec2(q1-.5,q2-.5)*vec2(.3,.6))/vec2(kx,ky);float wd=.12+h(id+3.)*.55,l=clamp((wd+b*.9-abs(p.x))/(.12+b*1.8),0.,1.)*smoothstep(.050,.014,abs(p.y))*step(.62,q0)*st*smoothstep(1.5,3.2,fy);c+=l*mix(vec3(1.,.55,.22),vec3(.45,.68,1.),step(.62,q1))*mix(.30,1.9,q2*q2)*(1.+1.4*step(.97,q0))/(1.+b*.55);} // 看台上零零散散的灯，跟着速度拉成横条
float a=fract(fx*.055)-.5,lx=clamp((1.3+b-abs(a/.055))/(.08+2.*b),0.,1.);c+=vec3(1.,.78,.46)*(6.*lx*v*smoothstep(.10,.04,abs(fy-8.6))+.16*exp(-abs(fy-8.6)*.6)*exp(-a*a*14.)+.050*exp(-abs(fy-8.6)*.35));
float pw=.05,po=clamp((pw+b*.5-abs(fract(x*.25)*4.-2.))/(b+.02),0.,1.)*min(1.,2.*pw/(b+.001)+step(b,.02))*step(y,6.7);float ra=0.;for(int i=0;i<5;i++)ra=max(ra,smoothstep(.030,.012,abs(y-2.6-.8*float(i))));vec3 pc=vec3(.030,.034,.040)*(1.+5.*s*exp(-a*a*20.)+16.*k*k);c=mix(c,pc,max(po*.9,ra*.85));
if(y<1.9){float g=n(vec2(x*.2,y*6.));vec3 q=mix(vec3(.026,.030,.036),vec3(.056,.060,.068),smoothstep(.3,.7,g));q=mix(q,mix(vec3(.40,.38,.33),vec3(.38,.060,.016),sq(x,.16,.5)),smoothstep(1.02,1.05,y));q=mix(q,vec3(.016,.019,.023),smoothstep(1.52,1.55,y));q*=vec3(.55,.66,.80)+vec3(1.7,1.25,.74)*s*exp(-a*a*20.)+vec3(5.,4.5,3.5)*k*k*(.25+.75*smoothstep(8.,-14.,w.x));c=q*mix(.45,1.,smoothstep(0.,.5,y));}
c=mix(c,vec3(.008,.012,.018),smoothstep(26.,60.,abs(w.x)));gl_FragColor=vec4(c*e,1.);}` })); back.position.set(0, GY + 20, -13); scene.add(back); scene.background = new THREE.Color();
    // 渡鸦的车，从右边车门外侧追上来。两盏灯的光晕挂在大灯前面
    const c = document.createElement('canvas'), N = c.width = c.height = 256, g = c.getContext('2d'), im = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { const r = Math.min(1, Math.hypot(i % N - N / 2 + .5, (i / N | 0) - N / 2 + .5) / (N / 2)), k = (1 - r) ** 2, v = 255 * Math.min(1, Math.exp(-r * r * 160) * 1.1 + .52 * k * k + .20 * k) + Math.random() * .9; im.data.set([v, v * .955, v * .82, 255], i * 4); } g.putImageData(im, 0, 0); const t = cvTex(c, 1, true); this.car = new Rival(); this.riv = this.car.root; this.lamp = this.car.eyes.map(p => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.copy(p); this.riv.add(s); return s; }); scene.add(this.riv); this.ex = 4.6; this.lit = 1; this.tuck = 0;
  }
  // 每帧：路往后跑，路灯扫过去，后车的光越来越亮。o 是演示里临时改的几个量
  step(dt, cam, o = {}) {
    const s = G.sim, m = G.m, play = G.state === 'play' || G.state === 'win', show = !!o.show, xr = G.dark, dim = xr ? (G.rv ? .02 : .22) : o.dim ?? 1, f = show ? null : G.cur, U = this.u, K = this.K, sc = this.scene, nn = this.nn = damp(this.nn || 0, G.near2 ? 1 : 0, 2.2, dt), far = o.far ?? lerp(play ? G.led : 90, 14, nn), /* near2：开场说到渡鸦时，后车的灯亮起来 */ near = this.near = clamp(1 - Math.abs(far) / 100), over = !show && G.over ? clamp(G.ot / 1.9) : 0, p = o.p || (f ? (f.look || f.a()) : V(-.8, .4, .3)), head = f && f.view === 'head' || !show && G.view === 'head';
    const v = o.v ?? (play ? s.speed * .30 : 15) * G.slow; U.r.value = m.road; U.b.value = damp(U.b.value, .004 + v * .010, 8, dt); U.k.value = damp(U.k.value, over ? 1.2 * (1 - over) : near * near, 5, dt); U.v.value = 1; U.cx.value.copy(cam.position); U.e.value = xr ? (G.rv ? .02 : .10) : o.bg ?? 1; sc.background.setRGB(.008, .012, .018).multiplyScalar(U.e.value);
    const a = mod(m.road * .055, 1), w = Math.exp(-(((a - .5) * 5.2) ** 2)); U.s.value = .75; this.street.position.set(lerp(3, (a - .5) * 22, w), 7, lerp(2.5, 4.5, w)); this.street.intensity = ((o.street ?? (head ? .5 : 1.15)) + 1.5 * w * (o.sweep ?? (f || head ? .3 : 1)) * (o.street === 0 ? 0 : 1)) * dim; // 路灯一盏盏从车头扫到车尾
    aim(K, p, o.R || (f ? 2.2 : 6)); K.key.intensity = (o.key ?? (head ? 1.7 : 2.5)) * dim + G.flash * 5; const kk = clamp(U.k.value); K.rim.color.lerpColors(this.c0, this.c1, kk); K.rim.position.set(lerp(6, 8, kk), lerp(3.5, 1.4, kk), lerp(-6, 3.2, clamp(kk * 3))); K.rim.intensity = ((o.rim ?? .85) + 3.8 * kk) * dim; this.pit.intensity = (o.pit ?? (f ? 40 : 96)) * dim;
    this.cam.color.setHex(0xfff4e4); this.cam.position.copy(cam.position).lerp(p, .30).add(V(-1.1, .9, 0)); this.cam.intensity = (f ? (head ? 1.6 : 3.4) * dim : 0); sc.environmentIntensity = damp(sc.environmentIntensity, (o.env ?? 1.3) * dim, 8, dt);
    // ---- 渡鸦的车 ----
    const stripe=s.distance-Math.round(s.distance/s.road.lap)*s.road.lap;
    U.finish.value=play && !show ? -6+stripe*.30 : 99;
    this.bay(s,!!o.inBay);
    // 发车灯、夏夜热浪、左弯冷光和维修区顶灯分别影响实物照明。
    const tone = play ? s.race.id : 0;
    if (tone===1) {
      this.street.color.setHex(0xff994d);
      this.street.intensity *= 1.55;
      K.key.color.setRGB(1,.92,.83);
    } else {
      this.street.color.setHex(0xffc48a);
      K.key.color.setRGB(.88,.95,1);
    }
    if (tone===2 && s.left>0) {
      this.street.color.setHex(0x62c7ff);
      this.street.intensity *= 1.6;
    }
    if (s.stopped || o.inBay) {
      K.key.intensity *= 1.27;
      this.street.color.setHex(0xc2ecff);
      this.street.intensity = 1.55;
    }
    if (tone===4 && s.remaining<600) {
      this.street.intensity += .72 * (1+Math.sin(G.now*15));
    }
    // 同一地面上的远车道。只压缩纵向车距，渡鸦超车时从车头前方掠过，不挡手。
    const R=this.riv, C=this.car;
    const towing=s.stopped || (s.release && s.t-s.release.t<1.15);
    const lane=show? -9.1 : towing ? -9.75 : -8.2-.45*s.bend;
    const scale=4.55;
    const x=show? -7+(far-10)*.55 : -8.9 + far*.68;
    const lit = this.lit = damp(this.lit, !show && G.unlit ? 0 : 1, 7, dt);
    R.position.set(x,GY+.012*Math.sin(G.now*31),lane);
    R.rotation.y=show?0:.013*m.lean;
    R.scale.setScalar(scale);
    R.visible=(play||show) && !s.tease && !o.inBay && !xr && (show||!s.stopped||Math.abs(s.distance-s.pitAt)>130) && x<24 && x>-48;
    if(R.visible){
      C.rotate(show?m.road:s.other);C.light(lit*(o.lamp??1));
      // 重刹前后轮先冒白烟，往车后飘
      if(play && s.smoking && !G.paused){
        this.puff=(this.puff||0)+dt*26;
        while(this.puff>1){this.puff--;const w=Math.random()<.5?.86:3.34;
          const at=R.localToWorld(new THREE.Vector3(w,.12,1.05));
          G.fx.smoke(at,1,.85,{s0:.5,s1:2.6,life:1.1,a:.55,vx:7+Math.random()*3,vy:.9,vz:.5,w:0});}
      }
      this.lamp.forEach(q=>{q.scale.setScalar(.76);q.material.color.setScalar(.62*lit*(o.lamp??1));});
    }
  }
}
