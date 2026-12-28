import { CHAPTERS, Shift, relic, portrait, capture, clock, pad } from './shift.js';
import { WORD } from './words.js';
import { GUIDE, nextAction } from './guidance.js';
import { openPractice, practiceMode } from './practice.js';
import { fieldGuide } from './field-guide.js';

// 在结算画面保留这一局的真实走势。横轴为操作时间，每格 0.6 秒。
function line(samples) {
  if(samples.length<2) return '';
  const high=Math.max(...samples), low=Math.min(...samples);
  const points=samples.map((x,i)=>[1+204*i/(samples.length-1),high===low?14:24-(x-low)/(high-low)*20]);
  const at=points[samples.indexOf(low)];
  const d=points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join('');
  return `<svg aria-hidden="true" viewBox="0 0 206 28" preserveAspectRatio="none">
    <path d="M0 5H206M0 15H206M0 25H206" stroke="#f2ddb82e" stroke-width=".6"/>
    <path d="${d}V28H1Z" fill="#f8c17320" stroke="none"/>
    <path d="${d}" stroke="#ffca7c" stroke-width="1.5"/>
    <circle r="2.5" cx="${at[0]}" cy="${at[1]}" fill="#ff653f" stroke="none"/></svg>`;
}

const turn = () => location.pathname.split('/').pop().split('.')[0];
export class Debrief {
  constructor(h,store){
    this.h=h; this.store=store; this.id=turn(); this.chapter=CHAPTERS[this.id];
    const top=h.end.querySelector('.h-top');
    const summary=document.createElement('div');
    summary.className='h-summary';
    summary.innerHTML=`<section class="run-story">
      <header><img alt=""><div><small></small><strong></strong></div></header>
      <div class="run-msg"></div></section><section class="run-data"></section>`;
    this.story=summary.querySelector('.run-story');
    this.stats=summary.querySelector('.run-data');
    h.end.querySelector('.h-row').before(summary);
    this.story.querySelector('header').append(top);
    this.story.append(h.end.querySelector('p'));
    if(this.chapter)this.story.querySelector('img').src=portrait(this.chapter);
    this.rail=h.root.querySelector('.h-rail');
    this.breakdown=document.createElement('header');this.breakdown.className='h-reminder';
    h.pz.prepend(this.breakdown);
    const practice=document.createElement('button');
    practice.className='h-o learn-tools';practice.type='button';practice.textContent='练习工具';
    practice.addEventListener('click',()=>{
      if(!h.paused)return;
      const spot=h.reading?.spots?.find(q=>q.top);
      const slot=h.tool>=0?h.tool:spot?[].concat(h.host.need(spot.t))[0]:0;
      openPractice(h.app,{tools:h.o.tools,slot,action:practiceMode(h.grip),
        feedback:done=>h.buzz(done?[12,35,16]:7)});
    });
    const help=this.help=document.createElement('button');
    help.className='h-o read-instruments';help.type='button';
    this.legend=document.createElement('dl');this.legend.className='h-legend';
    this.legend.id='field-guide';
    this.breakdown.after(this.legend);
    help.setAttribute('aria-controls',this.legend.id);
    help.addEventListener('click',()=>this.showLegend(this.legend.hidden));
    h.pz.querySelector('.h-row:last-child').append(help,practice);
    this.showLegend(false);
    this.ready();
  }
  showLegend(open){
    this.breakdown.hidden=open;this.legend.hidden=!open;
    this.help.textContent=open?'返回目标':'看懂仪表';
    this.help.setAttribute('aria-expanded',String(open));
    if(!open)return;
    const h=this.h, n=h.currentScene?.id??h.reading?.race?.id;
    this.legend.replaceChildren();
    for(const [key,info] of fieldGuide(this.id,n,h.reading?.shots?.n)){
      const term=document.createElement('dt'),desc=document.createElement('dd');
      term.textContent=key;desc.textContent=info;
      this.legend.append(term,desc);
    }
  }
  remind() {
    this.showLegend(false);
    const c=this.chapter;
    if(!c)return;
    const h=this.h, current=GUIDE[this.id];
    const inHand=h.grip.t || h.reading?.part || h.reading?.hunt;
    const live=(!inHand&&h.reading?.reminder) || nextAction(h,h.reading);
    const race=this.id==='v8' ? h.reading?.race : null;
    const stage=race||h.currentScene;
    const title=stage?c.code+'–'+stage.id+'　'+stage.title:c.title;
    this.breakdown.replaceChildren();
    for(const [tag,text] of [
      ['b',title+'　·　'+(h.hard?'严苛':'标准')],
      ['p',h.reading?.stageGoal || (stage ? stage.goal : current.goal)],
      ['small',live || stage?.hint || current.controls],
    ]){
      const node=document.createElement(tag);
      node.textContent=text;this.breakdown.append(node);
    }
  }
  ready() {
    this.run=new Shift(); this.lastAct=undefined; this.seen=new Set(); this.hint=null; this.lastTool=-1;
    this.assist=this.store.get('assist',true); this.stats.replaceChildren();
    this.reduced=this.store.get('motion',matchMedia('(prefers-reduced-motion:reduce)').matches);
    this.h.root.classList.toggle('reduced',this.reduced);
    this.h.root.classList.remove('h-link','h-window');
    this.h.root.style.removeProperty('--chain');
  }
  moveToNext(fault,step,tool,q) {this.run.transition(fault,tool,q);}
  hit(t,k) { this.run.grab(k); this.seen.add(k); }
  wrong(k) { if(k>=0) this.run.wrong(); this.hintTime=9; }
  suggest(t,k) {
    if(this.hint!==t||this.lastTool!==k) {
      this.hint=t; this.lastTool=k;this.hintTime=0;
    }
    return k>=0 && (!this.seen.has(k) || (this.assist && this.hintTime>=2.5));
  }
  tick(dt,d) {
    const h=this.h, r=this.run;
    if(!h.on || h.paused || h.calling || h.frozen || !Number.isFinite(d.main))return;
    if(this.lastAct!==d.act?.on){
      if(this.lastAct!==undefined && d.act?.on!==undefined) r.turns++;
      this.lastAct=d.act?.on;
    }
    const busy=!!h.grip.t;
    r.tick(dt,d,busy);
    if(!busy && this.hint && h.host.ready()) this.hintTime+=dt;
    const lit=r.window>0 && !busy && !!(d.cards?.length||d.spots?.length) && !d.seeing;
    h.root.classList.toggle('h-window',lit);
    if(lit) {
      const step=Math.ceil(r.window*20);
      if(step!==this.step){this.step=step; h.root.style.setProperty('--chain',String(step/68));}
    }
    if(r.cool===0)h.root.classList.remove('h-link');
  }
  rate(q,combo) {
    const h=this.h, r=this.run, tool=h.tool;
    if(!r.rate(q,tool,combo))return WORD[q]+(combo>1?' ×'+combo:'');
    r.cool=.42; h.root.classList.add('h-link');
    h.buzz([9,34,16]);
    return this.id==='v8' ? '换手连修' : '连修 +'+Math.min(200,40*r.chain);
  }
  show(win,score,rank,report){
    const {h,stats,id,run:r,chapter:c,store}=this;
    if(!c)return;
    const data=r.summary(), low=Number.isFinite(r.minimum)?Math.round(r.minimum):r.series.length?Math.min(...r.series):null;
    const scene=h.currentScene;
    if(win && (!scene || report?.complete)){
      capture(store,id,r,h.hard,report?.rank||rank,report?.score||score);
      const chip=h.end.querySelector('.h-find');
      if(chip){chip.classList.remove('gone'); chip.src=relic(id);chip.alt='纪念章 '+c.code;}
    }
    const graph=line(r.series);
    const chapter=scene ? c.code+'–'+scene.id+'　'+scene.title : c.title;
    const ending=scene ? win ? scene.ending : h.reading?.failHint || scene.hint || scene.goal : win ? c.proof : c.hint;
    this.story.querySelector('small').textContent=c.name+'　·　'+c.role;
    this.story.querySelector('strong').textContent=chapter;
    this.story.querySelector('.run-msg').textContent=ending;
    const meter=h.reading?.recordMeter || h.reading?.measure || c.meter;
    const reading=meter==='封塔倒计时'?'封塔还剩':meter==='距礁石'?'离礁最近':meter==='火距'?'山火最近':meter==='高度'?'最低高度':meter==='领先积水'?'最少领先':meter+'最低';
    const unit=h.reading?.recordUnit ?? h.reading?.unit ?? h.o.unit ?? '';
    stats.innerHTML=`<header><span>用时</span><b>${clock(data.time)}</b></header>
      ${graph?`<div class="curve">${graph}<span>${reading}<b>${low}${unit}</b></span></div>`:''}
      <div class="quality"><span>精准<b>${data.perfect}</b></span><span>最高连击<b>${data.combo}</b></span><span>换手连修<b>${data.links}</b></span></div>`;
  }
}
