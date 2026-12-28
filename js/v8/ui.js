// V8 这边的界面接线：把这一帧的状态整理成 ../hud.js 要的数据，右上角的赛道小图怎么画。坏处的圈和箭头在 ../chain.js
import { capture } from '../shift.js';
import { TOOLS, GR, PU } from './tools.js'; import { shots, marks as O, draw, tip, spin, heat } from '../chain.js';
import { Hud, store, link } from '../hud.js'; import { feel } from '../feel.js';
import { S as A } from './audio.js';
import { RACES, raceById, nextRace, recordsFor, registerFinish } from './races.js';
import { chooseRace, finishRace, closeRace } from './paddock.js';
import { MW, MH, objectiveFor, instruction, dashboard, lights } from './dash.js';
import { D0, WARN } from './sim.js';
import { G } from './game.js';
import { grip } from './bite.js';

const NAME = { belt: '皮带', lead: '点火线', spring: '弹簧' }, FACE = 'assets/v8/ye-', el = id => document.getElementById(id);
export const home = link('v8', {
  start: hard => UI.select(hard), show: () => G.show.start(),
  stop: () => G.show.stop(), mute: v => G.hud.setMute(v),
});

export const UI = {
  told: store.get('v8.told', {}),
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('v8.told', this.told); },
  flag(r) {
    const e=this.flagPanel;
    const title=G.burnt?'引擎退赛':r.won?'冲线领先':r.delta===0?'并列冲线':'落后渡鸦';
    e.firstChild.textContent=title;
    e.lastChild.textContent=G.burnt?'保护断油':Math.abs(r.delta).toFixed(1)+' 米';
    e.className='race-banner on'+(r.won?'':' behind');
  },
  init(ic, parts) {
    const e=this.flagPanel=document.createElement('div');
    e.className='race-banner'; e.setAttribute('aria-live','polite');
    e.append(document.createElement('strong'),document.createElement('b'));
    el('app').append(e);
    this.parts = parts;
    addEventListener('keydown', e => {
      if (!this.screen || e.code !== 'Escape' || e.repeat || e.defaultPrevented) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (this.screen === 'result') this.select(G.hard);
      else this.quit();
    }, true);
    this.app = el('app'); if (home.inside) G.host.next = () => { G.menu(true); this.st('menu'); this.hush(); home.send('next', { hard: G.hard0 }); }; const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '米', mini: [MW, MH], host: G.host, parts: GR, partner: { name: '小野', flip: ['加速', '减速'], face: { calm: FACE + 'calm.webp', alert: FACE + 'shout.webp', panic: FACE + 'shout.webp', joy: FACE + 'joy.webp' } } }); feel(G, A, { table: TOOLS, way: spin, hot: heat }); // 每件工具按下、干活、做完、失手的声音和震动，用公用的
    A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  st(s) { this.app.dataset.s = s; if(s!=='win') this.flagPanel.classList.remove('on'); }, lost(on) { this.app.classList.toggle('lost', on); },
  select(hard, selected) {
    if (G.show?.active) G.show.stop();
    closeRace(); this.screen='select';
    G.menu(true); this.lost(false); this.st('menu'); this.hush(); this.hud.score('brief');
    const records = recordsFor(store, hard);
    chooseRace({races:RACES.map(q=>raceById(q.id,hard)), selected:selected ?? nextRace(records), hard, records,
      onRace:id=>this.go(hard,id), onExit:()=>this.quit()});
  },
  go(hard, id = Number(new URLSearchParams(location.search).get('race')) || 1) {
    closeRace(); this.screen='';
    if (G.show?.active) G.show.stop();
    clearTimeout(this.ht); A.start(); this.lost(false); this.st('play');
    G.hard0 = !!hard; this.chapterFinish = false; G.start(hard,id);
  },
  hush() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (A.on && G.state === 'menu' && !G.show.active) A.x.suspend(); }, 700); },
  win() { this.st('win'); },
  record(r) {
    const already=Object.values(recordsFor(store,G.hard)).filter(r=>r.rank).length===5;
    this.flag(r);
    this.finish = registerFinish(store, G.hard, G.sim.race, G.burnt || G.sim.stopped ? null : r.delta);
    this.chapterFinish = r.won && this.finish.complete && (!already || G.raceId===5);
    // 只有集齐本难度五场胜利才盖第三章的印章。按决赛成绩盖章。
    if (!this.chapterFinish) {
      if(r.won && !this.finish.complete)home.send('progress',{episode:G.raceId,hard:G.hard});
      return;
    }
    const { rank, delta } = this.finish.records[5], score = Math.round((delta||0)*10);
    capture(store,'v8',this.hud.log.run,G.hard,rank,score);
    home.send('done', { hard:G.hard, rank, score });
  },
  result(r) {
    const hard=G.hard,id=G.raceId,race=G.sim.race;
    const {best,previous,complete,records} = this.finish;
    const again=()=>this.go(hard,id);
    const next=()=>{ closeRace(); this.screen=''; G.host.next(); };
    const advance = () => this.go(hard, complete ? id+1 : nextRace(records));
    G.state='done'; G.go('menu',.8); this.st('done'); this.lost(false); this.screen='result';
    A.quiet(); A.stamp();
    finishRace({race,hard,...r,best,previous,chapterFinish:this.chapterFinish,broken:G.burnt || G.sim.stopped,series:[...this.hud.log.run.series,r.delta],onRetry:again,
      onRaces:()=>this.select(hard,r.won ? nextRace(records) : id),
      onNext:r.won?(this.chapterFinish ? home.inside ? next : null : id<5 ? advance : null):null,
      onExit:()=>this.quit()});
  },
  quit() {
    closeRace(); this.screen='';
    if (!home.inside && !window.JH_BOT) { location.href='index.html'+location.search; return; }
    this.lost(false); G.menu(true); this.st('menu'); this.hush(); home.send('exit');
  },

  frame(dt) {
    if (G.hud.calling) this.flagPanel.classList.remove('on');
    if (G.state !== 'play') { this.hud.frame(dt, {}); return; } const s = G.sim, dark = G.dark, f = G.cur, near = !!f, see = dark || G.over ? [] : G.shown_(), top = dark ? null : G.lead(), spots = see.filter(x => (x !== f || !grip.t) && G.fog.of(x) < .6).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: G.view === 'all' && !near ? 22 : O.R(p, x), top: x === top }; }), bit = grip.t;
    const unit = f || top;
    // 低转让裂缝停止喷水。焊完才恢复出弯建议，不能让玩家照着箭头又把缝冲开。
    const welding = unit?.pressureWeld && (s.slow || unit.surge);
    const mustLift=!s.stopped&&!s.cut&&!G.e.stuck && (s.venting||s.wetTurn||welding);
    const pedal = unit?.pedal ?? (mustLift?true:null);
    const control = pedal==null ? null : pedal!==s.slow;
    // 排查暗漏会占住一只手。先让玩家看见压裂风险，留出收油的机会。
    const checkLeak=G.scan?.constructor.name==='Duct' && s.T>.62 && !s.still && !G.damage?.once.has('burst');
    const holdSpeed=s.slow && (s.bendVisible || !!G.scan || unit?.pressureWeld);
    const advice=holdSpeed && pedal==null ? '' : control!==null ? (control?unit?.prompt || (welding?'减速止水':s.venting?'泵进气':'路面湿'):'') :
      s.still>0 ? '' :
      s.slow ? null : G.cur?.surge ? '减速止水' : checkLeak ? '减速护管' :
      s.arc>.5 ? '防串火' : s.loaded && s.strain>.70 && !G.damage.once.has('strain') ? '减速护带' : null;
    const k = G.offer, sc = G.scan, aid = shots.look(!G.duel.active && !dark && !G.over && G.view === 'all'); // 蒸汽盖住的坏处不画圈，照样点得中
    this.hud.frame(dt, {
      race:s.race, main: Math.abs(s.d), record:s.d, ...objectiveFor(G), instruction:instruction(G), mile:G.mile,
      rate: s.vs, bar: .5+s.d/(2*D0), low:s.d<-.5, drop:s.slow && s.vs<-.2, mini:g=>dashboard(g,G), spots,
      act: G.over || G.shy ? null : { v: Math.min(1, s.T), line: WARN, on: s.slow, oilTurn:s.oilTurn, exit:s.exitSoon,
        want:control,command:pedal,advice, busy:s.stopped ? '牵引' : G.grid>0?'发车':s.cut>0?'断油 '+Math.ceil(s.cut):'', bend:s.bend>.35 || s.next<.8, stuck: s.stopped || G.grid>0 ? true : G.e.stuck ? '油门卡死，减不了速！' : s.cut > 0 ? '水温降下来才会恢复供油。' : '' }, // 头像那一圈就是水温
      part: k && !G.over && !dark ? { icon: this.parts[k.k], name: NAME[k.k], t: k.t, held: !!G.got } : null, // 小机器人手里拿着的新零件；夹走以后 held 为真
      cards: G.open_().map(x => ({ text: x.label, w: x===G.cur ? 1000 : Math.max(1e-6, G.gain(x) * (x.fx ? 1 : .01)), t: x })), tip: tip(bit), shots: shots.pips(),
      fog: G.fog.look(see), hunt: sc && sc.x.on ? sc.x.look : null, aid, // fog、hunt、aid 界面不用，自动测试看它们
      draw: p => {
        p.hot=undefined; // 正时、限速锁切到普通敲击，不能继承上一帧的节拍灯。
        if (sc && sc.x.on) sc.x.draw(p); if (G.found) { const q = G.scr(G.found); p.ring(q.x, q.y, 24, true); } const kw = G.faults.find(x => x.x && x.x.found && x.x.win); if (kw) kw.x.frame(p);
        if (aid && G.tool === PU && !bit && !shots.still && !near && !G.air) shots.draw(p); if (!G.close) G.fog.mark(p, see);
        if (!G.over && !dark && !(G.endT > 0)) draw(p, bit);
        lights(this.hud.g,G);
      },
    });
  },
};
