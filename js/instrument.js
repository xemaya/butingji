import {scopeGlass,scopeRim} from './workpiece.js';
// 检修探头。镜架真开孔，后方是各台机器自己的透视剖面。外缘与可见范围共用同一标定。
import { THREE as T, at, cyl, mg, ext, grp } from './kit.js';

export const APERTURE = Object.freeze({ w:1.09, h:.81 });
const HALF=Math.PI/2;
function path(w,h,r,hole=false) {
  const p=hole ? new T.Path() : new T.Shape(), x=w/2,y=h/2;
  p.moveTo(-x+r,-y);
  for (const [a,b] of [[x-r,-y],[x,-y+r],[x,y-r],[x-r,y],[-x+r,y],[-x,y-r],[-x,-y+r]])p.lineTo(a,b);
  p.closePath();
  return p;
}
function frame(ow,oh,cut,iw,ih,corner,d,z,b=.006) {
  const p=path(ow,oh,cut);
  p.holes.push(path(iw,ih,corner,true));
  return ext(p,d,b,1).translate(0,0,z);
}
function finish(hex,metal,roughness) {
  const m=new T.MeshStandardMaterial({color:hex,metalness:metal,roughness,envMapIntensity:1.4});
  // 浅拉丝和倒角高光。纹理沿局部坐标走，不随屏幕滚动。
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vMetal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMetal=position;');
    s.fragmentShader='varying vec3 vMetal;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float axis=(vMetal.y+vMetal.z*.65)*250.;
      float lines=sin(axis)*.62+sin(1.424*axis+.83)*.38;
      float grain=lines*(1.-smoothstep(.36,2.9,fwidth(axis)));
      roughnessFactor=clamp(roughnessFactor+grain*.12,.19,.9);
      diffuseColor.rgb*=1.+.09*grain;
    `);
  };
  return m;
}

// 待机时是真实屏幕平面，进入探测后整个屏幕让位于机械内部的活动部件。
function scope() {
  const mat=new T.ShaderMaterial({
    uniforms:{time:{value:0},fault:{value:0}},
    vertexShader:'varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`
      varying vec2 q;
      uniform float time,fault;
      float trace(vec2 uv) {
        float t=uv.x*10.-5.;
        float s=sin(t*5.7+time*.55)*exp(-t*t*.54);
        return uv.y-.5 - (s*.246+.021*sin(t*17.+time)*cos(3.*t))*(1.-fault*.94);
      }
      void main(){
        vec2 p=q-.5;
        vec2 edge=abs(fract(q*vec2(10.,8.)+.5)-.5);
        vec2 grid=1.-smoothstep(vec2(.0),max(fwidth(q)*vec2(11.,9.),vec2(.016)),edge);
        vec3 cold=mix(vec3(.022,.91,1.),vec3(1.,.21,.06),fault);
        float w=trace(q);
        float beam=1.-smoothstep(.0,.006+fwidth(w),abs(w));
        float halo=exp(-abs(w)*41.);
        float gain=.69+.31*cos(time*1.34-7.*q.x);
        vec3 c=vec3(.004,.015,.024)+vec3(.02,.10,.12)*(1.-.9*length(p));
        c+=cold*(.052*max(grid.x,grid.y)+.48*halo*gain+beam*gain);
        c+=vec3(.050,.077,.073)*smoothstep(.09,.1,p.y-.45*p.x);
        gl_FragColor=vec4(c*(1.-.58*pow(max(abs(p.x),abs(p.y))*2.,4.)),1.);
      }`
  });
  return new T.Mesh(new T.PlaneGeometry(APERTURE.w+.02,APERTURE.h+.02).translate(0,0,-.007),mat);
}

export function makeProbe() {
  const iron=[],silver=[],rubber=[],amber=[],emission=[],root=grp();
  const bar=(x,y,z,w,h,d,a=0)=>at(new T.BoxGeometry(w,h,d),x,y,z,0,0,a);
  const washer=(x,y,z,r,h,n=18)=>at(cyl(r,h,n),x,y,z,HALF);
  // 侧面的黑胶防撞套、银色机加工边和阶梯状内压圈。
  rubber.push(frame(1.40,1.10,.132,1.106,.821,.047,.115,-.176,.016));
  silver.push(frame(1.364,1.066,.115,1.101,.819,.040,.058,-.074,.011));
  iron.push(frame(1.335,1.041,.109,1.145,.863,.049,.042,-.015,.011));
  rubber.push(frame(1.158,.880,.054,1.098,.813,.031,.039,-.030,.004));
  silver.push(frame(1.111,.83,.037,1.094,.813,.032,.008,-.003,.002));
  for (const i of [-1,1]){
    for(const j of [-1,1]){
      const x=i*.601, y=j*.438;
      rubber.push(washer(x,y,.030,.043,.011));
      silver.push(washer(x,y,.039,.032,.016,12));
      rubber.push(washer(x,y,.048,.016,.004,6));
    }
    for(let k=-4;k<=4;k++){
      const x=k*.097;
      silver.push(bar(x,i*.464,.031,.007,k%2?.026:.042,.006));
    }
    // 两侧导轨及插销。
    rubber.push(bar(.672*i,0,-.061,.085,.415,.17));
    silver.push(bar(.685*i,0,-.02,.06,.374,.11));
    for(let k=-2;k<=2;k++) iron.push(bar(.682*i,k*.061,.037,.052,.021,.014));
  }
  for(let k=0;k<3;k++)amber.push(bar(-.495+k*.039,.469,.032,.022,.056,.009,-.35));
  rubber.push(bar(.458,.472,.033,.167,.045,.007));
  emission.push(bar(.458,.472,.039,.135,.018,.008));
  // 斜柄沿同一轴线装配：锁紧箍、黄铜连接件、握把防滑槽、尾部保护帽。
  const a=-.602, C=Math.cos(a),S=Math.sin(a);
  const shaft=(l,r,h,n=28,scale=r)=>at(cyl(r,h,n,scale),.524+C*l,-.374+S*l,-.035,0,0,a-HALF);
  const strip=(l,t,z,w,h,d)=>bar(.524+l*C-t*S,-.374+l*S+t*C,z,w,h,d,a);
  iron.push(shaft(.105,.134,.19,8,.116),shaft(.366,.096,.375));
  silver.push(shaft(.215,.125,.055,12),shaft(.279,.107,.038),shaft(.455,.101,.015));
  amber.push(shaft(.25,.111,.031),shaft(.53,.122,.046,16),shaft(1.043,.11,.02));
  rubber.push(shaft(.404,.104,.048),shaft(.78,.106,.492,30),shaft(1.102,.117,.076,10,.098));
  silver.push(shaft(.492,.118,.025,14),shaft(1.065,.115,.036,12));
  for(let i=0;i<9;i++) iron.push(shaft(.591+i*.049,.111,.017));
  iron.push(strip(.394,0,.063,.153,.092,.025));
  emission.push(strip(.39,0,.079,.098,.021,.006));
  const lamp=new T.MeshBasicMaterial({color:0x56eada,toneMapped:false});
  for(const [list,mat] of [[rubber,finish(0x21292e,.21,.66)], [iron,finish(0x536570,.74,.37)],
                          [silver,finish(0xc7cfd1,.78,.265)], [amber,finish(0xf6ab43,.58,.36)], [emission,lamp]]) {
    const part=new T.Mesh(mg(list),mat);
    part.castShadow=false; root.add(part);
  }
  const view=scope();root.add(view);
  root.userData.mv={led:lamp.color,view};
  root.userData.win=APERTURE;
  return root;
}

// 只有真正在锁定的异常能点亮黄色镜框。严苛档用中性的停留刻度，不提示对错。
export function paintScope(g,q,scan,time,quiet,hard){
  if(!q)return;
  const w=scan.w,h=scan.h, ratio=w/(APERTURE.w/2), led=scan.v || 0;
  const live=scan.o>.3 && scan.deaf<=0;
  const dwell=live && scan.still>.09;
  const lock=live && !hard && scan.aligned;
  const danger=scan.deaf>0;
  const color=danger?'#ff7951':lock?'#ffcc67':'#91e8f0';
  g.save();
  g.translate(q.x,q.y);
  scopeRim(g,w,h);
  g.beginPath();
  g.roundRect(-w,-h,w*2,h*2,ratio*.037);
  g.clip();
  const edgeShade=g.createLinearGradient(0,-h,0,h);
  edgeShade.addColorStop(0,'rgba(0,8,12,.64)');
  edgeShade.addColorStop(.24,'rgba(6,55,70,.025)');
  edgeShade.addColorStop(.74,'rgba(6,55,70,.012)');
  edgeShade.addColorStop(1,'rgba(0,11,17,.68)');
  g.fillStyle=edgeShade;g.fillRect(-w,-h,w*2,h*2);
  if(live){
    g.fillStyle='rgba(116,198,232,.046)';
    for(let y=-h+3;y<h;y+=3)g.fillRect(-w,y,w*2,.6);
    if(!quiet){
      const x=-w+((time*.56)%1)*2*w;
      const light=g.createLinearGradient(x-w*.31,0,x,0);
      light.addColorStop(0,'rgba(101,225,246,0)');
      light.addColorStop(1,'rgba(101,225,246,.105)');
      g.fillStyle=light;g.fillRect(x-w*.31,-h,w*.31,h*2);
      g.fillStyle='rgba(169,243,255,.33)';g.fillRect(x,-h,.9,h*2);
    }
  }
  g.lineWidth=1;g.strokeStyle='rgba(140,217,224,.63)';g.beginPath();
  for(let i=-7;i<=7;i++) {
    const x=i*w/8;
    g.moveTo(x,-h);g.lineTo(x,-h+(i%2?2.4:5));
  }
  for(const k of [-1,1]){
    for(let i=-3;i<=3;i++){
      const y=i*h/4;g.moveTo(w*k,y);g.lineTo((w-(i===0?6:2))*k,y);
    }
  }
  g.stroke();
  scopeGlass(g,w,h,time,lock?led:0,quiet);
  const a=w-4,b=h-4,r=Math.max(5,Math.min(10,w*.133));
  g.strokeStyle=color;g.lineWidth=1.55;g.beginPath();
  for(const sx of [-1,1])for(const sy of [-1,1]){
    g.moveTo(sx*a,sy*(b-r));g.lineTo(sx*a,sy*b);g.lineTo(sx*(a-r),sy*b);
  }
  g.stroke();
  if (live) {
    const k=Math.max(3,Math.min(5,w/15));
    const n=Math.min(10,Math.round(led*10));
    for (let i=0;i<10;i++){
      g.fillStyle=n>i?color:'#73848b88';
      g.fillRect(-a+r+i*k,h-9,k-1.35,3.3);
    }
    if(!hard){
      const text=lock?'别松手':scan.edge>0?(scan.edge>.22?'居中':''):
        !scan.aligned && (scan.still>.16 || scan.no!=null)?'继续扫':'';
      if(text){
        const width=5+11*text.length, x=a-r-width+2;
        g.fillStyle='#071518e8';g.fillRect(x,h-16,width,13);
        g.font='bold 10.5px sans-serif';g.textAlign='center';g.textBaseline='middle';
        g.fillStyle=color;g.fillText(text,x+width/2,h-9);
      }
    }
  } else if(!hard) {
    g.fillStyle='#041219d9';g.fillRect(-w+11,h-19,2*w-22,15);
    g.font='bold 11.5px sans-serif';g.textBaseline='middle';g.textAlign='center';g.fillStyle=color;
    g.fillText(danger?'重新扫描':scan.loop || scan.kind==='rods'?'按住画圈':scan.c?'按住机件滑动':'按住滑动',0,h-11);
  }
  g.restore();
  if(lock || (hard && dwell)){
    const t=Math.min(1,scan.still/Math.max(.001,scan.wait));
    g.save();g.translate(q.x,q.y);
    g.lineWidth=2.6;g.strokeStyle=hard?'#91e8f0':'#ffbc42';
    g.lineCap='square';g.beginPath();
    const W=w+1,H=h+1;
    g.moveTo(-W,-H);
    let left=t*4*(W+H);
    for(const [x,y,u,v] of [[-W,-H,W,-H],[W,-H,W,H],[W,H,-W,H],[-W,H,-W,-H]]){
      const len=Math.hypot(u-x,v-y);
      if(left<=0)break;
      const f=Math.min(1,left/len);
      g.lineTo(x+(u-x)*f,y+(v-y)*f);left-=len;
    }
    g.stroke();g.restore();
  }
}
