// 几台机器共用的老照片素材：师傅的背影、急诊室门口、8 号车。人和 V8 那张照片里是同一个（同一段造型），车就是 V8 的模型。不用开 Blender
// 用法：打开 v8.html（车要用它的模型），在控制台里
//   const S = await import('/tools/blender/story/photo.js');
//   await S.door()     急诊室门口的老照片：师傅提着工具箱挂牌子，小机器人在旁边，8 号车倒在车库里。存成 assets/story/door.webp
//   await S.master('case' | 'helmet' | 'sign')   只有师傅的背影，透明底，没做旧：提工具箱、拎头盔、抬手挂牌子
//   await S.car()      只有 8 号车，透明底，没做旧
// 返回的都是 webp 的 dataURL。door 可以改：{ W, H, q, who: 要不要师傅, bot: 要不要小机器人, old: 做旧几成 }
import { THREE } from '/js/kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), GY = -2.3, M = 5; // 车的模型里 5 个单位是一米，地面在 -2.3

// ================= 师傅 =================
// 背对着看照片的人。mt 1 衣服 2 皮肤 3 头发 4 头盔或者工具箱 5 手套和鞋。POSE 0 拎头盔（V8 那张） 1 提工具箱 2 提工具箱，右手抬起来挂牌子
export const NOISE = `float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03+7.)*.27+n3(p*4.1+3.)*.15+n3(p*8.3)*.08;}`;
export const MASTER = `float el(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float cp(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,d=b-a;float k=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*k)-mix(r,s,k);}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
const vec3 CS=vec3(-.300,.640,-.01);
vec2 body(vec3 p){
  vec3 q=p;q.x+=.018*sin(p.y*2.4);float s=el(q-vec3(0,1.235,0),vec3(.178,.235,.112));
  s=sm(s,cp(q,vec3(-.165,1.415,-.005),vec3(.165,1.405,-.005),.066,.066),.11);s=sm(s,el(q-vec3(0,1.02,0),vec3(.148,.17,.104)),.09);s=sm(s,el(q-vec3(.006,.895,.008),vec3(.172,.135,.124)),.08);
  float l=cp(q,vec3(-.088,.86,0),vec3(-.112,.475,.018),.094,.064);l=sm(l,cp(q,vec3(-.112,.475,.018),vec3(-.120,.12,.035),.066,.053),.03);float r=cp(q,vec3(.092,.86,0),vec3(.108,.480,-.03),.094,.064);r=sm(r,cp(q,vec3(.108,.480,-.03),vec3(.135,.12,.0),.066,.053),.03);s=sm(s,min(l,r),.045);
  float a=cp(q,vec3(-.205,1.405,0),vec3(-.268,1.125,.035),.062,.049);a=sm(a,cp(q,vec3(-.268,1.125,.035),vec3(-.262,.90,-.02),.050,.037),.03);
  vec3 S=vec3(.205,1.395,0),E=vec3(.262,1.115,.045),W=vec3(.238,.885,-.015);
  #if POSE==2
  S=vec3(.200,1.425,-.01);E=vec3(.335,1.520,-.225);W=vec3(.300,1.700,-.400);
  #endif
  float b=cp(q,S,E,.062,.049);b=sm(b,cp(q,E,W,.050,.037),.03);s=sm(s,min(a,b),.045);
  s=sm(s,cp(q,vec3(-.055,1.485,.0),vec3(.055,1.485,.0),.040,.040),.03);
  float fd=fb(vec3(p.x*7.,p.y*15.+p.x*9.*sign(p.x),p.z*6.))-.5,w=exp(-pow((p.y-1.02)*8.,2.))+exp(-pow((p.y-.47)*7.,2.))+exp(-pow((p.y-.16)*8.,2.))+.8*exp(-pow((p.y-1.12)*9.,2.))*step(.2,abs(p.x))+.35;s+=fd*.026*w;
  s=max(s,-(abs(q.y-1.005)-.004)+-.0)*1.;vec2 o=vec2(s,1.);
  vec3 k=p-vec3(.006,1.638,-.030);float nk=cp(p,vec3(0,1.47,.0),vec3(.004,1.58,-.018),.055,.051),hd=el(k,vec3(.080,.112,.098));hd=sm(hd,nk,.04);hd=min(hd,min(el(k-vec3(-.084,-.012,.004),vec3(.014,.030,.020)),el(k-vec3(.084,-.012,.004),vec3(.014,.030,.020))));if(hd<o.x)o=vec2(hd,2.);
  float hr=el(k-vec3(0,.022,.010),vec3(.091,.108,.106));hr=max(hr,-(k.y+.052+.02*cos(k.x*22.)));hr+=(fb(vec3(k.x*60.,k.y*16.,k.z*30.))-.5)*.014;if(hr<o.x)o=vec2(hr,3.);
  float bt=min(cp(p,vec3(-.120,.17,.035),vec3(-.120,.06,.032),.062,.058),cp(p,vec3(.135,.17,.0),vec3(.135,.06,-.004),.062,.058));bt=sm(bt,min(cp(p,vec3(-.122,.035,.045),vec3(-.135,.030,-.12),.045,.042),cp(p,vec3(.137,.035,.010),vec3(.165,.030,-.15),.045,.042)),.04);
  float g=min(el(p-vec3(-.262,.845,-.022),vec3(.036,.056,.034)),cp(p,vec3(-.262,.93,-.015),vec3(-.262,.89,-.02),.044,.040));
  #if POSE==2
  float h=min(cp(p,W,W+vec3(-.012,.060,-.030),.034,.036),cp(p,W+vec3(-.020,.075,-.040),W+vec3(-.045,.120,-.060),.024,.014));if(h<o.x)o=vec2(h,2.);
  #else
  g=min(g,el(p-vec3(.236,.828,-.018),vec3(.034,.058,.036)));g=min(g,cp(p,vec3(.239,.92,-.012),vec3(.238,.88,-.015),.044,.040));
  #endif
  g=min(g,bt);if(g<o.x)o=vec2(g,5.);
  #if POSE==0
  vec3 e=p-vec3(-.300,.660,.005);float hm=el(e,vec3(.128,.132,.140));hm=max(hm,-el(e-vec3(.02,-.115,-.09),vec3(.10,.09,.10)));float st=min(cp(p,vec3(-.264,.83,-.02),vec3(-.345,.735,.03),.007,.007),cp(p,vec3(-.262,.83,-.02),vec3(-.235,.735,.03),.007,.007));hm=min(hm,st);
  #else
  vec3 e=p-CS;float hm=bx(e,vec3(.088,.095,.235),.012);hm=max(hm,-(abs(e.y-.030)-.0035)*step(.0,1.));hm=min(hm,bx(e+vec3(0,.002,0),vec3(.083,.090,.230),.01));hm=min(hm,bx(e-vec3(0,.032,.070),vec3(.093,.026,.018),.004));hm=min(hm,bx(e-vec3(0,.032,-.090),vec3(.093,.026,.018),.004));
  hm=min(hm,min(cp(e,vec3(.030,.100,-.085),vec3(.036,.178,-.060),.009,.009),min(cp(e,vec3(.030,.100,.085),vec3(.036,.178,.060),.009,.009),cp(e,vec3(.036,.178,-.060),vec3(.036,.178,.060),.012,.012))));
  #endif
  if(hm<o.x)o=vec2(hm,4.);return o;}
vec3 nr(vec3 p){vec2 e=vec2(.0016,0);return normalize(vec3(body(p+e.xyy).x-body(p-e.xyy).x,body(p+e.yxy).x-body(p-e.yxy).x,body(p+e.yyx).x-body(p-e.yyx).x));}
// p 打中的点，m 是什么，v 从眼睛看过去的方向，sun sky 光从哪来（都在他自己的坐标里）
vec3 dress(vec3 p,float m,vec3 v,vec3 sun,vec3 sky,float sh){vec3 n=nr(p);vec3 al=m<1.5?vec3(.60,.56,.48):m<2.5?vec3(.52,.38,.28):m<3.5?vec3(.055,.045,.040):m<4.5?vec3(.16,.27,.28):vec3(.10,.085,.075);
  if(m<1.5){float ya=p.y;al=mix(al,vec3(.13,.21,.22),step(abs(p.x),.5)*smoothstep(.004,.0,1.335+.10*abs(p.x)-ya));
    #if POSE==0
    al=mix(al,vec3(.10,.085,.07),smoothstep(.022,.017,abs(ya-1.0)));al=mix(al,vec3(.13,.21,.22),step(.12,abs(p.x))*step(ya,.86)*smoothstep(.016,.010,abs(abs(p.x)-.165+.03*(ya-.5))));
    #else
    float pa=smoothstep(.985,.980,ya);al=mix(al,vec3(.135,.150,.170)*(.85+.4*fb(p*14.)),pa);al=mix(al,vec3(.20,.13,.08),smoothstep(.022,.017,abs(ya-.985)));
    if(p.z>0.){vec2 k=p.xy-vec2(.085,.80);al=mix(al,vec3(.50,.22,.13)*(.55+.8*fb(vec3(p.x*60.,p.y*9.,1.))),step(abs(k.x+.006*sin(k.y*34.)),.024+.05*(.09-k.y)*.35)*step(-.085+.02*sin(k.x*90.),k.y)*step(k.y,.09));}
    #endif
    if(p.z>0.){vec2 e=(p.xy-vec2(.0,1.195));float a=abs(length((e-vec2(0,.043))/vec2(.88,1.))-.037),b=abs(length((e+vec2(0,.043))/vec2(.95,1.))-.044);al=mix(al,vec3(.12,.17,.18),smoothstep(.0155,.0125,min(a,b)));}}
  float ck=m>3.5&&m<4.5?1.:0.;if(ck>.5){
    #if POSE==0
    vec3 e=p-vec3(-.300,.660,.005);al=mix(al,vec3(.72,.66,.55),smoothstep(.030,.026,abs(e.x+.01)));
    #else
    vec3 e=p-CS;al=vec3(.12,.27,.27);al=mix(al,vec3(.72,.27,.10),smoothstep(.018,.015,abs(e.y+.045)));al=mix(al,vec3(.46,.40,.28),step(abs(e.y-.032),.027)*max(step(abs(e.z-.070),.0185),step(abs(e.z+.090),.0185)));al*=.75+.5*fb(p*24.);
    #endif
  }
  float k=max(0.,dot(n,sun))*sh,k2=max(0.,dot(n,sky)),fl=.5+.5*n.y,fr=pow(1.-max(0.,-dot(n,v)),2.5),ao=clamp(body(p+n*.05).x/.05,0.,1.)*.6+.4;
  vec3 L=vec3(1.,.90,.74)*k*1.75+vec3(.62,.70,.76)*k2*.55+vec3(.20,.21,.22)*(.35+.65*fl)+vec3(.9,.76,.58)*fr*.30;vec3 g=al*L*ao*1.15;if(ck>.5)g+=vec3(.5)*pow(max(0.,dot(reflect(v,n),sun)),26.)*sh;return g;}`;
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HD = pose => `precision highp float;varying vec2 v;uniform vec2 R;uniform vec3 co;uniform mat3 cb;uniform vec2 tn;uniform vec3 sun,sky;\n#define POSE ${pose}\n${NOISE}\n${MASTER}\n
// 眼睛和方向都换到他自己的坐标：脚下是原点，一个单位一米
vec4 him(vec2 u){vec3 rd=normalize(cb*vec3((u*2.-1.)*tn,-1.)),ro=co;vec3 iv=1./rd,a=(vec3(-.55,-.02,-.62)-ro)*iv,b=(vec3(.50,1.95,.42)-ro)*iv,t0=min(a,b),t1=max(a,b);float z=max(max(t0.x,t0.y),max(t0.z,0.)),e=min(t1.x,min(t1.y,t1.z));if(z>e)return vec4(0);for(int i=0;i<140;i++){vec3 p=ro+rd*z;vec2 b=body(p);if(b.x<.0007)return vec4(dress(p,b.y,rd,sun,sky,1.),1.);z+=b.x*.7;if(z>e)break;}return vec4(0);}
vec4 aa(vec2 u){vec4 c=vec4(0);for(int i=0;i<9;i++)c+=him(u+(vec2(float(i%3),float(i/3))-1.)/3./R);return c/9.;}`;

