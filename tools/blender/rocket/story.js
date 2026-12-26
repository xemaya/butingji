// 火箭这一关故事用的图：师傅的四张头像、开场四张配图、结算页那只铜圈。全在着色器里画，不用开 Blender
// 用法：本地打开 rocket.html，在控制台里 const S = await import('/tools/blender/rocket/story.js')
//   await S.face('calm' | 'alert' | 'panic' | 'joy')   256×256，透明底，返回 canvas
//   S.photo()  S.city()  S.igniter()   await S.burn()   840×420
//   await S.ring()                                      256×256，透明底
// 存进 assets/rocket/story/：shifu-*.webp、photo/city/igniter/burn.webp、ring-8.webp
import { THREE } from '/js/kit.js';

const LIB = `precision highp float;varying vec2 v;uniform vec2 R;uniform float M;uniform sampler2D T;
#define ss smoothstep
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03+7.)*.27+n3(p*4.1+3.)*.15+n3(p*8.3)*.08;}
float el(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float cp(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,d=b-a;float k=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*k)-mix(r,s,k);}
float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float b2(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float cy(vec3 p,float r,float h,float k){vec2 q=vec2(length(p.yz)-r,abs(p.x)-h)+k;return length(max(q,0.))+min(max(q.x,q.y),0.)-k;} // 沿 x 的圆柱
float to(vec3 p,float a,float b){return length(vec2(length(p.xz)-a,p.y))-b;}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
mat2 ro(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec2 mn(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec3 tone(vec3 c){c=max(c,0.);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
`;

