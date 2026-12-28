// 诊所门前接药的人。帽子沾着雪，双手扶住竹篮，低头检查药箱后才把回执递过来。
import {THREE as T,grp,sm} from './kit.js';
import {Kit,block,sides} from './engine-panel.js';

const orb=(a,b,c)=>new T.SphereGeometry(1,22,15).scale(a,b,c);
const coat=0x376978,snow=0xece2c9,red=0xc63622,hair=0x271f1e,skin=0xe49b66,mitten=0x643e2a;
function cross(k,x,y,z,a){
  k.put(red,block(a*.34,a,1,.6),x,y,z);
  k.put(red,block(a,a*.34,1,.6),x,y,z+.1);
}
export function medic(m){
  const root=grp(),uniform=new Kit(m),face=new Kit(m),eyes=new Kit(m),hands=[];
  uniform.put(coat,block(87,135,60,21),0,-34,0);
  uniform.put(0x214357,block(76,115,52,15),0,-135,0);
  uniform.put(0x7cb4ad,block(3,98,5),0,-32,29);
  uniform.put(0xe6ead3,block(24,25,6,3),20,-13,28);
  cross(uniform,20,-13,32,18);
  for(const s of sides){
    uniform.line(0x255060,[[s*20,27,1],[s*44,7,5],[s*44,-10,9]],11);
    uniform.put(snow,block(5,95,7),s*37,-28,18);
    const fore=new Kit(m);
    fore.line(coat,[[0,0,0],[s*11,-17,19],[s*19,-34,42],[s*20,-34,81]],15);
    fore.put(snow,orb(14,13,9),s*20,-34,81);
    fore.put(mitten,orb(13,13,19),s*20,-32,92);
    fore.put(mitten,orb(7,7,11),s*14,-24,89);
    const arm=fore.done();root.add(arm);arm.position.set(37*s,2,5);hands.push(arm);
  }
  uniform.put(0xbd4728,orb(42,14,34),0,18,4);
  uniform.put(0x963118,orb(43,10,34),0,11,3);
  uniform.put(0xecd3a7,block(21,2,7),-14,14,33,'paint',0,0,-.2);
  face.put(hair,orb(35,38,33),0,3,-6);
  face.put(hair,orb(20,16,15),0,-7,-38);
  face.put(skin,orb(31,32,30),0,0,1);
  for(const s of sides){
    face.put(skin,orb(7,10,5),s*31,-4,3);
    face.put(hair,orb(8,19,10),s*27,6,11);
    face.put(0x42251d,block(15,3.2,4,1.4),s*12,7,28,'paint',0,s*.28,-s*.15);
    eyes.put(hair,orb(4,5.6,3),12*s,0,29.3);
    eyes.put(0xffefdf,orb(1.3,1.4,.8),12*s-.9,2,32,'bulb');
    face.line(0xd5ded6,[[s*17,-10,26],[s*27,-6,18],[s*31,1,7]],1.1);
    face.put(0xad4f39,orb(4,2,2),s*19,-7,23);
  }
  face.put(0xd2e7e2,block(43,21,15,6),0,-18,23);
  for(const y of [-15,-21])face.put(0x96bcb7,block(33,1,1),0,y,30.6);
  face.put(snow,orb(36,22,36),0,24,-3);
  face.put(0xdee0cf,block(74,16,67,8),0,20,0);
  cross(face,0,20,34,12);
  for(let i=0;i<19;i++)face.put(0xc6dbea,orb(1.9,1.5,2),Math.sin(i*12)*24,38+Math.cos(i*1.25)*4,7+14*Math.sin(i*3.15));
  const head=face.done(),pupils=eyes.done();
  head.position.set(0,54,7);pupils.position.y=-1;
  head.add(pupils);root.add(uniform.done(),head);
  return {root,pose(t,load,receipt){
    const nod=sm(.1,.44,load)-sm(.64,1,load),wave=sm(0,.65,receipt);
    head.rotation.set(.09+.24*nod-.12*wave,-.11+.10*load,.028*Math.sin(t*2.3));
    pupils.scale.y=.1+.9*sm(.0,.18,Math.abs(Math.cos(t*1.1)));
    hands[0].rotation.x=-.12+.30*nod-.48*wave;
    hands[1].rotation.x=-.12+.24*nod;
    root.rotation.y=-.07;
  }};
}
