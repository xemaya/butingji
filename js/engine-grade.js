// 山谷夜航独立使用。反射来自以湿地面为镜面的第二相机，远山、飞机和灯在同一帧露出。
// 机舱返回后恢复 renderer 的视口、色域和目标，不改其它场次的抗锯齿配置。
import { THREE as T } from './kit.js';
const fragment=`
uniform sampler2D frame;
uniform vec2 px;
uniform float time, strength;
varying vec2 p;
vec3 hi(vec2 v){
 vec3 c=texture2D(frame,v).rgb;
 return c*smoothstep(.72,1.14,max(c.x,c.y))*.54;
}
void main(){
 vec3 s=texture2D(frame,p).rgb;
 vec2 a=vec2(px.x,0.),b=vec2(0.,px.y);
 vec3 blur=(texture2D(frame,p+a).rgb+texture2D(frame,p-a).rgb+texture2D(frame,p+b).rgb+texture2D(frame,p-b).rgb)*.25;
 vec3 glow=hi(p-4.*a)+hi(p+4.*a)+hi(p-b*3.)+hi(p+b*3.);
 glow+=hi(p-12.*a)+hi(p+12.*a)+hi(p-a*4.-b*4.)+hi(p+a*4.+b*4.);
 s+=clamp((s-blur)*.235,-.04,.04)+glow*.086;
 vec3 c=max(vec3(0.),s*.994-.008);
 c=pow(c,vec3(.951,.95,.966));
 c=mix(c,c*c*(3.-2.*min(c,vec3(1.))),.186);
 float vignette=dot(p-.5,p-.5);
 c*=1.05-smoothstep(.04,.61,vignette)*.32;
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*17.),vec2(.06711056,.00583715))));
 c+=(grain-.5)*.017;
 gl_FragColor=vec4(mix(s,c,strength),1.);
}`;
function resolveNative(scene){
 const applied=new Set();
 scene.traverse(o=>{
  if(!o.material)return;
  for(const m of [].concat(o.material)){
    if(m.isShaderMaterial||applied.has(m))continue;
    applied.add(m);
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'|blue-hour';
    m.onBeforeCompile=function(sh,r){
      compile.call(this,sh,r);
      sh.fragmentShader=sh.fragmentShader.replace('#include <colorspace_fragment>',
        'gl_FragColor.rgb = sRGBTransferOETF(vec4(max(gl_FragColor.rgb,vec3(0.)),1.)).rgb;');
    };
  }
 });
}
export function makeLens(scene,cam,water=null){
 resolveNative(scene);
 const reflected=new T.PerspectiveCamera(),mirror=new T.Matrix4().makeScale(1,-1,1);
 reflected.matrixAutoUpdate=false;reflected.matrixWorldAutoUpdate=false;
 const reflectedX=new T.Matrix4().makeScale(-1,1,1);
 const beauty=new T.WebGLRenderTarget(1,1,{samples:2});
 const plate=water ? new T.WebGLRenderTarget(1,1) : null;
 const viewport=new T.Vector4(),scissor=new T.Vector4(),size=new T.Vector2();
 const resolve=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={frame:{value:beauty.texture},px:{value:new T.Vector2()},time:{value:0},strength:{value:1}};
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthTest:false,depthWrite:false,uniforms,
   vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment
 }));
 screen.frustumCulled=false;resolve.add(screen);
 if(water)water.uniforms.reflected.value=plate.texture;
 function render(r,t){
   const target=r.getRenderTarget(),face=r.getActiveCubeFace(),mip=r.getActiveMipmapLevel();
   const color=r.outputColorSpace,tone=r.toneMapping,auto=r.autoClear,shadow=r.shadowMap.enabled;
   const testing=r.getScissorTest();r.getViewport(viewport);r.getScissor(scissor);
   r.getDrawingBufferSize(size);const w=size.x,h=size.y;
   const k=Math.min(1,1800/w,1000/h);
   const W=Math.max(1,Math.floor(w*k)),H=Math.max(1,Math.floor(h*k));
   uniforms.px.value.set(1/W,1/H);
   uniforms.time.value=t;beauty.setSize(W,H);
   try{
    r.setScissorTest(false);r.autoClear=false;r.shadowMap.enabled=false;r.toneMapping=T.NoToneMapping;
    if(water){
      const rw=Math.min(524,Math.ceil(W*.42));
      plate.setSize(rw,Math.max(1,Math.round(rw*H/W)));
      reflected.projectionMatrix.copy(cam.projectionMatrix);
      reflected.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      reflected.matrixWorld.copy(mirror).multiply(cam.matrixWorld).multiply(reflectedX);
      reflected.matrixWorldInverse.copy(reflected.matrixWorld).invert();
      reflected.position.setFromMatrixPosition(reflected.matrixWorld);
      water.uniforms.dim.value.set(W,H);
      water.floor.visible=false;
      r.setRenderTarget(plate);r.clear(true,true,true);r.render(scene,reflected);
      water.floor.visible=true;
    }
    r.setRenderTarget(beauty);r.clear(true,true,true);r.render(scene,cam);
    r.setRenderTarget(null);
    const d=r.getPixelRatio();r.setViewport(0,0,w/d,h/d);r.render(resolve,flat);
   }finally{
    if(water)water.floor.visible=true;
    r.autoClear=auto;r.shadowMap.enabled=shadow;r.toneMapping=tone;r.outputColorSpace=color;
    r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(testing);
    r.setRenderTarget(target,face,mip);
   }
 }
 const dispose=()=>{beauty.dispose();plate?.dispose();screen.material.dispose();screen.geometry.dispose();resolve.clear();};
 return {render,dispose};
}
