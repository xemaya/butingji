import {tag} from './dial.js';

// 一张图同时保留图纸和钻到的东西。只有探针取样完成或刀盘真正触土，才在下排落笔。
export function logStrip(g,law){
  const zones=law.zones,z=law.ask||law.z||zones.find(z=>!z.done)||zones.at(-1);
  const i=zones.indexOf(z),first=Math.max(0,Math.min(zones.length-3,i-1));
  tag(g,'图',12,17,14,'#ffedc9');
  tag(g,'测',12,43,14,'#b8dfeb');
  for(let k=0;k<3;k++){
    const cell=zones[first+k],x=22+k*31,mark=x+15;
    const active=cell===z;
    g.fillStyle=cell.paper==='实'?'#bd9967':'#f4ecd4';g.fillRect(x,5,29,22);
    if(cell.doubled){
      tag(g,cell.paper,mark-2,14,15,'#974118','#fff0');
      g.strokeStyle='#af4421';g.lineWidth=1.7;g.beginPath();
      for(const dy of [0,2.4]){g.moveTo(x+1,24+dy);g.lineTo(x+27,21+dy);}
      g.stroke();
    }
    tag(g,cell.paper,mark,16,15,'#1f1b12','#fff0');
    g.fillStyle=cell.real==='实'?'#634535':cell.real?'#090e11':'#25393f';g.fillRect(x,30,29,23);
    if(cell.real==='空'){
      const h=cell.done?23:active&&law.fault?23*law.fault.fill:0;
      g.fillStyle='#869995';g.fillRect(x,53-h,29,h);
    }
    tag(g,cell.real||'？',mark,42,15,cell.real?(cell.real===cell.paper?'#b5f7de':'#ff9262'):'#b1c5ce');
    if(active){g.strokeStyle='#ffc735';g.lineWidth=2;g.strokeRect(x-.5,4,30,51);}
  }
}

export function survey(zones){
  const c=document.createElement('canvas'),g=c.getContext('2d');c.width=800;c.height=420;
  g.fillStyle='#e3d8b4';g.fillRect(0,0,800,420);g.font='900 31px "PingFang SC",sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#4c5550';g.fillRect(643,26,132,122);
  for(let i=0;i<3;i++){
    for(let j=0;j<2;j++){g.fillStyle=i===0&&j===0?'#ffce62':'#7b827a';g.fillRect(652+i*40,36+j*31,31,22);}
  }
  g.fillStyle='#e3d8b4';g.fillText('旧楼',709,121);g.fillStyle='#6b5a3c';g.fillRect(27,148,748,10);
  g.fillStyle='#4a4231';g.textAlign='left';g.fillText('渡鸦的地层图',30,65);g.textAlign='center';
  g.fillText('图',56,215);g.fillText('实测',56,326);
  const w=83;
  for(const [i,z] of zones.entries()){
    const x=101+i*w;
    g.fillStyle=z.paper==='空'?'#f6f0dc':'#a98f63';g.fillRect(x,182,w-3,68);
    g.fillStyle='#2c2416';g.fillText(z.paper,x+w/2,217);
    g.fillStyle=z.real==='空'?'#15191a':'#6d4634';g.fillRect(x,286,w-3,76);
    g.fillStyle=z.real==='空'?'#ff8f73':'#ffdcae';g.fillText(z.real,x+w/2,326);
    if(z.real!==z.paper){g.strokeStyle='#be351e';g.lineWidth=6;g.beginPath();g.moveTo(x+6,245);g.lineTo(x+w-6,188);g.stroke();}
    if(z.last){g.strokeStyle='#cf3319';g.lineWidth=6;g.strokeRect(x,159,w-1,219);}
  }
  return c.toDataURL('image/jpeg',.88);
}