// ---------------- 头像 ----------------
// 白头盔，面罩里只看得见映着的东西：平常绿仪表，着急橙火光，慌了红灯，高兴一道蓝地平线
const FACE = LIB + `
vec3 hd(vec3 p){p.y-=.02;if(M>1.5&&M<2.5){p.xy*=ro(-.20);p.yz*=ro(-.10);}if(M>2.5){p.xy*=ro(.10);p.yz*=ro(.10);}if(M>.5&&M<1.5){p.xz*=ro(.10);p.yz*=ro(-.06);}p.xz*=ro(.34);return p;}
float rg(vec3 q){return b2(q.xy-vec2(.02,.05),vec2(.475,.315),.24);}
float fist(vec3 p,float th){float d=bx(p,vec3(.15,.15,.13),.07);for(int i=0;i<4;i++){float y=.105-.07*float(i);d=sm(d,cp(p,vec3(-.13,y,.12),vec3(.10,y,.14),.045,.045),.02);}d=sm(d,cp(p,vec3(.02,.10,.05),vec3(.02,.36,.02),.062,.055),.05);return sm(d,cp(p,vec3(.02,-.14,-.02),vec3(.10,-.5,-.10),.125,.15),.05);}
vec2 map(vec3 p){
  vec3 q=hd(p);float g=rg(q);vec2 o=vec2(1e3,0);
  float sh=el(q-vec3(0,.06,0),vec3(.70,.66,.70));if(q.z>0.){float e=ss(.10,.02,abs(g-.03));sh-=.040*e;sh+=.028*ss(.0,-.03,g);}o=vec2(sh,q.z>0.&&g<0.?3.:q.z>0.&&g<.065?2.:1.);
  vec3 a=q;a.x=abs(a.x)-.69;o=mn(o,vec2(cy(a-vec3(0,.02,-.02),.185,.055,.03),4.));o=mn(o,vec2(cy(a-vec3(.05,.02,-.02),.105,.04,.02),5.));
  o=mn(o,vec2(to(p-vec3(0,-.60,0),.44,.060),5.));o=mn(o,vec2(to(p-vec3(0,-.70,0),.50,.050),4.));
  float b=el(p-vec3(0,-1.16,-.05),vec3(.98,.52,.50));b=sm(b,cp(p,vec3(-.72,-.98,0),vec3(-.95,-1.5,.1),.24,.2),.2);b=sm(b,cp(p,vec3(.72,-.98,0),vec3(.95,-1.5,.1),.24,.2),.2);o=mn(o,vec2(b*.9,6.));
  vec3 s=p-vec3(-.02,-1.02,.44);s.yz*=ro(.35);o=mn(o,vec2(bx(s,vec3(.24,.15,.06),.04),7.));
  if(M>2.5)o=mn(o,vec2(fist(p-vec3(.66,-.60,.52),1.),8.));
  if(M>.5&&M<1.5){vec3 w=p-vec3(.60,-.74,.56);o=mn(o,vec2(bx(w,vec3(.24,.10,.13),.03),9.));o=mn(o,vec2(bx(w-vec3(-.02,.12,0),vec3(.10,.05,.07),.02),10.));vec3 h=p-vec3(.66,-.44,.50);float f=bx(h,vec3(.17,.085,.14),.06);for(int i=0;i<4;i++){float x=-.12+.08*float(i);f=sm(f,cp(h,vec3(x,.0,.10),vec3(x-.02,-.05,.24),.048,.042),.02);}f=sm(f,cp(h,vec3(.05,.03,-.08),vec3(.34,.10,-.4),.13,.16),.06);o=mn(o,vec2(f,8.));}
  return o;}
vec3 nr(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
float sha(vec3 p,vec3 l){float k=1.,t=.03;for(int i=0;i<22;i++){float d=map(p+l*t).x;k=min(k,9.*d/t);t+=clamp(d,.02,.14);if(k<.01||t>2.)break;}return clamp(k,0.,1.);}
vec3 studio(vec3 r){float a=ss(.55,.95,dot(r,normalize(vec3(-.55,.62,.55)))),b=ss(.80,.97,dot(r,normalize(vec3(.85,.25,.35))));return mix(vec3(.05,.07,.09),vec3(.42,.48,.52),ss(-.3,.9,r.y))+vec3(1.,.94,.84)*a*1.7+vec3(.45,.75,.80)*b*.9;}
vec3 seen(vec2 u,vec3 r){ // 面罩上映着什么。u 是面罩上的位置，左右 -1 到 1
  vec3 c=vec3(.006,.010,.014);float w=1.;
  if(M<.5){vec3 g=vec3(.16,1.,.42);for(int i=0;i<2;i++){vec2 e=(u-vec2(i==0?-.40:.22,.02))*vec2(1.3,1.);float l=length(e),a=atan(e.x,-e.y);c+=g*1.1*ss(.045,.015,abs(l-.32));c+=g*.55*ss(.03,.01,abs(l-.23))*step(.35,fract(a*3.2));vec2 n=ro(i==0?.7:-.5)*e;c+=vec3(.8,1.,.7)*1.5*ss(.03,.012,abs(n.x))*step(0.,n.y)*step(n.y,.24);}for(int i=0;i<4;i++){float x=.60+.09*float(i),h=.12+.22*fract(float(i)*.37+.4);c+=g*1.2*ss(.032,.018,abs(u.x-x))*step(-.28,u.y)*step(u.y,-.28+h*1.4);}c+=g*.10*exp(-dot(u,u));}
  else if(M<1.5){float f=fb(vec3(u.x*2.6,u.y*1.7-1.,1.7)+fb(vec3(u*3.,4.)))*1.5,y=u.y+.62-f*.75+.32*abs(u.x);c+=mix(vec3(2.1,.36,.03),vec3(2.7,1.7,.55),ss(.05,-.45,y))*ss(.22,-.16,y);c+=vec3(1.0,.28,.04)*.5*exp(-pow((u.y+.35)*1.6,2.));}
  else if(M<2.5){vec2 e=u-vec2(-.18,.12);float l=length(e*vec2(1.15,1.));c+=vec3(2.6,.10,.05)*ss(.30,.24,l)+vec3(1.6,.9,.8)*ss(.13,.03,length(e-vec2(-.06,.08)))+vec3(1.2,.03,.02)*exp(-l*l*3.6)*.9;float a=atan(e.y,e.x);c+=vec3(1.3,.05,.03)*ss(.36,.42,l)*ss(1.1,.5,l)*ss(.55,.95,cos(a*2.+.7))*.8;}
  else{vec2 e=u-vec2(.05,-1.75);float l=length(e);c+=vec3(.03,.22,.52)*ss(1.80,1.50,l)*(.75+.8*fb(vec3(u*5.,3.)));c+=vec3(.35,.85,1.5)*exp(-pow((l-1.80)*13.,2.))*1.7;c+=vec3(.08,.26,.60)*exp(-max(l-1.80,0.)*5.)*step(1.80,l);vec2 k=u-vec2(-.42,.18);c+=vec3(2.6,2.2,1.5)*exp(-dot(k,k)*70.)+vec3(.9,.6,.3)*exp(-dot(k,k)*9.)*.5;}
  return c;}
vec4 shot(vec2 s){
  vec3 o=vec3(0,-.16,4.4),d=normalize(vec3(s*.268,-1.)),p;float z=3.,m=0.;for(int i=0;i<120;i++){p=o+d*z;vec2 h=map(p);if(h.x<.0008){m=h.y;break;}z+=h.x*.75;if(z>6.4)break;}
  if(m<.5)return vec4(0);vec3 n=nr(p),q=hd(p),k=normalize(vec3(-.55,.66,.62)),r=reflect(d,n);float sh=sha(p+n*.004,k),ao=clamp(map(p+n*.09).x/.09,0.,1.)*.55+.45,fr=pow(1.-max(0.,-dot(d,n)),4.);
  vec3 a=vec3(.84,.83,.78);float g=.55,sp=.5;
  if(m<1.5){float x=abs(q.x);a=vec3(.86,.85,.80);if(q.y>.02){a=mix(a,vec3(.74,.13,.02),ss(.150,.142,x)*ss(.076,.084,x));a=mix(a,vec3(.03,.14,.16),ss(.050,.042,x));}a*=.97-.10*ss(.55,.75,fb(q*7.));float c=ss(.006,.002,abs(q.y+.30+.02*q.z))*step(q.z,.2);a*=1.-.5*c;sp=.9;} // 白漆，中间两道橙一道青，有点旧
  else if(m<2.5){a=vec3(.045,.05,.052);sp=.5;}else if(m<4.5&&m>3.5){a=vec3(.045,.23,.24);sp=.7;}else if(m<5.5&&m>4.5){a=vec3(.46,.48,.48);sp=1.2;}
  else if(m<6.5&&m>5.5){a=vec3(.70,.20,.035);float x=abs(p.x);a=mix(a,vec3(.80,.78,.70),ss(.40,.41,x)*ss(.52,.51,x));a*=.86+.28*fb(p*vec3(6.,11.,6.));sp=.12;}
  else if(m<7.5&&m>6.5){vec3 s=p-vec3(-.02,-1.02,.44);a=vec3(.13,.15,.15);vec2 e=s.xy;a+=vec3(.2,1.2,.5)*ss(.026,.018,length(e-vec2(-.13,.04)))*step(M,1.9)+vec3(1.6,.3,.1)*ss(.026,.018,length(e-vec2(-.13,.04)))*step(1.9,M)*step(M,2.5);a+=vec3(.7,.65,.5)*ss(.012,.006,abs(e.y+.05))*step(abs(e.x),.16);sp=.5;}
  else if(m<8.5&&m>7.5){a=vec3(.80,.79,.73);a=mix(a,vec3(.70,.20,.035),step(p.y,M>2.5?-.86:-9.));sp=.15;}else if(m<9.5&&m>8.5){a=vec3(.10,.12,.12);sp=.4;}else if(m>9.5){a=vec3(1.1,.16,.05);sp=.6;}
  vec3 L=vec3(1.18,1.05,.86)*max(0.,dot(n,k))*sh*1.55+vec3(.34,.50,.56)*(.5+.5*n.y)*.62+vec3(.36,.72,.78)*pow(max(0.,dot(n,normalize(vec3(.92,.12,-.35)))),2.)*.9+vec3(.40,.24,.14)*max(0.,-n.y)*.4;
  vec3 mood=M<.5?vec3(.05,.22,.10):M<1.5?vec3(1.0,.36,.07):M<2.5?vec3(1.05,.09,.05):vec3(.10,.34,.62);L+=mood*max(0.,dot(n,normalize(vec3(.25,-.35,.85))))*(M<.5?.6:.62);
  vec3 c=a*L*ao;c+=studio(r)*sp*(.045+.55*fr)*ao+vec3(1.,.95,.85)*pow(max(0.,dot(r,k)),m<1.5?160.:40.)*sp*1.2*sh;
  if(m>2.5&&m<3.5){vec2 u=(q.xy-vec2(.02,.05))/vec2(.475,.375);float e=ss(0.,-.07,rg(q));c=seen(u,r)*mix(.4,1.,e)+studio(r)*(.05+.6*fr);c+=vec3(.9,1.,1.)*ss(.05,.02,abs(length(q.xy-vec2(.12,-.35))-.70))*ss(-.42,-.20,q.x)*ss(-.02,-.14,q.x)*ss(.0,.1,q.y)*.55;}
  return vec4(tone(c*1.02),1.);}
void main(){vec4 c=vec4(0);for(int i=0;i<9;i++){vec2 o=(vec2(float(i%3),float(i/3))-1.)/3.;vec4 k=shot((v-.5+o/R)*2.);c+=vec4(k.rgb*k.a,k.a);}c/=9.;gl_FragColor=vec4(c.rgb/max(c.a,1e-3),c.a);}`;

