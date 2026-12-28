// 火车上的石叔。每场都能单独进入。
export const scripts={
  1:{
    opening:[
      {text:'山火都到村口了，渡鸦集团还封着专线！',mood:'alert'},
      {text:'瞧，红灯底下那点绿光！我徒弟打的。'},
      {text:'他亮一次灯，我就放汽回一声。'},
    ],
    ending:[
      {text:'三声汽笛，他听见了！',mood:'joy'},
      {text:'老伙计，咱们接人去！'},
    ],
    steps:['修好汽笛','回第一声','查汽路','回第二声','赶到道岔','回第三声'],
  },
  2:{
    opening:[
      {text:'站长叫我往北开？北坡早烧着了！'},
      {text:'这签名是渡鸦伪造的。咱们走旧线！',mood:'alert'},
      {text:'看右上角。白点碰黄线，就点放汽。'},
    ],
    ending:[
      {text:'最急的弯也过了！',mood:'joy'},
      {text:'那张调令别扔，我要找站长对一对。'},
    ],
    steps:['开上旧线','过右弯','修好轮子','过左弯','赶往车站','过急弯'],
  },
  3:{
    opening:[
      {text:'站台上还有那么多人，就等咱这趟车了。'},
      {text:'坏了，渡鸦锁了刹车，想让我冲过站！',mood:'panic'},
      {text:'先试一回。右上白点到黄线，点放汽。'},
    ],
    ending:[
      {text:'门关好了吧？后头那股烟又追上来了。',mood:'joy'},
      {text:'坐稳喽。石叔这就带你们过桥！'},
    ],
    steps:['修刹车','试刹车','找漏气处','给刹车打气','停靠站台','接人上车'],
  },
  4:{
    opening:[
      {text:'人都上车了，火也跟上来了！',mood:'panic'},
      {text:'主阀怎么拧不动？得停汽才能拆开看。'},
      {text:'前头有个下坡。趁车往下滑，咱们动手。'},
    ],
    ending:[
      {text:'过桥了！车厢里都好吧？',mood:'joy'},
      {text:'小家伙，想拉汽笛？来，够得着吗？'},
      {text:'一、二、三……我徒弟在对岸接咱们呢！',mood:'joy'},
    ],
    steps:['甩开山火','爬出山谷','冲出火场','爬上山坡','借坡拆锁','冲过大桥'],
  },
};

export function status(s,f){
  const d=s.route,p=d.phase;
  if(d.job==='signal')return p==='lit'?'放汽回笛':p==='sound'?'汽笛响了':p==='clear'?'蓄汽收笛':'看绿灯';
  if(d.job==='bend'){
    if(p==='escape')return '稳住车轮';
    if(p==='exit')return '出弯提速';
  }
  if(d.job==='brake'){
    if(p==='depart')return '蓄汽开车';
    if(p==='reverse')return '退回黄线';
    if(p==='doors')return '接人上车';
    if(p==='parked')return d.stops===1?'刹得住了':s.stage===6?'锁住刹车':'停稳了';
  }
  if(s.dump)return s.crest>0?'爬上坡顶':'放空锅炉';
  if(s.lastSpan!=null)return s.lastSpan<=0?'全车过桥':'车尾还差'+Math.ceil(s.lastSpan)+'米';
  if(s.empty)return '借坡拆锁';
  if(s.ep===4&&s.stage===3&&s.gust>0)return s.outrunning?'正冲出火场':'甩开火线';
  if(f&&!f.done){
    if(f.id==='Sand')return '敲通沙管';
    if(f.id==='Pin')return f.restart?'带动轮子':'敲紧连杆销';
    if(!d.job&&s.ep<4){
      if(f.blind)return '找漏汽的阀';
      if(f.id==='Cup')return '给车轴上油';
      if(f.id==='Block')return '扑灭明火';
      if(f.id==='Nut')return '拧紧汽管';
      if(f.id==='Nozzle')return '修好缸盖';
      if(f.jet)return '补好汽室';
    }
  }
  return scripts[s.ep].steps[Math.max(0,s.stage-1)];
}
