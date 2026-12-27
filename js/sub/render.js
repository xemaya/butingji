// 画面：不透明场景 → 舱里的水和玻璃 → 水柱、海雪、光柱、粒子 → 泛光 → 调色
import { THREE, V, clamp, damp, rnd } from '../kit.js';
import L from './layout.js';
import { U, COMMON, PZ, PR } from './glsl.js';
import { uW, CUT } from '../xray.js';
const G3 = THREE.GLSL3, HF = THREE.HalfFloatType, FQ = 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', WN = 96, NJ = 12;
const PREM = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const SCN = `uniform sampler2D tA;uniform highp sampler2D tD;uniform mat4 uVP,uIV;uniform vec2 uRs;uniform float uDy;
vec3 wpos(vec2 q){float z=textureLod(tD,q,0.).r;vec4 p=uIV*vec4(vec3(q,z)*2.-1.,1.);return p.xyz/p.w;}
vec2 prj(vec3 p){vec4 q=uVP*vec4(p,1.);return q.xy/q.w*.5+.5;}
vec3 haze(vec3 c,vec3 p){float d=length(p-uCam);float f=1.-exp(-d*.0085);vec3 h=mix(vec3(.006,.022,.030),vec3(.045,.125,.150),smoothstep(-4.,6.,p.y+uDy*8.))*(.35+.65*uEx+uDy*2.);return mix(c,h,f);}
`;
export class View {
  constructor(r, scene, cam, boat, small) {
    Object.assign(this, { r, scene, cam, boat, small }); const mk = (fs, u, o = {}) => new THREE.ShaderMaterial(Object.assign({ glslVersion: G3, uniforms: u, vertexShader: FQ, fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending }, o)); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mk = mk;
    const S = this.S = Object.assign({}, U, { tA: { value: null }, tD: { value: null }, uVP: { value: new THREE.Matrix4() }, uIV: { value: new THREE.Matrix4() }, uRs: { value: new THREE.Vector2() }, uDy: { value: 0 }, uJn: { value: 1 } });
    const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: HF, depthBuffer: false }, o)); this.rt = rt; this.A = rt(4, 4, { samples: small ? 0 : 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.B = rt(4, 4); this.bl = Array.from({ length: 6 }, () => rt(4, 4)); this.bu = Array.from({ length: 5 }, () => rt(4, 4)); S.tA.value = this.A.texture; S.tD.value = this.A.depthTexture;
    this.bakeTiles();
    // 探照灯的影子
    const n = small ? 768 : 1280; this.sh = new THREE.WebGLRenderTarget(n, n, { depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType) }); this.sh.depthTexture.compareFunction = THREE.LessEqualCompare; this.sh.depthTexture.minFilter = this.sh.depthTexture.magFilter = THREE.LinearFilter; this.sc = new THREE.PerspectiveCamera(40, 1, .5, 26); this.ss = new THREE.Scene(); const sm = new THREE.Mesh(boat.geo, boat.dep); sm.frustumCulled = false; this.ss.add(sm); boat.u.tSh.value = this.sh.depthTexture; this.hl = V(0, 0, 0);
    // 水面涟漪：六个舱各一块 96×96，波动方程
    this.wv = [0, 1].map(() => rt(WN * 6, WN, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); this.wi = 0; this.src = Array.from({ length: 14 }, () => new THREE.Vector4()); this.sq = []; this.wm = mk(`in vec2 u;out vec4 o;uniform sampler2D t;uniform vec4 s[14];uniform float dp;void main(){vec2 px=vec2(1./${WN * 6}.,1./${WN}.);float k=floor(u.x*6.);vec2 q=vec2(fract(u.x*6.),u.y)*2.-1.;float r=length(q);vec2 lo=vec2(k/6.+px.x*.5,px.y*.5),hi=vec2((k+1.)/6.-px.x*.5,1.-px.y*.5);
      #define T(a,b) texture(t,clamp(u+px*vec2(a,b),lo,hi)).rg
      vec2 c=texture(t,u).rg;vec2 av=(T(-1.,0.)+T(1.,0.)+T(0.,-1.)+T(0.,1.))*.25;float h=c.r+mix(c.r-c.g,av.r-av.g,.30)+(av.r-c.r)*.92;/* 粘滞：抹掉单格的毛刺，不然水面反光会碎成方块 */h*=dp;h-=.0006*c.r;for(int i=0;i<14;i++)if(s[i].x==k){vec2 d=q-s[i].yz;h+=s[i].w*exp(-dot(d,d)*260.);}h*=smoothstep(1.12,.98,r);o=vec4(clamp(h,-.12,.12),c.r,0.,1.);}`, { t: { value: null }, s: { value: this.src }, dp: { value: .985 } });
    this.back(); this.panes(); this.jets(); this.snow(small ? 420 : 1000); this.motes(small ? 34 : 110); this.cones(); this.post();
    this.cp = mk(COMMON + SCN + `in vec2 u;out vec4 o;void main(){vec3 c=textureLod(tA,u,0.).rgb;float z=textureLod(tD,u,0.).r;if(z<1.)c=haze(c,wpos(u));o=vec4(c,1.);}`, S);
  }
  draw(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.oc); }

  // ---- 开场算一次的两张平铺图：焦散、岩壁 ----
  bakeTiles() {
    const { r, mk } = this, o = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }; const n = 512, ca = new THREE.WebGLRenderTarget(n, n, o); ca.texture.anisotropy = 4;
    this.draw(mk('in vec2 u;out vec4 o;void main(){float c=0.;const float T=6.2831853;vec2 p=mod(u*T,T)-250.;for(int s=0;s<1;s++){vec2 i=p;float k=1.;for(int n=0;n<5;n++){float t=3.7*(1.-(3.5/float(n+1)));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));k+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}k/=5.;k=1.17-pow(k,1.4);c+=pow(abs(k),8.);}o=vec4(vec3(clamp(c*1.15,0.,1.)),1.);}', {}), ca); U.tCa.value = ca.texture;
    const rk = this.rk = new THREE.WebGLRenderTarget(this.small ? 512 : 1024, this.small ? 512 : 1024, o); rk.texture.anisotropy = 8;
    this.draw(mk(`in vec2 u;out vec4 o;vec2 h2(vec2 p,float f){p=mod(p,f);vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
      float vo(vec2 p,float f){vec2 i=floor(p),g=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 e=vec2(x,y),h=h2(i+e,f);float d=length(e+h-g);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
      float ns(vec2 p,float f){vec2 i=floor(p),g=fract(p);g=g*g*(3.-2.*g);return mix(mix(h2(i,f).x,h2(i+vec2(1,0),f).x,g.x),mix(h2(i+vec2(0,1),f).x,h2(i+vec2(1,1),f).x,g.x),g.y);}
      float H(vec2 p){float w=ns(p*4.,4.)*.35+ns(p*9.+3.,9.)*.16;vec2 q=p+vec2(w*.12,w*.07);float h=.42*smoothstep(0.,.55,vo(q*vec2(5.),5.))+.25*smoothstep(0.,.5,vo(q*11.+.5,11.));float a=.18,f=16.;for(int i=0;i<5;i++){h+=a*ns(p*f,f);f*=2.;a*=.5;}return h+.25*ns(p*3.,3.);}
      void main(){float e=1./900.,h=H(u);vec2 g=vec2(H(u+vec2(e,0.))-h,H(u+vec2(0.,e))-h)/e;vec3 n=normalize(vec3(-g*.075,1.));o=vec4(n.xy*.5+.5,h*.75,ns(u*7.,7.)*.6+ns(u*31.,31.)*.4);}`, {}), rk);
  }

  redo() { this.bakeTiles(); this.bkU.tR.value = this.rk.texture; this.lit = 0; this.wv.forEach(t => { this.r.setRenderTarget(t); this.r.clear(); }); this.r.setRenderTarget(null); }

  // ---- 海沟：两层岩壁往上滑，看得出在往下沉 ----
  back() {
    const u = this.bkU = Object.assign({}, this.S, { tR: { value: this.rk.texture }, uSc: { value: 0 }, uFd: { value: this.boat.d.floods.map(f => new THREE.Vector4(...f.p, f.r)) }, uFn: { value: this.boat.d.floods.map(f => new THREE.Vector3(...f.d)) } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: G3, uniforms: u, depthTest: false, depthWrite: false, vertexShader: FQ, fragmentShader: COMMON + SCN + `in vec2 u;out vec4 o;uniform sampler2D tR;uniform float uSc;uniform vec4 uFd[5];uniform vec3 uFn[5];
      vec3 rock(vec3 rd,float z,float sc,float pl,out float dist){dist=(z-uCam.z)/rd.z;vec3 p=uCam+rd*dist;vec2 q=p.xy*sc+vec2(pl*.37,-uSc*sc);vec4 a=textureLod(tR,q+rd.xy*.0,0.);a=texture(tR,q-rd.xy*(a.b-.5)*sc*1.6);vec4 b=texture(tR,q*.23+.31);vec3 n=normalize(vec3((a.rg*2.-1.)+(b.rg*2.-1.)*.9,.55));float relief=a.b*1.1+b.b*1.6;p.z+=relief*1.2;
        vec3 al=mix(vec3(.10,.105,.10),vec3(.22,.19,.15),a.a)*(.35+.9*a.b)*(.5+.7*b.b);vec3 E=vec3(0.);
        vec3 d=vec3(-.6,.8,2.6)-p;float r2=dot(d,d);E+=(vec3(1.,.86,.66)*uLp[6]*3.2+vec3(.35,.75,.9)*uEx*3.4)*max(dot(n,normalize(d)),0.)/(r2*.10+1.)*.30;
        for(int i=0;i<5;i++){vec3 e=p-uFd[i].xyz;float l=length(e);float c=dot(e/l,uFn[i]);E+=vec3(.72,.95,1.)*uFq[i]*smoothstep(.80,.985,c)*max(dot(n,-e/l),0.)*uFd[i].w*90./(l*l*.7+3.);}
        E+=headl(p)*max(dot(n,normalize(uHp-p)),0.)*.55;E+=vec3(.05,.13,.17)*(.25+.5*uEx)*max(n.y*.6+.5,0.)*1.7+vec3(.25,.62,.72)*uDy*max(n.y+.3,0.);return al*E*2.1;}
      void main(){vec4 a=uIV*vec4(u*2.-1.,1.,1.);vec3 rd=normalize(a.xyz/a.w-uCam);float d1,d2;vec3 fog=mix(vec3(.0015,.006,.010),vec3(.010,.045,.060),smoothstep(-.35,.42,rd.y))*(.45+.55*uEx);fog=mix(fog,mix(vec3(.02,.09,.12),vec3(.22,.62,.70),smoothstep(-.3,.5,rd.y)),uDy);
        vec3 far=rock(rd,-15.,.050,3.,d2),nr=rock(rd,-7.5,.085,0.,d1);vec3 p1=uCam+rd*d1;float ed=texture(tR,vec2(p1.y*.035-uSc*.035,.2)).b*1.6+texture(tR,vec2(p1.y*.012-uSc*.012,.7)).b*3.;float open=smoothstep(.9,.0,abs(p1.x-1.4)-1.6-ed*1.7);
        vec3 c=mix(fog,far,exp(-(d2-9.)*.14));vec3 cn=mix(fog,nr,exp(-(d1-9.)*.085));c=mix(cn,c,open);
        vec3 dg=p1-vec3(5.2,1.2,-3.);c+=vec3(.20,.55,.62)*uFq[1]*.030*exp(-dot(dg.xy,dg.xy)*.045);
        c+=vec3(.5,.9,.95)*uDy*.35*pow(max(rd.y+.25,0.),1.5)*(.6+.8*vn(vec2(p1.x*.8+p1.y*.25,uT*.15)));
        o=vec4(c,1.);}` })); m.frustumCulled = false; m.renderOrder = -10; this.scene.add(m);
  }

  // ---- 舱里的水和前面那块玻璃 ----
  panes() {
    const P = [], K = [], I = [], N = 72; for (let k = 0; k < 6; k++) { const c = k < 5 ? L.comps[k].c : L.core.c, b = P.length / 3; P.push(c[0], c[1], PZ[k]); K.push(k); for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; P.push(c[0] + Math.cos(a) * PR[k], c[1] + Math.sin(a) * PR[k], PZ[k]); K.push(k); if (i) I.push(b, b + i, b + i + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('kk', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
    this.pu = Object.assign({}, this.S, { uDr: { value: new Float32Array(6) }, uFo: { value: new Float32Array(6) }, uHt: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uSk: { value: 0 }, uFr: { value: 0 }, uSw: { value: new Float32Array(6) }, uW });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: G3, uniforms: this.pu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: COMMON + 'uniform float uSw[6];in float kk;flat out int k;out vec3 vP;void main(){k=int(kk+.5);vec3 q=position;q.xy=CC[k].xy+(q.xy-CC[k].xy)*(1.+uSw[k]*.075);vP=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}', fragmentShader: COMMON + SCN + `flat in int k;in vec3 vP;out vec4 oC;uniform float uDr[6],uFo[6],uSw[6],uSk,uFr;uniform vec4 uW;uniform vec4 uHt[6];const float PR[6]=float[6](${PR.map(v => v.toFixed(4)).join(',')});
      const vec3 AB=vec3(1.05,.235,.215);
      vec3 scn(vec2 q,vec2 q0,float zp){vec3 p=wpos(q);if(p.z>zp+.02||q.x<0.||q.x>1.||q.y<0.||q.y>1.)q=q0;return textureLod(tA,q,0.).rgb;}
      vec2 grad(vec2 xz){float e=.035;return vec2(surf(k,xz+vec2(e,0.))-surf(k,xz-vec2(e,0.)),surf(k,xz+vec2(0.,e))-surf(k,xz-vec2(0.,e)))/(2.*e);}
      vec2 rip(vec2 xz){float t=uT;return vec2(sin(xz.x*9.+t*1.7+sin(xz.y*5.+t))+.6*sin(xz.x*17.-t*2.6+xz.y*8.),cos(xz.y*10.-t*1.4+sin(xz.x*6.-t*.8))+.6*sin(xz.y*19.+t*2.2+xz.x*7.))*.016*(1.+uFo[k]*2.);}
      // 玻璃上的水珠：挂着的小珠和往下滑的大珠
      vec3 drops(vec2 p,float am){vec2 n=vec2(0.);float m=0.;for(int L=0;L<2;L++){float s=L==0?9.:17.;vec2 q=p*s;q.y+=float(L)*.4;vec2 id=floor(q*vec2(1.,.5)+vec2(0.,0.));float cx=id.x;vec2 g=vec2(q.x,q.y*.5+(L==0?uT*(.10+.12*h11(cx+3.)):0.)+h11(cx)*7.);id=floor(g);vec2 f=fract(g)-.5;vec2 h=h22(id+float(L)*17.);if(h.x>am*1.05)continue;float ph=fract(uT*.13+h.y);float yy=L==0?(ph-.5)*.62:0.;vec2 c=vec2((h.y-.5)*.45+(L==0?sin(q.y*2.1+h.x*9.)*.05:0.),yy);vec2 d=(f-c)*vec2(1.,2.);float r=mix(.10,.24,h.x/max(am,.01)*h.y);float a=smoothstep(r,r*.35,length(d));n+=d/r*a;m=max(m,a);if(L==0){float tr=smoothstep(r*.55,r*.1,abs(f.x-c.x))*step(c.y,f.y)*smoothstep(.5,.0,f.y-c.y)*.45;n.x+=(f.x-c.x)/r*tr*1.4;m=max(m,tr*.5);}}return vec3(n,m);}
      // 水里的光：从灯出来穿过晃动的水面，散成一束一束；泥沙一团一团，越往下越暗越蓝
      vec3 scat(vec3 a,vec3 r,float d,float h,float jt){vec3 s=vec3(0.),l=uLq[k];const int NS=${this.small ? 4 : 7};float st=d/float(NS),ab=max(l.y-h,.05),dry=smoothstep(-.02,.12,l.y-h);for(int i=0;i<NS;i++){float t=(float(i)+jt)*st;vec3 q=a+r*t;float dp=max(h-q.y,0.);vec3 e=q-l;vec2 X=mix(l.xz,q.xz,ab/(ab+dp));float c=mix(.30,caus(X*1.25+vec2(0.,l.y*.2)),dry);c=c*(.55+1.5*c);float sil=.42+1.15*vn(vec2(q.x*2.3+q.z*1.9+uT*.05,q.y*3.1-uT*.035)+float(k)*5.);vec3 li=LC*uLp[k]*(.46/(dot(e,e)*.62+.32))*exp(-dp*vec3(1.7,.50,.40))*(.20+3.9*c*exp(-dp*.62))*sil;li+=RC*uRd[k]*.30*exp(-dp*.7)*(.4+1.6*c)*sil+headl(q)*(.24+.9*sil*vn(q.xy*5.+uT*.3))*.62+XC*uEx*.026;for(int j=0;j<2;j++){vec3 g=uAp[j].xyz-q;li+=uAc[j]*uAp[j].w*.10/(dot(g,g)*2.+.06);}s+=li*mix(vec3(.17,.60,.61),vec3(.065,.37,.46),smoothstep(.1,1.4,dp))*exp(-t*AB)*st;}return s*(k==5?.30:.60+uFo[k]*.35);}
      void main(){${CUT}vec2 q0=gl_FragCoord.xy/uRs;vec3 rd=normalize(vP-uCam),S=wpos(q0);float zp=vP.z;if(dot(S-vP,rd)<-.004)discard;vec2 c2=vP.xy-CC[k].xy;float sw=uSw[k],rr=length(c2)/PR[k]/(1.+sw*.075),R=CC[k].w;bool full=uSy[k]<CC[k].y-R*.995;
        float jt=h21(gl_FragCoord.xy+fract(uT*.7)*61.);float h=full?-99.:surf(k,vP.xz)+rip(vP.xz).x*.35,dy=h-vP.y;vec3 dn=drops(vP.xy,uDr[k])*smoothstep(-.01,.05,-dy);
        // 水柱打在玻璃上：一片往外摊、往下淌的水膜
        float sheet=0.;for(int i=0;i<6;i++){if(uHt[i].w<=0.)continue;vec2 e=vP.xy-uHt[i].xy;float l=length(e*vec2(1.,e.y<0.?.45:1.25));float f=exp(-l*l/(.030+.10*uHt[i].w));float a=atan(e.y,e.x);float w=vn(vec2(a*5.,l*9.-uT*9.))*.6+vn(vec2(e.x*16.,e.y*4.+uT*5.))*.6;sheet=max(sheet,f*uHt[i].w*w*step(.0,-dy+.02));dn.xy+=normalize(e+1e-4)*f*(w-.5)*2.2*uHt[i].w;}
        vec2 rn=c2/max(length(c2),1e-4);float bv=smoothstep(.950,.990,rr);vec2 q1=q0+dn.xy*vec2(-.010,.010)-rn*(bv*bv*.007+sw*rr*rr*.022)*vec2(uRs.y/uRs.x,1.);float d=length(S-vP);vec3 col;vec3 N=vec3(0.,0.,1.);
        if(dy>0.){ // 看进水里
          vec2 w=rip(vP.xy*1.3)*.55+rn*bv*.22;vec3 r=refract(rd,normalize(vec3(w,1.)),.752);d=min(d,2.9);vec2 q=prj(vP+r*d);vec3 S1=wpos(q);if(S1.z<zp)d=clamp(mix(d,length(S1-vP),.7),.02,2.9);
          float ts=1e3;if(r.y>.004){ts=(h-vP.y)/r.y;vec3 X=vP+r*ts;if(ts<d+.6)ts=max((surf(k,X.xz)-vP.y)/r.y,0.);}
          if(ts<d){vec3 X=vP+r*ts;vec2 g=grad(X.xz)+rip(X.xz)*2.2;vec3 n=normalize(vec3(g.x,-1.,g.y));vec3 r2=reflect(r,n);float dd=.75;vec3 b=scn(prj(X+r2*dd),q0,zp);vec3 air=scn(prj(X+r*.7),q0,zp);col=mix(b*exp(-dd*AB)*.9,air,smoothstep(.60,.74,dot(r,-n)));vec3 s=scat(X,r2,dd,X.y,jt);col=(col+s)*exp(-ts*AB)+scat(vP,r,ts,h,jt);col+=LC*uLp[k]*.10*smoothstep(.25,.0,ts)*caus(X.xz*1.6);}
          else{col=scn(prj(vP+r*d),q0,zp)*exp(-d*AB);col+=scat(vP,r,d,h,jt);}
          float cl=fb(vP.xy*vec2(5.,6.5)+vec2(uT*.22,-uT*.5)+fb(vP.xy*4.-uT*.3)*1.4);float fo=uFo[k]*(exp(-dy*(5.+9.*cl))*(.25+.95*smoothstep(.30,.72,cl))+exp(-dy*16.)*.35);col+=fo*(LC*uLp[k]*.42+RC*uRd[k]*.2+headl(vP)*.4)*vec3(.7,.95,1.);
        }else{
          float t=1e3;if(!full&&rd.y<-.002){t=(vP.y-h)/-rd.y;for(int i=0;i<2;i++){vec3 X=vP+rd*t;t=max((vP.y-surf(k,X.xz))/-rd.y,0.);}}
          if(t<d){vec3 X=vP+rd*t;vec2 g=grad(X.xz)+rip(X.xz)*1.5;vec3 n=normalize(vec3(-g.x,1.,-g.y));float cs=max(dot(n,-rd),.02),F=.02+.98*pow(1.-cs,5.);vec3 r=refract(rd,n,.752),m=reflect(rd,n);float dw=min(length(S-X),2.4);vec2 q=prj(X+r*dw);vec3 S1=wpos(q);if(S1.z<zp&&S1.y<X.y+.02)dw=min(length(S1-X),2.4);vec3 b=scn(q,q0,zp)*exp(-dw*AB)+scat(X,r,dw,X.y,jt)*.9;
            vec3 e=env(X,m,.06,k);vec3 Y=X+m*.75;vec2 qm=prj(Y);vec3 sm=scn(qm,q0,zp);e=mix(e,sm,.55*smoothstep(0.,.05,qm.y)*smoothstep(1.,.95,qm.y));col=mix(b,e,F);vec3 ll=normalize(uLq[k]-X);col+=LC*uLp[k]*pow(max(dot(m,ll),0.),180.)*5.;vec2 fq=X.xz*5.+vec2(uT*.10,-uT*.07);float fa=fb(fq+fb(fq*1.3+uT*.12)*1.6),fo=uFo[k]*(smoothstep(.80,.99,1.-abs(fa*2.4-1.2))*.8+smoothstep(.60,.80,fa)*.5);col+=fo*(LC*uLp[k]*.30+RC*uRd[k]*.15+headl(X)*.3);}
          else col=scn(q1,q0,zp);
        }
        // 着火的舱：烟从顶上往下积
        if(k==0&&uSk>.01&&dy<0.){float hh=(vP.y-CC[0].y)/R;vec2 sq=vP.xy*vec2(2.2,3.2)+vec2(uT*.10,-uT*.22);float sm=vn(sq)*.55+vn(sq*2.3+uT*.2)*.30+vn(sq*5.1-uT*.3)*.15;float dd=clamp((hh+1.32)*.92,0.,1.)*min(1.,uSk*1.15)*smoothstep(.16,.58,sm+uSk*.22+hh*.14);vec3 sl=LC*uLp[0]*vec3(.013,.013,.014)*(.10+sm*1.7)+RC*uRd[0]*.06+headl(vP)*.07*sm+XC*uEx*.02;for(int j=0;j<2;j++){vec3 g=uAp[j].xyz-vec3(vP.xy,0.);sl+=uAc[j]*uAp[j].w*.16/(dot(g,g)*1.6+.10)*(.4+sm);}col=mix(col,sl,clamp(dd,0.,.95));}
        // 贴着玻璃的水线：弯月面有粗有细，只在朝着灯的几段发亮，底下压一道暗线
        if(!full){float n1=vn(vec2(vP.x*6.5+uT*.22,float(k)*3.7)),n2=vn(vec2(vP.x*17.-uT*.35,float(k)*9.1)),th=.0030+.0052*n1;vec3 lq=uLq[k]-vP;float lm=exp(-lq.x*lq.x*1.6);float up=smoothstep(th,th*.25,abs(dy+th*.3)),fl=smoothstep(.030,.0,-dy)*step(dy,0.),dk=smoothstep(.026,.002,dy)*step(0.,dy);col*=1.-.50*dk;col*=1.-.22*fl;
          col+=up*(LC*uLp[k]*(.05+.62*lm*smoothstep(.25,.85,n2)+.10*n1)+RC*uRd[k]*.22*n2+headl(vP)*(.12+.7*n2)+XC*uEx*.05);}
        // 玻璃：七厘米厚的一块亚克力，边上一圈倒角抛光。中间尽量干净，反光和水渍都往边上收
        {float cr=.25+.75*smoothstep(.25,.98,rr);vec3 gn=normalize(vec3(c2/PR[k]*.17+rn*bv*.62+dn.xy*.22,1.)),rf=reflect(rd,gn);float F=.04+.96*pow(1.-max(dot(-rd,gn),0.),5.);F=min(F*1.9,1.);
          vec3 ri=refract(rd,vec3(0.,0.,1.),.671);vec2 p1=c2+ri.xy/max(-ri.z,.3)*.075;float r1=length(p1)/PR[k],wl=smoothstep(.992,1.004,r1),dpw=clamp((r1-1.)*14.,0.,1.);vec2 e1=p1/max(length(p1),1e-4);
          float sm=fb(vP.xy*vec2(3.1,2.2)+float(k)*7.3),sal=smoothstep(.56,.78,fb(vP.xy*7.5+float(k)*3.))*smoothstep(.74,1.,rr);
          vec3 li=LC*uLp[k]*(.30+.70*max(e1.y,0.))+RC*uRd[k]*.5,ex=XC*uEx;
          col=mix(col,(li*vec3(.20,.34,.30)+ex*vec3(.10,.16,.15))*(.45+.55*dpw)*(.7+.6*sm),wl*.86); // 看进板的侧壁
          col+=(li*.10+ex*.12)*smoothstep(.010,.0,abs(r1-1.));
          float b1=smoothstep(.86,1.,dot(rf,normalize(vec3(-.40,.50,.77)))),sx=dot(rf.xy,vec2(.51,-.86))+.30,b2=smoothstep(.055,.030,abs(sx))*smoothstep(-.25,.35,rf.y-rf.x*.4),b3=smoothstep(.82,1.,dot(rf,normalize(vec3(.46,.10,.88))));
          vec3 g=ex*(b1*b1*.15+b2*.030*(.6+.8*sm)+b3*.025)*cr*cr+outEnv(rf,.10+.3*sm)*F*.40;g+=headl(vP)*(.012+.05*sm*cr)+HC*uHi*.55*pow(max(dot(rf,normalize(uHp-vP)),0.),420.)*(.05+.95*smoothstep(.03,.7,headl(vP).g));
          g+=bv*(outEnv(rf,.12)*.42+li*.10*(.35+.65*smoothstep(-.2,.9,dot(rn,vec2(.2,.98)))))+sal*(ex*.030+li*.022+headl(vP)*.09);
          col=col*(1.-.045-.30*bv*(1.-wl))+g+dn.z*(LC*uLp[k]*.030+headl(vP)*.05+outEnv(rf,.08)*.10);}
        col=mix(col,col*.35+(LC*uLp[k]*.16+RC*uRd[k]*.12+XC*uEx*.10+headl(vP)*.3),clamp(sheet*1.1,0.,.8));
        float fg=uFr*(k==4?1.:.7)*smoothstep(.15,1.05,rr+vn(vP.xy*3.)*.25);col=mix(col,(LC*uLp[k]*.22+XC*uEx*.06+RC*uRd[k]*.1),fg*.55*(1.-dn.z));
        // 气在里面胀：玻璃往外鼓，边上爬进来一道道裂纹
        if(sw>.02){vec3 li=LC*uLp[k]*.55+headl(vP)+XC*uEx*.40+RC*uRd[k]*.5;float an=atan(c2.y,c2.x)/6.2832*13.,id=floor(an),w=fract(an)-.5,z=1.-rr;vec2 h=h22(vec2(id+3.,float(k)*7.+1.));float len=(.14+.60*h.x)*smoothstep(.10,1.,sw),wob=(vn(vec2(z*22.,id*5.))-.5)*.62+(vn(vec2(z*64.,id*9.))-.5)*.22;
          float ln=smoothstep(.060,.008,abs(w-wob*smoothstep(0.,.2,z))*(.25+rr))*smoothstep(len,len*.8,z)*step(.18,h.y+sw*.5),fk=smoothstep(.10,.0,abs(fract(z*4.+h.x)-.5)*.35+abs(w-wob)*.5)*smoothstep(len,len*.6,z)*step(.5,sw)*.5;
          col*=1.-.42*sw*smoothstep(.45,1.,rr);float cr=smoothstep(.12,.0,abs(rr-.74))*smoothstep(.35,1.,dot(rn,normalize(vec2(-.55,.83))));col+=cr*sw*li*.55;col+=max(ln,fk)*(li*1.5+.10);col+=vec3(1.7,.20,.04)*sw*sw*smoothstep(.76,1.,rr)*(.5+.5*sin(uT*9.));}
        col*=1.-.45*smoothstep(.975,1.,rr);
        oC=vec4(haze(col,vP),1.);}` })); m.frustumCulled = false; this.ws = new THREE.Scene(); this.ws.add(m); this.pane = m;
  }

  // ---- 水柱：压力水从缝里射出来，打到水面、玻璃或球壁为止 ----
  jets() {
    const n = 30, P = [], I = []; for (let i = 0; i <= n; i++) { P.push(i / n, -1, 0, i / n, 1, 0); if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.ja = ['a', 'b', 'c'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(NJ * 3 * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }); g.instanceCount = 0; this.jg = g; this.js = []; this.mem = new Map();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ glslVersion: G3, uniforms: this.S, side: THREE.DoubleSide, vertexShader: COMMON + `in vec4 a,b,c;out vec3 vS;out vec3 vP;flat out vec4 vA,vC;void main(){float s=position.x,tt=s*b.w,g=c.w;vec3 p=a.xyz+b.xyz*tt+vec3(0.,-.5*g*tt*tt,0.),t=normalize(b.xyz+vec3(0.,-g*tt,0.)),e=normalize(uCam-p),sd=normalize(cross(t,e));float l=length(b.xyz)*tt;float w=c.x+mix(.010,.115,1.-exp(-l*.9))*(.55+.45*min(a.w,1.6));if(c.z>.5){w=c.x*(1.05-.30*s+.18*sin(s*8.-uT*6.)*s)+.025*s;}p+=sd*w*position.y;vS=vec3(position.y,l,s);vP=p;vA=a;vC=c;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: COMMON + SCN + `uniform float uJn;in vec3 vS;in vec3 vP;flat in vec4 vA,vC;out vec4 oC;void main(){vec2 q=gl_FragCoord.xy/uRs;float sd=length(wpos(q)-uCam)-length(vP-uCam);if(sd<0.)discard;int k=int(vC.y+.5);float x=vS.x,l=vS.y,sp=vC.z>.5?2.4:15.,sq=vA.w;bool fl=vC.z>.5;float s1=vn(vec2(x*6.+vA.x*9.,l*(fl?5.:1.5)-uT*sp*.55)),s2=vn(vec2(x*23.+5.,l*(fl?8.:3.6)-uT*sp*.9+7.)),s3=vn(vec2(x*(fl?41.:70.)+3.,l*(fl?15.:7.5)-uT*sp*1.2));
      float ed=1.-abs(x),far=fl?0.:smoothstep(.15,2.1,l),st=0.;if(fl){float z=vS.z;ed+=((vn(vec2(z*6.-uT*2.8,x*1.4+3.))-.5)*1.1+(vn(vec2(z*17.-uT*5.1,x*2.2+9.))-.5)*.7)*(.15+z);st=vn(vec2(x*7.+1.,z*1.3-uT*1.7))*.45+vn(vec2(x*19.+4.,z*2.6-uT*2.9))*.35+vn(vec2(x*43.,z*6.-uT*4.6))*.2;}float core=smoothstep(0.,.55,ed-far*.25+(s1-.5)*.5);float br=fl?smoothstep(.30,.74,st)*.95:s1*.45+s2*.35+s3*.30;float a=core*mix(.93,.38+.5*br,far)*smoothstep(.0,.03,l+.01);a*=smoothstep(.10,.42,br+core*(.75-far*.65));if(fl)a*=mix(1.,smoothstep(.30,.56,st+(1.-vS.z)*.22),.45+.5*vS.z);else{float dr=vn(vec2(x*mix(30.,60.,far),l*26.-uT*24.));a*=mix(1.,.30+1.5*smoothstep(.50,.78,dr*.6+s2*.45),far*.85);a*=1.-.35*smoothstep(1.2,2.6,l);a*=smoothstep(1.,.62,vS.z+(s2-.5)*.45+x*x*.10);}a*=clamp(sq*1.3,0.,1.);a*=smoothstep(0.,.05,sd);
      float uw=smoothstep(.01,-.02,vP.y-surf0(k,vP.x))*step(-90.,uSy[k]);vec3 e=uLq[k]-vP;vec3 li=LC*uLp[k]*(.60/(dot(e,e)*.7+.35)+.22)+RC*uRd[k]*.42+headl(vP)*(.55+.9*br)+XC*uEx*.12+uFl*.4;for(int i=0;i<2;i++){vec3 g=uAp[i].xyz-vP;li+=uAc[i]*uAp[i].w*.25/(dot(g,g)*3.+.05);}
      vec3 c=mix(vec3(.62,.86,.95),vec3(1.05,1.1,1.1),smoothstep(.45,.95,br))*(fl?.10+1.15*br*br:.30+1.05*br)*li;c+=li*.75*pow(ed,3.)*(1.-far)*.6;a*=mix(1.,.55*smoothstep(1.4,.2,l*.6),uw);c=mix(c,c*vec3(.45,.95,.95),uw);oC=vec4(c*a,a*(fl?.30+.35*br:mix(.78,.45,far)))*(fl?1.:uJn);}` }, PREM))); m.frustumCulled = false; m.renderOrder = 2; this.ps = new THREE.Scene(); this.ps.add(m);
  }
  // 一根水柱的参数，由主循环每帧登记
  jet(id, j, k, G, dt) {
    let e = this.mem.get(id); if (!e) this.mem.set(id, e = { q: 0 }); e.on = 1; e.q += (Math.min(1.7, j.q) - e.q) * (1 - Math.exp(-dt * 7)); const v = j.wide ? j.v : j.n.clone().multiplyScalar(3.6 + 1.6 * Math.min(1.4, e.q) * (1 + .15 * Math.sin(G.now * 31 + id.length)) + .4 * G.sim.press), g = j.wide ? 5 : j.out ? -1.2 : 3.2, c = L.comps[k] || L.comps[0], sy = U.uSy.value[k], R = c.ri; let t = 0, hit = ''; const p = V(); if (j.out) { t = j.out; hit = 'out'; p.copy(j.p).addScaledVector(v, t); } else for (t = .02; t < 1.4; t += .018) { /* out：往船外喷，碰不到东西 */ p.copy(j.p).addScaledVector(v, t); p.y -= .5 * g * t * t; const x = p.x - c.c[0], y = p.y - c.c[1]; if (p.z > .472 && !j.wide) { hit = 'glass'; break; } if (j.p.y > sy && p.y < sy) { hit = 'water'; break; } if (t > .1 && x * x + y * y + p.z * p.z > (R - .02) ** 2) { hit = 'wall'; break; } if (j.p.y <= sy && t * v.length() > .9) break; }
    e.p = p; e.hit = hit; e.k = k; if (e.q < .02) return e; this.js.push([j.p, e.q, v, t, j.len ? j.len * .5 : j.wide ? j.w : .012, k, j.wide ? 1 : 0, g, id]); return e;
  }

  // ---- 海雪 ----
  snow(n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4)); g.instanceCount = n;
    this.su = Object.assign({}, this.S, { uSc: this.bkU.uSc, uLk: { value: V() }, uBx: { value: V(16, 10, 12) }, uFd: this.bkU.uFd, uFn: this.bkU.uFn, uVy: { value: 0 } }); const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ glslVersion: G3, uniforms: this.su, vertexShader: COMMON + SCN + `in vec4 s;uniform float uSc,uVy;uniform vec3 uLk,uBx,uFn[5];uniform vec4 uFd[5];out vec2 vS;out vec3 vC;flat out float vA;void main(){vec3 p=s.xyz*uBx;p.y+=uSc*1.0;p.x+=sin(uT*.21+s.w*40.)*.25+uT*.05;p.z+=sin(uT*.17+s.w*70.)*.2;vec3 o=uLk-uBx*.5;p=o+mod(p-o,uBx);float r=mix(.006,.020,s.w*s.w)*(1.+max(0.,p.z-2.)*.30);
      vec3 li=XC*uEx*.10+LC*uLp[6]*.10*exp(-dot(p.xy-vec2(-.3,0.),p.xy-vec2(-.3,0.))*.06);for(int i=0;i<5;i++){vec3 e=p-uFd[i].xyz;float l=length(e);li+=vec3(.75,.95,1.)*uFq[i]*smoothstep(.86,.985,dot(e/l,uFn[i]))*3.2/(l*l*.35+.6);}li+=headl(p)*.8+vec3(.4,.8,.85)*uDy*.5;
      bool in_=false;for(int i=0;i<5;i++){vec3 e=p-CC[i].xyz;if(dot(e,e)<CC[i].w*CC[i].w*1.18&&p.z<.6)in_=true;}vA=in_?0.:1.;vec4 v=viewMatrix*vec4(p,1.);vec2 q=position.xy*r;q.y*=1.+min(abs(uVy)*.05,2.5);v.xy+=q;vS=position.xy;vC=li*min(1.,.012/r*1.4);vec4 c=projectionMatrix*v;gl_Position=c;c=projectionMatrix*viewMatrix*vec4(p,1.);float z=textureLod(tD,c.xy/c.w*.5+.5,0.).r;if(z*2.-1.<c.z/c.w)vA=0.;if(vA<.5)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: COMMON + 'in vec2 vS;in vec3 vC;flat in float vA;out vec4 oC;void main(){float r=length(vS);float a=smoothstep(1.,.25,r);oC=vec4(vC*a,0.);}' }, PREM))); m.frustumCulled = false; m.renderOrder = 1; this.ps.add(m); this.flakes = m;
  }
  // ---- 舱里水中的悬浮物：灯照到才看得见，碰到东西就挡住 ----
  motes(n) {
    const g = new THREE.InstancedBufferGeometry(), N = n * 5; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(N * 4).map((_, i) => i % 4 === 3 ? (i >> 2) % 5 + Math.random() * .99 : Math.random() * 2 - 1), 4)); g.instanceCount = N;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ glslVersion: G3, uniforms: this.S, vertexShader: COMMON + SCN + `in vec4 s;out vec2 vS;out vec3 vC;void main(){int k=int(s.w);float f=fract(s.w);vS=position.xy;vC=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);if(uSy[k]<-90.)return;float R=CC[k].w;vec3 p=s.xyz*R;p+=vec3(sin(uT*.13+f*50.+p.y*2.),sin(uT*.09+f*80.)*.6,cos(uT*.11+f*30.))*.10;p.y=mod(p.y-uT*.012*(f-.3)+R,2.*R)-R;if(length(p)>R*.96||p.z>.455)return;p+=CC[k].xyz;float dp=surf(k,p.xz)-p.y;if(dp<.012)return;vec3 e=p-uLq[k];float dz=.47-p.z,r=mix(.0026,.0085,f*f*f);
      vec3 li=LC*uLp[k]*(.46/(dot(e,e)*.62+.32))*exp(-dp*vec3(1.4,.45,.36))*(.35+3.*caus(p.xz*1.2))+RC*uRd[k]*.25+headl(p)*.9;for(int i=0;i<2;i++){vec3 d=uAp[i].xyz-p;li+=uAc[i]*uAp[i].w*.2/(dot(d,d)*3.+.06);}
      vec4 c=projectionMatrix*viewMatrix*vec4(p,1.);if(textureLod(tD,c.xy/c.w*.5+.5,0.).r*2.-1.<c.z/c.w)return;vC=li*exp(-dz*vec3(1.05,.235,.215))*mix(vec3(.75,.95,.90),vec3(1.),f)*.62*min(1.,.0042/r+.25);vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*r;gl_Position=projectionMatrix*v;}`, fragmentShader: COMMON + 'in vec2 vS;in vec3 vC;out vec4 oC;void main(){float a=smoothstep(1.,.15,length(vS));oC=vec4(vC*a,0.);}' }, PREM))); m.frustumCulled = false; m.renderOrder = 1; this.ps.add(m);
  }
  // ---- 泛光灯的光柱 ----
  cones() {
    this.boat.d.floods.forEach((f, i) => { const l = 5.6 * (f.r / .15) ** .5, g = new THREE.CylinderGeometry(f.r * .82, f.r * .82 + l * .30, l, 40, 10, true); g.translate(0, -l / 2, 0); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ glslVersion: G3, uniforms: Object.assign({ uL: { value: l }, uI: { value: i } }, this.S), side: THREE.DoubleSide, vertexShader: 'out vec3 vP,vN;out float vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vL=position.z;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: COMMON + SCN + `in vec3 vP,vN;in float vL;out vec4 oC;uniform float uL;uniform int uI;void main(){float sd=length(wpos(gl_FragCoord.xy/uRs)-uCam)-length(vP-uCam);if(sd<0.)discard;float s=abs(vL)/uL,n=abs(dot(normalize(vN),normalize(uCam-vP)));float a=pow(n,2.6)*exp(-s*3.4)*(1.-s)*(.72+.5*vn(vP.xy*1.7+vec2(uT*.12,uT*.3)))*smoothstep(0.,.5,sd);oC=vec4(vec3(.62,.93,1.)*a*uFq[uI]*.30,0.);}` }, PREM))); m.position.set(...f.p); m.lookAt(V(...f.p).add(V(...f.d))); m.frustumCulled = false; this.ps.add(m); });
  }

  // ---- 从外面照过来的探照灯：看得见的那道光柱。哪一场要用，自己来拿，用完自己拆 ----
  searchlight() {
    const g = new THREE.CylinderGeometry(1, 1, 1, 36, 12, true); g.translate(0, .5, 0); g.rotateX(Math.PI / 2); const u = Object.assign({ uR: { value: new THREE.Vector2(.1, 2) }, uL: { value: 1 }, uK: { value: 0 } }, this.S);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ glslVersion: G3, uniforms: u, side: THREE.DoubleSide, vertexShader: 'uniform vec2 uR;uniform float uL;out vec3 vP,vN;out float vL;void main(){float r=mix(uR.x,uR.y,position.z);vec4 w=modelMatrix*vec4(position.xy*r,position.z*uL,1.);vP=w.xyz;vN=mat3(modelMatrix)*vec3(position.xy,-(uR.y-uR.x)/uL);vL=position.z;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: COMMON + SCN + `in vec3 vP,vN;in float vL;out vec4 oC;uniform float uK;void main(){float sd=length(wpos(gl_FragCoord.xy/uRs)-uCam)-length(vP-uCam);if(sd<0.)discard;float n=abs(dot(normalize(vN),normalize(uCam-vP)));float a=pow(n,2.2)*(.16+1.3*exp(-vL*3.6))*smoothstep(1.,.55,vL)*(.70+.55*vn(vP.xy*1.6+vec2(uT*.2,uT*.25)))*smoothstep(0.,.6,sd);oC=vec4(uHC*a*uK,0.);}` }, PREM))); m.frustumCulled = false; this.ps.add(m);
    m.aim = (a, b, r, k) => { m.visible = k > .01; m.position.copy(a); m.lookAt(b); u.uL.value = a.distanceTo(b); u.uR.value.set(.10, r); u.uK.value = k; }; m.drop = () => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }; return m;
  }

  // ---- 泛光和最后的调色 ----
  post() {
    const { mk } = this; this.dn = mk('in vec2 u;out vec4 o;uniform sampler2D t;uniform vec2 p;uniform float f;vec3 s(float x,float y){return texture(t,u+p*vec2(x,y)).rgb;}void main(){vec3 c=s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625;if(f>0.){float b=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.2,b)/(1.+b*.06);}o=vec4(c,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() }, f: { value: 0 } });
    this.up = mk('in vec2 u;out vec4 o;uniform sampler2D t,b;uniform vec2 p;uniform float k;vec3 s(float x,float y){return texture(t,u+p*vec2(x,y)).rgb;}void main(){vec3 c=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.)+2.*(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))+4.*s(0.,0.))/16.;o=vec4(texture(b,u).rgb+c*k,1.);}', { t: { value: null }, b: { value: null }, p: { value: new THREE.Vector2() }, k: { value: .82 } });
    this.u = { tB: { value: null }, tL: { value: null }, fc: { value: 0 }, dg: { value: 0 }, fl: { value: 0 }, t: { value: 0 }, bl: { value: 0 }, sh: { value: new THREE.Vector2() }, ex: { value: 1.12 }, asp: { value: 1.6 }, hx: { value: 0 }, lb: { value: 0 } };
    this.fin = mk(`in vec2 u;out vec4 o;uniform sampler2D tB,tL;uniform float fc,dg,fl,t,bl,ex,asp,hx,lb;uniform vec2 sh;vec3 ac(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 e=u-.5;float r=length(e*vec2(min(asp,1.6),1.));vec2 q=u+sh;q+=vec2(sin(u.y*34.+t*9.),cos(u.x*29.-t*8.))*.0016*dg*smoothstep(.2,.8,r);vec3 c;float ca=(.0009+.0040*dg)*r;c.r=texture(tB,q+e*ca).r;c.g=texture(tB,q).g;c.b=texture(tB,q-e*ca).b;vec3 b=texture(tL,q).rgb;c+=b*.16;c*=ex;
        float g=dot(c,vec3(.25,.65,.1));c=mix(vec3(g),c,1.10);c=mix(c,vec3(.55,.95,1.05)*(g*.85+.01),fc*smoothstep(.2,.8,r)*.6);c+=vec3(.75,.05,.01)*dg*smoothstep(.42,.95,r)*(.40+.35*sin(t*7.));c*=1.-smoothstep(.42,1.15,r)*(.70+.25*hx);c=ac(max(c,0.));c=pow(c,vec3(1./2.2));c=mix(c,smoothstep(0.,1.,c),.30);c+=fl*vec3(.55,.62,.62);c+=(h(u*917.+fract(t))-.5)*.022;c*=1.-bl;c*=step(lb,min(u.y,1.-u.y));o=vec4(c,1.);}`, this.u);
  }
  size(w, h, pr) { const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); this.A.setSize(W, H); this.B.setSize(W, H); let a = W, b = H; this.bl.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); if (i < 5) this.bu[i].setSize(a, b); }); this.S.uRs.value.set(W, H); this.u.asp.value = w / h; }

  // ---- 每帧 ----
  water(G, dt, vis = true) {
    this.S.uJn.value = damp(this.S.uJn.value, G.cur ? .34 : 1, 9, dt); // 镜头推近修东西时水柱淡下去，不盖住零件
    const s = G.sim, m = G.m, sy = U.uSy.value; U.uTl.value = m.roll + Math.sin(G.now * 2.3) * m.slosh * .07; for (let k = 0; k < 5; k++) { const c = L.comps[k]; sy[k] = s.lv[k] < .002 ? -99 : c.c[1] - c.ri + 2 * c.ri * s.lv[k]; } sy[5] = m.cw < .004 ? -99 : L.core.c[1] - .53 + 1.10 * m.cw;
    const P = this.pu, seen = [0, 0, 0, 0, 0, 0]; this.mem.forEach((e, id) => { if (!e.on) { this.mem.delete(id); return; } e.on = 0; if (e.k == null || e.hit === 'out') return; seen[e.k] += e.q * (e.hit === 'water' ? 1 : .55); });
    for (let k = 0; k < 6; k++) { P.uDr.value[k] = damp(P.uDr.value[k], seen[k] ? .85 : k < 5 && s.lv[k] > .02 ? .45 : .06, seen[k] ? .8 : .12, dt); P.uSw.value[k] = damp(P.uSw.value[k], s.up && k < 5 ? s.up.gas[k] : 0, 9, dt); P.uFo.value[k] = damp(P.uFo.value[k], Math.min(1, seen[k] * .55 + m.slosh * .25 + (k === 5 && m.cw > 0 && m.cw < .97 ? .8 : 0)), 1.2, dt); }
    let i = 0; for (const e of this.mem.values()) if (e.hit === 'glass' && i < 6) P.uHt.value[i++].set(e.p.x, e.p.y, .47, Math.min(1, e.q)); for (; i < 6; i++) P.uHt.value[i].w = 0; P.uSk.value = damp(P.uSk.value, G.state === 'play' ? G.bits.soot * (s.shut ? 1 : .85) : 0, G.cur && G.cur.st ? 7 : .8, dt); P.uFr.value = damp(P.uFr.value, G.state === 'play' ? clamp((s.air - .45) * 1.7) : 0, 1, dt);
    // 涟漪的来源：水柱落点、滴水、船身一晃
    for (const e of this.mem.values()) if (e.hit === 'water' || (e.p && !e.hit)) this.poke(e.k, e.p.x + rnd(-.06, .06), e.p.z + rnd(-.06, .06), rnd(-.006, .012) * Math.min(1.5, e.q)); for (let k = 0; k < 6; k++) if (sy[k] > -90 && Math.random() < dt * (1.2 + m.slosh * 26)) { const c = k < 5 ? L.comps[k] : { c: L.core.c, ri: .5 }; this.poke(k, c.c[0] + rnd(-.8, .8) * c.ri, rnd(-.8, .4) * c.ri, rnd(.002, .005 + m.slosh * .02) * (Math.random() < .5 ? -1 : 1)); }
    if (!vis) { this.sq.length = 0; return; } this.wt = Math.min(.05, (this.wt || 0) + dt); while (this.wt > 1 / 62) { this.wt -= 1 / 60; for (let j = 0; j < 14; j++) { const q = this.sq.pop(); if (q) this.src[j].copy(q); else this.src[j].set(-1, 0, 0, 0); } this.wm.uniforms.t.value = this.wv[this.wi].texture; this.wi ^= 1; this.draw(this.wm, this.wv[this.wi]); } U.tWv.value = this.wv[this.wi].texture;
  }
  poke(k, x, z, a) { if (k == null || this.sq.length > 30) return; const c = k < 5 ? L.comps[k] : { c: L.core.c, ri: .53 }; this.sq.push(new THREE.Vector4(k, (x - c.c[0]) / c.ri, z / c.ri, a)); }
  flushJets() { const [A, B, C] = this.ja, J = this.js; let i = 0; for (const [p, q, v, t, w, k, wide, g] of J) { if (i >= NJ * 3) break; A.array.set([p.x, p.y, p.z, q], i * 4); B.array.set([v.x, v.y, v.z, t], i * 4); C.array.set([w, k, wide, g], i * 4); i++; } this.jg.instanceCount = i; A.needsUpdate = B.needsUpdate = C.needsUpdate = true; J.length = 0; }
  render(G, dt) {
    const { r, S, cam } = this; r.autoClear = false; S.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); S.uIV.value.copy(S.uVP.value).invert(); const up = clamp(-G.sim.vs * .10, G.sim.up ? -1.8 : -.8, 1.6), ov = this.ov, day = G.E?.day, v = ov ? ov.vy : G.E?.afloat ? 0 : G.state === 'play' ? up : G.state === 'win' ? -1.5 : .22; this.vy = damp(this.vy ?? .2, v, 1.2, dt); this.bkU.uSc.value = (this.bkU.uSc.value + this.vy * dt * G.slow) % 4000; this.su.uVy.value = this.vy * 10; this.su.uLk.value.set(cam.position.x * .5, cam.position.y * .3, .5); if (G.state === 'play' && G.time < (this.lt ?? 9e9)) S.uDy.value = 0; this.lt = G.state === 'play' ? G.time : 9e9; /* 重开一场，海水马上变回深海的颜色 */ S.uDy.value = damp(S.uDy.value, ov ? ov.dy : day != null ? day : G.state === 'win' ? 1 : G.rise ? .22 : 0, ov ? 4 : G.state === 'win' ? .45 : .3, dt); this.flakes.visible = !G.E?.afloat; this.flushJets();
    this.sn = (this.sn || 0) + 1; if (!this.lit || U.uHi.value > .02 && this.sn % ((U.uHi.value > .6 ? 1 : 2) * (this.small ? 2 : 1)) === 0) { /* 灯暗时隔帧更新影子，手机上再减半 */ this.lit = 1; const c = this.sc; c.position.copy(U.uHp.value); c.lookAt(this.hl); c.updateMatrixWorld(); this.boat.u.uSm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); r.setRenderTarget(this.sh); r.clear(); r.render(this.ss, c); }
    r.setRenderTarget(this.A); r.clear(); r.render(this.scene, cam); this.draw(this.cp, this.B); r.setRenderTarget(this.B); r.render(this.ws, cam); r.render(this.ps, cam);
    let src = this.B; this.bl.forEach((t, i) => { this.dn.uniforms.t.value = src.texture; this.dn.uniforms.p.value.set(1 / src.width, 1 / src.height); this.dn.uniforms.f.value = i ? 0 : 1; this.draw(this.dn, t); src = t; }); for (let i = 4; i >= 0; i--) { this.up.uniforms.t.value = src.texture; this.up.uniforms.b.value = this.bl[i].texture; this.up.uniforms.p.value.set(1 / src.width, 1 / src.height); this.draw(this.up, this.bu[i]); src = this.bu[i]; }
    this.u.tB.value = this.B.texture; this.u.tL.value = src.texture; this.draw(this.fin, null);
  }
}