// ---------------- 老照片：急诊室门口，师傅踩着凳子在挂牌子，门边停着 8 号车 ----------------
const PHOTO = LIB + `
vec2 man(vec3 p){ // 背对着看照片的人，左手扶着牌子，右手拿锤子。1 衣服 2 皮肤 3 头发 6 靴子 7 锤子
  vec3 q=p;float s=el(q-vec3(0,1.235,0),vec3(.180,.235,.115));s=sm(s,cp(q,vec3(-.17,1.43,-.01),vec3(.17,1.42,-.01),.066,.066),.11);s=sm(s,el(q-vec3(0,1.02,0),vec3(.150,.17,.106)),.09);s=sm(s,el(q-vec3(0,.895,.008),vec3(.170,.135,.124)),.08);
  float l=cp(q,vec3(-.088,.86,0),vec3(-.105,.475,.01),.094,.064);l=sm(l,cp(q,vec3(-.105,.475,.01),vec3(-.115,.10,.03),.066,.055),.03);float r=cp(q,vec3(.092,.86,0),vec3(.112,.480,-.02),.094,.064);r=sm(r,cp(q,vec3(.112,.480,-.02),vec3(.140,.10,.02),.066,.055),.03);s=sm(s,min(l,r),.045);
  float a=cp(q,vec3(-.205,1.42,0),vec3(-.375,1.56,-.10),.064,.052);a=sm(a,cp(q,vec3(-.375,1.56,-.10),vec3(-.36,1.86,-.20),.052,.040),.03);float b=cp(q,vec3(.205,1.41,0),vec3(.445,1.50,-.04),.064,.052);b=sm(b,cp(q,vec3(.445,1.50,-.04),vec3(.40,1.77,-.10),.052,.040),.03);s=sm(s,min(a,b),.05);s=sm(s,cp(q,vec3(-.055,1.49,0),vec3(.055,1.49,0),.042,.042),.03);
  s+=(fb(vec3(p.x*8.,p.y*16.,p.z*6.))-.5)*.022;vec2 o=vec2(s,1.);
  vec3 k=p-vec3(-.01,1.655,-.045);k.yz*=ro(.30);float h=el(k,vec3(.081,.112,.098));h=sm(h,cp(p,vec3(0,1.48,0),vec3(0,1.60,-.02),.055,.052),.04);h=min(h,min(el(p-vec3(-.36,1.90,-.21),vec3(.040,.055,.035)),el(p-vec3(.40,1.81,-.11),vec3(.042,.050,.042))));o=mn(o,vec2(h,2.));
  float hr=el(k-vec3(0,.022,.012),vec3(.092,.108,.107));hr=max(hr,-(k.y+.05));o=mn(o,vec2(hr,3.));float bt=min(el(p-vec3(-.115,.055,-.02),vec3(.058,.075,.13)),el(p-vec3(.140,.055,-.03),vec3(.058,.075,.13)));o=mn(o,vec2(bt,6.));
  float hm=cp(p,vec3(.40,1.72,-.10),vec3(.42,2.02,-.14),.013,.013);hm=min(hm,bx(p-vec3(.42,2.03,-.15),vec3(.030,.030,.075),.01));return mn(o,vec2(hm,7.));}
float wh(vec3 p,float r,float w){return max(length(p.xy)-r,abs(p.z)-w)-.02;}
vec2 car(vec3 p){ // 侧面朝着我们。10 车身 11 轮胎 12 轮毂 13 金属
  float y=p.y-.58;float b=bx(vec3(p.x+.45,y-.03,p.z),vec3(1.62,.27,.50),.20);b=sm(b,el(vec3(p.x-1.10,y+.02,p.z),vec3(1.05,.34,.52)),.22);b=sm(b,el(vec3(p.x-.62,y-.24,p.z),vec3(.62,.24,.36)),.16);b=max(b,-el(vec3(p.x+.02,y-.44,p.z),vec3(.42,.26,.34)));
  float f=max(max(length(vec2(p.x+1.38,p.y-.42))-.50,-(length(vec2(p.x+1.38,p.y-.42))-.43)),-(p.y-.45));f=max(f,abs(p.z-.52)-.16)-.012;float g=max(max(length(vec2(p.x-1.42,p.y-.44))-.54,-(length(vec2(p.x-1.42,p.y-.44))-.47)),-(p.y-.42));g=max(g,abs(p.z-.54)-.17)-.012;b=min(b,min(f,g));vec2 o=vec2(b,10.);
  float z=abs(p.z)-.55;vec3 w1=vec3(p.x+1.38,p.y-.38,z),w2=vec3(p.x-1.42,p.y-.40,z);o=mn(o,vec2(min(wh(w1,.35,.09),wh(w2,.37,.12)),11.));o=mn(o,vec2(min(wh(w1-vec3(0,0,.03),.20,.09),wh(w2-vec3(0,0,.03),.21,.12)),12.));
  float m=1e3;for(int i=0;i<4;i++){float x=-1.25+.22*float(i);m=min(m,cp(p,vec3(x,.86,.46),vec3(x+.10,.66,.66),.036,.036));}m=min(m,cp(p,vec3(-1.15,.60,.68),vec3(.55,.50,.66),.046,.050));m=min(m,cp(p,vec3(-.30,1.06,-.32),vec3(-.24,1.22,-.28),.012,.012));m=min(m,abs(bx(p-vec3(-.36,1.03,0),vec3(.02,.13,.32),.02))+.0);o=mn(o,vec2(m,13.));return o;}
vec2 bot(vec3 p){ // 小机器人，仰着头看
  vec3 h=p-vec3(0,.50,0);h.yz*=ro(-.30);float d=bx(h,vec3(.17,.135,.13),.06);d=min(d,cp(h,vec3(.06,.12,0),vec3(.08,.25,0),.008,.008));d=min(d,length(h-vec3(.08,.26,0))-.026);float b=sm(bx(p-vec3(0,.24,0),vec3(.13,.11,.11),.05),cp(p,vec3(0,.3,0),vec3(0,.4,0),.05,.05),.03);b=min(b,cp(p,vec3(-.13,.28,0),vec3(-.24,.40,-.06),.024,.022));b=min(b,cp(p,vec3(.13,.28,0),vec3(.21,.16,-.02),.024,.022));vec2 o=vec2(min(d,b),14.);return mn(o,vec2(bx(p-vec3(0,.07,0),vec3(.16,.07,.13),.06),11.));}
const vec3 MP=vec3(1.62,.46,1.05),CP=vec3(-1.62,0,1.55),BP=vec3(2.45,0,1.35);
vec2 map(vec3 p){
  float w=-(-p.z);float dr=b2(p.xy-vec2(.30,1.05),vec2(.56,1.12),.02);w=max(p.z,-max(dr,-p.z-.45));vec2 o=vec2(w,20.);o=mn(o,vec2(p.y,21.));o=mn(o,vec2(max(max(abs(dr-.05)-.05,p.z-.08),-p.z-.1),22.));
  vec3 s=p-vec3(.95,2.66,.20);s.xy*=ro(.055);s.yz*=ro(.05);o=mn(o,vec2(bx(s,vec3(1.18,.27,.035),.02),23.));o=mn(o,vec2(min(bx(s-vec3(0,.27,0),vec3(1.20,.022,.05),.01),min(bx(s+vec3(0,.27,0),vec3(1.20,.022,.05),.01),bx(vec3(abs(s.x)-1.18,s.yz),vec3(.022,.28,.05),.01))),22.));
  vec3 l=p-vec3(-.55,2.42,0);o=mn(o,vec2(min(cp(l,vec3(0,.15,0),vec3(0,.22,.35),.016,.016),max(el(l-vec3(0,.12,.38),vec3(.17,.13,.17)),-(l.y-.06))),24.));o=mn(o,vec2(length(l-vec3(0,.06,.38))-.055,25.));
  o=mn(o,vec2(min(bx(p-vec3(1.62,.43,1.03),vec3(.33,.028,.22),.01),min(bx(vec3(abs(p.x-1.62)-.28,p.y-.21,abs(p.z-1.03)-.17),vec3(.024,.21,.024),.008),bx(vec3(p.x-1.62,p.y-.20,abs(p.z-1.03)-.17),vec3(.28,.018,.014),.005))),22.));
  float g=length((p-MP-vec3(0,.95,0))*vec3(1.,.8,1.))-.9;if(g<.3)o=mn(o,man((p-MP)/1.08)*vec2(1.08,1.));else o.x=min(o.x,g);g=bx(p-CP-vec3(0,.6,0),vec3(2.1,.75,.85),.1);if(g<.3)o=mn(o,car(p-CP));else o.x=min(o.x,g);g=length(p-BP-vec3(0,.35,0))-.5;if(g<.2)o=mn(o,bot(p-BP));else o.x=min(o.x,g);
  o=mn(o,vec2(min(cp(p,vec3(3.35,0,.35),vec3(3.35,.62,.35),.21,.21),cp(p,vec3(3.0,.05,.62),vec3(3.0,.34,.62),.15,.15)),26.));return o;}
vec3 nr(vec3 p){vec2 e=vec2(.002,0);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
float sha(vec3 p,vec3 l,float D){float k=1.,t=.04;for(int i=0;i<34;i++){float d=map(p+l*t).x;k=min(k,10.*d/t);t+=clamp(d,.03,.30);if(k<.02||t>D)break;}return clamp(k,0.,1.);}
vec3 sc(vec2 s){
  vec3 o=vec3(.30,1.30,8.2),d=normalize(vec3(s.x*.232-.018,s.y*.232+.026,-1.)),p;float z=2.5,m=0.;for(int i=0;i<190;i++){p=o+d*z;vec2 h=map(p);if(h.x<.0012){m=h.y;break;}z+=h.x*.8;if(z>14.)break;}if(m<1.)return vec3(.02);
  vec3 n=nr(p),a=vec3(.4);float g=0.;
  if(m>19.5&&m<20.5){if(p.z<-.05){float x=(p.x-.30)/.56;return vec3(1.,.80,.50)*(1.25-.35*abs(x))*(.65+.5*ss(0.,1.9,p.y))*(1.-.45*ss(.05,.0,abs(fract(p.y*2.2)-.5)-.40)*step(.35,x));}vec2 b=p.xy*vec2(3.6,9.5);b.x+=.5*step(1.,mod(floor(b.y),2.));vec2 f=abs(fract(b)-.5);float j=ss(.47,.42,f.x)*ss(.45,.36,f.y);a=mix(vec3(.34,.30,.26),vec3(.30,.155,.105)*(.65+.8*h1(vec3(floor(b),1.))),j);a*=.75+.5*fb(p*1.7);}
  else if(m<21.5&&m>20.5){a=vec3(.16,.15,.14)*(.7+.7*fb(vec3(p.xz*2.4,1.)));a*=1.-.35*ss(.02,.0,abs(fract(p.x*.55)-.5)-.488);}
  else if(m<22.5&&m>21.5)a=vec3(.26,.17,.10)*(.7+.6*fb(p*vec3(3.,16.,8.)));
  else if(m<23.5&&m>22.5){vec3 s2=p-vec3(.95,2.66,.20);s2.xy*=ro(.055);vec2 u=s2.xy/vec2(2.36,.54)+.5;vec4 t=texture2D(T,u);a=mix(vec3(.72,.66,.54),vec3(.07,.10,.10),t.r)*(.85+.25*fb(p*9.));}
  else if(m<24.5&&m>23.5)a=vec3(.10,.16,.15);else if(m<25.5&&m>24.5)return vec3(3.,2.3,1.4);else if(m>25.5)a=vec3(.18,.22,.20)*(.8+.4*step(.5,fract(p.y*4.)));
  else if(m<1.5){a=vec3(.60,.56,.48);vec3 q=(p-MP)/1.08;a=mix(a,vec3(.10,.17,.18),ss(.0,.006,q.y-1.335-.10*abs(q.x)));a=mix(a,vec3(.08,.07,.06),ss(.022,.017,abs(q.y-1.0)));a=mix(a,vec3(.10,.17,.18),step(q.y,.86)*ss(.018,.010,abs(abs(q.x)-.165+.03*(q.y-.5))));}
  else if(m<2.5)a=vec3(.52,.38,.28);else if(m<3.5)a=vec3(.05,.042,.038);else if(m<6.5)a=vec3(.08,.07,.06);else if(m<7.5)a=vec3(.34,.33,.30);
  else if(m<10.5){vec3 q=p-CP;a=vec3(.11,.24,.25);a=mix(a,vec3(.70,.64,.52),ss(.012,.0,abs(q.y-.46)-.035)*step(-1.0,q.x));vec2 e=(q.xy-vec2(.42,.70));float r=length(e);a=mix(a,vec3(.76,.71,.60),ss(.235,.228,r));float t=min(abs(length((e-vec2(0,.066))/vec2(.90,1.))-.055),abs(length((e+vec2(0,.058))/vec2(.95,1.))-.066));a=mix(a,vec3(.05,.07,.07),ss(.028,.022,t));for(int i=0;i<6;i++)a*=1.-.7*ss(.014,.006,abs(q.x+1.28-.10*float(i)))*step(.70,q.y)*step(q.y,.86);g=.9;}
  else if(m<11.5)a=vec3(.045,.043,.042);else if(m<12.5){vec3 q=p-CP;a=vec3(.46,.44,.40);g=.6;}else if(m<13.5){a=vec3(.50,.48,.44);g=1.2;}else if(m<14.5){a=vec3(.66,.64,.56);vec3 h=p-BP-vec3(0,.50,0);g=.3;}
  vec3 k=vec3(-.55,2.38,.42)-p;float kd=length(k);k/=kd;float sh=m>19.5&&m<20.5?ss(.02,.10,dot(n,k))*sha(p+n*.05,k,kd-.3):sha(p+n*.006,k,kd-.2),ao=clamp(map(p+n*.12).x/.12,0.,1.)*.6+.4;vec3 dl=vec3(.30,1.1,.10)-p;float dd=length(dl);dl/=dd;
  vec3 mo=normalize(vec3(.55,.75,.75));float ms=sha(p+n*.006,mo,6.);vec3 L=vec3(1.,.80,.52)*max(0.,dot(n,k))*sh*5.2/(.6+kd*kd)+vec3(1.,.74,.44)*max(0.,dot(n,dl))*2.0/(.7+dd*dd)*ss(-.1,.4,p.z)+vec3(.62,.70,.80)*max(0.,dot(n,mo))*ms*.72+vec3(.15,.17,.19)*(.6+.4*n.y);
  vec3 r=reflect(d,n);vec3 c=a*L*ao+vec3(1.,.9,.75)*g*(pow(max(0.,dot(r,k)),30.)*sh+pow(max(0.,dot(r,mo)),24.)*ms*.5)*.7;
  if(m>20.5&&m<21.5)c+=vec3(1.,.72,.40)*.42*exp(-pow((p.x-.30)*1.1,2.))*exp(-max(0.,p.z)*.75);return c;}
void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2),float(i/2))*.5-.25;vec2 s=(v-.5+o/R)*2.;s.x*=R.x/R.y;c+=sc(s);}c/=4.;vec2 u=v;
  float y=dot(c,vec3(.32,.55,.13));y=1.-exp(-y*3.3);y=mix(y,ss(0.,1.,y),.35);vec3 o=mix(vec3(.105,.076,.056),vec3(.965,.895,.745),y);c=1.-exp(-c*1.7);o=mix(o,o*.45+c*.62,.30);vec2 w=u-.5;o*=1.-.60*pow(length(w*vec2(1.15,1.1)),2.4);o+=vec3(.26,.11,.03)*pow(max(0.,1.-u.x*3.4),3.)*(.5+.5*sin(u.y*2.4+.4));
  o+=(h1(vec3(floor(u*R*.5),1.))-.5)*.020;for(int i=0;i<4;i++){float a=float(i),x=h1(vec3(a,5.,2.)),l=abs(u.x-x-.012*sin(u.y*3.+a*4.))*R.x;o+=vec3(.20,.18,.14)*ss(1.1,.2,l)*step(.74,n3(vec3(u.y*5.,a*7.,1.)))*.6;}gl_FragColor=vec4(o,1.);}`;

