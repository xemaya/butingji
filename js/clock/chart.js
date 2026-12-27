// 航图用世界航程取样。船在图上的横坐标完全由玩家控制，回摆、横浪不会偷偷改变舵向。
import { WARN } from './sim.js';
import { flashAt } from './passage.js';
import { V } from '../kit.js';
import { L } from './layout.js';

export const WIDTH = 132, HEIGHT = 104;
const mid = WIDTH / 2, at = 69, k = 30, speed = 10.8;
const zig = (z, s) => Math.sin(z * 2.32 + 1.9 * s) * 2.5 + Math.sin(z * 5.91) * 1.6;
const dot = (g, x, y, r, c) => {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fillStyle = c;
  g.fill();
};
function vessel(g, s, x) {
  g.save();
  g.translate(x, at);
  g.rotate(s.dir * 0.34);
  // 双股白浪、轮机尾流。水花飞出后逐渐变暗。
  for (let i = 0; i < 16; i++) {
    const t = (i / 16 + s.travel * 0.95) % 1;
    const a = (i % 2 ? 1 : -1) * (4 + t * 10 + 1.8 * Math.sin(i));
    dot(g, a, 7 + 31 * t, 1 + t * 1.45, 'rgba(171,255,250,' + (1 - t) * 0.9 + ')');
  }
  g.beginPath();
  g.moveTo(0, -15);
  g.quadraticCurveTo(9, -7, 6.5, 10);
  g.quadraticCurveTo(0, 13, -6.5, 10);
  g.quadraticCurveTo(-9, -7, 0, -15);
  g.closePath();
  g.fillStyle = '#fff4ce';
  g.strokeStyle = '#061e28';
  g.lineWidth = 2;
  g.stroke();
  g.fill();
  g.fillStyle = '#ba5730';
  g.fillRect(-5, 4, 10, 5);
  g.fillStyle = '#123942';
  g.fillRect(-5, -5, 10, 4);
  g.fillRect(-3.5, -1, 7, 4);
  g.fillStyle = '#7dfafa';
  g.fillRect(-3, -4, 6, 1.6);
  dot(g, 0, -9, 1.7, '#ffb43f');
  g.restore();
}
export function chart(g, s) {
  const w = WIDTH, h = HEIGHT, x = mid + k * s.x, reach = s.radius * k;
  const z = y => s.travel + (at - y) / speed;
  const route = y => mid + k * s.channel(z(y));
  const hot = s.err >= WARN;
  const pulse = Math.sin(7 * s.travel);
  g.save();
  g.beginPath();
  g.roundRect(0, 0, w, h, 8);
  g.clip();
  const sea = g.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#195d6a');
  sea.addColorStop(0.6, '#064756');
  sea.addColorStop(1, '#052e3c');
  g.fillStyle = sea;
  g.fillRect(0, 0, w, h);
  // 海面格线、白沫向下移，横向短线标明船首前进方向。
  g.fillStyle = '#a0ece61e';
  for (let i = mid % 20; i < w; i += 20) g.fillRect(i, 0, 0.8, h);
  for (let y = (s.travel * speed + at) % 20; y < h; y += 20) g.fillRect(0, y, w, 0.8);
  g.fillStyle = '#95fff651';
  for (let i = 0; i < 31; i++) {
    const y = (s.travel * 23 + i * 37.1) % h;
    g.fillRect((i * 23.7) % w, y, 1, 2 + i % 4);
  }
  if (!s.clear) {
    for (const sign of [-1, 1]) {
      const edge = sign < 0 ? 0 : w;
      const danger = hot && Math.sign(s.delta) === sign;
      // 两重礁床、浪白和发光的界标，近侧危险时只把这一侧染红。
      for (const bank of [0, 1]) {
        g.beginPath();
        g.moveTo(edge, -6);
        for (let y = -6; y < h + 7; y += 3) {
          const v = z(y), r = reach + (bank ? 7 : 0);
          g.lineTo(route(y) + sign * (r + zig(v + bank, sign)), y);
        }
        g.lineTo(edge, h + 6);
        g.closePath();
        g.fillStyle = bank ? danger ? '#732620' : '#223335' : danger ? '#c44a34' : '#397379';
        g.fill();
        g.strokeStyle = bank ? danger ? '#ed7956' : '#647571' : danger ? '#ffc080' : '#a3e4d0';
        g.lineWidth = bank ? 1 : 1.45;
        g.stroke();
      }
      for (let i = Math.floor(z(h)) - 1; i <= z(-8); i++) {
        const y = at - (i - s.travel) * speed;
        const off = reach + 15 + Math.sin(i * 72) * 8;
        const rx = route(y) + sign * off;
        dot(g, rx, y, 4.5 + Math.cos(i * 2), danger ? '#b75138' : '#455859');
        dot(g, rx + 0.5, y + 1, 3.7, danger ? '#73312b' : '#192c30');
        if (i % 3 === 0) {
          const bx = route(y) + sign * (reach - 2);
          dot(g, bx, y, 3.3, '#112b30');
          dot(g, bx, y, 2.1, sign < 0 ? '#ff8664' : '#5dffb3');
          dot(g, bx, y - 1, 1, '#fff2bb');
        }
      }
    }
  }
  g.fillStyle = '#dafff0';
  for (let y = (at + s.travel * speed) % 9 - 9; y < h; y += 9) {
    g.beginPath();
    g.moveTo(route(y), y);
    g.lineTo(route(y + 5), y + 5);
    g.strokeStyle = '#d3fff1d9';
    g.lineWidth = 2;
    g.stroke();
  }
  // 正中向上的双箭头和航道同步，不用掉头表示偏航。
  const head = route(14);
  g.beginPath();
  for (const y of [9, 15]) {
    g.moveTo(head - 4, y + 4);
    g.lineTo(head, y);
    g.lineTo(head + 4, y + 4);
  }
  g.strokeStyle = '#ddfff1';
  g.stroke();
  if (!s.clear && !s.lesson) signals(g, s, route(at));
  vessel(g, s, x);
  if (s.guide) {
    g.save();
    g.translate(x + s.guide * (14 + pulse * 1.6), at);
    g.scale(s.guide, 1);
    g.beginPath();
    g.moveTo(-2, -7);
    g.lineTo(5, 0);
    g.lineTo(-2, 7);
    g.lineTo(-2, 3);
    g.lineTo(-6, 3);
    g.lineTo(-6, -3);
    g.lineTo(-2, -3);
    g.closePath();
    g.strokeStyle = '#1c2224';
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = hot ? '#ff9063' : '#ffe67a';
    g.fill();
    g.restore();
  }
  g.restore();
}

