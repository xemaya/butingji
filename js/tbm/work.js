import {G} from './game.js';
import {S as A} from './audio.js';
import {joint} from '../joint.js';
import {Channel} from '../inspection.js';

// 需要停稳的工位在按下前、操作中都检查。触点中断只松开工具，已经焊过的部分留下。
export function repair(p,label,ops,opts={}){
  const follow=typeof p==='function'?p:null;
  const f=joint(G,G.works,follow?follow():p,label,ops,
    {load:.59,bias:0,id:'repair',follow,...opts});
  if(opts.park){
    Object.defineProperty(f,'barred',{get(){return G.sim.halted&&G.sim.gear<.18?'':'先停推';}});
    for(const key of ['down','move','hold','stroke']){
      const base=f[key].bind(f);
      f[key]=(...a)=>{
        if(!f.barred)return base(...a);
        if(!(f.no2>G.now)){
          f.no2=G.now+.98;
          G.note(G.sim.halted?'等刀盘停稳':'先停推',f.hole(),1);
          A.slip();G.law?.balked(f);
        }
        return false;
      };
    }
  }
  return G.add(f);
}
export function inspect(pos,opts={}){
  const f=new Channel(G.inspection,typeof pos==='function'?pos():pos,opts,A);
  f.id=opts.id||'check';f.load=opts.load??.42;f.panelCheck=true;
  return G.inspection.channel=G.add(f);
}

