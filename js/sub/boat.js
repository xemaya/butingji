// 精模深潜器：读 Blender 导出的几何和烘焙图。整条船一次画完，会动的零件各有一行变换放在小贴图里
import { THREE, V, TAU, clamp, lerp, rnd } from '../kit.js';
import L from './layout.js';
import { U, COMMON } from './glsl.js';

// 材质：颜色、粗糙、金属、细节（0 漆面 1 金属 2 刷漆铸件 3 橡胶 4 浮力块 5 格栅 6 到 11 发光 12 小五金 13 舱壁 14 锈铁和锌）、发光强度
const MT = {
  ti: [0x5c656a, .34, 1, 1], frame: [0x6b757a, .25, 1, 1], cut: [0xc4c9c7, .20, 1, 1], liner: [0xc4cfc4, .44, 0, 13], steel: [0x9ba1a3, .30, 1, 1], bright: [0xd9dddd, .14, 1, 1], bolt: [0x9a9c98, .30, 1, 12], dark: [0x23292c, .44, .1, 12], black: [0x0e1012, .48, .1, 3],
  cast: [0x5d7377, .46, 0, 2], enamel: [0x8fa39c, .36, 0, 0], copper: [0xc8683a, .27, 1, 1], brass: [0xc99a45, .27, 1, 1], red: [0xb51f12, .32, 0, 0], orange: [0xe0620f, .34, 0, 0], yellow: [0xf2ad10, .33, 0, 0], rubber: [0x0c0d0e, .62, 0, 3], ceramic: [0xe9e3d3, .18, 0, 3], air: [0x3f87a8, .30, 0, 0], sea: [0x167a6c, .32, 0, 0],
  cell: [0x20262b, .44, 0, 3], canister: [0xb9bfae, .34, 0, 0], foam: [0xdccdaa, .80, 0, 4], inner: [0x1c2426, .7, 0, 3], cutedge: [0xe4d3a8, .58, 0, 4], grate: [0x6e7678, .40, 1, 5], iron: [0x6a4c38, .74, 0, 14], zinc: [0x9aa2a4, .58, .5, 14], seat: [0x1b2a33, .62, 0, 3], spool: [0xc7cccd, .16, 1, 1], cablr: [0xa81c12, .52, 0, 3], cablo: [0xd9600f, .50, 0, 3], white: [0xdfe3dd, .34, 0, 0], rock: [0x3a332c, .9, 0, 14], glassd: [0x0a1820, .05, .4, 3],
  lampw: [0xfff0d0, .3, 0, 6, 9], lampr: [0xff2008, .3, 0, 7, 9], lampf: [0xeaf6ff, .3, 0, 8, 16], lamps: [0xff3010, .3, 0, 9, 3], leda: [0xffa020, .3, 0, 9, 3], ledg: [0x30ff80, .3, 0, 9, 2.2], scr0: [0x2fd0c0, .2, 0, 10, 1.5], scr1: [0xffb030, .2, 0, 10, 1.4], scr2: [0x58a8ff, .2, 0, 10, 1.5], strobe: [0xffffff, .3, 0, 11, 20],
};
const NB = 64, ND = 6, SPIN = ['rotor', 'pcrank', 'prop', 'fan']; // 绕着横轴转的零件，烘焙光会跟着转到背面，改用算出来的光
const VS = `precision highp float;precision highp int;precision highp sampler2D;in vec4 pq;in vec2 nu;in vec2 uv;in vec4 k;uniform sampler2D tB;uniform vec4 uDn[${ND}];uniform float uSt;
vec3 oct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);return normalize(v);}
void place(out vec3 P,out vec3 N,out vec4 O,out vec3 T){int b=int(pq.w+.5);vec4 r0=texelFetch(tB,ivec2(0,b),0),r1=texelFetch(tB,ivec2(1,b),0),r2=texelFetch(tB,ivec2(2,b),0);O=texelFetch(tB,ivec2(3,b),0);vec4 p=vec4(pq.xyz*uSt,1.);P=vec3(dot(r0,p),dot(r1,p),dot(r2,p));vec3 n=oct(nu);N=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
float g=float(int(k.w+.5)&127)*.0490874;vec3 a1=normalize(cross(abs(n.z)<.9137?vec3(0.,0.,1.):vec3(1.,0.,0.),n)),tl=a1*cos(g)+cross(n,a1)*sin(g);T=vec3(dot(r0.xyz,tl),dot(r1.xyz,tl),dot(r2.xyz,tl)); // 金属纹路的走向
for(int i=0;i<${ND};i++){vec4 d=uDn[i];if(d.w==0.)continue;vec3 e=P-d.xyz;float q=exp(-dot(e,e)*9.);vec3 c=vec3(d.x<1.3?(d.x<-1.65?-3.:-.3):2.78,d.x<1.3?(d.y>0.?1.35:-1.35):0.,0.);vec3 a=normalize(c-d.xyz);P+=a*q*d.w;N=normalize(N+a*0.+e*q*d.w*7.);}}`;
const FS = `
layout(location=0) out vec4 oC;in vec3 vP,vN,vT;in vec2 vU;flat in ivec4 vK;flat in vec4 vO;uniform sampler2D tLm,tWr,tDt;uniform highp sampler2DShadow tSh;uniform mat4 uSm;uniform vec3 uMx;uniform vec4 uM0[48],uM1[48];uniform float uDe[7];uniform vec4 uIce[4],uFd[5];uniform float uStrobe;
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
vec3 spec(vec3 N,vec3 Vv,vec3 Ld,float a,vec3 F0){vec3 H=normalize(Vv+Ld);float nh=max(dot(N,H),0.),nl=max(dot(N,Ld),0.),nv=max(dot(N,Vv),.05),vh=max(dot(Vv,H),0.);float g=.25/max(mix(nl*nv,1.,a*.5+.1),.02);return (F0+(1.-F0)*pow(1.-vh,5.))*min(ggx(nh,a),60.)*g*nl;}
// 带方向的高光：顺着纹路窄，横着纹路宽
vec3 speca(vec3 N,vec3 T,vec3 Vv,vec3 Ld,float a,float an,vec3 F0){vec3 H=normalize(Vv+Ld),B=cross(N,T);float at=max(a*(1.-an),.01),ab=max(a*(1.+an),.01),nh=max(dot(N,H),0.),th=dot(T,H),bh=dot(B,H),nl=max(dot(N,Ld),0.),nv=max(dot(N,Vv),.05),vh=max(dot(Vv,H),0.);float d=th*th/(at*at)+bh*bh/(ab*ab)+nh*nh;d=1./(3.1416*at*ab*d*d);float g=.25/max(mix(nl*nv,1.,a*.5+.1),.02);return (F0+(1.-F0)*pow(1.-vh,5.))*min(d,60.)*g*nl;}
void main(){
 vec4 m0=uM0[vK.y],m1=uM1[vK.y];int c=min(vK.x,6),cs=min(c,5);vec3 N=normalize(vN),Vv=normalize(uCam-vP);if(dot(N,Vv)<0.)N=-N;
 vec4 B=texture(tLm,vU);float ao=mix(B.a,.80,vO.w),wr=texture(tWr,vU).r-.5;vec3 E3=B.rgb*B.rgb*uMx;if(vO.w>0.){vec3 d=c==5?vec3(-1.45,.7,1.7)-vP:uLq[cs]-vP;float q=dot(d,d);vec3 l=d/sqrt(q);float nl=max(dot(N,l)*.75+.25,0.);E3=mix(E3,vec3(.30*nl/(q+.25)+.10,.16*nl+.04,.10+.25*max(dot(N,vec3(-.42,.72,.55)),0.)),vO.w);}
 vec2 du=vU/uDe[vK.z&7];if((vK.z>>3)>0)du=du.yx;int dt=int(m1.x+.5);bool rad=(vK.w>>7)>0;vec4 D=texture(tDt,du*1.9),D2=texture(tDt,du.yx*.31+.37),D3=texture(tDt,du*.83+.61);
 vec3 al=m0.rgb,T=normalize(vT-N*dot(vT,N)+vec3(1e-5));float ro=m0.a,me=m1.y,an=0.,bump=0.,bk=.55;bool out6=vK.x==6;
 float run=texture(tDt,vec2(vP.x*1.15+vP.z*.7,vP.y*.075+.31)).a; // 顺着重力往下淌的水渍
 float cav=smoothstep(.03,.34,-wr),edge=smoothstep(.10,.30,wr),grime=smoothstep(.50,.95,D2.a+(-wr)*.9);
 if(dt==1){ // 车、铣、拉过的金属：纹路只改粗糙度，颜色几乎不动，走近才看得出细丝
  float st=rad?.5+.4*(D.r-.5):mix(D.g,.5,PHN);an=.62;ro=clamp(ro*(.88+.24*st)+.09*(D2.a-.45)+.05*D.b,.06,1.);al*=.975+.05*st;al*=1.-.07*smoothstep(.52,.80,D2.a);al*=1.+.10*edge;}
 else if(dt==12){ro=clamp(ro+.16*(D2.a-.5),.08,1.);al*=.90+.20*D2.a;}
 else if(dt==2||dt==0){ // 漆：棱角先露底漆，再露铁
  float ch=max(wr,0.)*(dt==2?1.05:1.25)+(D3.a-.5)*(.34+.50*smoothstep(.05,.22,wr))+(D.r-.5)*.10,pr=smoothstep(.40,.425,ch),ba=smoothstep(.47,.495,ch);
  if(out6){float sc=smoothstep(.45,.9,D3.b)*smoothstep(.56,.70,D2.a);pr=max(pr,sc*.55);float bl=smoothstep(.785,.80,D3.a*.62+D2.a*.38+(D.r-.5)*.06);pr=max(pr,bl);ba=max(ba,smoothstep(.815,.83,D3.a*.62+D2.a*.38+(D.r-.5)*.06));}
  al*=.90+.17*D2.a;ro=clamp(ro+.18*(D2.a-.5)+.05*(D.r-.5),.08,1.);al=mix(al,al*vec3(.46,.38,.28),smoothstep(.56,.80,run)*(.20+.5*cav)*(out6?1.:.7));
  bump=(dt==2?D.r*.0045:D.r*.0006)-pr*.0030;al=mix(al,dt==2?vec3(.15,.16,.15):vec3(.27,.235,.18),pr);al=mix(al,vec3(.27,.26,.24)*(.75+.5*D.r),ba);me=mix(me,.85,ba);ro=mix(ro,.55,pr*(1.-ba));ro=mix(ro,.40,ba);}
 else if(dt==3){ro=clamp(ro+.2*(D.r-.5),.08,1.);al*=.9+.2*D.r;}
 else if(dt==4){ // 浮力块：灌注成型的硬泡沫，细孔、淌下来的水渍、磕过的白边
  float g=D.r*.5+texture(tDt,du*4.7).r*.5;bump=g*.0060;al*=.94+.26*g;al*=mix(vec3(1.),vec3(.86,.83,.76),smoothstep(.42,.72,D2.a));al=mix(al,al*vec3(.42,.37,.30),smoothstep(.54,.80,run)*(.30+.8*cav));al*=1.+.20*edge;al=mix(al,al*1.28,smoothstep(.3,.9,D3.b)*.45*smoothstep(.45,.65,D2.a));}
 else if(dt==5){vec2 q=vP.xz*15.,g=abs(fract(q)-.5);float w=max(fwidth(q.x),fwidth(q.y)),hole=mix(smoothstep(.30+w*.5,.24-w*.5,max(g.x,g.y)),.34,smoothstep(.25,.75,w))*step(.7,abs(N.y));al*=1.-.93*hole;me*=1.-hole;ro=mix(ro,.9,hole);an=.4*(1.-hole);}
 else if(dt==13){ // 舱壁：一块块焊起来的衬板，铆钉、水位印、往下淌的水渍
  al*=.90+.16*D2.a;ro=clamp(ro+.18*(D.r-.5)+.10*(D2.a-.5),.08,1.);bump=D.r*.0012;
  if(c<5){vec3 h=(vP-CC[c].xyz)/CC[c].w;float sl=length(h.xy),lon=atan(h.y,h.x),n=c==4?12.:8.,R=CC[c].w,u1=(fract(lon*n/6.28318+.22*float(c))-.5)*6.28318/n*sl*R,arc=acos(clamp(-h.z,-1.,1.))*R,z1=c==4?.50:.66;
   float d=arc>z1?abs(u1):1.,e=abs(arc-z1);float dl=min(d,e),w=fwidth(dl)+.0012;float sm=(1.-smoothstep(.0035,.0035+w,dl))*step(.05,1.-abs(N.z)*.0)*step(sl,.985);
   vec2 rv=d<e?vec2(abs(u1)-.034,(fract(arc/.085)-.5)*.085):vec2(e-.034,(fract(lon*sl*R/.085)-.5)*.085);float rl=length(rv),rw=fwidth(rl)+.001,rb=1.-smoothstep(.0085,.0085+rw,rl),rs=1.-smoothstep(.0085,.018,rl);if(min(d,e)>.06)rb=rs=0.;
   al*=1.-.62*sm;al*=1.-.24*rs*(1.-rb);al=mix(al,al*1.06,rb);bump+=rb*.004-sm*.004;
   float tide=0.;for(int i=0;i<3;i++){float y=vP.y-CC[c].y-R*(-.46+.33*float(i)+.09*float(c%3))+(D3.a-.5)*.030;tide+=smoothstep(.012,.0,abs(y))*.55+smoothstep(.0,.10,-y)*smoothstep(.22,.05,-y)*.16;}
   al=mix(al,al*vec3(.60,.52,.38),clamp(tide*(.4+.9*D2.a),0.,.34));al=mix(al,al*vec3(.52,.42,.30),smoothstep(.54,.80,run)*(.30+.6*cav+.35*rs));}}
 else if(dt==14){float g=D3.a;bump=(g*.7+D.r*.4)*.010;al*=.55+.95*g;al=mix(al,me>.3?al*vec3(1.25,1.28,1.30):al*vec3(1.55,.80,.42),smoothstep(.48,.66,D2.a)*.7);ro=clamp(ro+.3*(g-.5),.2,1.);me*=.6;}
 al*=1.-.50*cav*(.6+.6*D2.a);ro=mix(ro,.8,cav*.5);al=mix(al,al*vec3(.60,.52,.42),grime*(out6?.45:dt==1?.09:dt==13?.17:.28)*(1.-.5*edge));
 if(out6&&dt!=4)al=mix(al,vec3(.30,.29,.25),smoothstep(.55,.95,N.y)*smoothstep(.35,.75,D2.a)*.42); // 朝上的面落了一层沉积物
 if(bump!=0.){vec3 a=dFdx(vP),b=dFdy(vP);float hx=dFdx(bump),hy=dFdy(bump);vec3 g=(cross(N,b)*hx+cross(a,N)*hy)*sign(dot(cross(a,b),N))/max(1e-9,abs(dot(cross(a,b),N)));N=normalize(N-g*bk);}
 // 状态：烧黑、受热、结冰
 float burn=vO.y;al=mix(al,vec3(.018,.015,.013)*(1.+D.r),burn);ro=mix(ro,.85,burn);me*=1.-burn;
 float ice=0.;for(int i=0;i<4;i++){if(uIce[i].w>0.){float d=length(vP-uIce[i].xyz);ice=max(ice,smoothstep(1.,.35,d/(.05+.24*uIce[i].w)+(D.r-.5)*.6+(D2.a-.5)*.7));}}
 al=mix(al,vec3(.74,.88,.95)*(.75+.4*D.r),ice*.92);ro=mix(ro,.22+.3*D.r,ice);me*=1.-ice;
 // 水：水下压暗偏青，刚退下去的地方是湿的
 float sy=c<6?surf0(cs,vP.x):-99.,dep=sy-vP.y,uw=c<6?smoothstep(-.004,.004,dep):0.,wet=c<6?max(uw,smoothstep(.34,.02,-dep)*step(-90.,uSy[cs]-CC[cs].y)*step(CC[cs].y-CC[cs].w*.985,uSy[cs])):0.;
 al*=mix(1.,.72,wet*(1.-me));ro=mix(ro,ro*.45,wet*(1.-uw));
 vec3 F0=mix(vec3(.04),al,me),df=al*(1.-me*.80);float a=max(ro*ro,.012);
 float pw=c<6?uLp[cs]:.0,rd=uRd[c];vec3 lam=LC*(c<6?pw:uLp[6]),red=RC*rd;
 vec3 att=uw>0.?mix(vec3(1.),exp(-max(dep,0.)*vec3(1.5,.42,.36))*vec3(.62,.94,.92),uw):vec3(1.);
 vec3 E=(lam*E3.x*1.55+red*E3.y*1.3)*att+XC*E3.z*uEx*1.25;
 if(c<6&&uSy[cs]>CC[cs].y-CC[cs].w*.98){float up=.35+.65*clamp(N.y+.35,0.,1.);float ca=caus(vP.xz*1.0+vP.y*vec2(.32,.21));float cu=uw*ca*exp(-max(dep,0.)*1.1)*up*3.4;float cr=(1.-uw)*ca*exp(dep*2.6)*smoothstep(.55,-.35,N.y)*1.25;E+=(lam*.52+red*.25)*(cu+cr)*ao+headl(vP)*.25*(cu+cr)*ao;}
 vec3 Nb=N;if(an>0.){vec3 q=cross(cross(T,Vv),T);Nb=normalize(mix(N,normalize(q+N*1e-4),an*.75));}vec3 R=reflect(-Vv,Nb);float nv=max(dot(N,Vv),0.),so=clamp(pow(nv+ao,exp2(-7.*a-1.))-1.+ao,0.,1.);
 vec4 k4=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(k4.x*k4.x,exp2(-9.28*nv))*k4.x+k4.y;vec2 ab=vec2(-1.04,1.04)*a4+k4.zw;vec3 ev=env(vP,R,ro,c<6?cs:6);
 float occ=c<6?min(1.,(E3.x*2.4+.12)):1.;vec3 col=df*E+ev*(F0*ab.x+ab.y)*so*mix(1.,occ,.65)*mix(vec3(1.),att,uw)*(me>.5?1.25:1.);
 // 外面的主光给一条硬高光
 if(c>=5||vP.z>.42){vec3 Lk=normalize(vec3(-.42,.74,.52));col+=(an>0.?speca(N,T,Vv,Lk,max(a,.17),.78,F0)*1.5+speca(N,T,Vv,normalize(vec3(.72,.30,.62)),max(a,.2),.75,F0)*.5:spec(N,Vv,Lk,a,F0))*XC*uEx*1.6*ao;}
 // 手里的探照灯，带影子
 if(uHi>0.){vec3 Ld=normalize(uHp-vP);vec4 s=uSm*vec4(vP+N*.012,1.);s.xyz/=s.w;float sh=0.;for(int i=0;i<4;i++)sh+=texture(tSh,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.0013,s.z-.0006));sh*=.25;vec3 I=headl(vP)*mix(vec3(1.),vec3(.6,.95,.95),uw);col+=I*sh*(df*max(dot(N,Ld),0.)*.95+(an>0.?speca(N,T,Vv,Ld,a,an,F0):spec(N,Vv,Ld,a,F0)))+I*df*ao*.05;}
 for(int i=0;i<2;i++){if(uAp[i].w>0.){vec3 d=uAp[i].xyz-vP;float q=dot(d,d);vec3 Ld=d/sqrt(q);col+=uAc[i]*uAp[i].w/(q*7.+.05)*(df*(max(dot(N,Ld),0.)*.8+.2)+spec(N,Vv,Ld,max(a,.05),F0))*mix(.4,1.,ao);}}
 col+=uFl*al*vec3(.7,.8,.85)*ao*.25;
 if(ice>0.)col+=ice*vec3(.10,.16,.20)*(lam.g+.35*uHi+.15)*(.5+D.r);
 // 自己发光的零件
 if(dt>=6&&dt<12){float e=m1.z;if(dt==6)e*=c<6?pw:1.;else if(dt==7)e*=rd*1.3;else if(dt==8){int b=0;float q=1e3;for(int i=0;i<5;i++){vec3 g=vP-uFd[i].xyz;float l=dot(g,g);if(l<q){q=l;b=i;}}e*=.03+.97*uFq[b];}else if(dt==9)e*=(c<6?.15+.85*step(.05,pw):1.)*step(.32,fract(h21(floor(vP.xz*31.)+floor(vP.y*31.))*7.+uT*(.2+.5*h21(floor(vP.xy*31.)))));
  else if(dt==10){vec2 q=floor(vP.zy*vec2(60.,56.)+vP.x*vec2(48.,0.));float ln=step(.42,h21(vec2(floor(q.x*.5),q.y+floor(uT*1.5))))*step(.5,fract(q.y*.5));e*=(.22+.95*ln)*step(.05,pw);}
  else if(dt==11)e*=uStrobe;col=mix(al*.12*E,m0.rgb*e,min(1.,e*4.));}
 col+=vec3(1.,.32,.06)*vO.z*(1.6+1.2*D.r);
 // 看穿：蓝图似的边线，坏件单独发橙
 if(uX>0.){float ln=smoothstep(.04,.22,abs(wr))*.6+pow(1.-nv,3.)*.75;vec3 x=vec3(.010,.040,.060)*(.4+ao)+vec3(.10,.42,.56)*ln*(c<6?1.:.55);x=mix(x,vec3(2.4,.72,.08)*(.35+.65*pow(1.-nv,1.5)+.35*ln),vO.x);col=mix(col,x,uX);}
 oC=vec4(min(col,vec3(24.)),1.);}`;