// ---------------- 舷窗外面：天刚亮，下面一座城，灯还没灭 ----------------
const CITY = LIB + `
float gr(vec2 p,float w){vec2 f=abs(fract(p)-.5);return ss(w,w*.3,min(.5-f.x,.5-f.y));}
vec3 out_(vec2 s){ // 舷窗里看见的
  float hz=.40-.10*s.x*s.x,y=hz-s.y;vec3 sky=mix(vec3(.62,.24,.07),vec3(.035,.085,.18),ss(0.,.16,-y));sky=mix(sky,vec3(.006,.012,.030),ss(.10,.42,-y));sky+=vec3(1.5,.85,.35)*exp(-abs(y)*46.)*(.22+.75*exp(-pow((s.x-.42)*2.2,2.)));sky+=vec3(2.4,1.9,1.2)*exp(-dot(s-vec2(.46,hz+.015),s-vec2(.46,hz+.015))*190.);
  if(y<0.){float st=step(.9972,h1(vec3(floor(s*150.),2.)));return sky+st*.7*ss(.16,.5,-y);}
  float z=.50/(y+.11);vec2 g=vec2(s.x*z*1.25,z*1.65)*2.1+vec2(1.3,.4);float n=fb(vec3(g*.55,3.));vec3 c=mix(vec3(.010,.020,.034),vec3(.022,.036,.046),n);float rv=abs(g.x-.9-.9*sin(g.y*.62+.5)-.35*sin(g.y*1.7));float wa=ss(.30,.24,rv);
  vec2 cc=g-vec2(1.35,3.15);float r=length(cc*vec2(.62,.80)),den=exp(-r*r*.50)*1.15*(.25+1.3*n)*(1.-wa);vec2 q=ro(.32)*g;float a1=gr(q*2.2,.045),a2=gr(q*7.,.16),dot_=step(1.-den*.40,h1(vec3(floor(q*24.),5.)))*pow(h1(vec3(floor(q*24.),9.)),2.)*ss(.5,.15,length(fract(q*24.)-.5))*2.2;vec3 wm=vec3(1.5,.86,.36);
  c+=wm*(a1*den*.42+a2*den*.10+dot_*den*1.0)*ss(7.,1.2,z);c+=wm*.055*den*den;float an=atan(cc.y,cc.x),rd=ss(.030,.006,abs(length(cc*vec2(.75,1.))-1.02));c+=wm*rd*.42*(1.-wa);for(int i=0;i<5;i++){float a=float(i)*1.257+.4;vec2 dr=vec2(cos(a),sin(a));float l=abs(dot(cc,vec2(-dr.y,dr.x))+.12*sin(dot(cc,dr)*2.));c+=wm*ss(.035,.006,l)*step(0.,dot(cc,dr))*exp(-dot(cc,cc)*.12)*.40*(1.-wa*.6);}
  for(int i=0;i<4;i++){float x=abs(dot(cc-vec2(-.2+.0,-.9+.62*float(i)),normalize(vec2(.35,1.))));c+=wm*wa*ss(.026,.01,x)*.55;}c+=vec3(.55,.30,.14)*wa*exp(-y*7.)*.7;
  float cl=ss(.56,.78,fb(vec3(g*vec2(.8,1.3)+vec2(7.,1.),8.)));c=mix(c,vec3(.060,.060,.080)+vec3(.30,.14,.05)*exp(-y*5.),cl*.62*ss(.9,2.,length(cc)));return mix(c,vec3(.34,.16,.08),exp(-y*17.)*.85);}
vec3 px(vec2 s){
  vec2 q=s-vec2(.04,0.);float r=b2(q,vec2(1.36,.80),.62);vec3 c;
  if(r<0.){c=out_(s*vec2(.74,.86)+vec2(0,.02));c*=1.-.35*ss(-.16,0.,r);c+=vec3(.7,.8,.85)*.10*ss(.02,.0,abs(dot(s,normalize(vec2(1.,.55)))+.62)-.10)*ss(0.,-.2,r);}
  else{float a=clamp(r/.17,0.,1.),h=r<.17?sin(a*3.14159):0.;vec2 g=normalize(vec2(b2(q+vec2(.01,0),vec2(1.36,.80),.62)-r,b2(q+vec2(0,.01),vec2(1.36,.80),.62)-r)+1e-5);vec3 n=r<.17?normalize(vec3(g*cos(a*3.14159)*-1.*-1.*-.9,.5+h)):vec3(0,0,1);n.xy*=-1.;vec3 al=r<.17?vec3(.30,.32,.32):vec3(.115,.15,.155)*(.8+.4*fb(vec3(s*3.,1.)));float t=atan(q.y/.80,q.x/1.36);
    if(r>.055&&r<.115){float k=t*16./6.28318,f=(fract(k)-.5)*.40;float bd=length(vec2(f,(r-.085)))-.024;if(bd<0.){al=vec3(.46,.45,.42);n=normalize(vec3(f*22.,(r-.085)*22.,1.));}else al*=1.-.5*ss(.012,0.,bd);}
    float l=max(0.,dot(n,normalize(vec3(-.5,.75,.6))));c=al*(l*.62+.10)+al*vec3(1.4,.62,.22)*max(0.,-dot(n.xy,normalize(q)))*ss(.17,0.,r)*.7;c+=al*vec3(.10,.55,.30)*exp(-length(s-vec2(-1.9,-1.))*1.6)*1.4;c*=1.-.65*ss(.02,.0,abs(r-.172));c*=1.-.4*ss(.17,.6,r);}
  return c;}
void main(){vec3 c=vec3(0);for(int i=0;i<9;i++){vec2 o=(vec2(float(i%3),float(i/3))-1.)/3.;vec2 s=(v-.5+o/R)*2.;s.x*=R.x/R.y;c+=px(s);}gl_FragColor=vec4(tone(c/9.*1.12),1.);}`;

