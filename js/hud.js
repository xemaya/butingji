import {drawSeam} from './workpiece.js';
// 操作界面，所有机器共用：左上的数字、故障牌、小图、四到六件工具、看穿、助手、提示、暂停和结算，外加“点工具、点坏处、咬住”的规则。
// 这个文件不认识任何机器。机器每帧交一份数据，要问机器的事走回调。
//
// 最小用法（页面里放好 <div id="app"><canvas id="gl"></canvas></div>，再引 css/hud.css）：
//
//   const grip = new Grip({ … });                                    // js/grip.js，咬住以后的手势
//   const hud = new Hud({ app, cv: gl, grip, tools: [{ name: '扳手', icon: 图片地址 }, …四到六件，工具栏自己居中，数字键跟着件数走], unit: '米', mini: [118, 76], host: {
//     live: () => 正在修，没有暂停也没有结束,
//     ready: () => 镜头停稳了，可以点零件,
//     find: (x, y) => 点到的坏处或 null,                              // 半径至少 hud.REACH 像素，取最近的；咬着的那处也要能找到
//     need: t => 这处现在要用第几件工具（从 0 数；别的也能用就给数组，该用的放第一个）,
//     bite: t => { 推近镜头; grip.take(t, 手势) },                    // 工具对了
//     near: t => 镜头已经推近到这处,  close: t => { 只推近，不咬 },         // 给了这两个：看全机时点坏处，工具不对也先放大；推近以后工具不对才弹开。推近时把这处标成 top，工具栏才会闪它要的那件
//     wrong: (t, k) => { 工具 k 弹开一下 },                           // 工具不对
//     loose: stay => { grip.free(); if (!stay) 镜头退回一步 },         // 松开。stay 为真：只是换工具，镜头别动
//     home: () => 镜头回全景,
//     see: t => 镜头移到这处（点了故障牌）,                            // 只移镜头，不咬
//     dial: (x, y) => 点了小图，坐标和画小图时一样,
//     repick: k => 手里已经是这件，又点了一下它（可以不写。拿着探针再点，镜头重新靠近要找的那一片）
//     again: () => 重开一场, quit: () => 退出, hold: on => 暂停或继续,
//   } });
//   开场   hud.start(hard)
//   每步   hud.step(dt)                    里面会调 grip.step(dt)，机器不用再调
//   每帧   hud.frame(dt, { main: 1176, rate: -1.8, bar: .78, cards: [{ text: '气舱进水', w: 轻重, t }], spots: [{ t, x, y, r, top }], mini: g => 画小图 })
//   收场   hud.win({ rank: 'A', score: 27302, best: true }) 或 hud.fail('气舱淹了')，画面先停好再调
//
// 可以不给的回调：
//   at(x, y)       点了空白处，先问机器：靠近了某个舱、某个气缸就返回真，否则回全景
//   orbit(dx, dy)  拖空白处        picked(k)  拿起一件工具        key(code)  别的键盘按键
//   sight()        点了看穿        act()      点了右下角的临时按钮
//   next()         下一台，不给就没有这个按钮                    sound(静音), voice(秒, 情绪), sel()  声音
//
// frame 的数据，没有的不用给：
//   main rate bar low      左上：数字、每秒变化、进度条 0–1、是不是快不行了
//   gas: { name, v }       油压、氧气。低了才给，不给就不显示
//   cards                  故障牌 { text: 在哪、怎么了, w: 轻重, t }。同样的字合成一张；最重的排前面、红底；最多三张，多的写 +2
//   spots                  画面里的坏处 { t, x, y, r }，画亮圈；top 是最该先修的那处，工具栏里跟着闪它要的工具。严苛时不画
//   tip: { key, text, way } 咬住以后的手势提示。key 是活的种类，前两次给，之后停手三秒才给。way 给示范的手指：画圈 1 或 -1，拖是角度
//   sight                  看穿攒到几成，满 1 才出现按钮           act: { text, open, keep }  临时按钮，例如 { text: '封舱' }。咬住时默认收起；写 keep 就留着，手机上挪到另一只手那边
//   draw: pen => { }       机器自己的手势图，用 hud.pen 里现成的画法，两关看起来才一样
//   look                   真：有一处看不出坏在哪，“看穿”按钮才亮。点了走 host.sight()
//   part: { icon, name, t, held }  小机器人在右上角递过来的新零件，不用时给 null。t 是哪处要用：没拿零件就点那处，只放大，提醒去拿，不算失手。拿钳子点它走 host.take()，之后 held 给真；夹着时换了别的工具走 host.give()，零件回到机器人手里。new Hud 里写 parts: 钳子是第几件
//   drop                   真：关键数字正在掉，变红
//   shots: { k, n, of, v } 续命针还剩几支，画在第 k 件工具那个格子的左上角：n 还剩几支，of 一共几支（不写是 2），v 正在流的那支还剩几成。用 js/chain.js 的 shots.pips() 就行，不给就不画
//   seeing ask             正在看穿，和这时候问的一句话。host.looking() 为真时，点画面走 host.probe(x, y)
//   notes                  （旧）看穿时的说明牌 [{ x, y, tool, text, sub, top }]，自动排开，不压界面
//
// 现场的人（新机器都用这个，不用上面那种临时按钮）：new Hud({ partner: { face: 图 或 { calm, alert, panic, joy }, name: '小野', text: '松油' } })
//   frame 里 act: { v: 他管的那个数 0–1, line: 红线, on: 正在做, stuck: 按不动时他说的话 }，host.act(on) 按下真、松手假
//   点一下换一档，不用一直按：partner 里写 flip: ['加速', '减速']，默认是前一个，键上写的是点了会变成什么。on 为真是后一个，host.act(on) 照旧
//   hud.lesson({ text: '按住小野，水温就降', done: () => 退到了, after: '松手' })   第一次教。hud.frozen 为真时，机器把时间停住
//   hud.call([{ who: 'partner' 或 'mate', text, mood, img: 配图, on: 说到这句时做什么 }], 说完以后)                 来电和收尾，点一下下一句，能跳过。hud.calling 为真时先别开始坏东西
//     打电话来的是别人：那一句自己带 { name: '林姐', face: 图 或 { calm, alert, panic, joy }, text, mood }，不用写 who。host.voice 的第三个参数这时是 'guest'
//   hud.once('关火', () => 点了以后)   左下角的键临时换成一个词，只能点一次，点完换回两档。换的时候先退回第一档；换好头 0.35 秒点了不算，免得正要换档的手误点。hud.once() 不点也收回来，hud.one 为真就是还没点
//   hud.say(字, 情绪, 'partner')  从头像上面冒出来    hud.win({ …, find: 图 })  结算页放上找到的东西    text: '第一章 完'  不写分数，换成这行字    next: false  没有下一台，不出那个按钮
//
// 摆镜头用 hud.box（尺寸变了 hud.box.id 会变）：
//   solid  界面占住的矩形 [{ l, r, t, b }]，机器和坏处别放到这些下面
//   open   看全机用的空处     bite  咬住以后零件放在这里，中心 x, y     W H  画面大小
// 其他：hud.tool 手里第几件（-1 是空手）  hud.spotOf(k) 工具栏里那件的位置，工具从这里飞出去  hud.say(一句话, 情绪)
//       hud.pop(点或函数, 质量 0–4, 连续几次)  零件旁边蹦一个“精准 ×5”    hud.note(点或函数, 字, 颜色 0–4)    hud.buzz(毫秒)
// 和主界面对接用最下面的 link()。
import { chapterPicker } from './chapter-picker.js';
import { episode, finishEpisode } from './episode.js';
import { sceneOf } from './stories.js';
import { relic } from './shift.js';
import { Debrief } from './debrief.js';
import { GUIDE, objective, currentMode, crewAdvice, doseHint, buttonOrder, keepFlash } from './guidance.js';
import { mountMate } from './mate.js';
import { Delivery, bindDelivery } from './delivery.js';
import { shell } from './shell.js';
import { WORD } from './words.js';