const get = async (u, tick, as) => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const n = +r.headers.get('content-length') || 0, rd = r.body && r.body.getReader(); if (!rd) return r[as](); const q = []; let g = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; q.push(value); g += value.length; tick(value.length); } const b = new Blob(q); return as === 'json' ? JSON.parse(await b.text()) : b; };
async function decode(d) {
  const z = Uint8Array.from(atob(d.data), c => c.charCodeAt(0)), raw = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), n = d.nv, ni = d.ni; let o = 0;
  const col = by => { const out = new Int32Array(n); let v = 0; for (let i = 0; i < n; i++) { let q = raw[o + i]; if (by > 1) q |= raw[o + n + i] << 8 | raw[o + 2 * n + i] << 16; v += q & 1 ? -((q + 1) >> 1) : q >> 1; out[i] = v; } o += n * by; return out; };
  const c = []; for (let i = 0; i < 11; i++) c.push(col(i < 7 ? 3 : 1)); const pq = new Int16Array(n * 4), nu = new Int16Array(n * 2), uv = new Uint16Array(n * 2), k = new Uint8Array(n * 4), ix = new Uint32Array(ni);
  for (let i = 0; i < n; i++) { pq[i * 4] = c[0][i]; pq[i * 4 + 1] = c[1][i]; pq[i * 4 + 2] = c[2][i]; nu[i * 2] = c[3][i] * 32; nu[i * 2 + 1] = c[4][i] * 32; uv[i * 2] = c[5][i]; uv[i * 2 + 1] = c[6][i]; for (let j = 0; j < 4; j++) k[i * 4 + j] = c[7 + j][i]; }
  let v0 = 0, i0 = 0; d.meshes.forEach((m, b) => { let hw = 0; for (let i = 0; i < m.i; i++) { const q = raw[o + i0 + i] | raw[o + ni + i0 + i] << 8 | raw[o + 2 * ni + i0 + i] << 16, w = hw - q; if (w === hw) hw++; ix[i0 + i] = v0 + w; } for (let i = 0; i < m.v; i++) pq[(v0 + i) * 4 + 3] = b; v0 += m.v; i0 += m.i; });
  return { pq, nu, uv, k, ix };
}
// 平铺细节：R 细颗粒，G 拉丝，B 划痕，A 大块污渍
function detail() {
  let sd = 58; const rr = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rq = (a, b) => b === undefined ? rr() * a : a + rr() * (b - a); // 固定种子：掉漆和水渍每次都在同一个地方
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); const lay = (f0, oct, sx = 1) => { const out = new Float32Array(n * n); let amp = 1, tot = 0; for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= .55) { const fx = Math.max(2, Math.round(f * sx)), G = new Float32Array(fx * f).map(() => rr()); tot += amp; for (let y = 0; y < n; y++) { const v = y / n * f, j = v | 0, b = v - j, s = b * b * (3 - 2 * b), j1 = (j + 1) % f; for (let x = 0; x < n; x++) { const u = x / n * fx, i = u | 0, a = u - i, r = a * a * (3 - 2 * a), i1 = (i + 1) % fx; out[y * n + x] += amp * ((G[j * fx + i] * (1 - r) + G[j * fx + i1] * r) * (1 - s) + (G[j1 * fx + i] * (1 - r) + G[j1 * fx + i1] * r) * s); } } } return out.map(v => v / tot); };
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const x = rq(n), y = rq(n), a = rq(-.5, .5) + (rr() < .3 ? 1.5 : 0), l = rq(8, 90), d = rq(-6, 6); g.strokeStyle = `rgba(255,255,255,${rq(.15, .9)})`; g.lineWidth = rq(.5, 1.5); for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 + d, y + oy + Math.sin(a) * l / 2 + d, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
  const S = g.getImageData(0, 0, n, n).data, F = lay(64, 3), B = lay(256, 1, .02), A = lay(4, 6), o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { o[i * 4] = clamp((F[i] - .5) * 1.7 + .5) * 255; o[i * 4 + 1] = clamp((B[i] - .5) * 1.5 + .5) * 255; o[i * 4 + 2] = S[i * 4]; o[i * 4 + 3] = clamp((A[i] - .5) * 2.1 + .5) * 255; }
  const t = new THREE.DataTexture(o, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// 手机档有自己的一套：段数减掉六成的模型和 2048 的贴图
export async function loadBoat(r, small, tick = () => { }) {
  const dir = 'assets/sub/' + (small ? 'm/' : ''), [d, li, tx] = await Promise.all([get(dir + 'boat.json', tick, 'json'), fetch(dir + 'light.json').then(q => q.json()), maps(r, dir, tick)]); const geo = await decode(d), b = new Boat(d, geo, tx[0], tx[1], li, small);
  b.relight = async r => { const [l, w] = await maps(r, dir, () => { }); b.u.tLm.value = l; b.u.tWr.value = w; }; return b; // 画面断开再接回来时，合成的贴图要重做
}
async function maps(r, dir, tick) {
  const bl = await Promise.all(['lamp', 'red', 'ext', 'ao', 'wear'].map(n => get(dir + n + '.webp', tick, 'blob')));
  const im = await Promise.all(bl.map(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))), tx = im.map(i => { const t = new THREE.Texture(i); t.format = THREE.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
  // 四张灰度图合成一张四通道，显存省四分之三
  const n = im[0].width, rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.anisotropy = 4; const sc = new THREE.Scene(), cm = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { a: { value: tx[0] }, b: { value: tx[1] }, c: { value: tx[2] }, d: { value: tx[3] } }, vertexShader: 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'in vec2 u;out vec4 o;uniform sampler2D a,b,c,d;void main(){o=vec4(texture(a,u).r,texture(b,u).r,texture(c,u).r,texture(d,u).r);}' })); sc.add(q); r.setRenderTarget(rt); r.render(sc, cm); r.setRenderTarget(null); q.material.dispose(); for (let i = 0; i < 4; i++) { tx[i].dispose(); im[i].close(); }
  const w = tx[4]; w.generateMipmaps = true; w.minFilter = THREE.LinearMipmapLinearFilter; w.anisotropy = 4; w.needsUpdate = true; r.initTexture(w); im[4].close(); return [rt.texture, w]; // 解码出来的图用完就关，不然内存里一直留一份
}
export class Boat {
  constructor(d, g, lm, wr, li, small) {
    this.d = d; this.root = new THREE.Group(); this.n = {}; this.nodes = d.meshes.map(m => { const o = new THREE.Object3D(); o.position.set(...m.p); o.userData.p0 = o.position.clone(); o.userData.o = [0, 0, 0, SPIN.includes(m.n) ? 1 : 0]; if (m.n) this.n[m.n] = o; return o; }); d.meshes.forEach((m, i) => (m.parent ? this.n[m.parent] : this.root).add(this.nodes[i]));
    const cx = L.core.c[0], cy = L.core.c[1], R = L.core.r; this.hinge = new THREE.Object3D(); this.hinge.position.set(cx - R - .03, cy, L.core.z + .05); this.root.add(this.hinge); this.lid = ['cover', 'bolt0', 'bolt1', 'bolt2', 'bolt3', 'floodw']; const cv = this.n.cover; this.hinge.attach(cv); cv.userData.p0 = cv.position.clone();
    this.bt = new THREE.DataTexture(this.bd = new Float32Array(4 * NB * 4), 4, NB, THREE.RGBAFormat, THREE.FloatType); this.bt.needsUpdate = true; const G = this.geo = new THREE.BufferGeometry(); G.setAttribute('pq', new THREE.BufferAttribute(g.pq, 4)); G.setAttribute('nu', new THREE.BufferAttribute(g.nu, 2, true)); G.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2, true)); G.setAttribute('k', new THREE.BufferAttribute(g.k, 4)); G.setIndex(new THREE.BufferAttribute(g.ix, 1));
    const m0 = [], m1 = [], c = new THREE.Color(); for (let i = 0; i < 48; i++) { const q = MT[d.mats[i]] || MT.steel; c.set(q[0]); m0.push(new THREE.Vector4(c.r, c.g, c.b, q[1])); m1.push(new THREE.Vector4(q[3], q[2], q[4] || 0, 0)); }
    const u = this.u = Object.assign({}, U, { tB: { value: this.bt }, uSt: { value: d.step }, uDn: { value: Array.from({ length: ND }, () => new THREE.Vector4()) }, tLm: { value: lm }, tWr: { value: wr }, tDt: { value: detail() }, tSh: { value: null }, uSm: { value: new THREE.Matrix4() }, uMx: { value: new THREE.Vector3(li.lamp, li.red, li.ext) }, uM0: { value: m0 }, uM1: { value: m1 }, uDe: { value: d.dens }, uIce: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uStrobe: { value: 0 }, uFd: { value: d.floods.map(f => new THREE.Vector4(...f.p, f.r)) } });
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: { PHN: small ? '.7' : '0.' }, uniforms: u, side: THREE.DoubleSide, vertexShader: VS + 'uniform mat4 projectionMatrix,viewMatrix;out vec3 vP,vN,vT;out vec2 vU;flat out ivec4 vK;flat out vec4 vO;void main(){vec3 P,N,T;vec4 O;place(P,N,O,T);vP=P;vT=T;vN=N;vO=O;vU=uv;vK=ivec4(k+.5);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}', fragmentShader: 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;' + COMMON + FS });
    this.dep = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { tB: u.tB, uSt: u.uSt, uDn: u.uDn }, colorWrite: false, vertexShader: VS + 'uniform mat4 projectionMatrix,viewMatrix;void main(){vec3 P,N,T;vec4 O;place(P,N,O,T);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}', fragmentShader: 'precision mediump float;out vec4 o;void main(){o=vec4(1.);}' });
    this.mesh = new THREE.Mesh(G, this.mat); this.mesh.frustumCulled = false; this.root.add(this.mesh); const xm = this.mat.clone(); xm.uniforms = u; // 看穿时坏件盖在最上面
    this.lamps = d.lamps; d.lamps.forEach(([k, p]) => { if (!this['l' + k]) { this['l' + k] = 1; U.uLq.value[k].set(p[0], p[1] - .1, p[2]); } }); U.uLq.value[5].set(cx + .2, cy + .4, .36);
    this.leaf = Object.keys(this.n).filter(k => k.startsWith('leaf')).map(k => { const [i, e] = [+k[4], +k[5]]; return { o: this.n[k], k: L.links[i][e], t: i > 1 ? 1 : 0, fix: i > 1 }; }); this.dents = []; this.pw = new Float32Array(7).fill(1); this.fk = new Float32Array(6); this.decals(d.decals, small ? .5 : 1); this.beadInit(); this.extra = [];
  }
  // 整条船的外廓：往四周 26 个方向最远的那些点，标题画面摆机位用
  hull() {
    const D = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) D.push([x, y, z]); const B = D.map(() => [-1e9]), a = this.geo.attributes.pq.array, st = this.d.step, v = V(); this.root.updateMatrixWorld(true);
    for (let i = 0; i < a.length; i += 12) { v.set(a[i] * st, a[i + 1] * st, a[i + 2] * st).applyMatrix4(this.nodes[a[i + 3]].matrixWorld); for (let j = 0; j < 26; j++) { const d = D[j], q = v.x * d[0] + v.y * d[1] + v.z * d[2]; if (q > B[j][0]) B[j] = [q, v.x, v.y, v.z]; } } return B.map(b => b.slice(1));
  }
  spoolZ(x) { return Math.sqrt(Math.max(0, .26 ** 2 - x * x)); }

  // ---- 贴画：表盘、铭牌、船号，画在一张画布上 ----
  decals(D, Q = 1) {
    const S = 2048 * Q, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; const P = [], N = [], T = [], K = [], I = []; let x = 0, y = 0, h = 0;
    for (const e of D) {
      const [w, hh] = e.t === 'dial' ? [e.s * 2, e.s * 2] : e.s, q = (e.t === 'dial' ? 210 / w : e.style === 'hull' ? 300 : 560) * Q; let W = Math.round(w * q), H = Math.round(hh * q); if (x + W + 6 > S) { x = 0; y += h + 6; h = 0; } g.save(); g.translate(x + 2, y + 2); this.paint(g, e, W, H); g.restore();
      const b = P.length / 3, z = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [i, j] of z) { P.push(e.p[0] + i * w / 2, e.p[1] + j * hh / 2, e.p[2]); N.push(0, 0, 1); T.push((x + 2 + (i + 1) / 2 * W) / S, (y + 2 + (1 - j) / 2 * H) / S); K.push(e.k, e.t === 'dial' ? 1 : e.style === 'hull' ? 0 : 2 + Math.round(H * (e.style === 'plain' ? .86 : e.style === 'foam' ? .62 : .52) * (/[^ -~]/.test(e.text) ? 1 : 1.5))); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); x += W + 6; h = Math.max(h, H);
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); G.setAttribute('k', new THREE.Float32BufferAttribute(K, 2)); G.setIndex(I); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
    this.dec = new THREE.Mesh(G, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: Object.assign({}, U, { tM: { value: t } }), vertexShader: 'in vec2 k;out vec3 vP;out vec2 vU;flat out ivec2 vK;void main(){vP=position;vU=uv;vK=ivec2(k+.5);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: COMMON + 'in vec3 vP;in vec2 vU;flat in ivec2 vK;out vec4 oC;uniform sampler2D tM;void main(){vec4 c=texture(tM,vU);if(vK.y>1){vec2 tx=vU*vec2(textureSize(tM,0));float l=length(vec2(dFdx(tx.x),dFdy(tx.y)))*.707;c*=smoothstep(9.5,12.5,float(vK.y-2)/max(l,1e-4));}if(c.a<.02)discard;int k=vK.x;vec3 E;if(k<6){vec3 d=uLq[k]-vP;E=LC*uLp[k]*(.30/(dot(d,d)+.35)+.16)+RC*uRd[k]*.22+XC*uEx*.10;}else E=XC*uEx*.42+LC*uLp[6]*.05;float w=k<6?smoothstep(-.004,.004,surf0(k,vP.x)-vP.y):0.;E*=mix(vec3(1.),vec3(.35,.75,.75),w);E+=headl(vP)*.8;for(int i=0;i<2;i++){vec3 d=uAp[i].xyz-vP;E+=uAc[i]*uAp[i].w/(dot(d,d)*7.+.05)*.6;}vec3 q=c.rgb*E;if(vK.y==1){vec3 r=env(vP,reflect(normalize(vP-uCam),vec3(0.,.02,1.)),.05,min(k,5));q+=r*.05+c.rgb*vec3(.5,.6,.45)*.10*(k<6?uLp[k]:1.);}q=mix(q,vec3(.10,.42,.56)*c.a*.4,uX);oC=vec4(q,c.a);}' })); this.dec.frustumCulled = false; this.dec.renderOrder = 1; this.root.add(this.dec);
    // 指针：每只表一根，跟着舱里的状态走
    const nd = D.filter(e => e.t === 'dial'); this.needles = nd.map((e, i) => ({ e, a: .6, v: 0, i })); this.nm = new THREE.InstancedMesh(new THREE.PlaneGeometry(.075, 1).translate(0, .36, 0), new THREE.MeshBasicMaterial({ color: 0xff5a1a }), nd.length); this.nm.frustumCulled = false; this.root.add(this.nm);
  }
  paint(g, e, W, H) {
    if (e.t === 'dial') { const r = W / 2; g.translate(r, r); g.fillStyle = '#e9e4d2'; g.beginPath(); g.arc(0, 0, r - 1, 0, TAU); g.fill(); g.lineWidth = r * .10; g.strokeStyle = '#c9281a'; g.beginPath(); g.arc(0, 0, r * .80, -.35, .85); g.stroke(); g.strokeStyle = '#2f8f4a'; g.beginPath(); g.arc(0, 0, r * .80, -2.4, -1.1); g.stroke(); g.strokeStyle = '#15181a'; for (let i = 0; i <= 30; i++) { const a = -3.93 + i / 30 * 4.71, l = i % 5 ? .10 : .22; g.lineWidth = i % 5 ? 1.5 : 3.5; g.beginPath(); g.moveTo(Math.cos(a) * r * .90, Math.sin(a) * r * .90); g.lineTo(Math.cos(a) * r * (.90 - l), Math.sin(a) * r * (.90 - l)); g.stroke(); } g.fillStyle = '#15181a'; g.font = `700 ${r * .22}px B612,sans-serif`; for (let i = 0; i <= 6; i += 2) { const a = -3.93 + i / 6 * 4.71; g.fillText(i * 10, Math.cos(a) * r * .52, Math.sin(a) * r * .52); } g.font = `700 ${r * .16}px B612,sans-serif`; g.fillText('MPa', 0, r * .56); return; }
    const s = e.style, F = '"Noto Sans SC",B612,sans-serif'; if (s === 'plate' || s === 'warn') { g.fillStyle = s === 'warn' ? '#e9b11c' : '#171c1f'; g.fillRect(0, 0, W, H); g.strokeStyle = s === 'warn' ? '#17130a' : '#aeb7b4'; g.lineWidth = 2; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = s === 'warn' ? '#17130a' : '#e6ebe6'; g.font = `900 ${H * .52}px ${F}`; g.fillText(e.text, W / 2, H * .54, W * .90); }
    else if (s === 'plain') { g.fillStyle = 'rgba(12,16,18,.85)'; g.font = `900 ${H * .86}px ${F}`; g.fillText(e.text, W / 2, H * .55, W); } else if (s === 'hull') { g.fillStyle = 'rgba(18,20,20,.92)'; g.font = `900 ${H * .84}px ${F}`; g.fillText(e.text, W / 2, H * .54, W * .98); } else { g.fillStyle = 'rgba(60,48,28,.75)'; g.font = `700 ${H * .62}px ${F}`; g.fillText(e.text, W / 2, H * .55, W); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < W * H / 900; i++) { g.globalAlpha = rnd(.1, .7); g.beginPath(); g.arc(rnd(W), rnd(H), rnd(.4, 1.9), 0, TAU); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  // ---- 裂缝：一条参差的黑缝带几根岔 ----
  crack(P, r = .012, core) {
    const pts = P.filter((_, i) => i % 3 === 0 || i === P.length - 1), pos = [], ed = [], ix = [], add = (L_, w0) => { const b = pos.length / 3; L_.forEach((p, i) => { const q = L_[Math.min(i + 1, L_.length - 1)], o = L_[Math.max(i - 1, 0)], t = q.clone().sub(o).normalize(), s = i / (L_.length - 1), n = V(-t.y, t.x, 0).normalize(), w = w0 * (Math.sin(Math.min(1, s * 1.02) * Math.PI) ** .5 * .8 + .2) * rnd(.6, 1.25); for (const e of [-1, 0, 1]) { pos.push(p.x + n.x * w * e, p.y + n.y * w * e, p.z + .004 + (e ? .002 : 0)); ed.push(e); } if (i) for (const j of [0, 1]) { const a = b + (i - 1) * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }); };
    add(pts, r * 1.5); for (let k = 0; k < (core ? 4 : 7); k++) { const i = 2 + Math.random() * (pts.length - 4) | 0, a = pts[i], t = pts[i + 1].clone().sub(a).normalize(), sg = Math.random() < .5 ? 1 : -1, d = V(t.x * .6 - t.y * sg, t.y * .6 + t.x * sg, 0).normalize(), n = 6, L_ = []; let q = a.clone(); for (let j = 0; j < n; j++) { L_.push(q.clone()); q.addScaledVector(d, r * rnd(1.4, 2.6)); d.x += rnd(-.4, .4); d.y += rnd(-.4, .4); d.normalize(); if (core) q.z = this.spoolZ(q.x - L.core.c[0]) + .008; } add(L_, r * .55); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(ed, 1)); g.setIndex(ix); const u = { h: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: Object.assign({}, U, u), vertexShader: 'in float e;out float vE;out vec3 vP;void main(){vE=e;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: COMMON + 'uniform float h;in float vE;in vec3 vP;out vec4 oC;void main(){float a=abs(vE);vec3 c=mix(vec3(.002,.004,.005),vec3(.55,.58,.58)*(uEx*.25+.4*uHi+uFl),smoothstep(.62,.95,a));c=mix(c,vec3(3.,.9,.1),h);oC=vec4(c,1.);}' })); m.frustumCulled = false; m.userData.h = u.h; this.root.add(m); this.extra.push(m); return m;
  }
  chip() { const g = new THREE.TetrahedronGeometry(.085, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.5, p.getY(i) * .7, p.getZ(i) * .5); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9a6a48, metalness: .9, roughness: .5, flatShading: true, emissive: 0xff5a10, emissiveIntensity: .28 })); this.root.add(m); return m; }
  burnt(o, on) { if (o) o.userData.o[1] = on ? 1 : 0; }

  // ---- 焊珠：刚落下是红的，慢慢冷 ----
  beadInit() { const N = 520, g = new THREE.InstancedBufferGeometry(), s = new THREE.SphereGeometry(.024, 8, 6); g.setAttribute('position', s.attributes.position); g.setIndex(s.index); this.bA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('b', this.bA); g.instanceCount = 0; this.bG = g; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: COMMON + 'in vec4 b;out vec3 vP,vN;out float vT;void main(){vec3 n=normalize(position);float r=h11(b.w*7.7+b.x*31.);vec3 q=position*vec3(1.,1.,.55)*(.8+.45*r);vP=b.xyz+q;vN=normalize(n*vec3(1.,1.,1.8));vT=uT-b.w;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: COMMON + 'in vec3 vP,vN;in float vT;out vec4 oC;void main(){vec3 N=normalize(vN),v=normalize(uCam-vP),r=reflect(-v,N);float rp=.5+.5*sin(length(vP.xy)*420.);vec3 e=outEnv(r,.25)*1.2+headl(vP)*(.25+.7*pow(max(dot(N,normalize(uHp-vP)),0.),8.));for(int i=0;i<2;i++){vec3 d=uAp[i].xyz-vP;e+=uAc[i]*uAp[i].w/(dot(d,d)*7.+.05)*.35;}float k=exp(-vT*1.1);vec3 c=e*vec3(.62,.64,.66)*(.7+.4*rp)+vec3(.02)+vec3(4.2,1.15,.18)*k*k+vec3(.9,.08,.01)*k;oC=vec4(mix(c,vec3(.10,.42,.56)*.5,uX),1.);}' })); m.frustumCulled = false; this.root.add(m); this.bN = N; this.bi = 0; }
  bead(p, t) { const i = this.bi++ % this.bN; this.bA.array.set([p.x, p.y, p.z, t], i * 4); this.bA.needsUpdate = true; this.bG.instanceCount = Math.min(this.bi, this.bN); }

  reset() { this.nodes.forEach(o => { o.position.copy(o.userData.p0); o.rotation.set(0, 0, 0); o.visible = true; o.userData.o.fill(0, 0, 3); }); for (const m of this.extra) if (m.parent) m.parent.remove(m); this.extra = []; this.bi = 0; this.bG.instanceCount = 0; this.dents = []; this.leaf.forEach(l => l.t = +l.fix); this.pw.fill(1); this.wk = 0; }
  xray(on, parts) { this.xr = !!on; this.hot = on ? (parts || []).filter(Boolean) : []; for (const o of this.nodes) o.userData.o[0] = 0; for (const p of this.hot) if (p.userData.o) p.userData.o[0] = 1; for (const m of this.extra) m.userData.h.value = on && this.hot.includes(m) ? 1 : 0; }
  dent(v) { const k = Math.random() * 5 | 0, c = L.comps[k], a = rnd(TAU), z = rnd(.1, .42); const r = c.r * Math.sqrt(1 - z * z); this.dents.push({ p: V(c.c[0] + Math.cos(a) * r, c.c[1] + Math.sin(a) * r, z * c.r), to: Math.min(.10, .045 * v), v: 0, w: 0 }); if (this.dents.length > ND) this.dents.shift(); this.fk.fill(1); }
  implode(k) { const c = L.comps[k]; { const a = rnd(TAU), z = rnd(.3, .5), r = c.r * Math.sqrt(1 - z * z); this.dents.push({ p: V(c.c[0] + Math.cos(a) * r, c.c[1] + Math.sin(a) * r, z * c.r), to: .24, v: 0, w: 0 }); } while (this.dents.length > ND) this.dents.shift(); this.fk.fill(1); }
  wake() { this.wk = 1; for (let k = 0; k < 6; k++) this.pw[k] = -.25 - k * .22; }

  frame(G, dt) {
    const m = G.m, s = G.sim, n = this.n, u = this.u, play = G.state === 'play', t = G.now, gd = dt * G.slow; U.uT.value = t; U.uCam.value.copy(G.cam.position);
    // 灯：停电就灭，封掉的舱单独灭，来电时一盏盏亮
    let sum = 0; for (let k = 0; k < 6; k++) { const fo = this.fo, on = fo ? fo.on[k] : play || G.state === 'win' ? (k < 5 && s.sealed[k] || G.over && G.im && G.im[k] ? 0 : s.power && !G.main ? 1 : 0) : 1; if (this.pw[k] < 0) this.pw[k] += gd; else this.pw[k] += (on - this.pw[k]) * (1 - Math.exp(-gd * (on ? 5 : 11))); this.fk[k] = Math.max(0, this.fk[k] - gd * 1.6); const fl = this.fk[k] > 0 && on ? 1 - .75 * this.fk[k] * +(Math.sin(t * 47 + k * 5) + Math.sin(t * 31 + k) > .5) : 1, st = on && this.pw[k] < .85 ? .5 + .5 * Math.random() : 1, w = k < 5 && s.lv[k] > .86 ? .55 : 1; const v = Math.max(0, this.pw[k]) * fl * st * w; U.uLp.value[k] = v; if (k < 5) sum += v / 5; const al = fo ? (1 - v) * fo.red : !play ? 0 : k === 5 ? 1 - v : (1 - v) * .9 + (s.lv[k] > .5 || G.faults.some(f => !f.done && f.view === k && f.flow) ? .35 : 0); U.uRd.value[k] += ((al > 0 ? al * (.45 + .55 * Math.max(0, Math.sin(t * 4.4 - k * .5))) : 0) - U.uRd.value[k]) * (1 - Math.exp(-dt * 9)); }
    U.uLp.value[6] = sum; U.uRd.value[6] = this.fo ? (1 - sum) * .25 * this.fo.red : play ? (1 - sum) * .25 : 0; U.uFl.value = G.flash; U.uX.value += ((this.xr ? 1 : 0) - U.uX.value) * (1 - Math.exp(-dt * 12)); u.uStrobe.value = Math.exp(-((t * .7) % 1) * 14) + .02;
    // 会动的零件
    n.crank.rotation.z = m.motor * TAU; n.rotor.rotation.x = -m.motor * TAU * 1.0; n.fan.rotation.z -= gd * 14 * (this.fo ? this.fo.run : play ? +(s.scrub && s.power) : 1); n.drum.rotation.z = m.pump * TAU * .42; n.disc.rotation.z = m.disc * TAU; n.disc.position.z = n.disc.userData.p0.z + m.out * 1.3; n.disc.visible = m.out < .92; this.hinge.rotation.y = -m.open * 1.85; n.cover.userData.o[3] = m.open; n.lever.rotation.x = lerp(-1.05, 1.05, m.lever); n.spool.position.y = m.spool * .1;
    for (let i = 0; i < 3; i++) { const a = (m.pump - i / 3) * TAU, r = .12, y = Math.cos(a) * r, z = Math.sin(a) * r, l = .30, up = Math.sqrt(l * l - z * z); n['plg' + i].position.y = n['plg' + i].userData.p0.y + (y + up - .30 + .02); const q = n['rod' + i]; q.position.y = y + up + L.comps[3].c[1]; q.rotation.x = Math.atan2(-z, up); }
    n.pcrank.rotation.x = m.pump * TAU; const th = this.fo ? this.fo.run : play ? s.motorEff : 1; n.prop.rotation.x -= gd * (1.2 + 7 * th); n.thr0.rotation.z = 0; for (const [k, sp] of [['thr0', 9], ['thr1', -8]]) { const o = n[k]; o.userData.a = (o.userData.a || 0) + gd * sp * th; o.quaternion.setFromAxisAngle(k === 'thr0' ? V(0, .0995, .995) : V(.238, -.19, .952).normalize(), o.userData.a); }
    n.arm0.rotation.z = Math.sin(t * .5) * .035 - m.roll * .5; n.arm1.rotation.z = Math.sin(t * .63 + 1) * .06; for (let i = 0; i < 6; i++) { const b = n['iron' + i], q = clamp(m.iron * 1.5 - i * .08); b.position.y = b.userData.p0.y - q * q * 11; b.position.x = b.userData.p0.x + q * q * Math.sin(i * 2.3) * .5; b.rotation.set(q * (i % 2 ? 1 : -1) * .9, 0, q * Math.sin(i * 1.7) * 1.4); b.visible = q < 1; }
    for (const l of this.leaf) { const to = l.fix || s.sealed[l.k] ? 1 : 0; l.t += clamp(to - l.t, -gd * 2.2, gd * 2.2); l.o.position.z = l.o.userData.p0.z - .62 * (1 - l.t * l.t * (3 - 2 * l.t)); l.o.visible = l.t > .001; }
    // 凹坑：弹进去再抖两下
    const dn = u.uDn.value; dn.forEach((d, i) => { const e = this.dents[i]; if (!e) { d.w = 0; return; } e.w += ((e.to - e.v) * 260 - e.w * 11) * Math.min(gd, .02); e.v += e.w * Math.min(gd, .02); d.set(e.p.x, e.p.y, e.p.z, e.v || 1e-5); });
    const ic = u.uIce.value; let j = 0; for (const f of G.faults) { if (j > 3) break; if (!f.flow || !(f.ice > 0 || f.ft > 0)) continue; const p = f.mid && f.ft <= 0 ? f.mid() : f.a(); ic[j++].set(p.x, p.y, p.z, f.ft > 0 ? 1 + .25 * f.ice : f.ice * .8); } for (; j < 4; j++) ic[j].w = 0;
    // 仪表指针
    const M = this._m = this._m || new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = V(0, 0, 1); this.needles.forEach(q => { const k = q.e.k, tg = k === 3 ? G.pr || 0 : k === 0 ? U.uLp.value[0] * .7 : k === 2 ? (G.mr || 0) * .72 : k === 1 ? .62 * clamp(s.o2 * 1.2) : q.i % 3 ? 1 - clamp(s.d / 1500) : s.o2 * .8; q.v += ((tg - q.a) * 60 - q.v * 7) * Math.min(dt, .03); q.a += q.v * Math.min(dt, .03); const a = 2.36 - clamp(q.a + Math.sin(t * 23 + q.i * 9) * .004, -.03, 1.05) * 4.71; Q.setFromAxisAngle(Z, a); M.compose(V(q.e.p[0], q.e.p[1], q.e.p[2] + .006), Q, V(q.e.s, q.e.s, 1)); this.nm.setMatrixAt(q.i, M); }); this.nm.instanceMatrix.needsUpdate = true;
    // 把每个节点的变换写进小贴图
    this.root.updateMatrixWorld(true); const D = this.bd; this.nodes.forEach((o, i) => { let e = o.matrixWorld.elements, b = i * 16, v = 1; for (let q = o; q; q = q.parent) if (!q.visible) v = 0; for (let r = 0; r < 3; r++) { D[b + r * 4] = e[r] * v; D[b + r * 4 + 1] = e[4 + r] * v; D[b + r * 4 + 2] = e[8 + r] * v; D[b + r * 4 + 3] = v ? e[12 + r] : 0; } D.set(o.userData.o, b + 12); }); this.bt.needsUpdate = true;
  }
}