// ================= 做旧 =================
// 褪成黄褐色，黑的发灰、白的发黄，四角暗，边上漏一点光，几道细划痕。和 V8 那张一样
const OLD = `vec3 old(vec3 c,vec2 u,float k){vec3 c0=c;float y=dot(c,vec3(.32,.55,.13));y=1.-exp(-y*1.75);y=mix(y,smoothstep(0.,1.,y),.55);vec3 o=mix(vec3(.120,.086,.062),vec3(.955,.885,.735),y);c=1.-exp(-c*1.6);o=mix(o,o*.45+c*.62,.30);vec2 w=u-.5;o*=1.-.62*pow(length(w*vec2(1.15,1.1)),2.4);o+=vec3(.30,.13,.03)*pow(max(0.,1.-(1.-u.x)*3.2),3.)*(.5+.5*sin(u.y*2.4+.4));
  o+=(h1(vec3(floor(u*R*.5),1.))-.5)*.018;for(int i=0;i<4;i++){float a=float(i),x=h1(vec3(a,5.,2.)),l=abs(u.x-x-.012*sin(u.y*3.+a*4.))*R.x;o+=vec3(.20,.18,.14)*smoothstep(1.1,.2,l)*step(.72,n3(vec3(u.y*5.,a*7.,1.)))*.7;}return mix(pow(1.-exp(-c0*1.5),vec3(.4545)),o,k);}`;

