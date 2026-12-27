// 航空仪表与分拣台共用的几何、铆钉、金属材质及丝印。
import {THREE as T,at,mg,cyl,tube,grp,mesh} from './kit.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const H=Math.PI/2,IRON=0x465561,NICKEL=0xc7d0cc,INK=0x101a22;
const block=(w,h,d,r=0)=>r>=.8?new RoundedBoxGeometry(w,h,d,1,Math.min(w/2,h/2,d/2,r)):new T.BoxGeometry(w,h,d);
const disc=(r,d,n=16)=>cyl(r,d,n).rotateX(H);
const sides=[-1,1];
function palette(){
  function steel(roughness,metalness){
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness});
    // 边缘磨痕、轧制纹和顶灯反射在每个批次自身的坐标系计算，随滑架一起走。
    mat.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 stock;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstock=position;');
      s.fragmentShader=`
        varying vec3 stock;
        float rnd(vec2 a){
          vec3 p=fract(a.xyx*vec3(.104,.312,.387));p+=dot(p,p.yxz+23.91);return fract((p.x+p.z)*p.y);
        }
        float noiseAt(vec2 p) {
          vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(rnd(q),rnd(q+vec2(1.,0.)),f.x),mix(rnd(q+vec2(0.,1.)),rnd(q+1.),f.x),f.y);
        }
      `+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 pos=stock.xy+stock.z*vec2(.25,.6);
        float dust=noiseAt(pos*.145)*.6+noiseAt(pos*.052)*.4;
        float mill=noiseAt(pos*vec2(.13,1.54));
        float nick=smoothstep(.952,.995,mill);
        diffuseColor.rgb*=.59+.47*dust+.19*mill;
        diffuseColor.rgb+=vec3(.15,.115,.085)*nick*min(1.,.1+diffuseColor.r*5.);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3((dust-.5)*.05,(mill-.5)*.048,0.));
      `).replace('#include <opaque_fragment>',`
        vec3 refl=reflect(-normalize(vViewPosition),normal);
        float streak=exp(-11.*abs(refl.y-.41))+.47*exp(-22.*abs(refl.x+.6));
        outgoingLight+=vec3(.15,.191,.202)*(streak+pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.)*.65)*(.27+metalnessFactor);
        #include <opaque_fragment>
      `);
    };
    return mat;
  }
  return {paint:steel(.48,.1),metal:steel(.35,.55),bulb:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})};
}
class Kit{
  constructor(m){this.m=m;this.rows={};}
  put(color,g,x=0,y=0,z=0,key='paint',rx=0,ry=0,rz=0){
    (this.rows[key]??=[]).push([new T.Color(color),at(g,x,y,z,rx,ry,rz)]);
  }
  line(color,pts,r,key='paint',n=12){
    this.put(color,tube(pts,r,n,6),0,0,0,key);
  }
  bolt(x,y,z,k=1){
    this.put(INK,disc(2.55*k,1.12,12),x,y,z,'metal');
    this.put(0xaeb2a8,disc(1.81*k,1.7,6),x,y,z+.43,'metal');
    this.put(0x242426,block(2.25*k,.48*k,.36),x,y,z+1.29,'paint',0,0,.63);
  }
  done(){
    const out=grp();
    for(const [key,list] of Object.entries(this.rows)){
      const g=mg(list.map(it=>it[1])),colors=new Float32Array(g.attributes.position.count*3);
      let offset=0;
      for(const [col,q] of list){
        const count=q.index?q.index.count:q.attributes.position.count;
        for(let j=0;j<count;j++){col.toArray(colors,offset);offset+=3;}
        q.dispose();
      }
      g.setAttribute('color',new T.BufferAttribute(colors,3));out.add(mesh(g,this.m[key],false));
    }
    return out;
  }
}
function paint(w,h,draw){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  draw(cv.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
  return tex;
}
function ink(g,txt,x,y,sz,color,align='center',weight=750){
  g.font=weight+' '+sz+'px "PingFang SC","Noto Sans SC",sans-serif';
  g.textBaseline='middle';g.textAlign=align;g.fillStyle=color;g.fillText(txt,x,y);
}
function decal(group,map,x,y,z,w,h){
  const obj=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),false);
  obj.position.set(x,y,z);obj.renderOrder=2;group.add(obj);return obj;
}
function aureole(root,x,y,z,w,h,c){
  const uniforms={color:{value:new T.Color(c)},amp:{value:1}};
  const o=mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
    uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform vec3 color;uniform float amp;void main(){float r=dot(v,v);float k=max(0.,1.-r);gl_FragColor=vec4(color,amp*k*k/(1.+9.*r));}'
  }),false);
  o.renderOrder=3;o.position.set(x,y,z);root.add(o);return uniforms.amp;
}
export {Kit,block,disc,palette,paint,ink,decal,aureole,sides,IRON,NICKEL,INK};