const TAU = Math.PI * 2, hyp = Math.hypot, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), BONE = '#fff4d2', INK = '#0c1413', RED = '#ff5a3a';
const COL = ['#ff7a5c', '#ffb08f', '#ece8d6', '#ffd77a', '#fff'];
// 结算那几行：精准几处、这一局最险到哪，和离上一级还差什么。qs 是每处的 [评分, 分量]，v 总分，wa 手艺占几成，cuts 是 S、A、B 的线，low 最险到哪，more 手艺全满也不够时该做什么
export const why = (qs, v, wa, cuts, low, more) => {
  const Q = [0, .35, .65, .88, 1], W = qs.reduce((a, q) => a + q[1], 0) || 1, i = cuts.findIndex(c => v >= c), up = i ? i < 0 ? 2 : i - 1 : -1, L = qs.filter(q => q[0] < 4).map(q => (1 - Q[q[0]]) * q[1] / W * wa).sort((a, b) => b - a); let g = 0, k = 0;
  if (up >= 0) while (k < L.length && g < cuts[up] - v) g += L[k++]; return `精准 ${qs.length - L.length} / ${qs.length}，${low}` + (up < 0 ? '' : g >= cuts[up] - v ? `\n多拿 ${k} 次精准，能升到 ${'SAB'[up]}` : `\n${more}`);
};
export const store = { get(k, d) { try { const s = localStorage.getItem('butingji.' + k), v = s == null ? d : JSON.parse(s), o = x => !!x && typeof x === 'object' && !Array.isArray(x); return o(d) ? o(v) ? v : d : typeof d === 'boolean' && typeof v !== 'boolean' ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.' + k, JSON.stringify(v)); } catch (e) { } } }; // mute 和 buzz 是全游戏共用的开关
export const scores = k => { const B = store.get(k, {}); for (const i in B) if (!B[i] || !Number.isFinite(B[i].score)) delete B[i]; return B; }; // 最高分，坏掉的那几条当没有
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, CONE = 'M4 9.5v5h3.5L12 18V6L7.5 9.5z', CASE = 'M8.500 5h7v14h-7z';
const ICON = { pause: svg('M8 5v14M16 5v14'), snd: [svg(CONE + 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11'), svg(CONE + 'M16 9.500l5 5M21 9.500l-5 5')], buz: [svg(CASE + 'M5 9v6M19 9v6M2 11v2M22 11v2'), svg(CASE + 'M4 4l16 16')] };
const make = (tag, cls, html = '', o = {}) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; if (tag === 'button') e.type = 'button'; for (const k in o) e.setAttribute(k, o[k]); return e; };
// 屏幕上按着一根手指时，第二根手指点按钮没有 click，所以自己认抬手
const press = (e,f) => {
  let id=null;
  e.addEventListener('pointerdown',v=>{id=v.pointerId;v.stopPropagation();});
  e.addEventListener('pointercancel',v=>{if(v.pointerId===id)id=null;});
  e.addEventListener('pointerup',v=>{
    if(v.pointerId!==id)return;
    id=null;
    const r=e.getBoundingClientRect();
    if(v.clientX>r.left-12 && v.clientX<r.right+12 && v.clientY>r.top-12 && v.clientY<r.bottom+12)f(v);
  });
  // pointerup 能直接切换页面。不要让浏览器再把同一触点合成到下一页的按钮上。
  e.addEventListener('touchend',v=>v.preventDefault(),{passive:false});
  e.addEventListener('click',v=>{if(!v.detail)f(v);});
};

// 一个机器页只持有自己这一章的进度；主界面只接收完整通关。
let picker=null, report=null, returnToPicker=false;
export class Hud {
  constructor(o) {
    this.o = o; this.host = o.host; this.grip = o.grip; this.app = o.app; this.cv = o.cv; this.REACH = 56; this.now = 0; this.tool = -1; this.hard = false; this.on = false; this.paused = false; this.seen = {}; this.ord = []; this.pops = []; this.last = {}; this.p = { x: 0, y: 0, mv: 0 }; this.id = null; this.rest = 0; this.idle = 0; this.touch = false; this.sayT = 0; this.left = false;
    const T = o.tools, r = this.root = make('div', 'hud'); this.ov = make('canvas', 'h-ov'); this.g = this.ov.getContext('2d'); this.pen = new Pen(this);
    r.innerHTML = `<div class="h-left"><div class="h-num"><b></b><span>${o.unit || ''}</span><em></em><i></i></div><div class="h-gas off"><span></span><i></i></div><div class="h-mate off"><p aria-live="polite"></p><div class="h-face"></div></div></div><div class="h-cards" role="group" aria-label="故障"></div><div class="h-tip off"><img alt=""><b></b></div><canvas class="h-mini"></canvas><button class="h-pz" type="button" aria-label="暂停">${ICON.pause}</button>
<div class="h-rail" role="group" aria-label="工具">${T.map((t, i) => `<button type="button" class="h-tool" data-k="${i}" aria-label="${t.name}" aria-pressed="false"><span class="bay"><img class="dent" src="${t.icon}" alt=""></span><img class="it" src="${t.icon}" alt=""><i class="tag" aria-hidden="true"></i><kbd>${i + 1}</kbd><b>${t.name}</b></button>`).join('')}</div><button class="h-act off" type="button"></button><button class="h-eye off" type="button">看穿</button><div class="h-courier" aria-hidden="true" hidden><canvas></canvas></div><button class="h-part off" type="button" disabled><span class="plate"><img alt="" draggable="false"></span><b></b></button><div class="h-ask off"></div><div class="h-veil off"></div><button class="h-pal" type="button"><span class="ring"><img alt=""><i></i></span><b></b></button><p class="h-say off" aria-live="polite"></p>`;
    const q = s => r.querySelector(s); this.e = { left: q('.h-left'), num: q('.h-num'), v: q('.h-num b'), unit: q('.h-num span'), d: q('.h-num em'), bar: q('.h-num i'), gas: q('.h-gas'), mate: q('.h-mate'), line: q('.h-mate p'), cards: q('.h-cards'), tip: q('.h-tip'), mini: q('.h-mini'), pz: q('.h-pz'), rail: q('.h-rail'), act: q('.h-act'), eye: q('.h-eye'), part: q('.h-part'), ask: q('.h-ask'), veil: q('.h-veil'), pal: q('.h-pal'), say: q('.h-say') };
    this.pz = make('section', 'h-page', `<div class="h-row"><button type="button" class="h-b">继续</button><button type="button" class="h-o">重来</button><button type="button" class="h-o">退出</button></div><div class="h-row"><button type="button" class="h-i snd" aria-label="声音"></button><button type="button" class="h-i buz" aria-label="震动"></button></div>`, { 'aria-label': '暂停' });
    this.end = make('section', 'h-page', `<div class="h-top"><div class="h-rank"></div><img class="h-find gone" alt=""></div><p></p><div class="h-row"><button type="button" class="h-b h-next">下一台</button><button type="button" class="h-o h-re">再来</button><button type="button" class="h-o">退出</button></div>`);
    this.box2 = make('section', 'h-call', `<img class="photo gone" alt=""><div class="who"><img alt=""><div class="h-face"></div></div><div class="words"><b></b><p aria-live="polite"></p></div><button type="button" class="h-skip">跳过</button>`, { 'aria-label': '来电' });
    r.style.setProperty('--mw', (o.mini?.[0]||0)+'px');
    r.style.setProperty('--mh', (o.mini?.[1]||0)+'px');
    this.app.append(this.ov, r, this.pz, this.end, this.box2); this.tools = [...r.querySelectorAll('.h-tool')]; this.img = T.map(t => { const m = new Image(); m.src = t.icon; return m; }); this.mg = this.e.mini.getContext('2d'); this.mate = mountMate(q('.h-face')); this.P = o.partner || null; this.root.dataset.machine=location.pathname.split('/').pop().split('.')[0]; this.root.classList.toggle('pal', !!this.P); this.e.pal.classList.toggle('flip', !!(this.P && this.P.flip)); this.e.pal.classList.toggle('off', !this.P); if (this.P) this.setPal(); this.setCall();

    this.tools.forEach((b, i) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.pick(i); }); b.addEventListener('click', e => { if (!e.detail) this.pick(i); }); });
    const H = this.host, go = (s, f, n = this.pz) => press(n.querySelectorAll('button')[s], f), out = f => () => { this.shut(); f && f(); };
    go(0, () => this.pause(false)); go(1, out(() => H.again())); go(2, out(() => H.quit())); go(3, () => this.sound()); go(4, () => this.shake()); go(0, out(() => H.next && H.next()), this.end); go(1, out(() => H.again()), this.end); go(2, out(() => H.quit()), this.end);
    if(picker) {
      const choose = make('button','h-o h-choose','选场');
      choose.type='button';
      this.end.querySelector('.h-row button:last-child').before(choose);
      press(choose, out(()=>{returnToPicker=true;H.quit();}));
    }
    // 注油是可选动作。返回和换工具都只收起气压枪，绝不替玩家用掉一针。
    const withdraw=this.e.withdraw=make('button','h-withdraw','收回应急针',{'aria-label':'收回应急针，返回全景'});
    withdraw.hidden=true;this.root.append(withdraw);
    press(withdraw,()=>{if(this.grip.t?.aid&&!this.grip.t.done)this.back();});
    press(this.e.pz, () => this.pause(true)); bindDelivery(this); press(this.e.act, () => this.live() && H.act && H.act()); press(this.e.cards, v => { const b = v.target.closest('button'); if (b && b.t && this.live()) {
      const rect=b.getBoundingClientRect();
      if(v.clientY>rect.bottom && !this.grip.t && H.ready()){
        const spot=this.reading?.spots?.find(s=>s.t && !s.t.done && !s.t.dead &&
          hyp(s.x-v.clientX,s.y-v.clientY)<=(s.r||20));
        if(spot){this.hit(spot.t);return;}
      }
      H.see(b.t);
      if(!this.hard && b.t.blind && b.t.x && this.tool!==4){
        this.flash(4,'ask'); if(this.sayT<=0) this.say(this.reading?.probeHint || '外面看不到，试试探针。','alert');
      }
    } });
    this.e.mini.addEventListener('pointerdown', e => { e.stopPropagation(); const b = this.e.mini.getBoundingClientRect(), [w, h] = o.mini; if (this.live()) H.dial((e.clientX - b.left) / b.width * w, (e.clientY - b.top) / b.height * h); });
    this.mute = store.get('mute', false); this.buz = store.get('buzz', true); this.icons(); this.log = new Debrief(this,store);
    const guide=GUIDE[this.log.id];
    if(guide) {
      const E=this.e;
      E.num.classList.add('guided');
      E.title=make('strong','h-measure',guide.meter);E.num.prepend(E.title);
      E.course=make('div','h-course','<strong></strong><u></u><small></small>');
      E.num.append(E.course);
      E.condition=make('span','h-condition');E.pal.insertBefore(E.condition,E.pal.lastChild);
    }
    this.bind(); shell.watch(() => this.room()); new ResizeObserver(() => this.room()).observe(this.app); this.room();
  }
  live() { return this.on && !this.paused && this.host.live(); }
  // 牌子只移动镜头。aim 会松开上一处，保留修理进度，不替玩家把工具装到下一处。
  // 换件、注油或另一根手指还在操作时，保护当前的动作。
  canInspect(f) {
    if (!f || f.done || f.dead || !this.host.ready()) return false;
    const old = this.grip.t;
    if (!old) return true;
    if (old === f || this.grip.touch || this.les || this.calling || this.one) return false;
    if (old.aid || this.got) {
      if (this.sayT <= 0) this.say(old.aid ? '先收回应急针，也可以直接换工具。' : '装好零件，或换工具放回。');
      return false;
    }
    return true;
  }

  // ================= 点按规则 =================
  // 1 点工具只是拿起来。咬着东西时换工具：松开，镜头不动，等下一次点
  pick(k) {
    const H = this.host; if (!this.live() || H.looking && H.looking()) return; if (k === this.tool) { H.repick && H.repick(k); return; } if (this.grip.t) H.loose(!this.grip.t.aid); if (this.got && k !== this.o.parts) H.give(); this.tool = k; if (H.picked) H.picked(k); else this.buzz(8);
  }
  // 2 点坏处：工具对就咬住；不对，手里这件弹一下，该用的那件闪一下
  hit(t) {
    const n = [].concat(this.host.need(t)); if (this.pt && this.pt.t === t && !this.got && !this.grip.t) { if (this.host.close && !this.host.near(t)) this.host.close(t); this.idle = 0; this.nudge(); return; } if (n.includes(this.tool)) { this.log.hit(t,this.tool); this.host.bite(t); this.idle = 0; return; } if (this.host.close && !this.grip.t && !this.host.near(t)) { this.host.close(t); this.idle = 0; this.buzz(8); if (!this.hard) this.flash(n[0], 'ask'); return; } this.log.wrong(this.tool); if (!this.grip.t) this.host.wrong(t, this.tool); this.flash(this.tool, 'bad'); if (!this.hard) this.flash(n[0], 'ask'); this.buzz([14, 40, 14]);
  }
  down(x, y) {
    if (this.grip.t && Math.abs(x / this.W - .5) > .1) { const l = x < this.W / 2; if (l !== this.left) this.root.classList.toggle('left', this.left = l); } // 手按在左边：矮屏的提示让到右边，示范手势换到左边
    const p = this.p, on = this.grip.t; Object.assign(p, { x, y, mv: 0, done: false, free: false, seen: true }); this.rest = 0; if (!this.live()) { p.done = true; return; } if (this.host.looking && this.host.looking()) { p.done = true; this.host.probe(x, y); return; } this.grip.down(x, y, !on); if (on) return; // 3 已经咬住：手在哪动都算
    if (!this.host.ready()) { p.done = true; return; }
    // 总注油口的十字在最上层。点中十字就执行，旁边仍允许一拉清雾。
    const shot=this.shotTarget, atPort=shot && !shot.t.done && !this.grip.t && this.tool===5 && hyp(x-shot.x,y-shot.y)<=22;
    const a=this.arm;
    const assisted=a && !a.t.done && this.host.near?.(a.t) && hyp(x-a.x,y-a.y)<2*this.REACH;
    const t=atPort ? shot.t : this.host.find(x,y) || (assisted?a.t:null);
    if(!t){p.free=true;return;}
    const near=this.host.near?.(t);
    p.done=true; this.hit(t);
    if(!this.grip.t)return;
    // 全景只点位置。已经在面前的零件，第一敲也应生效。
    if(near && this.grip.mode==='tap')this.grip.down(x,y);
    else this.grip.wait=true;
  }
  move(x, y) {
    const p = this.p, dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; p.mv += hyp(dx, dy); if (!this.grip.touch) return; if (p.mv > 4) this.rest = 0; if (this.grip.t) this.idle = 0; this.grip.move(x, y); if (p.free && p.mv > 8 && !this.grip.t && this.live() && this.host.orbit) this.host.orbit(dx, dy);
  }
  up(skip) {
    const p = this.p, G = this.grip, soft = this.freePump && p.mv<18 && G.tt<.35, tap = G.up(skip);
    if (p.done || skip || (!soft && (!tap || p.mv > 10)) || !this.live()) return; if (!G.t) { if (p.free && !(this.host.at && this.host.at(p.x, p.y))) this.host.home(); return; } if (G.mode === 'tap') return; // 敲的时候点哪都是敲
    const t = this.host.find(p.x, p.y); if (t === G.t) return; if (t) this.hit(t); else this.host.loose(false); // 6 点空白处松开；没咬着时回全景
  }
  back() { if (!this.live()) return; if (this.grip.t) this.host.loose(false); else this.host.home(); }
  // 小机器人手里的新零件：拿钳子点
  grab() {
    if (!this.live() || !this.pt || this.got) return;
    if(this.tool!==this.o.parts){if(!this.hard)this.say('先选抓钳，再点右边的零件。','alert');return this.nudge();}
    const t=this.pt.t;
    this.buzz(14); this.idle=0; if(!this.pals)this.sayT=0;
    this.host.take();
    // 已点过目标、再点机器人递来的新件，才直接把它交到钳口。
    if(!t.done && this.host.near?.(t) && this.host.ready()){
      this.log.hit(t,this.tool); this.host.bite(t);
    }
  }
  nudge() { const b = this.e.part; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); this.buzz([14, 40, 14]); if (this.tool !== this.o.parts) this.flash(this.o.parts, 'ask'); }
  sight() { if (this.live() && !this.e.eye.classList.contains('off')) this.host.sight && this.host.sight(); }
  cancel() { this.cancelDelivery?.(); this.palStart=null; this.id = null; this.p.done = true; this.p.free = false; this.grip.up(true); }
  step(dt) { this.rest += dt; this.idle += dt; const G = this.grip; if (G.touch && G.mode === 'hold') this.idle = 0; G.step(dt); }

  bind() {
    const c = this.cv, at = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    // 两只手都搭在屏幕上时，动的那根算数；正按住喷、按住加油的不会被另一根抢走
    const take = e => { if (this.id != null) { if (this.rest < .3 || this.grip.t && this.grip.mode === 'hold') return false; this.up(true); } this.id = e.pointerId; try { e.target.setPointerCapture(e.pointerId); } catch (x) { } this.touch = e.pointerType === 'touch'; this.down(...at(e)); return true; };
    c.addEventListener('pointerdown', e => { if (!this.on) return; if (e.button === 2) { this.back(); return; } if (e.button > 0) return;
      e.preventDefault();
      // 专属副键可由另一指点按，保持原来按着的工具和触点编号。
      if(!this.paused && this.host.secondary?.(...at(e)))return;
      take(e); });
    addEventListener('pointermove', e => { if (this.id == null && e.pointerType === 'mouse') { const p = this.p; [p.x, p.y] = at(e); p.seen = true; return; } if (e.pointerId !== this.id) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const k of l.length ? l : [e]) this.move(...at(k)); });
    const up = e => { if (e.pointerId !== this.id) return; this.id = null; const y = this.eye; this.eye = false; const tap = this.p.mv < 10 && this.rest < .35 && e.type === 'pointerup'; this.up(y); if (y && tap) this.sight(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // 看穿就在右手拇指下面：咬着东西时，从它上面起手也算手上的动作，干脆的一点才算按它
    this.e.eye.addEventListener('pointerdown', e => { e.preventDefault(); if (take(e)) { this.eye = true; if (!this.grip.t) { this.p.done = true; } } }); this.e.eye.addEventListener('click', e => { if (!e.detail) this.sight(); });
    c.addEventListener('contextmenu', e => e.preventDefault()); this.app.addEventListener('touchmove', e => e.cancelable && e.preventDefault(), { passive: false }); for (const t of ['gesturestart', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
    let wh = 0; c.addEventListener('wheel', e => { const t = performance.now(); if (!this.live() || t - wh < 260) return; wh = t; if (e.deltaY > 0) this.back(); else if (!this.grip.t && this.host.at) this.host.at(...at(e)); }, { passive: true });
    addEventListener('keydown', e => {
      if (!this.on || e.repeat || e.metaKey || e.ctrlKey) return; const c = e.code, k = +e.key; if (c === 'KeyM') this.sound(); else if (c === 'Escape' || c === 'KeyP') this.pause(!this.paused); else if (!this.live()) return;
      else if (k >= 1 && k <= this.tools.length) this.pick(k - 1); else if (c === 'Space') { e.preventDefault(); this.sight(); } else if (c === 'KeyF' && this.P) this.tapPal(); else if (c === 'KeyE') this.grab(); else if (c === 'KeyQ' || c === 'ArrowDown' || c === 'KeyS') this.back(); else this.host.key && this.host.key(c);
    });
    addEventListener('keyup', e => { if (e.code === 'KeyF' && this.P && !this.P.flip) this.hold(false); });
    shell.away(off => { if (off && !window.JH_BOT) this.pause(true); });
  }

  // ================= 场次 =================
  start(hard) {
    this.currentScene=sceneOf(this.log.id,episode(this.log.id));
    if(this.currentScene&&picker&&!window.JH_BOT)store.set('story.lastScene.'+this.log.id+Number(!!hard),this.currentScene.id);
    this.audioScene=''; this.buz=store.get('buzz',true); this.icons(); this.log.ready(); this.palBusy='';this.palMode='';this.reading=null;this.probed=new WeakSet();this.asking=null;this.tools.forEach(b=>b.classList.remove('ask','bad')); this.shotTarget=null; this.arm=null; this.scanning=null; this.fogHint=false; this.shut(); this.once(); this.hold(false); this.les = null; this.endCall(); this.hard = !!hard; this.on = true; this.tool = -1; this.ord = []; this.pops = []; this.last = {}; this.knew = {}; this.wk = ''; this.wt = 0; this.sayT = 0; this.rest = this.idle = 0; this.key = null; this.pt = null; this.got = false; this.e.cards.replaceChildren(); this.root.classList.add('on'); this.mood('calm'); for (const k of ['mate', 'tip', 'gas', 'act', 'eye']) this.e[k].classList.add('off'); this.room(); }
  stop() { this.shut(); this.once(); this.hold(false); this.les = null; this.endCall(); this.on = false; this.cancel(); this.root.classList.remove('on', 'bite'); this.g.clearRect(0, 0, this.W, this.H); } // 收起全部界面，标题画面用
  shut() { this.paused = false; this.root.classList.remove('resting'); this.pz.classList.remove('on'); this.end.classList.remove('on'); }
  pause(on) { if (on === this.paused || on && !(this.on && this.host.live())) return; this.paused = on; this.score(on?'paused':'play'); if (on) { this.log.remind(); this.cancel(); if (!(this.P && this.P.flip)) this.hold(false); } this.pz.classList.toggle('on', on); this.root.classList.toggle('resting',on); this.host.hold && this.host.hold(on); }
  win({rank,score,best,find,text,note,next=true}) {
    const scene=this.currentScene, id=this.log.id;
    if (scene) {
      report=finishEpisode(store,id,this.hard,scene.id,rank,Math.round(score));
      if (report) {
        best=report.best; find=report.complete ? relic(id) : null;
        next=report.next!=null || id!=='rocket';
        this.end.querySelector('.h-next').textContent=report.next!=null?'下一场':'下一章';
      }
    }
    const chip=this.end.querySelector('.h-find');
    chip.classList.toggle('gone',!find); if(find){chip.src=find;chip.alt='本章纪念章';}
    this.over();this.end.className='h-page on win';
    this.end.querySelector('.h-rank').textContent=rank;
    const improve=note?.split('\n')[1];
    this.end.querySelector('p').textContent=[text,score+' 分',best?'新纪录':'',improve].filter(Boolean).join('　');
    this.log.show(true,score,rank,scene?report:null);
    this.lead(next && !!this.host.next);
  }
  fail(why,finalReading) { this.log.run.closeMeter(finalReading);this.end.querySelector('.h-find').classList.add('gone'); this.over(); this.end.className = 'h-page on'; this.end.querySelector('.h-rank').textContent = ''; this.end.querySelector('p').textContent = why; this.log.show(false); this.lead(false); }
  over() { this.score('result'); this.once(); this.hold(false); this.les = null; this.on = false; this.cancel(); this.root.classList.remove('on', 'bite'); this.g.clearRect(0, 0, this.W, this.H); }
  lead(next) { const e = this.end; e.querySelector('.h-next').classList.toggle('gone', !next); e.querySelector('.h-re').className = next ? 'h-o h-re' : 'h-b h-re'; }
  setMute(v) { if (this.mute !== !!v) this.sound(); }
  sound() { this.mute = !this.mute; store.set('mute', this.mute); this.icons(); this.host.sound && this.host.sound(this.mute); if(this.on)this.score(this.paused?'paused':'play',true); }
  shake() { this.buz = !this.buz; store.set('buzz', this.buz); this.icons(); this.touch = true; this.buzz(24); }
  icons() { const s = this.pz.querySelector('.snd'), b = this.pz.querySelector('.buz'); s.innerHTML = ICON.snd[+this.mute]; s.setAttribute('aria-pressed', !this.mute); b.innerHTML = ICON.buz[+!this.buz]; b.setAttribute('aria-pressed', this.buz); b.classList.toggle('gone', !('vibrate' in navigator) || !matchMedia('(pointer:coarse)').matches); this.host.sound && this.host.sound(this.mute); if(this.on)this.score(this.paused?'paused':'play',true); } // 震不了的设备不放这个图标
  buzz(v) { if (this.buz && this.touch) shell.buzz(v); }

  // ================= 助手、字 =================
  mood(m) { this.mate.mood(m); this.e.mate.classList.toggle('panic', m === 'panic'); }
  say(s, m = 'calm', who) { const t = clamp(1.5 + s.length * .11, 2.2, 3.6); this.pals = who === 'partner' && !!this.P; if (this.pals) { this.e.say.textContent = s; this.e.say.classList.toggle('panic', m === 'panic'); this.face(m); this.sayT = t; this.host.voice && this.host.voice(t - .9, m, 'partner'); return; } this.e.line.textContent = s; this.sayT = t; this.mood(m); this.mate.talk(t - .7); this.host.voice && this.host.voice(t - .9, m); }
  // ================= 现场的人 =================
  setPal() {
    const b = this.e.pal, P = this.P;
    this.e.mode=make('small','h-state','',{'aria-hidden':'true'});
    b.insertBefore(this.e.mode,b.lastChild);
    this.face('calm');this.palText();
    b.addEventListener('pointerdown', e => {
      e.preventDefault();e.stopPropagation();
      if(!this.live()||this.pid!=null)return;
      this.pid=e.pointerId;
      try{ b.setPointerCapture(e.pointerId); }catch{}
      this.touch=e.pointerType==='touch';
      // 另一只手正在修理时，左拇指按下立刻换挡。单指在头像起笔，区分点按与跨区拖动。
      if(P.flip&&!P.immediate&&!this.one&&!this.les&&this.id==null&&this.grip.t&&
         ['turn','paint','trace','drag','pump'].includes(this.grip.mode)){
        this.palStart={x:e.clientX,y:e.clientY,t:this.grip.t};
      }else this.tapPal();
    });
    b.addEventListener('pointermove',e=>{
      const p=this.palStart;
      if(!p||this.pid!==e.pointerId||hyp(p.x-e.clientX,p.y-e.clientY)<10)return;
      this.palStart=null;
      if(!this.live()||this.id!=null||this.grip.t!==p.t)return;
      const rect=this.cv.getBoundingClientRect();
      this.id=e.pointerId;
      this.down(p.x-rect.left,p.y-rect.top);
      // 该事件继续冒泡到 bind()，位移从原始按下位置起算。
    });
    for(const evt of ['pointerup','pointercancel','lostpointercapture']){
      b.addEventListener(evt,e=>{
        if(e.pointerId!==this.pid)return;
        const tap=this.palStart;
        this.pid=null;this.palStart=null;
        if(tap&&evt==='pointerup'&&this.live())this.tapPal();
        if(!P.flip)this.hold(false);
      });
    }
    this.e.veil.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
  }
  tapPal(){
    if(this.P?.steer)return;
    if(this.palBusy&&!this.one){this.buzz(10);return;}
    const o=this.one;
    // 突发警报和专用按钮同步生效。刚刚切过档或仍在按住旧键时保留防连点。
    if(!o?.instant && this.now-(this.oneT??-9)<.35)return;
    this.lastPalPress=this.now;
    if(!o){this.hold(this.P.flip?!this.held:true);return;}
    this.retireOrder();this.once();this.buzz([16,30,40]);o.f?.();
  }
  once(text,f,instant=false){
    if(!this.P||!text&&!this.one)return;
    const ready=instant&&this.pid==null&&this.now-(this.lastPalPress??-9)>=.35;
    if(text)this.hold(false);
    this.one=text?{text,f,instant:ready}:null;
    this.oneT=this.now;this.e.pal.classList.toggle('once',!!text);this.palText();
  }
  retireOrder() {
    if(!this.sayT || !this.P)return;
    const label=this.e.pal.lastChild.textContent;
    if(buttonOrder(this.pals?this.e.say.textContent:this.e.line.textContent,label))this.sayT=0;
  }
  palText() {
    const b=this.e.pal, P=this.P;
    const t=this.one?.text || this.palBusy || (P.flip ? P.flip[this.held?0:1] : P.text);
    const mode=this.one || this.palBusy ? '' : this.palMode || currentMode(P.flip,this.held);
    if(this.e.mode) this.e.mode.textContent=mode;
    b.classList.toggle('two-state',!!mode);
    b.lastChild.textContent=t;
    b.setAttribute('aria-label', P.name+'，'+(mode ? mode+'，点按切换到' : P.flip||this.one?'':'按住')+t);
  }
  face(m) { const u = this.look(this.P.face, m); if (this.faced !== u) { this.faced = u; this.e.pal.querySelector('img').src = u; } }
  hold(on) { // 按住就做，松手就停。按不动的时候他会说为什么
    if (!this.P || on === !!this.held) return; if (on && (this.one || !this.live())) return; if (on && this.stuck) { const b = this.e.pal; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); this.buzz([14, 40, 14]); if (typeof this.stuck === 'string' && !(this.pals && this.sayT > 0)) this.say(this.stuck, 'panic', 'partner'); return; }
    this.retireOrder();this.held = on; this.palText(); this.e.pal.classList.toggle('on', on); this.root.classList.toggle('held', on); this.buzz(on ? 16 : 8); this.host.act && this.host.act(on);
  }
  // 短按会在两档之间切换。剧情指定的是哪一档，就在哪一档放行。
  // 连续按住和“按下再松开”的旧教学仍以按下为第一步。
  lesson(o) { if (this.P) this.les = { target:true, ...o, st:0 }; }
  get frozen() { return !!this.les && !!this.held!==this.les.target; }
  // ================= 来电 =================
  setCall() { const b = this.box2; this.cm = null; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.h-skip')) this.endCall(true); else if (this.lineT > (this.autoLine?.62:.25)) this.nextLine(); }); b.querySelector('.h-skip').addEventListener('click', e => { if (!e.detail) this.endCall(true); }); }
  get calling() { return !!this.lines; }
  look(f, m) { return typeof f === 'string' ? f : f[m] || f.calm; } // 这个心情用哪张脸
  call(L, done) { for (const l of L) for (const u of [l.img, l.face && this.look(l.face, l.mood)]) if (u) new Image().src = u; this.lines = L.slice(); this.callEnd = done; this.root.classList.add('calling'); this.box2.classList.add('on'); this.nextLine(); }
  nextLine(auto=false) {
    // 自动换句后，给刚想翻上一句的手指留出时间，避免第二句一起被点掉。
    this.autoLine=auto;
    const l = this.lines && this.lines.shift(), b = this.box2; if (!l) { this.endCall(true); return; } const own = l.face || null, pal = !own && l.who !== 'mate' && this.P, face = own || pal && pal.face, img = b.querySelector('.who img'), ph = b.querySelector('.photo'), f = b.querySelector('.h-face'), m = l.mood || 'calm'; this.lineT = 0; this.lineD = 1.5 + l.text.length * .15; ph.classList.toggle('gone', !l.img); if (l.img) ph.src = l.img; l.on && l.on();
    if (face) img.src = this.look(face, m); else { this.cm ||= mountMate(f); this.cm.mood(m); this.cm.talk(this.lineD - .8); } img.classList.toggle('gone', !face); f.classList.toggle('gone', !!face); b.querySelector('b').textContent = l.name ?? (pal ? pal.name : ''); const p = b.querySelector('p'); p.textContent = l.text; p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); this.host.voice && this.host.voice(this.lineD - .9, m, own ? 'guest' : pal ? 'partner' : undefined);
  }
  endCall(run) { if (!this.lines) return; this.insert?.remove(); this.insert=null; this.lines = null; this.box2.classList.remove('on'); this.root.classList.remove('calling'); const f = this.callEnd; this.callEnd = null; if (run && f) f(); }
  pop(at, q, n = 0) {
    const before=this.log.run.points;
    this.note(at,this.log.rate(q,n),q);
    this.pops[0].rating=true;
    return this.log.run.points-before;
  }
  note(at, s, q = 1) { this.pops = [{ at: typeof at === 'function' ? at : () => at, s: String(s), q, t: 0 }]; } // 同时只留一个，连着来也不会叠
  flash(k, c) {
    const b = this.tools[k];
    if (!b || c === 'ask' && k === this.tool) return;
    if (c === 'ask') {
      // 提示只计算屏幕可操作的时间。暂停、来电和冻结教学不应把它耗尽。
      if (this.asking) this.asking.button.classList.remove('ask');
      this.asking = { button:b, k, remaining:1.8 };
    }
    b.classList.remove(c);
    void b.offsetWidth;
    b.classList.add(c);
    if (c !== 'ask') {
      clearTimeout(b['t' + c]);
      b['t' + c] = setTimeout(() => b.classList.remove(c), c === 'bad' ? 480 : 1400);
    }
  }

  score(mode,refresh=false){
    if(!refresh&&mode===this.audioScene)return;
    this.audioScene=mode;
    if(parent!==window)parent.postMessage({from:this.log.id,type:'mix',mode,muted:this.mute},
      location.origin==='null'?'*':location.origin);
  }

  // ================= 每帧 =================
  set(k, v, f) { if (this.last[k] !== v) { this.last[k] = v; f(v); } }
  frame(dt, d) {
    const E = this.e, g = this.g, G = this.grip, H = this.host; this.log.tick(dt,d); this.now += dt;
    if (this.asking && this.on && !this.paused && !this.calling && !this.les) {
      const cue = this.asking;
      if (H.ready()) cue.remaining -= dt;
      if (cue.remaining <= 0 || cue.button === this.tools[this.tool] || !cue.button.classList.contains('ask')) {
        cue.button.classList.remove('ask');
        this.asking = null;
      }
    }
    this.shotTarget = d.aid?.n && !d.shots?.v ? d.aid : null;
    this.freePump = !!(this.tool===5 && !G.t && d.fog);
    if(this.on && !this.hard && !this.paused && !this.calling && !this.les) {
      // 只有外部没有可见的故障、确实得透视时，才把玩家指向探针。
      if(!d.hunt) this.scanning=null;
      const hidden=d.cards?.find(c=>c.t?.blind && c.t.x && !c.t.done && !c.t.dead)?.t;
      if(!G.t && !this.giving && !d.spots?.length && hidden && this.tool!==4 &&
         H.ready() && !this.probed.has(hidden)){
        this.probed.add(hidden);
        this.flash(4,'ask');
        if(this.sayT<=0)this.say(d.probeHint || '外面找不到。用探针往里扫。');
      }
      if(d.hunt && !G.touch && this.scanning==null && this.sayT<=0) {
        this.scanning=1;this.say(d.probeAction || d.hunt.hint || (d.hunt.what==='rods'?'按住画圈，找弯杆。':d.hunt.kind==='face'?'按住机件滑，黄框亮了别松手。':'按住扫，亮黄框后别松手。'));
      }
      if(!this.freePump || d.tip || d.part || d.spots?.length || d.hunt) this.fogHint=false;
      else if(!this.fogHint && !G.touch && this.sayT<=0 && d.fog.at?.some(q=>q.v>.53)) {
        this.say('向右下拉，吸走遮挡。');this.fogHint=true;
      }
    }
     if (this.lines && !this.paused && (this.lineT += dt) > this.lineD) this.nextLine(true); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.W, this.H); if (!this.on) return; const cls = (e, c, on) => e.classList.toggle(c, on);
    this.reading=d;
    this.set('scanning',!!d.hunt,active=>this.root.classList.toggle('scanning',active));
    this.set('probeHeld',!!d.hunt && !!this.grip.touch,active=>this.root.classList.toggle('probe-held',active));
    const cue=G.t||d.tip?.target;
    E.withdraw.hidden=!(G.t?.aid && !G.t.done && !this.calling && !this.les && !this.paused);
    this.score(this.paused?'paused':this.calling||this.les?'brief':
      G.t && cue?.s?.m==='tap' ? 'listen':d.low?'alarm':G.t||d.hunt||d.seeing?'work':
      !d.cards?.length && !this.hard && d.instruction?'instruction':'play');
    const frozen=d.shots?.v>0;
    if (E.course) {
      const status=objective(this.log.id,d);
      this.set('objective',status.name,name=>E.course.firstChild.textContent=name);
      const label=d.progressLabel || '本场';
      this.set('milestone',label+status.at+'/'+status.length,()=>{
        const continuous=status.length===100;
        E.course.lastChild.textContent=continuous ? label+' '+status.at+'%' : status.at+'/'+status.length;
        E.course.classList.toggle('distance',continuous);
        E.course.style.setProperty('--stages',status.length);
        E.course.style.setProperty('--travel', (100*status.at/status.length)+'%');
      });
      const name=d.measure??GUIDE[this.log.id].meter;
      this.set('meter',name,label=>E.title.textContent=label);
    }
    this.set('freeze',frozen,on=>E.num.classList.toggle('restored',on));
    this.set('v', Math.round(d.main), v => { E.v.textContent = v; }); this.set('unit', d.unit ?? this.o.unit ?? '', v => { E.unit.textContent = v; }); this.set('low', !!d.low, v => cls(E.num, 'low', v)); this.set('bar', Math.round(clamp(d.bar ?? 1) * 200), v => E.bar.style.setProperty('--p', v / 2 + '%'));
    if (frozen || this.wasFrozen || d.rateLabel || Math.floor(this.now * 4) !== this.q4) {
      this.wasFrozen=frozen;
      this.q4 = Math.floor(this.now * 4);
      const r = frozen ? 0 : d.rate || 0;
      this.set('d', frozen ? '护 '+Math.ceil(d.shots.v*5)+'s' : d.rateLabel ?? (Math.abs(r) < .05 ? '' : (r < 0 ? '↓' : '↑') + (Math.abs(r) < 10 ? Math.abs(r).toFixed(1) : Math.round(Math.abs(r)))), v => {
        E.d.textContent = v; cls(E.d, 'up', r > 0);
      });
    }
    this.set('gas', d.gas ? d.gas.name + Math.round(d.gas.v * 100) : '', v => { cls(E.gas, 'off', !v); if (v) { E.gas.firstChild.textContent = d.gas.name; E.gas.lastChild.style.setProperty('--p', d.gas.v * 100 + '%'); } });
    const note = d.notes && d.notes.length; this.set('see', !!note || !!d.seeing, v => cls(this.root, 'see', v)); this.set('ask', d.seeing ? d.ask || '' : '', v => { cls(E.ask, 'off', !v); if (v) E.ask.textContent = v; }); this.set('bite', !!G.t, v => cls(this.root, 'bite', v)); const focusCard=cue || (d.hunt ? d.cards?.find(c=>c.t?.blind&&c.t.x?.on)?.t : d.spots?.find(s=>s.top)?.t);
    this.cards(d.cards || [],focusCard);
    const instruction=!d.cards?.length && !G.t && !this.les && !this.calling && !this.hard && d.instruction;
    this.set('instruction',instruction||'',txt=>{
      if (txt){E.cards.dataset.guide=txt;E.cards.setAttribute('aria-label',txt);}
      else {delete E.cards.dataset.guide;E.cards.removeAttribute('aria-label');}
    });
    this.set('eye', !note && !d.seeing && !this.les && (!!d.look || (d.sight || 0) >= 1), v => cls(E.eye, 'off', !v)); this.set('look', !!d.look, v => cls(E.eye, 'look', v)); this.parts(d.part); this.shots(d.shots); this.set('drop', !!d.drop, v => cls(E.num, 'drop', v)); if (this.P) this.pal(d.act, d.seeing); this.set('act', !this.P && d.act && (!G.t || d.act.keep) && !note ? d.act.text : '', v => { cls(E.act, 'off', !v); if (v) E.act.textContent = v; });
    // 已经推近的那处优先。连续维修每次换工具都提示，不能被另一张故障牌抢走。
    const t=!this.hard&&!this.calling&&!this.les&&!note&&!d.seeing ? d.tip : null;
    const top=this.hard?null:d.spots?.find(s=>s.top);
    const focus=t?.target || top?.t;
    const n=focus&&!G.t?[].concat(H.need(focus)):null;
    const need=n&&n[0]!==this.tool?n[0]:-1;
    const wk=n?focus.constructor.name+'/'+(focus.st||0)+'/'+n[0]:'';
    if(wk!==this.wk || this.whose!==focus){this.wk=wk;this.whose=focus;this.wt=0;}
    this.wt+=dt;
    if(n && need<0 && !t?.waiting)this.knew[wk]=1;
    const prompt=t?.waiting || focus?.st>0 || need===this.o.parts && this.giving;
    const want=t?.quietTool || d.hunt || this.les || this.calling || G.t ? -1:this.knew[wk] && (!this.log.assist || !prompt && this.wt<2.5)?-1:need;
    if(this.asking && !keepFlash(this.asking.k,{tip:t,busy:G.t,selected:this.tool,want,scan:d.hunt,lesson:this.les||this.calling})){
      this.asking.button.classList.remove('ask');
      this.asking=null;
    }
    this.set('on',this.tool,k=>this.tools.forEach((b,i)=>{
      cls(b,'on',i===k);if(i===k)cls(b,'ask',false);
      b.setAttribute('aria-pressed',i===k);
    }));
    this.set('want',want,k=>this.tools.forEach((b,i)=>cls(b,'want',i===k)));
    const id=t?.key;
    this.arm=!G.t?d.tip?.arm:null;
    if(G.t!==this.ht||id!==this.hk||this.htarget!==focus){
      if(id&&(id!==this.hk||this.htarget!==focus))this.seen[id]=(this.seen[id]||0)+1;
      this.ht=G.t;this.hk=id;this.htarget=focus;this.idle=0;
    }
    const show=t && (this.log.assist || this.seen[id]<=1);
    const tk=t?.tool??this.tool;
    const hintText=show?(G.t?.aid ? doseHint(this.log.id,d.race?.id) : t.text):'';
    this.set('tip',show?(t.actionOnly?'!':tk) +'/'+hintText:'',v=>{
      cls(E.tip,'off',!v);cls(this.root,'tip',!!v);
      if(v){
        E.tip.firstChild.hidden=!!t.actionOnly;
        if(!t.actionOnly)E.tip.firstChild.src=this.o.tools[tk].icon;
        E.tip.lastChild.textContent=hintText;
      }
    });
    if (this.sayT>0 && show) {
      const caption=(this.pals?E.say:E.line).textContent;
      // 雾已避开，或玩家切到维修近景。额外的清雾指令不能盖掉当前工具。
      if (/(吸雾|吸汽|吸走遮挡|往里扫|黄框后别松手)/.test(caption) ||
          (this.got || this.giving) && /递来|用抓钳接|拿抓钳，点|选抓钳，点右边|先选抓钳，再点右边/.test(caption) ||
          G.t?.aid && /先选|先换|先用/.test(caption)) this.sayT=0;
    }
    this.toolCaption(d,show,!!note);
    if(show && (this.giving || this.got) && !this.pals && this.sayT>0 &&
       /助手递来|先选抓钳，再点右边/.test(E.line.textContent))this.sayT=0;
    if (this.sayT > 0) this.sayT -= dt; this.set('say', this.sayT > 0 ? this.pals ? 2 : 1 : 0, v => { cls(E.mate, 'off', v !== 1); cls(E.say, 'off', v !== 2); if (v !== 1) this.mood('calm'); if (v !== 2 && this.P) this.face('calm'); });
    if (d.mini) { const m = this.mg, k = E.mini.width / this.o.mini[0]; m.setTransform(k, 0, 0, k, 0, 0); m.clearRect(0, 0, ...this.o.mini); d.mini(m); }
    // 节拍灯只描述当前画的工具。上一场的节拍不能把下一场的普通敲击变成等拍。
    this.pen.hot = undefined;
    g.lineCap = g.lineJoin = 'round'; if (note) this.spread(d.notes); else { if (!this.hard && !G.t) for (const s of d.spots || []) this.pen.ring(s.x, s.y, s.r, !!s.top && !(this.giving && s.t === this.pt.t)); d.draw && d.draw(this.pen); if (show && G.t && G.mode!=='pump' && G.mode!=='paint' && !G.touch && !(this.left && this.sayT > 0) && (this.seen[id]<3 || this.idle>1.4)) { const m = this.box.thumb; this.pen.ghost(this.left ? { ...m, x: this.W - m.x } : m, G.mode, t.way); } } this.floats(dt);
  }
  // 把橙色针和青色计时条的解释贴着工具盘放。手正在操作或会压住目标时留给游戏画面。
  toolCaption(d,show,note){
    const box=this.box.solid[3], x=(box.l+box.r)/2, y=box.t-12;
    let caption='',kind='';
    if(!this.grip.t&&!show&&!note&&!d.seeing&&!d.hunt&&!this.one&&!this.calling&&!this.les&&
      !this.paused&&!this.grip.touch&&!this.giving&&!this.palBusy && !d.tip && this.host.ready()){
      const s=d.shots;
      if(s && this.tool===s.k && !s.v && !this.got && this.sayT<=0 &&
         !d.spots?.some(q=>q.top && q.t && [].concat(this.host.need(q.t)).includes(s.k))){
        kind='aid';
        if(!s.n)caption='应急针用完了，气压枪还能用';
        else if(this.shotTarget)caption=this.log.id==='v8'
          ?d.race?.id===2?'点橙色加号补机油，车不会加速':'点橙色加号能防过热，不会加速'
          :'点橙色加号，用应急针争取 5 秒';
      }else if(this.root.classList.contains('h-window') && this.log.assist && !this.hard &&
        this.log.run.links<2 && this.log.run.last>=0 && this.sayT<=0 &&
        d.spots?.some(s=>s.top && s.t && ![].concat(this.host.need(s.t)).includes(this.tool))){
        kind='link';caption='趁青线还在，换工具接着修';
      }
      if(caption){
        const near=(q)=>q && Math.abs(q.x-x)<145 && Math.abs(q.y-y)<(q.r||22)+12;
        if(d.spots?.some(near)||near(this.shotTarget))caption='';
      }
    }
    if(caption && !this.caption){
      this.caption=make('span','h-tool-caption','');
      this.e.rail.append(this.caption);
    }
    if(this.caption)this.set('caption',caption,v=>{
      this.caption.hidden=!v;this.caption.dataset.type=kind;this.caption.textContent=v;
    });
  }
  // 小橙格只数加号下的应急针，换油和吸雾不消耗。
  shots(d) {
    const b = d && this.tools[d.k], n = b ? d.of || 2 : 0; let q = this.pips; if (q && (q.parentNode !== b || q.children.length !== n)) { q.remove(); q = this.pips = null; } if (!b) return; if (!q) { q = this.pips = make('span', 'h-pips', '<i><u></u></i>'.repeat(n)); b.append(q); }
    if(q.dataset.count!==String(d.n))q.dataset.count=d.n;
    [...q.children].forEach((e, i) => { const v = i < d.n ? 1 : i === d.n ? clamp(d.v || 0) : 0, k = v.toFixed(2) + !v; if (e.k !== k) { e.k = k; e.firstChild.style.transform = `scaleY(${v.toFixed(2)})`; e.classList.toggle('no', !v); } });
  }
  parts(p) {
    const b=this.e.part;
    this.pt=p||null;
    this.got=!!p?.held;
    this.giving=!!p&&!this.got&&!this.grip.t&&!this.calling&&!this.les;
    this.set('give',this.giving,on=>{
      this.root.classList.toggle('delivering',on);
      b.classList.toggle('off',!on);b.disabled=!on;
    });
    this.set('part',p?.icon||'',icon=>{
      if(!icon)return;
      b.querySelector('img').src=icon;
      b.lastChild.textContent=p.name;
      b.setAttribute('aria-label','用机械抓钳接取'+p.name);
    });
    this.set('got',this.got?p.icon:'',icon=>{
      b.classList.toggle('empty',!!icon);
      const t=this.tools[this.o.parts];if(!t)return;
      let i=t.querySelector('.bit');
      if(icon&&!i){i=make('img','bit');i.alt='';t.append(i);}
      if(i){if(icon)i.src=icon;i.classList.toggle('gone',!icon);}
    });
    if(this.giving)this.delivery ||= new Delivery(this);
    this.delivery?.tick(p);
  }
  pal(a, seeing) {
    const busy=a?.busy||'';
    const mode=a?.modeText || '';
    if(this.palBusy!==busy || this.palMode!==mode){
      this.palMode=mode;this.palBusy=busy;this.palText();this.e.pal.setAttribute('aria-busy',String(!!busy));
    }
    const E = this.e, b = E.pal, L = this.les, c = (k, on) => this.set('pal' + k, !!on, v => b.classList.toggle(k, v)), v = a ? clamp(a.v || 0) : 0, hot = a && a.line != null && v >= a.line; this.stuck = a && a.stuck || !a; if (this.stuck && this.held) this.hold(false);
    this.set('palv', Math.round(v * 100), x => b.style.setProperty('--v', x / 100)); this.set('pall', a && a.line != null ? a.line : 1, x => b.style.setProperty('--l', x)); c('hot', hot && !this.held && !this.one); c('stuck', a && a.stuck && !this.one); c('idle', !a && !this.one); c('gone', seeing);
    // 按钮始终写按下之后要做的动作。提示只说明当下为什么要换档。
    const can=!this.hard && !this.stuck && !this.one && !busy && !this.calling && !this.paused && !this.P.steer;
    const advice=can && !L ? crewAdvice(this.log.id,a,this.held) : '';
    // 代价常显，只有真的需要切换才点亮按钮。
    const cost=!this.one && !this.calling && !this.stuck && !busy && !advice && a?.cost;
    c('price',cost);
    this.set('condition',advice || cost || '',txt=>{if(E.condition)E.condition.textContent=txt;});
    c('return-now', can && this.held && (a?.returnCue && a.want || advice && !a?.even));
    c('recommend', !!advice && !this.held && !hot);
    c('dual-hot', !!a?.even && hot);
    // 教学里点了减速，先收起字和暗幕，看清两个数怎么变，再出下一句
    const reached=L && !!this.held===L.target;
    if(L && L.st===0 && reached && L.done()){L.st=1;this.buzz(24);}
    if(L && L.st===1 && !reached)this.les=null;
    const M=this.les, see=M && this.P.flip && reached && !M.st;
    this.set('les', M ? 1 + M.st : 0, x => { this.root.classList.toggle('les', !!x); this.root.classList.toggle('les2', x > 1); }); this.set('veil', !!M && !see, x => E.veil.classList.toggle('off', !x)); this.set('lest', M ? M.st ? M.after || '松手' : M.text : '', x => { if (x) E.veil.textContent = x; });
  }
  // 用严重程度排位置，红底跟随当前工位。玩家换工具时只变颜色，不让牌子在手指下面对调。
  cards(cards,focus) {
    const byName=new Map();
    for (const c of cards) {
      const current=byName.get(c.text);
      if(!current || c.t===focus || current.t!==focus && c.w>current.w) byName.set(c.text,c);
    }
    const ordered=[...byName.values()];
    const index=c=>{const i=this.ord.indexOf(c.text);return i<0?99:i;};
    ordered.sort((a,b)=>index(a)-index(b) || (this.hard?0:b.w-a.w));
    if(!this.hard) for(let i=1;i<ordered.length;i++){
      for(let j=i;j>0;j--){
        const a=ordered[j], b=ordered[j-1];
        if(!(a.w>b.w*(index(a)<99&&index(b)<99?1.5:1.02)))break;
        ordered[j]=b;ordered[j-1]=a;
      }
    }
    this.ord=ordered.map(c=>c.text);
    const box=this.e.cards, key=this.ord.join('|')+this.hard+this.W;
    const chosen=this.hard ? null : focus || ordered[0]?.t;
    // 矮屏只能放两张牌时，镜头正对的那张要从“+1”里露出来。已排进来的不换位置。
    const target=chosen && ordered.find(c=>c.t===chosen);
    const missing=target && ![...box.children].some(b=>b.dataset.k===target.text);
    if(key!==this.ck || missing) {
      this.ck=key;
      const have=new Map([...box.children].map(b=>[b.dataset.k,b]));
      const more=have.get('+') || make('b','','',{'data-k':'+'});
      let count=Math.min(ordered.length,3);
      do {
        const shown=ordered.slice(0,count);
        if(target && count && !shown.includes(target))shown[count-1]=target;
        const buttons=shown.map(c=>{
          const b=have.get(c.text)||make('button','','',{'data-k':c.text});
          b.textContent=c.text;
          return b;
        });
        more.textContent=ordered.length>count?'+'+(ordered.length-count):'';
        box.replaceChildren(...buttons,more);
        if(count<=1 || box.scrollWidth<=box.clientWidth+1)break;
        count--;
      } while(count);
    }
    for(const b of box.children){
      if(b.dataset.k==='+')continue;
      b.t=byName.get(b.dataset.k).t;
      b.classList.toggle('top',!!chosen && b.t===chosen);
    }
  }
  floats(dt) {
    const g=this.g,B=this.box,d=this.reading;
    this.pops=this.pops.filter(f=>(f.t+=dt)<(f.rating?.78:1.1));
    for(const f of this.pops){
      const p=f.at(),t=f.t;
      if(!p||!Number.isFinite(p.x+p.y))continue;
      const k=this.log.reduced?1:1+.17*Math.max(0,1-t/.12);
      const fs=Math.min(f.rating?23:20,Math.max(15,this.H*.061));
      g.save();
      g.font='900 '+fs+'px "Noto Sans SC",sans-serif';
      const w=g.measureText(f.s).width*k/2+6,h=fs*k*.7;
      const targets=(d?.spots||[]).filter(q=>q.top).map(q=>({l:q.x-q.r,t:q.y-q.r,r:q.x+q.r,b:q.y+q.r}));
      const blocked=[...B.solid,...targets];
      // 评分从刚完成的零件旁飘起。优先让出下一处的触点和操控提示。
      const places=[[0,-48],[-w-32,-28],[w+32,-28],[0,43],[-w-32,28],[w+32,28]];
      let best;
      for(const [dx,dy] of places){
        const x=clamp(p.x+dx,w+4,B.W-w-4),y=clamp(p.y+dy-(this.log.reduced?0:15*t),h+5,B.bite.b-h-3);
        const hits=blocked.reduce((n,q)=>n+(q.l<x+w&&q.r>x-w&&q.t<y+h&&q.b>y-h?1:0),0);
        if(!best||hits<best.hits)best={x,y,hits};
        if(!hits)break;
      }
      if(!f.rating||!best.hits){
        g.translate(best.x,best.y);g.scale(k,k);
        g.globalAlpha=clamp(((f.rating?.78:1.1)-t)/.26);
        g.textAlign='center';g.textBaseline='middle';
        g.lineWidth=4;g.strokeStyle='#08151adb';g.strokeText(f.s,0,0);
        g.fillStyle=COL[f.q];g.fillText(f.s,0,0);
      }
      g.restore();
    }
  }

  // ================= 摆位 =================
  spotOf(k) { const o = this.app.getBoundingClientRect(), b = this.tools[Math.max(0, k)].getBoundingClientRect(); return { x: (b.left + b.right) / 2 - o.left, y: (b.top + b.bottom) / 2 - o.top }; }
  room() { // 量一遍界面占了哪些地方。刘海和底部横条已经算在里面
    const W = this.W = this.app.clientWidth, H = this.H = this.app.clientHeight, E = this.e; if (!W || !H) return; const d = this.dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(W * d), h = Math.round(H * d); if (this.ov.width !== w || this.ov.height !== h) { this.ov.width = w; this.ov.height = h; }
    const big = H >= 480 ? 1.6 : 1, [mw, mh] = this.o.mini, m = E.mini; m.style.width = mw * big + 'px'; m.style.height = mh * big + 'px'; const pw = Math.round(mw * big * d); if (m.width !== pw) { m.width = pw; m.height = Math.round(mh * big * d); }
    const R = e => { let l = 0, t = 0, n = e; while (n && n !== this.root) { l += n.offsetLeft; t += n.offsetTop; n = n.offsetParent; } return { l, t, r: l + e.offsetWidth, b: t + e.offsetHeight }; }, num = R(E.num), cards = R(E.cards), mini = R(m), pz = R(E.pz), rail = R(E.rail), eye = R(this.o.parts != null ? E.part : E.eye), act = R(this.P ? E.pal : E.act), tip = R(E.tip), short = H < 330, sink = parseFloat(getComputedStyle(E.rail).getPropertyValue('--sink')) || 0;
    this.root.toggleAttribute('data-tight-controls',Math.min(rail.l-num.l,pz.r-rail.r)-(act.r-act.l)<72);
    const mate = { l: num.l, t: num.b + 8, r: num.l + (big > 1 ? 250 : 158), b: num.b + (big > 1 ? 170 : 122) }, solid = [num, cards, { ...mini, r: pz.r }, rail, eye, act, mate], top = Math.max(num.b, cards.b), l = Math.max(W * .2, short ? 200 : 0), b = { l, r: W - l, t: short ? cards.b + 8 : tip.t + 40, b: rail.t + sink - 6 }; b.x = (b.l + b.r) / 2; b.y = (b.t + b.b) / 2;
    const box = { W, H, solid, bite: b, open: { l: (this.P ? num.r - 20 : mate.r) + 8, r: Math.min(eye.l, W) - 8, t: top + 6, b: rail.t - 6 }, thumb: { x: W * .84, y: (mini.b + rail.t) / 2, r: clamp((rail.t - mini.b) / 2 - 16, 26, 44) } }, key = JSON.stringify(box, (k, v) => typeof v === 'number' ? Math.round(v) : v); if (key !== this.bk) { this.bk = key; this.box = { ...box, id: this.bn = (this.bn || 0) + 1 }; }
  }
  // 看穿的说明牌：每块找离自己那处最近的空地，不压界面、别的牌和别的坏处
  spread(Q) {
    const g = this.g, w = this.W, h = this.H, S = this.box.solid.filter((_, i) => i !== 1 && i !== 5 && i !== 6), key = [this.box.id, ...Q.map(q => q.text + Math.round(q.x / 24) + ',' + Math.round(q.y / 24))].join(), put = [], B = 16, L = 14, F = (n, s) => { g.font = `700 ${n}px "Noto Sans SC",sans-serif`; return g.measureText(s).width; };
    if (this.sk !== key) { this.sk = key; this.sp = Q.map(q => { const X = Math.max(F(B, q.text), q.sub ? F(L, q.sub) : 0) + 62, Y = q.sub ? 54 : 40; let b = [w / 2, h / 2, X, Y], bc = 1e9; for (let x = X / 2 + 8; x <= w - X / 2 - 8; x += 12) for (let y = Y / 2 + 6; y <= h - Y / 2 - 6; y += 10) { let c = hyp(Math.max(0, Math.abs(q.x - x) - X / 2), Math.max(0, Math.abs(q.y - y) - Y / 2)) + Math.abs(q.x - x) * .1; for (const s of S) if (x + X / 2 + 5 > s.l && x - X / 2 - 5 < s.r && y + Y / 2 + 5 > s.t && y - Y / 2 - 5 < s.b) c += 900; for (const s of put) if (Math.abs(s[0] - x) < (s[2] + X) / 2 + 6 && Math.abs(s[1] - y) < (s[3] + Y) / 2 + 6) c += 700; for (const o of Q) if (Math.max(Math.abs(o.x - x) - X / 2, Math.abs(o.y - y) - Y / 2) <= 15) c += 200; if (c < bc) { bc = c; b = [x, y, X, Y]; } } put.push(b); return b; }); }
    g.globalCompositeOperation = 'lighter'; for (const q of Q) { const r = 56 + 10 * Math.sin(this.now * 7), e = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); e.addColorStop(0, 'rgba(255,120,40,.55)'); e.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = e; g.fillRect(q.x - r, q.y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over';
    Q.forEach((q, i) => { g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(this.sp[i][0], this.sp[i][1]); this.pen.ink(2, '#ff9a5a', .9); }); Q.forEach((q, i) => { const [x, y, X, Y] = this.sp[i], l = x - X / 2, t = y - Y / 2, m = this.img[q.tool]; g.fillStyle = q.top ? RED : 'rgba(12,20,19,.92)'; g.beginPath(); g.roundRect(l, t, X, Y, 5); g.fill(); if (m && m.complete) { g.fillStyle = '#d9d5c3'; g.beginPath(); g.roundRect(l + 6, y - 17, 34, 34, 4); g.fill(); g.drawImage(m, l + 6, y - 17, 34, 34); } g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; F(B, ''); g.fillText(q.text, l + 48, y + (q.sub ? -10 : 1)); if (q.sub) { F(L, ''); g.globalAlpha = .86; g.fillText(q.sub, l + 48, y + 12); g.globalAlpha = 1; } g.textBaseline = 'alphabetic'; g.beginPath(); g.arc(q.x, q.y, 5, 0, TAU); g.fillStyle = q.top ? RED : '#ff9a5a'; g.fill(); this.pen.ink(2, BONE); });
  }
}

// ================= 画法 =================
// 坐标都是屏幕像素，r 是圈的半径，on 表示已经咬上，was 是咬上多久了（秒），刚咬上时圈会往里一收
export class Pen {
  constructor(h) { this.h = h; } get g() { return this.h.g; } get now() { return this.h.now; }
  ink(w, c = BONE, a = 1) { const g = this.g; g.globalAlpha = a * .8; g.strokeStyle = INK; g.lineWidth = w + 4; g.stroke(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.globalAlpha = 1; }
  arc(x, y, r, a = 0, b = TAU, back) { this.g.beginPath(); this.g.arc(x, y, r, a, b, back); }
  ring(x, y, r = 22, top) { const g = this.g, k = top ? 1 + .07 * Math.sin(this.now * 7) : 1; this.arc(x, y, r * k); if (top) { g.strokeStyle = 'rgba(255,244,210,.28)'; g.lineWidth = 11; g.stroke(); this.ink(3.5); } else this.ink(2.5, BONE, .62); } // 坏处的亮圈
  mark(x, y, r, on, was = 9) { const g = this.g, z = on ? clamp(1 - was / .22) : 0; this.arc(x, y, r * (1 + .45 * z) * (on ? 1 : 1 + .05 * Math.sin(this.now * 6))); if (!on) { g.setLineDash([9, 9]); g.lineDashOffset = this.now * 14; } this.ink(on ? 4 : 3, z > 0 ? '#fff' : BONE); g.setLineDash([]); }
  gauge(x, y, r, q, c = '#ffd77a') { this.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * clamp(q)); this.ink(7, c); } // 完成了几成
  turn(x, y, r, dir) { const g = this.g, R = r + 15, b = this.now * 2.4 * dir + 1.7 * dir, t = b + dir * TAU / 4, X = x + Math.cos(b) * R, Y = y + Math.sin(b) * R; this.arc(x, y, R, b - 1.7 * dir, b, dir < 0); g.moveTo(X - Math.cos(t - .6) * 11, Y - Math.sin(t - .6) * 11); g.lineTo(X, Y); g.lineTo(X - Math.cos(t + .6) * 11, Y - Math.sin(t + .6) * 11); this.ink(3.5); } // 往哪边拧，1 顺时针
  arrow(x, y, r, a) { const g = this.g, k = this.now * 1.4 % 1, o = r + 6 + 22 * k, X = x + Math.cos(a) * (o + 34), Y = y + Math.sin(a) * (o + 34); g.beginPath(); g.moveTo(x + Math.cos(a) * o, y + Math.sin(a) * o); g.lineTo(X, Y); g.moveTo(X - Math.cos(a - .6) * 12, Y - Math.sin(a - .6) * 12); g.lineTo(X, Y); g.lineTo(X - Math.cos(a + .6) * 12, Y - Math.sin(a + .6) * 12); this.ink(4, BONE, 1 - k * k); } // 往哪边拖，a 是角度
  link(a, b) { const g = this.g; g.setLineDash([4, 12]); g.lineDashOffset = -this.now * 40; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); this.ink(3, BONE, .8); g.setLineDash([]); }
  path(P,on,hot,finished,cut){drawSeam(this.g,P,finished,on,hot,this.now,cut);}
  level(x, y, q, m) { const g = this.g, H = 132, W = 24, T = y - H / 2, Y = v => T + H * (1 - v), ok = Math.abs(q - m) < .085; g.beginPath(); g.roundRect(x, T, W, H, 5); g.fillStyle = 'rgba(12,20,19,.86)'; g.fill(); g.fillStyle = 'rgba(255,75,43,.5)'; g.fillRect(x + 3, Y(1) + 3, W - 6, H * (1 - m - .085) - 3); g.fillStyle = ok ? '#ffe9a8' : '#e2a04a'; g.fillRect(x + 3, Y(clamp(q)), W - 6, H * clamp(q) - 3); g.beginPath(); g.roundRect(x, T, W, H, 5); this.ink(2.5); g.beginPath(); g.moveTo(x - 7, Y(m)); g.lineTo(x + W + 13, Y(m)); this.ink(ok ? 5 : 3.5, ok ? '#fff' : '#ffd77a'); } // 油位，m 是刻度线
  beat(x, y, r, q, n, m, hot) { const g = this.g; if (hot) { this.arc(x, y, r); g.fillStyle = 'rgba(255,75,43,.45)'; g.fill(); } this.arc(x, y, r + 70 * q); this.ink(4, '#ff8a66', clamp(1.15 - q * .8)); this.hot = hot; for (let i = 0; i < m; i++) { this.arc(x + (i - (m - 1) / 2) * 20, y + r + 20, 6); g.fillStyle = i < n ? '#ffd77a' : 'rgba(12,20,19,.8)'; g.fill(); g.strokeStyle = BONE; g.lineWidth = 2; g.stroke(); } } // 踩点：q 从 1 缩到 0 时敲，一共 m 下，敲了 n 下
  ghost(at, mode, way = 0) { // 示范的手指
    const g = this.g, t = this.now, { x, y, r } = at; let X = x, Y = y, z = 1; if(mode==='paint'){
      const u=t*.65%1;
      const move=k=>[x-Math.cos(k*Math.PI*3)*r*.9,y+(k-.5)*r*1.12];
      g.beginPath();
      for(let n=0;n<=16;n++){[X,Y]=move(u*n/16);g.lineTo(X,Y);}
      this.ink(3,'#9aebff',.68);
    } else if (mode === 'turn') { const d = way || 1, a = t * 4.2 * d; X += Math.cos(a) * r; Y += Math.sin(a) * r; this.arc(x, y, r, a - 2.4 * d, a, d < 0); this.ink(3, BONE, .55); } else if (mode === 'drag' || mode === 'trace' || mode === 'pump') { const u = t * .8 % 1, e = u * u * (3 - 2 * u) - .5, l = r * 2, c = Math.cos(way), s = Math.sin(way); X += c * l * e; Y += s * l * e; g.beginPath(); g.moveTo(x - c * l / 2, y - s * l / 2); g.lineTo(X, Y); this.ink(3, BONE, .55); z = u > .85 ? (1 - u) / .15 : 1; } else z = mode === 'tap' ? this.hot ? 1 : .5 : .75 + .25 * Math.sin(t * 4);
    g.globalAlpha = .9 * z; g.fillStyle = 'rgba(255,244,210,.35)'; g.strokeStyle = BONE; g.lineWidth = 2.5; this.arc(X, Y, mode === 'tap' && this.hot ? 20 : 16); g.fill(); g.stroke(); g.globalAlpha = 1;
  }
}

// ================= 和主界面对接 =================
// 主界面把机器页放在 iframe 里。机器页这样接：
//   const home = link('sub', { start: (hard, 以前最高分) => …, show: () => 放演示, stop: () => 停演示, mute: v => hud.setMute(v) });
//   home.title 为真：地址是 #title，只出标题画面    home.full 是 0 或 1：地址是 #full-0、#full-1，直接开修    都不是就是 null
//   home.send('load', { p: .5 })  home.send('ready')  home.send('showend')  home.send('done', { hard, rank, score })  home.send('exit')  home.send('next')
// 没有放在 iframe 里时 home.inside 是假，send 什么都不做
export function link(id, on) {
  let inside=false;
  try { inside = window.parent !== window; } catch { inside=true; }
  const m=/^#full-([01])$/.exec(location.hash), origin=location.origin==='null'?'*':location.origin;
  const post=(type, o={})=>{if(inside)parent.postMessage({from:id,type,...o},origin);};
  if(inside && !m)picker=chapterPicker(id,store,(hard,score)=>{report=null;on.start(hard,score);},post);
  if(inside)addEventListener('message',e=>{
    const d=e.data;
    if(e.source!==parent || !d || d.from && d.from!==id || !Object.hasOwn(on,d.type))return;
    if(d.type==='start'){
      const scene=Number.isInteger(d.episode)&&d.episode>=1&&d.episode<=4?d.episode:null;
      returnToPicker=false;
      if(picker && scene)picker.run(scene,d.hard);
      else if(picker)picker.open(!!d.hard);
      else on.start(!!d.hard,d.best,scene);
    }else on[d.type](d.on);
  });
  return {
    inside, title:location.hash==='#title',full:m?+m[1]:null,
    send(type,o){
      if(picker){
        if(type==='exit' && returnToPicker){
          returnToPicker=false;
          picker.open(picker.hard,report?.next || episode(id));return;
        }
        if(type==='next' && report?.next){picker.run(report.next);return;}
        if(type==='done'){
          if(!report)return;
          if(!report.complete){post('progress',{hard:picker.hard,episode:report.played});return;}
          post('done',{hard:picker.hard,rank:report.rank,score:report.score});return;
        }
      }
      post(type,o);
    }
  };
}