// ---------------- 手套里托着拆下来的点火器，两根线剪断了 ----------------
const KEY = LIB + `
vec2 dev(vec3 p){ // 点火器：一头是瓷芯和尖，中间六角，后面一段壳。1 钢 2 瓷 3 铜 4 黑壳
  float h=max(max(abs(p.y),abs(p.y)*.5+abs(p.z)*.866),max(abs(p.x)-.10,-1.));h=max(max(max(abs(p.y),dot(abs(p.yz),vec2(.5,.866)))-.225,abs(p.x)-.10),0.)-.012+0.*h;vec2 o=vec2(h,1.);
  float t=cy(p-vec3(.27,0,0),.150+.010*sin(p.x*95.),.17,.01)*.7;o=mn(o,vec2(t,1.));o=mn(o,vec2(cy(p-vec3(.475,0,0),.085,.06,.03),2.));o=mn(o,vec2(cp(p,vec3(.5,0,0),vec3(.60,0,0),.020,.014),3.));o=mn(o,vec2(min(cp(p,vec3(.42,.12,0),vec3(.60,.12,0),.020,.018),cp(p,vec3(.60,.12,0),vec3(.62,.03,0),.018,.014)),1.));
  o=mn(o,vec2(cy(p-vec3(-.33,0,0),.190,.235,.04),4.));o=mn(o,vec2(cy(p-vec3(-.17,0,0),.205,.022,.012),3.));o=mn(o,vec2(cy(p-vec3(-.58,0,0),.10,.04,.02),1.));return o;}
float wire(vec3 p,float s,out float e){vec3 a=vec3(-.60,.03*s,0),b=s>0.?vec3(-.92,.30,.10):vec3(-.86,.16,.36),c=s>0.?vec3(-1.18,.32,.20):vec3(-1.02,.40,.62);float d=1e3;vec3 q=a;for(int i=1;i<=10;i++){float t=float(i)/10.;vec3 k=mix(mix(a,b,t),mix(b,c,t),t);d=min(d,cp(p,q,k,.034,.034));q=k;}vec3 u=normalize(c-b);e=1e3;for(int i=0;i<4;i++){float g=float(i)*1.57;vec3 w=vec3(0,cos(g),sin(g));e=min(e,cp(p,c+w*.012,c+u*.13+w*.032,.009,.006));}return d;}
vec2 hand(vec3 p){ // 掌心朝上，指头朝右，微微往上收
  float d=bx(p-vec3(-.10,-.02,-.02),vec3(.46,.13,.42),.12);d=sm(d,el(p-vec3(-.34,.08,.30),vec3(.24,.13,.18)),.08);for(int i=0;i<4;i++){float z=.30-.205*float(i),l=i==1||i==2?1.08:i==0?.98:.84;vec3 a=vec3(.32,-.01,z),b=vec3(.32+.27*l,.05,z*1.04),c=vec3(.32+.47*l,.20,z*1.02),e=vec3(.32+.50*l,.37,z*.98);float f=min(min(cp(p,a,b,.100,.092),cp(p,b,c,.092,.086)),cp(p,c,e,.086,.074));f+=.006*ss(.02,.0,abs(fract(length(p.xy-a.xy)*5.)-.5)-.44);d=sm(d,f,.035);}
  float t=min(cp(p,vec3(-.36,.03,.36),vec3(-.10,.20,.58),.13,.108),cp(p,vec3(-.10,.20,.58),vec3(.12,.36,.56),.108,.086));d=sm(d,t,.06);d=sm(d,cp(p,vec3(-.5,-.02,-.02),vec3(-.86,-.10,-.02),.24,.27),.10);vec2 o=vec2(d,5.);o=mn(o,vec2(cy(p-vec3(-.90,-.10,-.02),.335,.055,.03),6.));o=mn(o,vec2(cp(p,vec3(-.98,-.11,-.02),vec3(-2.2,-.40,-.10),.30,.42),7.));return o;}
vec2 map(vec3 p){vec3 q=p-vec3(.02,.30,.04);q.xy*=ro(-.24);q.xz*=ro(-.30);vec2 o=dev(q/1.05)*vec2(1.05,1.);float e1,e2,w=min(wire(q,1.,e1),wire(q,-1.,e2));float w1=wire(q,1.,e1),w2=wire(q,-1.,e2);o=mn(o,vec2(w1,8.));o=mn(o,vec2(w2,9.));o=mn(o,vec2(min(e1,e2),3.));return mn(o,hand(p));}
vec3 nr(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
float sha(vec3 p,vec3 l){float k=1.,t=.03;for(int i=0;i<26;i++){float d=map(p+l*t).x;k=min(k,10.*d/t);t+=clamp(d,.02,.14);if(k<.01||t>2.)break;}return clamp(k,0.,1.);}
vec3 envi(vec3 r){return mix(vec3(.03,.05,.06),vec3(.30,.36,.40),ss(-.2,.9,r.y))+vec3(1.7,1.55,1.3)*ss(.86,.96,dot(r,normalize(vec3(-.4,.75,.5))))+vec3(1.6,.62,.16)*ss(.55,.95,dot(r,normalize(vec3(.9,-.05,.2))));}
vec3 px(vec2 s){
  vec3 o=vec3(0,1.75,3.9),t=vec3(-.08,.16,0),w=normalize(t-o),ux=normalize(cross(w,vec3(0,1,0))),uy=cross(ux,w),d=normalize(w+ux*s.x*.262+uy*s.y*.262),p;float z=2.5,m=0.;for(int i=0;i<150;i++){p=o+d*z;vec2 h=map(p);if(h.x<.0009){m=h.y;break;}z+=h.x*.65;if(z>7.)break;}
  vec2 b=s*vec2(.5,1.);vec3 bg=vec3(.030,.044,.050)*(1.2-.5*length(b))+vec3(.55,.19,.045)*exp(-dot(b-vec2(1.0,.1),b-vec2(1.0,.1))*2.4)*.75;for(int i=0;i<7;i++){vec2 c=vec2(h1(vec3(float(i),1.,2.))*3.6-1.8,h1(vec3(float(i),4.,7.))*1.8-.9);float r=.10+.12*h1(vec3(float(i),8.,1.));bg+=mix(vec3(.10,.50,.28),vec3(.80,.34,.08),step(.45,h1(vec3(float(i),3.,3.))))*ss(r,r*.82,length(s-c))*.10;}
  if(m<.5)return bg;vec3 n=nr(p),k=normalize(vec3(-.45,.80,.45)),r=reflect(d,n);float sh=sha(p+n*.004,k),ao=clamp(map(p+n*.10).x/.10,0.,1.)*.6+.4,fr=pow(1.-max(0.,-dot(d,n)),4.);vec3 a=vec3(.42,.43,.44);float sp=1.,me=1.;
  if(m>1.5&&m<2.5){a=vec3(.86,.83,.74);me=0.;sp=.6;}else if(m>2.5&&m<3.5){a=vec3(.80,.38,.17);}else if(m>3.5&&m<4.5){a=vec3(.045,.075,.08);me=0.;sp=.7;vec3 q=p-vec3(.02,.30,.04);q.xy*=ro(-.24);q.xz*=ro(-.30);a=mix(a,vec3(.80,.60,.10),ss(.03,.024,abs(q.x+.40)));}
  else if(m>4.5&&m<5.5){a=vec3(.76,.75,.69)*(.90+.18*fb(p*12.));a*=1.-.35*ss(.5,.9,fb(p*3.+3.));me=0.;sp=.10;}else if(m>5.5&&m<6.5){a=vec3(.40,.41,.41);}else if(m>6.5&&m<7.5){a=vec3(.68,.19,.035)*(.85+.3*fb(p*vec3(9.,5.,5.)));me=0.;sp=.10;}else if(m>7.5&&m<8.5){a=vec3(.62,.05,.03);me=0.;sp=.6;}else if(m>8.5){a=vec3(.05,.16,.34);me=0.;sp=.6;}
  vec3 L=vec3(1.2,1.08,.90)*max(0.,dot(n,k))*sh*1.5+vec3(.24,.34,.38)*(.5+.5*n.y)*.7+vec3(1.3,.48,.12)*pow(max(0.,dot(n,normalize(vec3(.95,.05,.05)))),1.5)*.85;vec3 c=a*L*ao*(me>.5?.35:1.);c+=envi(r)*(me>.5?a*1.5:vec3(sp)*(.05+.5*fr))*ao;return c;}
void main(){vec3 c=vec3(0);for(int i=0;i<9;i++){vec2 o=(vec2(float(i%3),float(i/3))-1.)/3.;vec2 s=(v-.5+o/R)*2.;s.x*=R.x/R.y;c+=px(s);}c/=9.;vec2 w=v-.5;c*=1.-.8*dot(w,w);gl_FragColor=vec4(tone(c*1.1),1.);}`;