// ================= 门口 =================
const cvs = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tx = (c, srgb = true, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
let sd = 7; const rn = (a = 1, b) => { sd = (sd * 16807) % 2147483647; const k = sd / 2147483647; return b == null ? k * a : a + (b - a) * k; };
function bricks() { // 八层砖，每层四块半；一张颜色一张凹凸
  const W = 1024, H = 768, n = 10, m = 6, h = H / n, w = W / m, B = []; for (let j = 0; j < n; j++) for (let i = -1; i <= m; i++) B.push([(i + (j % 2) * .5) * w, j * h, rn(), rn()]);
  const col = cvs(W, H, x => { x.fillStyle = '#8f8778'; x.fillRect(0, 0, W, H); for (const [a, b, u, k] of B) for (const o of [0, a < 0 ? W : a + w > W ? -W : 0]) { x.fillStyle = `hsl(${12 + u * 12},${26 + k * 16}%,${27 + u * 15}%)`; x.fillRect(a + 5 + o, b + 5, w - 10, h - 10); x.fillStyle = `rgba(0,0,0,${.05 + k * .12})`; for (let q = 0; q < 14; q++) x.fillRect(a + o + rn(w - 20) + 8, b + rn(h - 16) + 7, rn(3, 16), rn(2, 6)); } });
  const bmp = cvs(W, H, x => { x.fillStyle = '#333'; x.fillRect(0, 0, W, H); for (const [a, b, u] of B) for (const o of [0, a < 0 ? W : a + w > W ? -W : 0]) { x.fillStyle = `hsl(0,0%,${62 + u * 30}%)`; x.fillRect(a + 6 + o, b + 6, w - 12, h - 12); } });
  return [col, bmp];
}
const grain = (base, amp, W = 512, H = 512, lines = 0) => cvs(W, H, x => { x.fillStyle = base; x.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${rn() > .5 ? '255,250,235' : '0,0,0'},${rn(amp)})`; const s = rn(1, 9); x.fillRect(rn(W), rn(H), s * (lines ? 14 : 1), s * (lines ? .2 : 1)); } });
const S = (color, roughness = .8, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const box = (w, h, d, m, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
const tube = (P, r, m) => { const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 40, r, 10), m); q.castShadow = true; return q; };
const lathe = (P, m, x, y, z, s = 32) => { const q = new THREE.Mesh(new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), s), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
// 墙在 x = X 那个面上，朝着 -x。里面用自己的坐标：x 往右（世界的 z），y 往上，z 往外
function shop(X) {
  const g = new THREE.Group(), D = 1.3; g.rotation.y = -Math.PI / 2; g.position.x = X + D; const [bc, bb] = bricks(), wall = S(0xffffff, .92, 0, { map: tx(bc, true, 1 / 7.2, 1 / 3.6), bumpMap: tx(bb, false, 1 / 7.2, 1 / 3.6), bumpScale: 5 });
  const s = new THREE.Shape(); s.moveTo(-34, GY); s.lineTo(34, GY); s.lineTo(34, 24); s.lineTo(-34, 24); const hole = (a, b, c, d) => { const p = new THREE.Path(); p.moveTo(a, c); p.lineTo(b, c); p.lineTo(b, d); p.lineTo(a, d); s.holes.push(p); }; const GA = [-5.6, 5.2, GY, 9.6], DO = [8.6, 13.4, GY, 8.6], WI = [18.6, 25, 2.4, 8.4]; hole(...GA); hole(...DO); hole(...WI);
  const w = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false }), wall); w.castShadow = w.receiveShadow = true; g.add(w);
  const con = S(0xb9b09c, .95, 0, { map: tx(grain('#cfc6b2', .10)) }), teal = S(0x2c5655, .6, 0, { map: tx(grain('#ffffff', .10)) }), iron = S(0x2a2c2b, .5, .7), dark = S(0x0b0a09, 1), cream = S(0xe6dcc2, .7);
  for (const [a, b, , d] of [GA, DO, WI]) g.add(box(b - a + 1.2, .8, D + .3, con, (a + b) / 2, d + .4, D / 2 + .12)); g.add(box(WI[1] - WI[0] + 1, .4, D + .7, con, (WI[0] + WI[1]) / 2, WI[2] - .2, D / 2 + .3));
  // 车库：卷上去的门，里头一盏灯，一架工具
  for (let i = 0; i < 4; i++) g.add(box(10.8, .52, .22, teal, -.2, 9.3 - i * .56, .55)); g.add(box(10.8, .3, .4, iron, -.2, 7.15, .55)); const back = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.MeshBasicMaterial({ map: tx(cvs(512, 400, (x, W, H) => { const q = x.createRadialGradient(256, 120, 10, 256, 150, 330); q.addColorStop(0, '#8a6a3c'); q.addColorStop(.35, '#3a2b1a'); q.addColorStop(1, '#0c0906'); x.fillStyle = q; x.fillRect(0, 0, W, H); x.fillStyle = '#120d08'; for (let j = 0; j < 3; j++) { x.fillRect(60, 190 + j * 62, 400, 6); for (let i = 0; i < 12; i++) x.fillRect(70 + i * 32 + rn(8), 190 + j * 62 - rn(12, 44), rn(9, 24), 46); } })) })); back.position.set(-.2, 5, -14); g.add(back); for (const [w, h, d, x, y] of [[.4, 24, 15, -9, 6], [.4, 24, 15, 9.2, 6], [20, .4, 15, 0, 10.6]]) g.add(box(w, h, d, S(0x3a3026, 1), x, y, -7.2));
  g.add(lathe([[0, .9], [.3, .86], [1.1, .1], [1.2, 0]], iron, -.4, 6.0, -5), new THREE.Mesh(new THREE.SphereGeometry(.42, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 1.8) }))); g.children[g.children.length - 1].position.set(-.4, 5.9, -5);
  for (const [w, x] of [[.4, -5.4], [.4, 5]]) g.add(box(w, 12, .5, iron, x, 3.6, .6));
  // 人走的门：木框，上半块玻璃里透着灯
  const wood = S(0x6b4a2c, .7, 0, { map: tx(grain('#d8c8b4', .16, 256, 512, 1)) }), gl = new THREE.MeshBasicMaterial({ map: tx(cvs(200, 220, (x, W, H) => { const q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#e8c27a'); q.addColorStop(1, '#a9793c'); x.fillStyle = q; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(60,34,14,.55)'; x.fillRect(0, 150, W, 70); x.fillRect(20, 96, 46, 60); x.fillRect(120, 110, 30, 50); x.fillStyle = '#c8452c'; x.fillRect(84, 34, 32, 92); x.fillRect(54, 64, 92, 32); })) });
  g.add(box(4.8, 10.9, .35, wood, 11, 3.15, .45)); const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.2), gl); pane.position.set(11, 5.4, .65); g.add(pane); for (const [x, y, w, h] of [[11, 7.6, 3.9, .3], [11, 3.2, 3.9, .3], [9.15, 5.4, .3, 4.6], [12.85, 5.4, .3, 4.6]]) g.add(box(w, h, .2, wood, x, y, .7)); g.add(box(3.4, 3.4, .12, wood, 11, .4, .66), box(.22, .9, .3, S(0xb08a3c, .3, .9), 9.05, 2.4, .85), box(5.6, .5, 1.7, con, 11, GY + .22, D + .5));
  // 窗：木格，里头暗着
  const wg = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6), S(0x1c2626, .08, 0, { envMapIntensity: 1.6 })); wg.position.set(21.8, 5.4, .35); g.add(wg); for (let i = 0; i < 4; i++) g.add(box(.26, 6, .3, cream, 18.7 + i * 2.06, 5.4, .5)); for (let i = 0; i < 3; i++) g.add(box(6.4, .26, .3, cream, 21.8, 2.6 + i * 2.8, .5));
  // 招牌和两盏弯脖子灯
  const bd = tx(cvs(1800, 300, (x, W, H) => { x.fillStyle = '#1f4a49'; x.fillRect(0, 0, W, H); x.strokeStyle = '#e9dcb8'; x.lineWidth = 10; x.strokeRect(22, 22, W - 44, H - 44); x.fillStyle = '#efe3c2'; x.font = '900 188px "Noto Sans SC"'; x.textAlign = 'center'; x.textBaseline = 'middle'; [...'机械急诊室'].forEach((c, i) => x.fillText(c, 480 + i * 260, 158)); x.fillStyle = '#c8452c'; x.fillRect(150, 66, 56, 168); x.fillRect(94, 122, 168, 56); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(20,30,28,${rn(.22)})`; x.fillRect(rn(W), rn(H), rn(2, 26), rn(1, 4)); } }));
  g.add(box(21.6, 3.9, .5, S(0x20302f, .7), 4.1, 12.7, D + .3)); const sg = new THREE.Mesh(new THREE.PlaneGeometry(21, 3.5), S(0xffffff, .55, 0, { map: bd })); sg.position.set(4.1, 12.7, D + .57); sg.receiveShadow = true; g.add(sg);
  for (const x of [-1.5, 9.7]) { g.add(tube([V(x, 16.6, D), V(x, 17.6, D + 1), V(x, 17.4, D + 2.6), V(x, 16.2, D + 3)], .11, iron)); const c = lathe([[0, .7], [.35, .66], [1.05, 0], [1.1, -.05]], teal, x, 15.6, D + 3); c.rotation.x = .25; g.add(c); }
  // 门边的钩子和木牌：师傅正在挂它
  const pl = tx(cvs(360, 220, (x, W, H) => { x.fillStyle = '#d9c49a'; x.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(90,58,24,${rn(.18)})`; x.fillRect(0, rn(H), W, rn(1, 3)); } x.strokeStyle = '#5b3a1c'; x.lineWidth = 8; x.strokeRect(12, 12, W - 24, H - 24); x.fillStyle = '#3a2412'; x.font = '900 118px "Noto Sans SC"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('营业', W / 2, H / 2 + 6); }));
  const P = g.plate = new THREE.Group(), pp = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, .12), [wood, wood, wood, wood, S(0xffffff, .7, 0, { map: pl }), wood]); pp.castShadow = true; P.add(pp, tube([V(-.95, .7, 0), V(-.4, 1.25, 0), V(0, 1.6, 0)], .035, iron), tube([V(.95, .7, 0), V(.4, 1.25, 0), V(0, 1.6, 0)], .035, iron)); P.position.set(14.75, 5.0, D + .35); g.add(P);
  // 墙根：油桶、摞着的旧轮胎、一盆草
  const drum = S(0x9c4a2a, .55, .3, { map: tx(grain('#ffffff', .2)) }); g.add(lathe([[0, 4.3], [1.42, 4.3], [1.5, 4.2], [1.5, 2.9], [1.58, 2.8], [1.5, 2.7], [1.5, 1.5], [1.58, 1.4], [1.5, 1.3], [1.5, .1], [1.42, 0]], drum, 21.4, GY, D + 2.2)); for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(1.35, .62, 14, 36), S(0x1b1a19, .85)); t.rotation.x = Math.PI / 2; t.position.set(-9.6 + rn(-.2, .2), GY + .6 + i * 1.12, D + 2.4 + rn(-.2, .2)); t.castShadow = t.receiveShadow = true; g.add(t); }
  const gr = S(0x4c6a34, .8, 0, { side: THREE.DoubleSide }); g.add(lathe([[0, 1.3], [.75, 1.3], [.85, 1.25], [.6, 0]], S(0xa65f3a, .9), 7.1, GY, D + 1.1)); for (let i = 0; i < 26; i++) { const a = rn(6.28), l = rn(1.2, 2.4), b = new THREE.Mesh(new THREE.ConeGeometry(.13, l, 4), gr); b.position.set(7.1 + Math.cos(a) * .35, GY + 1.2 + l / 2, D + 1.1 + Math.sin(a) * .35); b.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); b.castShadow = true; g.add(b); }
  return g;
}
function ground() { const c = cvs(1024, 1024, (x, W, H) => { x.fillStyle = '#a89d88'; x.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${rn() > .5 ? '240,230,205' : '40,34,26'},${rn(.12)})`; const s = rn(1, 12); x.fillRect(rn(W), rn(H), s, s); } x.strokeStyle = 'rgba(40,32,22,.5)'; for (const k of [256, 768]) { x.lineWidth = 4; x.beginPath(); x.moveTo(k, 0); x.lineTo(k, H); x.moveTo(0, k); x.lineTo(W, k); x.stroke(); } for (let i = 0; i < 9; i++) { const q = x.createRadialGradient(0, 0, 4, 0, 0, 90), a = rn(W), b = rn(H); q.addColorStop(0, 'rgba(30,22,14,.4)'); q.addColorStop(1, 'rgba(30,22,14,0)'); x.save(); x.translate(a, b); x.scale(1, .7); x.fillStyle = q; x.fillRect(-90, -90, 180, 180); x.restore(); } }); const m = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), S(0xffffff, .82, 0, { map: tx(c, true, 8, 8) })); m.rotation.x = -Math.PI / 2; m.position.y = GY; m.receiveShadow = true; return m; }
// 影子替身：画面里看不见，只在地上和墙上留影子
function dummy(F, yaw, pose) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), c = (a, b, r) => { const A = V(...a), B = V(...b), q = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 6, 12), m); q.position.copy(A).add(B).multiplyScalar(.5); q.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); q.castShadow = true; g.add(q); }; c([-.10, .1, 0], [-.09, .86, 0], .075); c([.12, .1, 0], [.09, .86, 0], .075); c([0, .9, 0], [0, 1.36, 0], .16); c([-.17, 1.4, 0], [.17, 1.4, 0], .07); c([0, 1.62, -.03], [0, 1.66, -.03], .095); c([-.2, 1.4, 0], [-.26, .85, 0], .05); if (pose === 2) { c([.2, 1.42, 0], [.335, 1.52, -.225], .055); c([.335, 1.52, -.225], [.29, 1.76, -.42], .045); } else c([.2, 1.4, 0], [.24, .85, 0], .05); const b = new THREE.Mesh(new THREE.BoxGeometry(.18, .19, .47), m); b.position.set(-.3, .64, -.01); b.castShadow = true; g.add(b); g.scale.setScalar(M); g.position.copy(F); g.rotation.y = yaw; return g; }

