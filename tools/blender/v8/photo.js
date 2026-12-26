// 开场那张老照片：车用游戏里正在跑的模型拍，烟和师傅的背影在着色器里画，再一起做旧。不用开 Blender
// 用法：本地打开 v8.html，在控制台里 await (await import('/tools/blender/v8/photo.js')).default()，返回一张 webp 的 dataURL，存成 assets/v8/photo.webp
import { THREE } from '/js/kit.js';
const FS = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 R;
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03+7.)*.27+n3(p*4.1+3.)*.15+n3(p*8.3)*.08;}
float el(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float cp(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,d=b-a;float k=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*k)-mix(r,s,k);}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// 师傅：背对着看照片的人，头低着一点，左手拎着头盔。mt 1 衣服 2 皮肤 3 头发 4 头盔 5 手套和靴子
vec2 body(vec3 p){
  vec3 q=p;q.x+=.018*sin(p.y*2.4);float s=el(q-vec3(0,1.235,0),vec3(.178,.235,.112));
  s=sm(s,cp(q,vec3(-.165,1.415,-.005),vec3(.165,1.405,-.005),.066,.066),.11);s=sm(s,el(q-vec3(0,1.02,0),vec3(.148,.17,.104)),.09);s=sm(s,el(q-vec3(.006,.895,.008),vec3(.172,.135,.124)),.08);
  float l=cp(q,vec3(-.088,.86,0),vec3(-.112,.475,.018),.094,.064);l=sm(l,cp(q,vec3(-.112,.475,.018),vec3(-.120,.12,.035),.066,.053),.03);float r=cp(q,vec3(.092,.86,0),vec3(.108,.480,-.03),.094,.064);r=sm(r,cp(q,vec3(.108,.480,-.03),vec3(.135,.12,.0),.066,.053),.03);s=sm(s,min(l,r),.045);
  float a=cp(q,vec3(-.205,1.405,0),vec3(-.268,1.125,.035),.062,.049);a=sm(a,cp(q,vec3(-.268,1.125,.035),vec3(-.262,.90,-.02),.050,.037),.03);float b=cp(q,vec3(.205,1.395,0),vec3(.262,1.115,.045),.062,.049);b=sm(b,cp(q,vec3(.262,1.115,.045),vec3(.238,.885,-.015),.050,.037),.03);s=sm(s,min(a,b),.045);
  s=sm(s,cp(q,vec3(-.055,1.485,.0),vec3(.055,1.485,.0),.040,.040),.03);
  float fd=fb(vec3(p.x*7.,p.y*15.+p.x*9.*sign(p.x),p.z*6.))-.5,w=exp(-pow((p.y-1.02)*8.,2.))+exp(-pow((p.y-.47)*7.,2.))+exp(-pow((p.y-.16)*8.,2.))+.8*exp(-pow((p.y-1.12)*9.,2.))*step(.2,abs(p.x))+.35;s+=fd*.026*w;
  s=max(s,-(abs(q.y-1.005)-.004)+-.0)*1.;vec2 o=vec2(s,1.);
  vec3 k=p-vec3(.006,1.638,-.030);float nk=cp(p,vec3(0,1.47,.0),vec3(.004,1.58,-.018),.055,.051),hd=el(k,vec3(.080,.112,.098));hd=sm(hd,nk,.04);hd=min(hd,min(el(k-vec3(-.084,-.012,.004),vec3(.014,.030,.020)),el(k-vec3(.084,-.012,.004),vec3(.014,.030,.020))));if(hd<o.x)o=vec2(hd,2.);
  float hr=el(k-vec3(0,.022,.010),vec3(.091,.108,.106));hr=max(hr,-(k.y+.052+.02*cos(k.x*22.)));hr+=(fb(vec3(k.x*60.,k.y*16.,k.z*30.))-.5)*.014;if(hr<o.x)o=vec2(hr,3.);
  float g=min(el(p-vec3(-.262,.845,-.022),vec3(.036,.056,.034)),el(p-vec3(.236,.828,-.018),vec3(.034,.058,.036)));g=min(g,cp(p,vec3(-.262,.93,-.015),vec3(-.262,.89,-.02),.044,.040));g=min(g,cp(p,vec3(.239,.92,-.012),vec3(.238,.88,-.015),.044,.040));float bt=min(cp(p,vec3(-.120,.17,.035),vec3(-.120,.06,.032),.062,.058),cp(p,vec3(.135,.17,.0),vec3(.135,.06,-.004),.062,.058));bt=sm(bt,min(cp(p,vec3(-.122,.035,.045),vec3(-.135,.030,-.12),.045,.042),cp(p,vec3(.137,.035,.010),vec3(.165,.030,-.15),.045,.042)),.04);g=min(g,bt);if(g<o.x)o=vec2(g,5.);
  vec3 e=p-vec3(-.300,.660,.005);float hm=el(e,vec3(.128,.132,.140));hm=max(hm,-el(e-vec3(.02,-.115,-.09),vec3(.10,.09,.10)));float st=min(cp(p,vec3(-.264,.83,-.02),vec3(-.345,.735,.03),.007,.007),cp(p,vec3(-.262,.83,-.02),vec3(-.235,.735,.03),.007,.007));hm=min(hm,st);if(hm<o.x)o=vec2(hm,4.);return o;}
