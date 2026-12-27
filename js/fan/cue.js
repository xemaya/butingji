// 规则的字和小图。画在公用界面已经画完之后，不改 ui.js，也不多占屏幕：
// 右上小图的上半格换成这一场的仪表，温度条上补一段该待的范围，没有故障牌时写清在等什么。
import { TAU, clamp } from '../kit.js';
import { RED } from './sim.js';
export const pal={bone:'#e9f3ef',dim:'#4e7c91',cold:'#8fdcff',warm:'#ffcd77',hot:'#ff6549',good:'#9cf4dc'};
export const ink={
  // 上半格清空，留给规则自己画
  wipe(g){g.fillStyle='#0a1d2a';g.beginPath();g.roundRect(1,1,116,39,6);g.fill();},
  said:[],
  text(g,t,x,y,c=pal.bone,s=11,a='left'){ink.said.push(t);g.fillStyle=c;g.font=`bold ${s}px sans-serif`;g.textAlign=a;g.fillText(t,x,y);g.textAlign='left';},
  bar(g,x,y,w,v,c,h=7){
    g.lineCap='round';g.lineWidth=h;g.strokeStyle='#324856';g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);g.stroke();
    if(v>.01){g.strokeStyle=c;g.beginPath();g.moveTo(x,y);g.lineTo(x+w*clamp(v),y);g.stroke();}
  },
  tick(g,x,y,h,c){g.lineCap='butt';g.lineWidth=2.4;g.strokeStyle=c;g.beginPath();g.moveTo(x,y-h);g.lineTo(x,y+h);g.stroke();},
  // 温度条从 36 到 108，和 ui.js 里那条对齐
  band(g,a,b,c){g.lineCap='butt';g.lineWidth=3;g.strokeStyle=c;g.beginPath();g.moveTo(36+72*a,43.5);g.lineTo(36+72*b,43.5);g.stroke();},
  bird(g,x,y,k,c){g.fillStyle=c;g.beginPath();for(const [a,b] of [[-8,0],[1,-3],[5,-8],[7,-8],[4,0],[7,8],[5,8],[1,3]])g.lineTo(x+a*k,y+b*k);g.closePath();g.fill();},
  plane(g,x,y,a,c){
    g.save();g.translate(x,y);g.rotate(a);g.fillStyle=c;g.beginPath();
    for(const [p,q] of [[11,0],[5,-2],[1,-2],[-4,-9],[-6,-9],[-3,-2],[-8,-1],[-10,-4],[-12,-4],[-11,0],[-12,4],[-10,4],[-8,1],[-3,2],[-6,9],[-4,9],[1,2],[5,2]])g.lineTo(p,q);
    g.closePath();g.fill();g.restore();
  },
  disc(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();},
};
export const cue={
  told:'',E:null,
  reset(){
    this.told=null;ink.said.length=0;
    const E=this.E;if(E){delete E.cards.dataset.guide;if(E.condition)E.condition.textContent='';}
  },
  frame(G){
    const h=G.hud,r=G.rule;
    if(!r||G.over||!h.on)return;
    const E=this.E=h.e;
    if(r.lure==='wind'||r.lure==='latch')h.face(r.lure==='wind'?'panic':'alert');
    ink.said.length=0;r.mini(h.mg,ink);r.words=ink.said;
    // 画在主画面上的圈和读秒，和手势图同一层
    if(!h.les&&!h.calling)r.over?.(h.pen,G);
    // 公用界面过了红线就把「减速」亮红。引无人机、冲刺时热是对的，不该减速就别亮。
    if(G.sim.heat>=RED&&!h.held&&!h.one)E.pal.classList.toggle('hot',!!r.want);
    // 没有故障牌的空当：严苛也写，它说的是在等什么，不是教学。
    const t=!G.faults.some(f=>!f.done)&&!h.les&&!h.calling&&!h.grip.t?r.guide:'';
    if(t!==this.told){this.told=t;if(t)E.cards.dataset.guide=t;else delete E.cards.dataset.guide;}
  },
};