const quad = (r, fs, u, rt) => { const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ transparent: true, blending: THREE.NoBlending, uniforms: u, vertexShader: VS, fragmentShader: fs }); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, new THREE.Camera()); r.setRenderTarget(null); };
// 镜头换到他自己的坐标里
function eye(cam, F, yaw, sun, sky) { const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw).invert(), o = cam.position.clone().sub(F).applyQuaternion(q).divideScalar(M), b = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q.clone().multiply(cam.quaternion))), h = Math.tan(cam.fov * Math.PI / 360); return { co: { value: o }, cb: { value: b }, tn: { value: new THREE.Vector2(h * cam.aspect, h) }, sun: { value: sun.clone().normalize().applyQuaternion(q) }, sky: { value: sky.clone().normalize().applyQuaternion(q) } }; }
async function save(r, rt, W, H, q) { const b = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, b); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) for (let i = 0, a = (H - 1 - y) * W * 4, d = y * W * 4; i < W * 4; i += 4) { const k = b[a + i + 3] || 1; for (let j = 0; j < 3; j++) im.data[d + i + j] = Math.min(255, b[a + i + j] * 255 / k); im.data[d + i + 3] = b[a + i + 3]; } x.putImageData(im, 0, 0); rt.dispose(); return c.toDataURL('image/webp', q); }
const RT = (W, H, o = {}) => new THREE.WebGLRenderTarget(W, H, { samples: 4, ...o });
// 把车借来用一下，用完放回去
const lend = (s, f) => { const { G, scene } = window.JH, c = G.body.root, vis = c.children.map(o => o.visible); window.JH_HOLD = true; s.environment = scene.environment; s.environmentIntensity = .55; s.add(c); const r = f(c); c.children.forEach((o, i) => o.visible = vis[i]); scene.add(c); return r; };
const SUN = V(-26, 27, 21), SKY = V(-.2, .6, 1);
function lamps(s) { const a = new THREE.DirectionalLight(0xffe6c0, 4.2); a.position.copy(SUN); a.target.position.set(4, 2, 4); a.castShadow = true; a.shadow.mapSize.set(4096, 4096); a.shadow.radius = 5; a.shadow.bias = -.0006; a.shadow.normalBias = .04; Object.assign(a.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26, near: 1, far: 100 }); s.add(a, a.target, new THREE.HemisphereLight(0xcfe0ea, 0x6a5a44, .9)); }
async function robot() { const m = await import('/js/mate.js'), d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:420px;height:420px;z-index:99'; document.body.append(d); const a = m.mountMate(d); a.mood('calm'); a.look(.5, .5, 12); const c = d.querySelector('canvas'), o = document.createElement('canvas'), x = o.getContext('2d'); for (let i = 0; i < 40; i++) { await new Promise(k => setTimeout(k, 250)); o.width = c.width; o.height = c.height; x.drawImage(c, 0, 0); if (i > 14 && o.width > 60 && x.getImageData(o.width >> 1, o.height * .6 | 0, 1, 1).data[3] > 200) break; } d.remove(); return o; } // 等它真画出来再拿

export const SET = { X: 9, F: V(4.9, GY, 14.2), yaw: -1.12, eye: V(-24, 4.8, 29), at: V(5.0, 5.15, 8.4), fov: 28.5, bot: V(4.2, GY, 9.4), size: 4.8 };
export async function door({ W = 1120, H = 560, q = .8, who = 1, bot = 1, old = 1 } = {}) {
  await document.fonts.load('900 60px "Noto Sans SC"', '机械急诊室营业'); const r = window.JH.r, s = new THREE.Scene(), T = SET, cam = new THREE.PerspectiveCamera(T.fov, W / H, .5, 200); cam.position.copy(T.eye); cam.lookAt(T.at); cam.updateMatrixWorld(); s.background = new THREE.Color(.85, .82, .74); lamps(s); s.add(ground(), shop(T.X)); if (who) { s.add(dummy(T.F, T.yaw, 2)); const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tx(cvs(128, 128, x => { const q = x.createRadialGradient(64, 64, 4, 64, 64, 62); q.addColorStop(0, 'rgba(10,8,6,.85)'); q.addColorStop(1, 'rgba(10,8,6,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); })) })); m.rotation.x = -Math.PI / 2; m.position.copy(T.F).y += .03; s.add(m); }
  if (bot) { const t = tx(await robot()), z = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, toneMapped: false, color: 0xd8c8b0 })); z.scale.set(T.size * t.image.width / t.image.height, T.size, 1); z.center.set(.5, .08); z.position.copy(T.bot); s.add(z); const b = new THREE.Mesh(new THREE.SphereGeometry(1.25, 16, 12), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); b.scale.y = 1.2; b.position.copy(T.bot).add(V(0, 1.7, 0)); b.castShadow = true; s.add(b); }
  const a = RT(W * 2, H * 2, { type: THREE.HalfFloatType }); lend(s, () => { r.setRenderTarget(a); r.setClearColor(0, 1); r.clear(); r.render(s, cam); r.setRenderTarget(null); });
  const o = RT(W, H); quad(r, HD(2) + OLD + `uniform sampler2D t;uniform float who,k;void main(){vec3 c=vec3(0);for(int i=0;i<9;i++)c+=min(texture2D(t,v+(vec2(float(i%3),float(i/3))-1.)*.7/R).rgb,vec3(4.));c/=9.;c=pow(c,vec3(.84))*mix(.92,1.75,k);if(who>.5){vec4 m=aa(v);c=mix(c,m.rgb/max(m.a,.001)*mix(.92,1.12,k),m.a);}gl_FragColor=vec4(old(c,v,k),1.);}`, { t: { value: a.texture }, R: { value: new THREE.Vector2(W, H) }, who: { value: who }, k: { value: old }, ...eye(cam, T.F, T.yaw, SUN, SKY) }, o); a.dispose(); return save(r, o, W, H, q);
}
export async function master(pose = 'case', { W = 420, H = 840, q = .86, turn = .26 } = {}) { const cam = new THREE.PerspectiveCamera(23, W / H, .1, 100); cam.position.set(0, 4.9, 24); cam.lookAt(0, 4.75, 0); cam.updateMatrixWorld(); const o = RT(W, H); quad(window.JH.r, HD({ helmet: 0, case: 1, sign: 2 }[pose]) + 'void main(){vec4 m=aa(v);vec3 c=pow(1.-exp(-m.rgb/max(m.a,.001)*1.5),vec3(.4545));gl_FragColor=vec4(c*m.a,m.a);}', { R: { value: new THREE.Vector2(W, H) }, ...eye(cam, V(0, 0, 0), turn, V(-.75, .75, .35), V(.8, .5, .45)) }, o); return save(window.JH.r, o, W, H, q); }
export async function car({ W = 1120, H = 560, q = .84 } = {}) { const r = window.JH.r, s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(31, W / H, .5, 200); cam.position.set(-15, 3.4, 22); cam.lookAt(1.6, .9, 0); lamps(s); const a = RT(W * 2, H * 2, { type: THREE.HalfFloatType }); lend(s, () => { r.setRenderTarget(a); r.setClearColor(0, 0); r.clear(); r.render(s, cam); r.setRenderTarget(null); }); const o = RT(W, H); quad(r, 'varying vec2 v;uniform sampler2D t;uniform vec2 R;void main(){vec4 c=vec4(0);for(int i=0;i<4;i++)c+=texture2D(t,v+(vec2(float(i%2),float(i/2))-.5)*.5/R);c/=4.;vec3 g=pow(1.-exp(-c.rgb/max(c.a,.001)*1.3),vec3(.4545));gl_FragColor=vec4(g*c.a,c.a);}', { t: { value: a.texture }, R: { value: new THREE.Vector2(W, H) } }, o); a.dispose(); return save(r, o, W, H, q); }