// 特殊规则只占航图顶沿，不动方向键。标门与船使用同一投影。
function signals(g, s, center) {
  const nav=s.nav;
  if (!nav.light && !nav.flood && !nav.gate && nav.id!==2) return;
  const label=(word,x,y,col='#fff4ce')=>{
    g.fillStyle=col;
    g.font='800 13px "PingFang SC","Noto Sans SC",sans-serif';
    g.textBaseline='middle';
    g.textAlign='center';
    g.fillText(word,x,y);
  };
  g.save();
  g.fillStyle='#07191cf0';
  g.fillRect(0,0,WIDTH,23);
  if(nav.gate) {
    const q=nav.gate,f=nav.fleet,r=q.width*k;
    const col=q.open?'#7affa7':'#ffac51';
    const text=q.open ? f?'跟航':q.kind==='line'?'拖挂钩':'取铅封' : '对准标门';
    label(text,f?32:66,11,col);
    if(f){
      for(let i=0;i<3;i++){
        const x=76+19*i;
        g.fillStyle=i<f.ships?'#7affa7':i===f.ships?'#fff4cd':'#566e74';
        g.beginPath();g.moveTo(x,3);g.lineTo(x-5,8);g.lineTo(x-4,16);g.lineTo(x+4,16);g.lineTo(x+5,8);g.closePath();g.fill();
        if(i===f.ships){g.fillStyle='#65ffc5';g.fillRect(x-7,18,14*f.safe/f.seconds,3);}
      }
    }
    if (f) {
      // 已通过的船继续沿航道北行。当前跟船与引航船保持间距，越过标门才计数。
      for(let i=0;i<=f.ships;i++){
        const p=i<f.ships?1:(f.safe/f.seconds);
        const y=i<f.ships?30+(f.ships-1-i)*11:98-9*p;
        const x=mid+k*s.channel(s.travel+(at-y)/speed);
        g.beginPath();
        g.moveTo(x,y-6);g.lineTo(x+4,y-2);g.lineTo(x+4,y+5);
        g.lineTo(x-4,y+5);g.lineTo(x-4,y-2);g.closePath();
        g.fillStyle=i<f.ships?'#a7ffd6':'#ffc565';g.fill();
        g.strokeStyle='#08202a';g.lineWidth=1.5;g.stroke();
        g.fillStyle='#235056';g.fillRect(x-2,y-1,4,3.5);
      }
    }
    g.fillStyle=q.open?'#83ff9a45':'#ffb85f35';
    g.fillRect(center-r,at-24,r*2,46);
    for(const sign of [-1,1]){
      const x=center+sign*(r+5),y=at-8;
      g.strokeStyle=col;g.lineWidth=1.7;
      g.beginPath();g.moveTo(x,y-17);g.lineTo(x,y+19);g.stroke();
      dot(g,x,y,6,'#09212b');dot(g,x,y,4,col);dot(g,x-1,y-1,1.5,'white');
    }
  } else if(nav.light) {
    const {slot,late}=flashAt(s.turn),lit=Math.abs(late)/s.pace<=s.tapWindow;
    // 塔灯两闪，第三格留空。光束只在可敲的真实灯拍上扫出。
    if(lit){
      g.fillStyle='#ffffbd60';g.beginPath();
      g.moveTo(15,9);g.lineTo(128,30);g.lineTo(118,55);g.fill();
    }
    g.fillStyle='#ffe8b9';g.fillRect(11,8,8,11);
    g.fillStyle='#ba4628';g.fillRect(11,12,8,4);
    dot(g,15,7,lit?6:3,lit?'#fff7a8':'#c89034');
    for(let i=0;i<3;i++){
      const x=41+33*i;
      if(i===slot){
        g.fillStyle=i===2?'#973126':lit?'#fff293':'#86612c';
        g.beginPath();g.roundRect(x-13,2,26,19,4);g.fill();
      }
      label(i===2?'停':'闪',x,11,i===slot&&lit?'#372710':'#fff3d3');
    }
  } else {
    const wet=nav.flood;
    if(wet){
      label(wet.spilled?'结盐':'水位',22,11,wet.spilled?'#ff8b5c':'#fff3cb');
      g.fillStyle='#315562';g.fillRect(42,8,80,8);
      g.fillStyle=wet.level>=.72?'#ff7747':'#56dbff';
      g.fillRect(42,8,80*wet.level,8);
      g.fillStyle='#ff6945';g.fillRect(120,5,3,14);
    }else label(nav.tide(s.travel)>0?'涨潮 →':'← 退潮',66,11);
    // 唯一逆着潮水移动的红色假标。
    const by=34+2.1*Math.cos(s.travel*2.6);
    const bx=mid+28*Math.cos(s.travel*.49);
    g.fillStyle='#ff6146';g.strokeStyle='#ffeb9c';g.lineWidth=1;
    g.beginPath();g.moveTo(bx,by-6);g.lineTo(bx-5,by+4);g.lineTo(bx+5,by+4);g.closePath();g.fill();g.stroke();
  }
  g.restore();
}

// 全景中水从发条盒漫向右轴。进度和溢出判定共用水位，不额外覆盖工具或故障牌。
export function waterPath(g,G) {
  const water=G.sim.nav.flood;
  const a=G.scr(V(...L.Dust)),b=G.scr(V(...L.Block));
  const y=Math.min(a.y,b.y),rise=Math.min(54,y-68);
  if(rise<15)return;
  const x0=a.x+24,x1=b.x-24;
  g.save();
  g.lineWidth=2.4;
  g.strokeStyle='#11212ac9';
  g.beginPath();
  for(let i=0;i<=42;i++){
    const p=i/42;
    g.lineTo(x0+(x1-x0)*p,y-10-rise*4*p*(1-p));
  }
  g.stroke();
  for(let i=0;i<=24;i++){
    const p=i/24;
    dot(g,x0+(x1-x0)*p,y-10-rise*4*p*(1-p),
      p<=water.level ? 2.2+.6*Math.cos(i*.8-G.now*9) : 1.25,
      p>water.level?'#b7e5e880':water.spilled?'#ffa160':'#60dfef');
  }
  dot(g,x1,y-10,5.1,'#14222c');
  dot(g,x1,y-10,3.3,'#ff735b');
  g.restore();
}
