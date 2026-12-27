// 精模：读 Blender 导出的几何和烘焙图。整台发动机和箭体一次画完，会动的零件各有一行变换放在小贴图里；冰单独一次
import { THREE, V, TAU, clamp } from '../kit.js';
import L from './layout.js';
import { U, COMMON, RI, f } from './glsl.js';
// 材质：颜色、粗糙、金属、细节、发光。颜色和 tools/blender/rocket/rlook.py 里一样。细节：0 漆 1 拉过车过的金属 2 铸件 3 橡胶电缆 4 小五金 5 焊缝 6 烧蓝的钢 7 管束外壁 8 内壁 9 冷却液 10 隔热毯 11 箭壳内壁 12 剖面 13 箭体外皮 14 箱内壁 15 泡沫 16 舱灯 17 指示灯 18 包扎的银箔
const MT = {
  steel: [0x9ba1a3, .30, 1, 1], bright: [0xd4d8d8, .16, 1, 1], band: [0x8f918f, .30, 1, 1], bolt: [0x8c8e8a, .32, 1, 4], copper: [0x8c5540, .25, 1, 1], brass: [0xc99a45, .26, 1, 1], cham: [0xb9a878, .22, 1, 1], alu: [0xb4bab8, .36, 1, 1], cold: [0xa9b4b8, .28, 1, 1], blade: [0xc3c7c6, .22, 1, 1], strut: [0x87959a, .38, .8, 1], cutw: [0xc8c0b6, .28, 1, 1], weld: [0x9a948a, .34, 1, 5], exh: [0x8a7f78, .32, 1, 6], patch: [0x8d959a, .34, 1, 1], baffle: [0x93a4aa, .36, .9, 1], tanko: [0xb6bebb, .34, .9, 1],
  dome: [0xcfd2c6, .34, 0, 0], green: [0x2f6a58, .34, 0, 0], red: [0xc02414, .30, 0, 3], orange: [0xe0620f, .32, 0, 3], blue: [0x3f87a8, .30, 0, 3], boxp: [0x76898e, .42, 0, 0], rib: [0x7f9296, .42, .3, 0], str: [0x6f8287, .44, .3, 0], cast: [0x5b6a6e, .46, .1, 2], dark: [0x23292c, .42, .2, 4],
  black: [0x101214, .46, 0, 3], rubber: [0x0c0d0e, .6, 0, 3], dial: [0xe9e4d2, .3, 0, 3], felt: [0xb9b5a6, .9, 0, 3], cabk: [0x15181a, .45, 0, 3], cabo: [0xc4581a, .45, 0, 3], cabw: [0xb7b9b0, .45, 0, 3], cabr: [0x9a1f14, .45, 0, 3], cabb: [0x2c5f7a, .45, 0, 3], tapeb: [0xb9bdbd, .30, .9, 4], lag: [0xc2c8c9, .26, .9, 18],
  tube: [0xa8b2ba, .34, 1, 7], tubein: [0x8b8a8c, .46, .8, 8], chan: [0x0b2f46, .2, 0, 9], blanket: [0xc4ab78, .28, .85, 10], skin: [0x6d8288, .48, .15, 11], cutf: [0xf2a20a, .55, 0, 12], hullo: [0xdcdfd9, .36, 0, 13], hullb: [0x5e9fbc, .36, 0, 13], hullk: [0x2c3234, .40, 0, 13], tanki: [0x7d949c, .40, .8, 14], foam: [0xc79a52, .85, 0, 15],
  lampw: [0xffe2b0, .3, 0, 16, 30], leda: [0xffa020, .3, 0, 17, 6], ledg: [0x30ff80, .3, 0, 17, 5],
};
const NB = 32, OCT = 'vec3 oct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);return normalize(v);}';
const VS = `precision highp float;precision highp int;precision highp sampler2D;in vec4 pq;in vec2 nu;in vec2 uv;in vec4 k;uniform sampler2D tN;uniform float uSt,t;uniform vec4 uWv;uniform mat4 projectionMatrix,viewMatrix;out vec3 vP,vN,vT;out vec2 vU;out vec3 vL;flat out ivec4 vK;flat out vec4 vO;${OCT}
void main(){int b=int(pq.w+.5);vec4 r0=texelFetch(tN,ivec2(0,b),0),r1=texelFetch(tN,ivec2(1,b),0),r2=texelFetch(tN,ivec2(2,b),0);vO=texelFetch(tN,ivec2(3,b),0);vec4 p=vec4(pq.xyz*uSt,1.);vL=p.xyz;vP=vec3(dot(r0,p),dot(r1,p),dot(r2,p));if(uWv.z>0.){vec2 d=vP.xy-uWv.xy;float a=uWv.z*exp(-dot(d,d)*5.)*smoothstep(-.35,-.05,vP.z);vP.xy+=a*vec2(sin(t*83.+vP.x*7.),cos(t*71.+vP.y*9.));}vec3 n=oct(nu);vN=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
float g=float(int(k.w+.5)&127)*.0490874;vec3 a1=normalize(cross(abs(n.z)<.9137?vec3(0.,0.,1.):vec3(1.,0.,0.),n)),tl=a1*cos(g)+cross(n,a1)*sin(g);vT=vec3(dot(r0.xyz,tl),dot(r1.xyz,tl),dot(r2.xyz,tl));vU=uv;vK=ivec4(k+.5);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const FS = `precision highp float;precision highp int;precision highp sampler2D;
layout(location=0) out vec4 oC;in vec3 vP,vN,vT,vL;in vec2 vU;flat in ivec4 vK;flat in vec4 vO;uniform sampler2D tA,tB,tDt,tM;uniform vec4 uMa,uMb;uniform float uDe[7];
${COMMON}
float tri(float v,float p){return abs(fract(v/p+.5)-.5)*p;} // 离最近的整数倍多远
void main(){XC
 float rim=0.;if(vO.y>1.){float g=abs(vL.x+(n1(vec2(atan(vL.y,vL.z)*1.7,3.))-.5)*.11)-.050;if(g<0.)discard;rim=ss(.022,.0,g);} // 断掉的管：中间真的缺一截，断口参差
 vec4 m0=texelFetch(tM,ivec2(vK.y,0),0),m1=texelFetch(tM,ivec2(vK.y,1),0);int dt=int(m1.x+.5);vec3 N=normalize(vN),Vv=normalize(uCam-vP);if(dot(N,Vv)<0.&&dt!=7&&dt!=8)N=-N;
 vec4 A=texture(tA,vU),B=texture(tB,vU);float ao=A.g,wr=A.b-.5;A*=A;B*=B;
 vec2 du=vU/uDe[vK.z&7];if((vK.z>>3)>0)du=du.yx;bool rad=(vK.w>>7)>0;vec4 D=texture(tDt,du*1.9),D2=texture(tDt,du.yx*.31+.37),D3=texture(tDt,du*.83+.61);
 vec3 al=m0.rgb,T=normalize(vT-N*dot(vT,N)+vec3(1e-5)),em=vec3(0.);float ro=m0.a,me=m1.y,an=0.,bump=0.,bk=.55,gap=1.;
 float cav=ss(.03,.34,-wr),edge=ss(.10,.30,wr),grime=ss(.50,.95,D2.a+(-wr)*.9),run=texture(tDt,vec2(vP.x*1.15+vP.z*.7,vP.y*.075+.31)).a,frk=1.;
 if(dt==1||dt==4||dt==5||dt==6){ // 金属：纹路只改粗糙度，走近才看得出细丝
  float st=rad?.5+.4*(D.r-.5):mix(D.g,.5,PHN);an=.62;ro=clamp(ro*(.88+.24*st)+.09*(D2.a-.45)+.05*D.b,.06,1.);al*=(.975+.05*st)*(1.-.16*ss(.50,.80,D2.a))*(1.+.18*edge);
  if(dt==4){an=0.;al*=.86+.24*D2.a;}
  if(dt==5){float s=abs(sin((rad?atan(du.y,du.x)*length(du):du.x)*420.));bump=s*.0016*ss(.9,.2,fwidth(du.x)*130.);al=mix(vec3(.42,.30,.20),vec3(.30,.30,.42),ss(.35,.65,D2.a))*.75;an=0.;}
  if(dt==6){al=mix(vec3(.46,.30,.14),vec3(.26,.18,.36),ss(.34,.50,D2.a));al=mix(al,vec3(.18,.24,.36),ss(.52,.66,D2.a));al*=.75;}}
 else if(dt==0||dt==2){ // 漆：棱角先露底漆，再露铁
  float ch=max(wr,0.)*(dt==2?1.05:1.15)+(D3.a-.5)*(.34+.50*ss(.05,.22,wr))+(D.r-.5)*.10,pr=ss(.42,.445,ch),ba=ss(.49,.515,ch);al*=.90+.17*D2.a;ro=clamp(ro+.18*(D2.a-.5)+.05*(D.r-.5),.08,1.);al=mix(al,al*vec3(.46,.38,.28),ss(.56,.80,run)*(.16+.5*cav));
  bump=(dt==2?D.r*.0045:D.r*.0006)-pr*.0030;al=mix(al,dt==2?vec3(.15,.16,.15):vec3(.27,.25,.17),pr);al=mix(al,vec3(.33,.33,.31)*(.75+.5*D.r),ba);me=mix(me,.85,ba);ro=mix(ro,.55,pr*(1.-ba));ro=mix(ro,.40,ba);}
 else if(dt==3){ro=clamp(ro+.2*(D.r-.5),.08,1.);al*=.9+.2*D.r;}
 else if(dt==7||dt==8){ // 一根根冷却管排成的壁：法线按管子的圆背来，管缝发暗，远看自己淡掉，不出摩尔纹。烧红的颜色跟着三段壁温走
  float th=atan(vP.y,vP.z),cn=(vP.x>${f(L.ring)}?320.:160.)/6.2831853,ph=th*cn,w=max(length(vec2(dFdx(vP.y),dFdx(vP.z))),length(vec2(dFdy(vP.y),dFdy(vP.z))))/max(length(vP.yz),.1)*cn,fa=ss(.38,.13,w),q=(fract(ph)*2.-1.)*.96,hp=sqrt(1.-q*q);vec3 tg=normalize(vec3(0.,cos(th),-sin(th)));gap=mix(.80,ss(.10,.62,hp),fa);float fn=ss(.27,.08,w);N=normalize(N*mix(1.,hp,fn)+tg*(dt==7?q:-q)*fn*.9);if(dot(N,Vv)<0.&&dt==8)N=normalize(N-Vv*dot(N,Vv)*1.2);
  float tw=twx(vP.x)*mix(1.,.93,ss(2.6,3.1,vP.x))+(fb(vec2(vP.x*2.6,th*2.2))-.5)*.16,dk=1.;for(int i=0;i<3;i++){vec2 z=(vP.xy-uSe[i].xy)*vec2(1.,1.9);dk*=1.-uSe[i].z*exp(-dot(z,z)*7.)*step(0.,vP.z);} // 有裂缝的地方周围压暗，虚线才看得清
  float s1=fb(vec2(vP.x*5.,th*3.)),s2=fb(vec2(vP.x*7.+4.,th*3.4));al=mix(al,vec3(.40,.34,.27),ss(.50,.80,s1)*.45);al=mix(al,vec3(.30,.33,.46),ss(.44,.86,s2)*.50);if(dt==8)al=mix(vec3(.17,.165,.165),vec3(.095,.093,.10),ss(.30,.85,s1));al*=mix(1.,.24,ss(.30,.75,tw))*mix(.16,1.,gap)*mix(1.,dk,.6);em=heatc(tw)*mix(.10,1.,gap)*mix(.72,1.06,fa*hp+(1.-fa)*.6)*dk;T=vec3(1.,0.,0.);an=.5;ro=clamp(ro+.2*(D2.a-.5)+.30*ss(.05,.22,w),.15,1.);frk=0.;}
 else if(dt==9){float w=twx(vP.x);em=mix(vec3(.02,.30,.55),vec3(.9,.18,.03),ss(.45,1.,w))*(.75+.45*n1(vec2(vP.x*22.-t*14.,vP.y*3.)));frk=0.;}
 else if(dt==10||dt==18){ // 起皱的箔
  float c1=abs(D3.a-.5)*2.,c2=abs(texture(tDt,du*2.7+.2).a-.5)*2.;c1=ss(.0,.62,c1);c2=ss(.0,.8,c2);bump=-(c1*.0040+c2*.0008);bk=.8;al*=mix(vec3(1.),vec3(.62,.50,.42),ss(.42,.72,D2.a)*.6);ro=clamp(ro+.10+.14*(D2.a-.5),.12,1.);if(dt==10)al*=1.-.62*ss(.0,.30,-wr);an=0.;}
 else if(dt==11){ // 箭壳内壁：蒙皮的搭接缝，环框和长桁下面两排铆钉，往下淌的水渍
  float arc=atan(vP.y,-vP.z)*${f(RI)},px=tri(vP.x,.62),ps=tri(arc,${f(12 * Math.PI / 180 * RI)}),rv=min(length(vec2(px-.070,tri(arc,.052))),length(vec2(ps-.075,tri(vP.x,.052)))),w=fwidth(rv)+.001,rb=1.-ss(.0085,.0085+w,rv),fd=ss(.022,.006,w),sm=1.-ss(.003,.003+w,tri(arc+.16,${f(36 * Math.PI / 180 * RI)}));
  al*=.88+.20*D2.a;al*=1.-.40*(1.-ss(.0085,.019,rv))*(1.-rb)*fd;al*=1.-.7*sm*fd;bump=(rb*.004-sm*.003)*fd+D.r*.0008;al=mix(al,al*vec3(.44,.38,.31),ss(.54,.80,run)*(.34+.6*cav));ro=clamp(ro+.18*(D2.a-.5),.1,1.);}
 else if(dt==12){float h=ss(.30,.30+max(.12,fwidth(vP.x+vP.y-vP.z)*9.),abs(fract((vP.x+vP.y-vP.z)*9.)-.5));al=mix(al,vec3(.03,.025,.015),h*.80);em=al*.22;ao=1.;frk=0.;}
 else if(dt==13){ // 箭体外皮：蒙皮缝、淌下来的水痕，越靠近喷口越黑
  float th=atan(vP.y,vP.z),d=min(tri(vP.x,1.7),tri(th,.7853982)*${f(L.hull.r)}),w=fwidth(d)+.001,sm=1.-ss(.004,.004+w,d);vec2 q=vec2(vP.x*.5,th*2.4);float st=fb(q*vec2(1.,9.)),bg=fb(q*1.3);al=mix(al,al*vec3(.60,.55,.48),ss(.52,.80,st)*.30);al=mix(al,vec3(.10,.085,.07),ss(-.8,3.2,vP.x)*ss(.3,.7,bg)*.6);al*=1.-.75*sm*ss(.05,.01,w);ro=clamp(ro+.2*(bg-.5),.1,1.);frk=0.;}
 else if(dt==14){float d=min(tri(vP.x,.175),tri(atan(vP.y,-vP.z)*${f(L.tank.r - .05)},.175)),w=fwidth(d)+.001,g=1.-ss(.010,.010+max(w,.006),d);bump=g*.010*ss(.03,.008,w);al*=mix(.70,1.05,g)*(.88+.22*D2.a);frk=0.;
  float hh=vP.y-uLv-uSl.x*(vP.x+6.7);if(hh>-.05){float an_=atan(vP.y,-vP.z)*1.4,ru=texture(tDt,vec2(vP.x*.55+an_*.06,hh*.16+t*.035)).a,wt=ss(.75+uSl.z*14.,.02,hh)*ss(.44,.60,ru+.22*ss(.22,.0,hh));al=mix(al,al*vec3(.45,.80,.95)+vec3(.02,.07,.09),wt);ro=mix(ro,.07,wt);bump+=wt*.006*ru;em+=vec3(.03,.10,.13)*wt*ss(.10,.0,hh)*mix(.2,1.,uKy);}} // 液面刚退下去的地方挂着一层液膜，一道道往下淌
 else if(dt==15){bump=(D3.a*.7+D.r*.4)*.012;al*=.62+.62*D3.a;}
 al*=1.-.50*cav*(.6+.6*D2.a);ro=mix(ro,.8,cav*.5);al=mix(al,al*vec3(.50,.42,.34),grime*(dt==1?.22:.32)*(1.-.5*edge));
 if(bump!=0.){vec3 a=dFdx(vP),b=dFdy(vP);float hx=dFdx(bump),hy=dFdy(bump);vec3 g=(cross(N,b)*hx+cross(a,N)*hy)*sign(dot(cross(a,b),N))/max(1e-9,abs(dot(cross(a,b),N)));N=normalize(N-g*bk);}
 // 霜：从阀往两边爬
 float fr=0.,co=0.;if(frk>0.){float g=(D.r+D3.a)*.5-.5,wd=dt==11||m1.w>0.?2.4:4.2;for(int i=0;i<3;i++){if(uI[i]<=0.)continue;vec2 q=vP.xy-VA[i].xy;float d=dot(q,q)+(vP.z<-.6?.05:0.);co+=uI[i]*uI[i]*exp(-d*1.05);fr=max(fr,uI[i]*1.25*exp(-d*wd));}float f0=ss(.10,.70,fr)*.42,fg=texture(tDt,du*3.1+.37).r-.5;fr=max(f0,ss(.26,.76,fr+g*.62+fg*.42))*step(.01,fr);al=mix(al,vec3(.70,.80,.86)*(.86+.22*D.r+.20*fg),fr);ro=mix(ro,.72,fr);me*=1.-fr;an*=1.-fr;}
 float burn=vO.y>1.?(vO.y-1.)*ss(.30,.02,abs(vL.x)+(D3.a-.5)*.16):vO.y;al=mix(al,vec3(.018,.015,.013)*(1.+D.r),burn);ro=mix(ro,.85,burn);me*=1.-burn;
 vec3 F0=mix(vec3(.04),al,me),df=al*(1.-me*.85);float a=max(ro*ro,.012);
 vec3 E=LC*A.r*uMa.x*uLw+KC*A.a*uMa.w*uKy+heatc(uT.x)*B.r*uMb.x+heatc(uT.y)*B.g*uMb.y+heatc(uT.z)*B.b*uMb.z+FC*B.a*uMb.w*uF*(1.+uSh*.5*sin(t*31.));
 if(vO.w>0.){ao=mix(ao,1.,.3);E=(LC*.32*uLw+KC*uKy*(.30+1.05*max(dot(N,vec3(-.42,.62,.66)),0.))+heatc(uT.x)*.10)*ao;} // 转着的零件：烘焙光会跟着转到背面，改用算出来的
 E+=vec3(.05,.20,.32)*co*ao+uFl*vec3(.7,.8,.85)*ao*.6;if(dt<11)E+=(KC*uKy*(.16+.20*max(N.z,0.))+LC*uLw*.10)*(.35+.65*ao)*ss(1.3,-.5,vP.x)*step(vP.z,1.6); // 中间那排支架和控制盒，补一层柔光
 vec3 Nb=N;if(an>0.){vec3 q=cross(cross(T,Vv),T);Nb=normalize(mix(N,normalize(q+N*1e-4),an*.75));}vec3 R=reflect(-Vv,Nb);float nv=max(dot(N,Vv),0.),so=dt==12?0.:clamp(pow(nv+ao,exp2(-7.*a-1.))-1.+ao,0.,1.);
 vec4 k4=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(k4.x*k4.x,exp2(-9.28*nv))*k4.x+k4.y;vec2 ab=vec2(-1.04,1.04)*a4+k4.zw;
 float li=dot(E,vec3(.3,.5,.2)),occ=min(1.,li*1.4+.10);vec3 RB=heatc(uT.x)*B.r*uMb.x+heatc(uT.y)*B.g*uMb.y+heatc(uT.z)*B.b*uMb.z; // 发红的壁照到金属上：烘出来的光一半当漫反射，一半当糊开的倒影
 vec3 col=df*E+(env(vP,R,dt==10?ro+.28:ro)*mix(1.,occ,.75)+RB*me*.55)*(F0*ab.x+ab.y)*so*mix(.35,1.,gap)+em;
 if(uAr.w>0.)col+=lit(vP,N,Vv,df,F0,a)*mix(.4,1.,ao);
 if(fr>0.)col+=fr*vec3(.05,.09,.12)*(li+.2)*(.5+D.r);
 if(dt==16)col=m0.rgb*m1.z*mix(.02,1.,uLw);else if(dt==17)col=m0.rgb*m1.z*step(.30,fract(h1(floor(vP.xy*31.))*7.+t*(.2+.6*h1(floor(vP.yx*29.)))));
 col+=vec3(1.,.32,.06)*vO.z*(1.6+1.2*D.r)+vec3(1.6,.34,.03)*rim*rim*(1.-vO.x);if(vO.x>0.)col=mix(col,col*1.9+vec3(.10,.085,.06),vO.x);
 // 只有演出带动的冷顶光、掠射暖光和窄条反光。常规检修仍只用原烘焙。
 if(uFilm.x>0.){
   float sw=(vP.x-uFilm.y)*.84+.36*vP.y;
   float beam=exp(-sw*sw*.72),strip=exp(-pow(abs(R.x+sw*.38-.16),2.)*14.);
   float fres=pow(1.-nv,2.);
   vec3 fill=mix(vec3(.47,.75,1.18),vec3(1.11,.76,.52),uFilm.z);
   vec3 sun=normalize(vec3(-.57,.68,-.45));
   vec3 sky=vec3(.16,.39,.79)*max(.0,N.y+.2);
   col*=mix(vec3(.51,.64,.76),vec3(.95,1.,1.045),ao);
   col+=sky*(.09+.19*fres)*ao;
   col+=fill*beam*(.21*df+.31*fres+strip*(.07+.39*me))*ao;
   col+=vec3(1.04,.52,.19)*max(dot(N,sun),0.)*(.074+.32*fres)*ao;
   if(dt==12)col*=vec3(.55,.51,.44);
   if(dt==13){
     float b=max(dot(N,vec3(-.48,.57,.67)),0.);
     col=col*vec3(.60,.78,1.)+al*(.082+.31*b)+vec3(.76,.42,.16)*fres*(.35+.65*b);
   }
   if(dt==7||dt==8)col*=vec3(.98,.81,.69);
 }
 float dm=dimk();oC=vec4(min(col,vec3(24.))*(dt==12?dm*dm:dm),1.);}`;

const get = (u, tick, as) => get1(u, tick, as).catch(() => get1(u, () => { }, as)), get1 = async (u, tick, as) => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const rd = r.body && r.body.getReader(); if (!rd) return r[as](); const q = []; for (; ;) { const { done, value } = await rd.read(); if (done) break; q.push(value); tick(value.length); } const b = new Blob(q); return as === 'json' ? JSON.parse(await b.text()) : b; };
async function decode(d) {
  const z = Uint8Array.from(atob(d.data), c => c.charCodeAt(0)), raw = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); let o = 0;
  const col = (n, by) => { const out = new Int32Array(n); let v = 0; for (let i = 0; i < n; i++) { let q = raw[o + i]; for (let j = 1; j < by; j++) q |= raw[o + j * n + i] << 8 * j; v += q & 1 ? -((q + 1) >> 1) : q >> 1; out[i] = v; } o += n * by; return out; };
  const ind = (n, by, parts, on) => { const out = new Uint32Array(n); let v0 = 0, i0 = 0; parts.forEach((m, b) => { let hw = 0; for (let i = 0; i < m.i; i++) { let q = 0; for (let j = 0; j < by; j++) q |= raw[o + j * n + i0 + i] << 8 * j; const w = hw - q; if (w === hw) hw++; out[i0 + i] = v0 + w; } on(v0, m.v, b); v0 += m.v; i0 += m.i; }); o += n * by; return out; };
  const n = d.nv, c = []; for (let i = 0; i < 11; i++) c.push(col(n, i < 7 ? 3 : 1)); const pq = new Int16Array(n * 4), nu = new Int16Array(n * 2), uv = new Uint16Array(n * 2), k = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { pq[i * 4] = c[0][i]; pq[i * 4 + 1] = c[1][i]; pq[i * 4 + 2] = c[2][i]; nu[i * 2] = c[3][i] * 32; nu[i * 2 + 1] = c[4][i] * 32; uv[i * 2] = c[5][i]; uv[i * 2 + 1] = c[6][i]; for (let j = 0; j < 4; j++) k[i * 4 + j] = c[7 + j][i]; }
  const ix = ind(d.ni, 3, d.meshes, (v0, v, b) => { for (let i = 0; i < v; i++) pq[(v0 + i) * 4 + 3] = b; });
  const m = d.ice.reduce((a, q) => a + q.v, 0), mi = d.ice.reduce((a, q) => a + q.i, 0), e = []; for (let i = 0; i < 9; i++) e.push(col(m, 2)); const p = new Int16Array(m * 4), nn = new Int16Array(m * 2), rt = new Int16Array(m * 4); for (let i = 0; i < m; i++) { for (let j = 0; j < 3; j++) { p[i * 4 + j] = e[j][i]; rt[i * 4 + j] = e[5 + j][i]; } nn[i * 2] = e[3][i] * 32; nn[i * 2 + 1] = e[4][i] * 32; rt[i * 4 + 3] = e[8][i]; }
  const jx = ind(mi, 2, d.ice, (v0, v, b) => { for (let i = 0; i < v; i++) p[(v0 + i) * 4 + 3] = b; }); return { pq, nu, uv, k, ix, ice: { p, nn, rt, jx } };
}
// 平铺细节：R 细颗粒，G 拉丝，B 划痕，A 大块污渍
function detail() {
  let sd = 58; const rr = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rq = (a, b) => a + rr() * (b - a); // 固定种子：掉漆和水渍每次都在同一个地方
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); const lay = (f0, oct, sx = 1) => { const out = new Float32Array(n * n); let amp = 1, tot = 0; for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= .55) { const fx = Math.max(2, Math.round(f * sx)), G = new Float32Array(fx * f).map(() => rr()); tot += amp; for (let y = 0; y < n; y++) { const v = y / n * f, j = v | 0, b = v - j, s = b * b * (3 - 2 * b), j1 = (j + 1) % f; for (let x = 0; x < n; x++) { const u = x / n * fx, i = u | 0, a = u - i, r = a * a * (3 - 2 * a), i1 = (i + 1) % fx; out[y * n + x] += amp * ((G[j * fx + i] * (1 - r) + G[j * fx + i1] * r) * (1 - s) + (G[j1 * fx + i] * (1 - r) + G[j1 * fx + i1] * r) * s); } } } return out.map(v => v / tot); };
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const x = rq(0, n), y = rq(0, n), a = rq(-.5, .5) + (rr() < .3 ? 1.5 : 0), l = rq(8, 90), d = rq(-6, 6); g.strokeStyle = `rgba(255,255,255,${rq(.15, .9)})`; g.lineWidth = rq(.5, 1.5); for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 + d, y + oy + Math.sin(a) * l / 2 + d, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
  const S = g.getImageData(0, 0, n, n).data, F = lay(64, 3), B = lay(256, 1, .02), A = lay(4, 6), o = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { o[i * 4] = clamp((F[i] - .5) * 1.7 + .5) * 255; o[i * 4 + 1] = clamp((B[i] - .5) * 1.5 + .5) * 255; o[i * 4 + 2] = S[i * 4]; o[i * 4 + 3] = clamp((A[i] - .5) * 2.1 + .5) * 255; }
  const t = new THREE.DataTexture(o, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// 八张灰度图合成两张四通道，显存省四分之三
const MAPS = ['lamp', 'ao', 'wear', 'key', 'red0', 'red1', 'red2', 'fire'];
async function maps(r, dir, tick) {
  const bl = await Promise.all(MAPS.map(n => get(dir + n + '.webp', tick, 'blob'))), im = []; const sc = new THREE.Scene(), cm = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), us = { a: { value: null }, b: { value: null }, c: { value: null }, d: { value: null } }, q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: us, vertexShader: 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'in vec2 u;out vec4 o;uniform sampler2D a,b,c,d;void main(){o=vec4(texture(a,u).r,texture(b,u).r,texture(c,u).r,texture(d,u).r);}' })); sc.add(q); const out = [];
  for (let j = 0; j < 2; j++) { // 一张合完再解下一张，内存的高点低一半
    const im = await Promise.all(bl.slice(j * 4, j * 4 + 4).map(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))), tx = im.map(i => { const t = new THREE.Texture(i); t.format = THREE.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }), n = im[0].width, rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.anisotropy = 4;
    [us.a.value, us.b.value, us.c.value, us.d.value] = tx; r.setRenderTarget(rt); r.render(sc, cm); r.setRenderTarget(null); tx.forEach(t => t.dispose()); im.forEach(i => i.close()); out.push(rt.texture);
  }
  q.material.dispose(); q.geometry.dispose(); return out;
}
// 手机档有自己的一套：段数减掉六成的模型和 2048 的贴图
export async function loadRocket(r, small, tick = () => { }) {
  const dir = 'assets/rocket/' + (small ? 'm/' : ''), [d, li, tx] = await Promise.all([get(dir + 'engine.json', tick, 'json'), fetch(dir + 'light.json').then(q => q.json()), maps(r, dir, tick)]), m = new Model(d, await decode(d), tx, li, small);
  m.relight = async r => { const [a, b] = await maps(r, dir, () => { }); m.u.tA.value = a; m.u.tB.value = b; }; return m; // 画面断开再接回来时，合成的贴图要重做
}
export class Model {
  constructor(d, g, tx, li, small) {
    this.root = new THREE.Group(); this.n = {}; this.nodes = d.meshes.map(m => { const o = new THREE.Object3D(); o.position.set(...m.p); o.userData.p0 = o.position.clone(); o.userData.o = [0, 0, 0, /^(rotor|blade|patch)/.test(m.n) ? 1 : 0]; if (m.n) this.n[m.n] = o; return o; }); d.meshes.forEach((m, i) => (m.parent ? this.n[m.parent] : this.root).add(this.nodes[i]));
    this.nt = new THREE.DataTexture(this.nd = new Float32Array(4 * NB * 4), 4, NB, THREE.RGBAFormat, THREE.FloatType); this.nt.needsUpdate = true; const G = this.geo = new THREE.BufferGeometry(), at = (k, a, n, q) => G.setAttribute(k, new THREE.BufferAttribute(a, n, q)); at('pq', g.pq, 4); at('nu', g.nu, 2, true); at('uv', g.uv, 2, true); at('k', g.k, 4); G.setIndex(new THREE.BufferAttribute(g.ix, 1));
    const md = new Float32Array(64 * 2 * 4), c = new THREE.Color(); d.mats.forEach((n, i) => { const q = MT[n] || MT.steel; c.set(q[0]); md.set([c.r, c.g, c.b, q[1]], i * 4); md.set([q[3], q[2], q[4] || 0, n === 'rib' || n === 'str' ? 1 : 0], (64 + i) * 4); }); const tM = new THREE.DataTexture(md, 64, 2, THREE.RGBAFormat, THREE.FloatType); tM.needsUpdate = true;
    const u = this.u = Object.assign({}, U, { tN: { value: this.nt }, uSt: { value: d.step }, tA: { value: tx[0] }, tB: { value: tx[1] }, tDt: { value: detail() }, tM: { value: tM }, uMa: { value: new THREE.Vector4(li.lamp, 1, 1, li.key) }, uMb: { value: new THREE.Vector4(li.red0, li.red1, li.red2, li.fire) }, uDe: { value: d.dens } });
    this.mesh = new THREE.Mesh(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: { PHN: small ? '.7' : '0.' }, uniforms: u, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS })); this.mesh.frustumCulled = false; this.root.add(this.mesh); this.ice(g.ice, d.step); this.decals(d.decals, small ? .5 : 1);
  }
  // ---- 冰：冰壳和冰柱。每个顶点从自己的根上长出来，冰越厚长得越多；冻死的时候发蓝 ----
  ice(g, st) {
    const G = new THREE.BufferGeometry(); G.setAttribute('p', new THREE.BufferAttribute(g.p, 4)); G.setAttribute('nn', new THREE.BufferAttribute(g.nn, 2, true)); G.setAttribute('rt', new THREE.BufferAttribute(g.rt, 4)); G.setIndex(new THREE.BufferAttribute(g.jx, 1));
    this.im = new THREE.Mesh(G, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, uniforms: Object.assign({}, U, { uSt: { value: st }, tDt: this.u.tDt }), vertexShader: `precision highp float;precision highp int;in vec4 p,rt;in vec2 nn;uniform float uSt;uniform vec3 uI;uniform mat4 projectionMatrix,viewMatrix;out vec3 vP,vN,vL;out float vI;const vec3 VA[3]=vec3[3](${L.valves.map(v => `vec3(${v.slice(0, 2).map(f).join(',')},0.)`).join(',')});${OCT}void main(){int k=int(p.w+.5);float v=uI[k],q=clamp((v-rt.w/255.)/.30,0.,1.);q=q*q*(3.-2.*q);vec3 R=rt.xyz*uSt,P=R+(p.xyz*uSt-R)*q*(1.+.12*v);vL=p.xyz*uSt;vP=P+VA[k];vN=oct(nn);vI=v;gl_Position=v<=.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: `precision highp float;precision highp int;precision highp sampler2D;in vec3 vP,vN,vL;in float vI;out vec4 oC;uniform sampler2D tDt;${COMMON}
void main(){XC vec3 N=normalize(vN),v=normalize(uCam-vP);vec4 a=texture(tDt,vL.xy*1.5+vL.z),b=texture(tDt,vL.zy*2.3+.4);float h=(a.a*.6+b.a*.4)*.016+a.r*.0022;vec3 dx=dFdx(vP),dy=dFdy(vP),g=(cross(N,dy)*dFdx(h)+cross(dx,N)*dFdy(h))*sign(dot(cross(dx,dy),N))/max(1e-9,abs(dot(cross(dx,dy),N)));N=normalize(N-g*.7);if(dot(N,v)<0.)N=normalize(N-v*dot(N,v)*1.1);
 float nv=max(dot(N,v),0.),ck=texture(tDt,vL.xy*.9+vL.z*.7).b,mk=ss(.40,.68,a.a*.6+b.a*.4+.16*ss(-.02,.24,vL.y)-.20*ss(-.10,-.30,vL.y)),dead=ss(.93,1.,vI);vec3 R=reflect(-v,N),R2=normalize(refract(-v,N,.76)+vec3(0.,0.,-.05));float ro=mix(.10,.34,a.r),F=.03+.97*pow(1.-nv,5.);
 vec3 rf=env(vP,R,ro),tr=env(vP,R2,.35);float li=.30+.62*max(dot(N,vec3(-.42,.70,.58)),0.)+.22*max(N.y,0.);vec3 E=KC*li*1.5*uKy+LC*.35*uLw+heatc(uT.x)*.10*max(-N.y+.3,0.);
 vec3 c=mix(tr*vec3(.50,.80,.95)*.75+vec3(.035,.105,.155)*(li+.2)*mix(.12,1.,uKy),vec3(.80,.92,.98)*E,mix(.42,.92,mk));c+=vec3(.30,.42,.50)*ck*(1.-mk)*(li+.2);{vec2 q=vL.xy*95.+vL.z*70.;float s=h1(floor(q)),w=fwidth(q.x);c+=vec3(1.4,1.6,1.8)*step(.982,s)*pow(max(0.,sin(s*400.+dot(v,vec3(41.,37.,29.)))),6.)*mk*ss(1.2,.4,w);}c=mix(c,c*vec3(.55,.86,1.12)+vec3(.0,.05,.10),dead*.8);c+=rf*F+spec(N,v,normalize(vec3(-.42,.70,.58)),.05,vec3(.04))*KC*9.*uKy*(1.-.6*mk);c+=vec3(.10,.20,.26)*pow(1.-nv,2.)*(.6+li)*mix(.1,1.,uKy);if(uAr.w>0.)c+=lit(vP,N,v,vec3(.6,.7,.75),vec3(.05),.05);
 float al=clamp(mix(.66,.97,mk)+.4*pow(1.-nv,2.),0.,1.);oC=vec4(min(c,vec3(20.))*dimk(),al);}` })); this.im.frustumCulled = false; this.im.renderOrder = 2; this.root.add(this.im);
  }
  // ---- 贴画：标牌、警示、箭体上的编号，画在一张画布上。表盘的刻度也在这里 ----
  decals(D, Q = 1) {
    const S = 1024 * Q, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; const P = [], N = [], T = [], I = []; let x = 0, y = 0, h = 0; const gp = L.gas; D = [...D, { t: 'dial', p: [gp[0], gp[1], gp[2] + .0285], s: [.172, .172], n: [0, 0, 1], u: [0, 1, 0] }];
    for (const e of D) {
      const [w, hh] = e.s, q = (e.t === 'dial' ? 1400 : e.style === 'hull' ? 380 : e.style === 'stencil' ? 420 : 1250) * Q, W = Math.round(w * q), H = Math.round(hh * q); if (x + W + 6 > S) { x = 0; y += h + 6; h = 0; } g.save(); g.translate(x + 2, y + 2); this.paint(g, e, W, H); g.restore(); const u = V(...e.u), n = V(...e.n), r = u.clone().cross(n), b = P.length / 3, k = V();
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { k.set(...e.p).addScaledVector(r, i * w / 2).addScaledVector(u, j * hh / 2); P.push(k.x, k.y, k.z); N.push(n.x, n.y, n.z); T.push((x + 2 + (i + 1) / 2 * W) / S, (y + 2 + (1 - j) / 2 * H) / S); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); x += W + 6; h = Math.max(h, H);
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); G.setIndex(I); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
    this.dec = new THREE.Mesh(G, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: Object.assign({}, U, { tM: { value: t } }), vertexShader: 'out vec3 vP,vN;out vec2 vU;void main(){vP=position;vN=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `${COMMON}in vec3 vP,vN;in vec2 vU;out vec4 oC;uniform sampler2D tM;void main(){XC vec4 c=texture(tM,vU);if(c.a<.02)discard;vec3 E=KC*(.42+.5*max(vN.z,0.))+LC*.25*uLw+heatc(twx(clamp(vP.x,-.3,3.)))*.08;float fr=0.;for(int i=0;i<3;i++){vec2 q=vP.xy-VA[i].xy;fr=max(fr,uI[i]*exp(-dot(q,q)*3.));}vec3 q=mix(c.rgb,vec3(.7,.8,.86),ss(.45,.8,fr)*.85)*E;if(uAr.w>0.)q+=lit(vP,vN,normalize(uCam-vP),c.rgb,vec3(.04),.2);oC=vec4(q*dimk(),c.a);}` })); this.dec.frustumCulled = false; this.dec.renderOrder = 1; this.root.add(this.dec);
  }
  paint(g, e, W, H) {
    if (e.t === 'dial') { const r = W / 2; g.translate(r, r); g.fillStyle = '#ece7d6'; g.beginPath(); g.arc(0, 0, r - 1, 0, TAU); g.fill(); g.lineWidth = r * .12; const arc = (c, a, b) => { g.strokeStyle = c; g.beginPath(); g.arc(0, 0, r * .80, a - TAU / 4, b - TAU / 4); g.stroke(); }; arc('#c9281a', -2.1, -.9); arc('#2f8f4a', .3, 1.5); g.strokeStyle = '#15181a'; for (let i = 0; i <= 24; i++) { const a = -2.1 + i / 24 * 4.2 - TAU / 4, l = i % 4 ? .10 : .22; g.lineWidth = i % 4 ? 1.5 : 3.5; g.beginPath(); g.moveTo(Math.cos(a) * r * .92, Math.sin(a) * r * .92); g.lineTo(Math.cos(a) * r * (.92 - l), Math.sin(a) * r * (.92 - l)); g.stroke(); } g.fillStyle = '#15181a'; g.font = `700 ${r * .22}px "Noto Sans SC",sans-serif`; g.fillText('气压', 0, r * .50); return; }
    const s = e.style, F = '"Noto Sans SC",B612,sans-serif'; if (s === 'plate' || s === 'warn') { g.fillStyle = s === 'warn' ? '#e9b11c' : '#171c1f'; g.fillRect(0, 0, W, H); g.strokeStyle = s === 'warn' ? '#17130a' : '#aeb7b4'; g.lineWidth = 2; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = s === 'warn' ? '#17130a' : '#e6ebe6'; g.font = `900 ${H * .62}px ${F}`; g.fillText(e.text, W / 2, H * .54, W * .92); }
    else { g.fillStyle = s === 'hull' ? 'rgba(18,20,20,.92)' : 'rgba(12,16,18,.60)'; g.font = `900 ${H * .84}px ${F}`; g.fillText(e.text, W / 2, H * .54, W * .98); }
    let q = 7; const R = (a, b) => a + (q = q * 16807 % 2147483647) / 2147483647 * (b - a); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < W * H / 900; i++) { g.globalAlpha = R(.1, .7); g.beginPath(); g.arc(R(0, W), R(0, H), R(.4, 1.9), 0, TAU); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  frame() { // 每个会动的零件一行变换；看不见的写成零，整块缩没
    this.root.updateMatrixWorld(true); const d = this.nd; this.nodes.forEach((o, i) => { const e = o.matrixWorld.elements, k = i * 16; let on = 1; for (let q = o; q && q !== this.root; q = q.parent) if (!q.visible) on = 0; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[k + r * 4 + c] = on * e[c * 4 + r]; d.set(o.userData.o, k + 12); }); this.nt.needsUpdate = true; const I = U.uI.value; this.im.visible = Math.max(I.x, I.y, I.z) > .02;
  }
}