vec3 nr(vec3 p){vec2 e=vec2(.0016,0);return normalize(vec3(body(p+e.xyy).x-body(p-e.xyy).x,body(p+e.yxy).x-body(p-e.yxy).x,body(p+e.yyx).x-body(p-e.yyx).x));}
void main(){vec2 u=v,px=1./R;float as=R.x/R.y;vec3 c=vec3(0);for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);c+=texture2D(t,u+o*px*1.1).rgb;}c/=9.;c=pow(c,vec3(.80))*1.28;
  // 烟：从发动机往上冒，越往上越散，往右飘
  vec2 q=(u-vec2(.470,.640))*vec2(as,1.);float up=clamp(q.y,-.05,1.),cx=.10*up+.55*up*up,wd=.085+.42*up;float pl=exp(-pow((q.x-cx)/wd,2.)*1.6)*smoothstep(-.06,.06,q.y);vec3 sp=vec3((q.x-cx)*5./(1.+up*2.2),q.y*4.2-up*1.2,2.);float f=fb(sp+fb(sp*1.4+4.)*1.6),d=clamp(pl*(f*3.4-.50),0.,1.),li=clamp(.5+(f-fb(sp+vec3(.35,-.30,.2)+fb(sp*1.4+4.)*1.6))*2.4,0.,1.);d=1.-pow(1.-d,2.4);
  c=mix(c,vec3(.90,.84,.74)*(.24+.80*li)+vec3(.55,.28,.10)*exp(-dot(q,q)*70.),d*.94);c+=vec3(.55,.42,.28)*pl*.10;
  // 人
  vec2 s=(u-vec2(.790,.5))*vec2(as,1.);vec3 ro=vec3(0,1.02,4.6),rd=normalize(vec3(s*.350,-1.)),p;float z=3.8,m=0.,mn=1.;for(int i=0;i<110;i++){p=ro+rd*z;p.xz=mat2(.965,-.262,.262,.965)*p.xz;vec2 b=body(p);mn=min(mn,b.x/z*R.y*1.4);if(b.x<.0006){m=b.y;break;}z+=b.x*.72;if(z>5.8)break;}
  float gs=exp(-pow((s.x+.02)*3.0,2.)-pow((u.y-.02)*9.,2.));c*=1.-.55*gs;
  if(m>0.){vec3 n=nr(p);float ck=m>3.5&&m<4.5?1.:0.;vec3 al=m<1.5?vec3(.60,.56,.48):m<2.5?vec3(.52,.38,.28):m<3.5?vec3(.055,.045,.040):m<4.5?vec3(.16,.27,.28):vec3(.10,.085,.075);
    if(m<1.5){float ya=p.y;al=mix(al,vec3(.13,.21,.22),step(abs(p.x),.5)*smoothstep(.004,.0,1.335+.10*abs(p.x)-ya));al=mix(al,vec3(.10,.085,.07),smoothstep(.022,.017,abs(ya-1.0)));al=mix(al,vec3(.13,.21,.22),step(.12,abs(p.x))*step(ya,.86)*smoothstep(.016,.010,abs(abs(p.x)-.165+.03*(ya-.5))));
      if(p.z>0.){vec2 e=(p.xy-vec2(.0,1.195));float a=abs(length((e-vec2(0,.043))/vec2(.88,1.))-.037),b=abs(length((e+vec2(0,.043))/vec2(.95,1.))-.044);al=mix(al,vec3(.12,.17,.18),smoothstep(.0155,.0125,min(a,b)));}} // 背上的 8，和车门上的一样
    if(ck>.5){vec3 e=p-vec3(-.300,.660,.005);al=mix(al,vec3(.72,.66,.55),smoothstep(.030,.026,abs(e.x+.01)));}
    float k=max(0.,dot(n,normalize(vec3(-.75,.55,-.30)))),k2=max(0.,dot(n,normalize(vec3(.8,.5,-.45)))),fl=.5+.5*n.y,fr=pow(1.-max(0.,n.z),2.5),ao=clamp(body(p+n*.05).x/.05,0.,1.)*.6+.4;
    vec3 L=vec3(1.,.90,.74)*k*1.55+vec3(.62,.70,.76)*k2*.62+vec3(.20,.21,.22)*(.35+.65*fl)+vec3(.9,.76,.58)*fr*.42;vec3 g=al*L*ao*1.15;if(ck>.5)g+=vec3(.6)*pow(max(0.,dot(reflect(-normalize(vec3(-.7,.7,.4)),n),vec3(0,0,1))),30.);c=g;}
  else c=mix(c,c*.6,smoothstep(1.,0.,mn)*.5);
  // 做旧：褪成黄褐色，黑的发灰、白的发黄，四角暗，边上漏一点光，几道细划痕
  float y=dot(c,vec3(.32,.55,.13));y=1.-exp(-y*1.75);y=mix(y,smoothstep(0.,1.,y),.55);vec3 o=mix(vec3(.120,.086,.062),vec3(.955,.885,.735),y);c=1.-exp(-c*1.6);o=mix(o,o*.45+c*.62,.26);vec2 w=u-.5;o*=1.-.62*pow(length(w*vec2(1.15,1.1)),2.4);o+=vec3(.30,.13,.03)*pow(max(0.,1.-u.x*3.2),3.)*(.5+.5*sin(u.y*2.4+.4));
  o+=(h1(vec3(floor(u*R*.5),1.))-.5)*.018;for(int i=0;i<4;i++){float a=float(i),x=h1(vec3(a,3.,9.)),l=abs(u.x-x-.012*sin(u.y*3.+a*4.))*R.x;o+=vec3(.20,.18,.14)*smoothstep(1.1,.2,l)*step(.72,n3(vec3(u.y*5.,a*7.,1.)))*.7;}gl_FragColor=vec4(o,1.);}`;
export default async function photo(W = 840, H = 420, q = .80) {
  const { G, frame } = window.JH; window.JH_HOLD = true; const R = window.JH.R, cam = G.camera; if (window.still) window.still('all', { n: 5, fresh: 1 });
  G.camera = () => { G.slow = 0; /* 车是停着的，灯和路面不拖影 */ const c = G.cam, a = new THREE.Vector3(1.6, .35, 0); c.position.set(-12.6, 1.5, 10.2); c.up.set(0, 1, 0); c.clearViewOffset(); c.fov = 35; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.lookAt(a); c.updateMatrixWorld(); G.dist = c.position.distanceTo(a); };
  for (let i = 0; i < 40; i++) frame(1 / 60, i > 30); const src = document.getElementById('gl'), t = new THREE.CanvasTexture(src); frame(1 / 60, true); const bmp = await createImageBitmap(src); G.camera = cam;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const r = new THREE.WebGLRenderer({ canvas: cv, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; const tx = new THREE.CanvasTexture(bmp); tx.flipY = false; const b2 = document.createElement('canvas'); b2.width = bmp.width; b2.height = bmp.height; b2.getContext('2d').drawImage(bmp, 0, 0); tx.dispose(); const T = new THREE.CanvasTexture(b2);
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: T }, R: { value: new THREE.Vector2(W, H) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS }))); r.render(s, new THREE.Camera()); t.dispose(); return cv.toDataURL('image/webp', q);
}
