import {G} from './game.js';
import {joint} from '../joint.js';
import {Channel} from '../inspection.js';
import {S as A} from './audio.js';

export function repair(pos,label,ops,opts={}){
  const follow=typeof pos==='function'?pos:null;
  const f=joint(G,G.works,follow?follow():pos,label,ops,{load:1,id:'joint',follow,...opts});
  return G.add(f);
}

export function inspect(pos,opts={}){
  const E=G.inspection;
  const f=new Channel(E,pos,opts,A);
  f.id=opts.id||'check';f.load=opts.load??1;f.panelCheck=true;
  return E.channel=G.add(f);
}