function draw(fs, W, H, u = {}) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.setClearColor(0, 0); r.outputColorSpace = THREE.LinearSRGBColorSpace;
  const U = { R: { value: new THREE.Vector2(W, H) }, M: { value: 0 }, T: { value: null } }; for (const k in u) U[k] = { value: u[k] };
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: fs, transparent: true, blending: THREE.NoBlending }))); r.render(s, new THREE.Camera());
  const o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d').drawImage(cv, 0, 0); r.dispose(); r.forceContextLoss(); return o;
}
export const face = m => draw(FACE, 256, 256, { M: ['calm', 'alert', 'panic', 'joy'].indexOf(m) });
const sign = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 234; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 234); g.fillStyle = '#f00'; g.font = '900 158px "Noto Sans SC","PingFang SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '22px'; g.fillText('机械急诊室', 523, 124); g.globalCompositeOperation = 'destination-out'; const t = new THREE.CanvasTexture(c); return t; };
export const photo = (W = 840, H = 420) => draw(PHOTO, W, H, { T: sign() }); export const city = (W = 840, H = 420) => draw(CITY, W, H); export const igniter = (W = 840, H = 420) => draw(KEY, W, H);
// 结算页那只铜圈：就是游戏里转的那只，换个角度拍一张
export function ring(n = 256) {
  const { G, r } = window.JH, o = G.body.bits.ring.clone(true), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, 1, .1, 20), N = n * 3; let e = G.body.bits.ring; while (e.parent) e = e.parent; s.environment = e.environment; s.environmentIntensity = 1.5; const k = new THREE.DirectionalLight(0xfff0dc, 3.2); k.position.set(-3, 4, 5); for (const [x, y, z, w] of [[-1.2, 2.2, 6, 2.4], [2.4, -.6, 6, 1.5], [-2.6, -1.4, 6, 1.2]]) { const d = new THREE.DirectionalLight(0xffe2c4, w); d.position.set(x, y, z); s.add(d); } s.add(k, o); o.visible = true; o.traverse(q => q.visible = true); o.position.set(0, 0, 0); o.scale.setScalar(1); o.rotation.set(-.12, .36, .06); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), z = b.getSize(new THREE.Vector3()), m = b.getCenter(new THREE.Vector3()); c.position.set(m.x, m.y, Math.max(z.x, z.y) / 2 / Math.tan(Math.PI / 18) * 1.06 + z.z / 2); c.updateMatrixWorld(); const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4, type: THREE.UnsignedByteType }), px = new Uint8Array(N * N * 4), t0 = r.getRenderTarget(); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(s, c); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(t0); rt.dispose();
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, j = ((N - 1 - y) * N + x) * 4; for (let q = 0; q < 3; q++) im.data[i + q] = 255 * Math.pow(Math.min(1, px[j + q] / 255 * 1.5), 1 / 2.1); im.data[i + 3] = px[j + 3]; } g.putImageData(im, 0, 0); const w = document.createElement('canvas'); w.width = w.height = n; const h = w.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(cv, 0, 0, n, n); return w;
}
// 发动机正烧着：游戏里拍，对着燃烧室和喷口
export async function burn(W = 840, H = 420) {
  const { G, frame } = window.JH, cam = G.camera, c = G.cam; window.JH_HOLD = true; G.camera = () => { G.slow = 0; const a = new THREE.Vector3(1.0, .02, 0); c.position.set(-1.1, .75, 5.0); c.up.set(0, 1, 0); c.clearViewOffset(); c.fov = 33; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.lookAt(a); c.updateMatrixWorld(); G.dist = c.position.distanceTo(a); };
  for (let i = 0; i < 12; i++) frame(1 / 60, true); const g = document.getElementById('gl'), b = await createImageBitmap(g); G.camera = cam; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const k = Math.max(W / b.width, H / b.height), x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k); return cv;
}
export const save = async (cv, name, q = .86) => { const b = await new Promise(r => cv.toBlob(r, name.endsWith('png') ? 'image/png' : 'image/webp', q)); await fetch('http://localhost:8819/' + name, { method: 'PUT', body: b }); return name + ' ' + b.size; };
