// 盾尾后方露出的厂房和隧道断面。沉多少只看裂了几道和真压力，不参与计算。
import { THREE, grp, mesh, cyl, sm, clamp, mod } from '../kit.js';
import { SetOf, cube, plate } from './iron.js';

export class Ground {
  constructor(p){
    const g=this.root=grp(),rim=new SetOf(p),plant=new SetOf(p),shelf=new SetOf(p);
    // 这片天光在剖切口的远面，由厂房与岩壁夹住。
    const sky=mesh(new THREE.PlaneGeometry(38,5.9),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;
        void main(){
          float f=(1.-smoothstep(.022,.85,v.y))*(1.-smoothstep(.951,.994,v.x));
          vec3 col=mix(vec3(.04,.092,.108),vec3(.46,.68,.68),f);
          gl_FragColor=vec4(col,(1.-smoothstep(.966,.999,v.x))*(1.-smoothstep(.6,.98,v.y)));
        }`,
    }),false);
    sky.position.set(-17.69,2.5,-.82);g.add(sky);
    // 隧道上缘。右端贴合盾尾，下面仍能看到轨枕和弧形管片。
    rim.add(0x1d2524,plate([[-9.1,0],[-.08,0],[.06,-1.4],[-.71,-.99],[-1.25,-.66],[-2.66,-.47],[-5.07,-.74],[-8.95,-1.44]],.36,0),0,-.15,0);
    rim.add(0x45372d,plate([[-8,0],[-.11,0],[-.37,-.73],[-1.5,-.48],[-3.09,-.26],[-5.37,-.44],[-8,-.91]],.14,0),0,-.14,.23);
    rim.add(0x1c292c,cube(.098,1.09,.18),-.174,.48,.14);
    rim.add(0x454340,cube(.27,.09,.17),-.17,1.04,.14);
    rim.add(0x192124,cube(.09,.96,.19),-5.59,.39,-.33);
    rim.add(0x354046,cube(.5,.09,.18),-5.59,.78,-.33);
    for(let j=0;j<6;j++){
      const x=-.38-j*.971;
      rim.add(0x405457,cube(.94,.47+(j%3)*.19,.15),x-.17,.18,-.68);
    }
    // 厂房的锯齿顶和两座烟囱，用浅色天光衬深色剪影。
    const roof=[[-3.52,0],[-.45,0],[-.45,.67],[-.75,.67],[-.75,.94],[-1.60,.66],[-1.60,.94],[-2.43,.66],[-2.43,.95],[-3.48,.61]];
    plant.add(0x243236,plate(roof,.40,0),0,.035,-.15);
    plant.add(0x39494b,cube(3.03,.08,.39),-1.961,.14,-.075);
    plant.add(0x313738,cube(.68,.52,.51),-.959,.27,-.02);
    plant.add(0x172328,cube(.33,.36,.076),-.96,.18,.26);
    for(let i=0;i<5;i++){
      const x=-3.20+i*.435;
      plant.add(i===3?0x99b6ac:0xf2bd69,cube(.305,.134,.043),x,.457,.081,'e');
      plant.add(0x2c3c3f,cube(.039,.134,.05),x,.457,.10);
    }
    for(const [x,h] of [[-2.9,1.57],[-3.34,1.32]]){
      plant.add(0x242d31,cyl(.147,h,12,.106),x,h*.5,-.32);
      plant.add(0x97654c,cyl(.117,.153,12),x,h-.284,-.32);
      plant.add(0x353834,cyl(.142,.091,12),x,h-.064,-.32);
    }
    for(let i=0;i<2;i++){
      const x=-.45-.715*i;
      plant.add(0x202d32,cube(.065,.263,.09),x,.813,-.155);
    }
    this.plant=plant.finish(false);g.add(this.plant,rim.finish(false));
    shelf.add(0x7c7764,cube(4.38,.196,.94),-2.22,-.102,-.05);
    shelf.add(0xcc995c,cube(4.41,.049,.065),-2.22,-.017,.427,'e');
    shelf.add(0x665340,cube(4.45,.143,.15),-2.22,-.25,.355);
    shelf.add(0xa28e74,cube(4.45,.033,.08),-2.22,-.35,.364);
    this.slab=shelf.finish(false);g.add(this.slab);
    const edge=new SetOf(p);
    edge.add(0x554e43,cube(34,.315,.89),-21.38,-.16,0);
    edge.add(0xab8655,cube(34,.039,.07),-21.38,-.026,.45,'e');
    g.add(edge.finish(false));
    // 裂纹从管片向地表延伸。裂口随下沉张开，轻微落屑标出作用点。
    const lines=new SetOf(p);
    lines.add(0xffad51,plate([[0,0],[.17,.23],[.098,.27],[.34,.51],[.28,.522],[.35,.75],[.161,.484],[.211,.466],[0,.235],[.062,.215]],.025,0),0,0,0,'e');
    lines.add(0xffbe6a,plate([[.166,.43],[.32,.331],[.53,.401],[.355,.294],[.148,.377]],.01,0),0,0,.014,'e');
    this.cracks=lines.finish(false);g.add(this.cracks);
    const light=this.light=mesh(cyl(.059,.069,9),new THREE.MeshBasicMaterial({color:0xff6632,toneMapped:false}),false);
    light.position.set(-2.9,1.60,-.32);this.plant.add(light);
    const bits=this.bits=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0xb28b5a,roughness:1}),8);
    this.q=new THREE.Object3D();bits.frustumCulled=false;g.add(bits);
    g.position.set(-6.19,.845,2.19);g.rotation.y=.23;
  }
  step(game,fall){
    const s=game.sim,g=this.root,p=s.real??s.pressure;
    // 近景只看工具。上层地面始终在全景同一处，避免扫查和换件时穿帮。
    g.visible=game.dist>9.9&&!game.show?.active&&s.progress<1&&!(s.legs&&game.state!=='menu');
    if(!g.visible)return;
    const risk=sm(.19,.47,Math.abs(p-.5));
    const damage=s.ep===3?0:1-s.support*.01,shift=clamp((p-.5)*3.2,-1,1);
    const load=clamp(damage*1.12+.38*risk);
    const sink=.32*damage+.32*fall-.18*shift*risk-.30*Math.max(0,game.body?.sign||0);
    const short=clamp((game.w/game.h-2.15)*1.63);
    g.position.y=.845-short*.36;
    g.rotation.y=.23+short*.26;
    g.scale.y=1+short*.075;
    g.scale.x=1-.33*clamp((2.11-game.w/game.h)*2.32);
    this.plant.position.y=this.slab.position.y=-sink;
    this.plant.rotation.z=this.slab.rotation.z=-sink*.17;
    this.light.material.color.setHex(load>.53&&Math.sin(game.now*9)>0?0xffdf77:0xff5728);
    this.cracks.position.set(-1.26,-.778,.502);
    this.cracks.scale.set(.38+.97*load,Math.max(.1,1.17*load),1);
    this.cracks.visible=load>.105;
    this.bits.visible=load>.285;
    if(!this.bits.visible)return;
    const q=this.q;
    for(let i=0;i<8;i++){
      const u=mod(game.now*(.65+i*.041)+i*.432,1);
      q.position.set(-1.19+.403*Math.sin(i)*u,-.64-u*u*1.45,.522);
      q.rotation.z=i*12-u*8;q.scale.setScalar(.051*load*(1.33-u));
      q.updateMatrix();this.bits.setMatrixAt(i,q.matrix);
    }
    this.bits.instanceMatrix.needsUpdate=true;
  }
}
