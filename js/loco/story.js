// 四场只用石叔和车站的人。每场都能从选关页直接进入。
export const scripts={
  1:{
    opening:[
      {text:'山火逼近，渡鸦却把撤离专线封了。',mood:'alert'},
      {text:'红灯是假的！看下方的绿灯。'},
      {text:'绿灯亮一次，我就放汽回一声。'},
    ],
    ending:[
      {text:'三声都听见了！道岔扳过来了。',mood:'joy'},
      {text:'老伙计，咱们去接人！'},
    ],
    steps:['修好汽笛','应第一声','接通汽路','应第二声','清掉堵塞','应第三声'],
  },
  2:{
    opening:[
      {text:'调令要我开往北坡。北坡早烧着了。'},
      {text:'渡鸦连站长的签名都敢伪造！',mood:'alert'},
      {text:'走旧线，右上指针碰到黄线就放汽。'},
    ],
    ending:[
      {text:'三道弯都绕过去了！',mood:'joy'},
      {text:'工人把真调令送来了。站台就在前头。'},
    ],
    steps:['开上旧线','过第一弯','清理沙管','过第二弯','补好管路','过急弯'],
  },
  3:{
    opening:[
      {text:'站台上全是等着撤离的人。'},
      {text:'渡鸦锁了刹车，想让我们冲过站！',mood:'panic'},
      {text:'先试刹车。右上指针碰到黄线就放汽。'},
    ],
    ending:[
      {text:'站台上的人一个都没落下。',mood:'joy'},
      {text:'工人也带上了渡鸦发的假调令。'},
    ],
    steps:['修刹车','试刹车','补气路','二次充气','对准站台','接人上车'],
  },
  4:{
    opening:[
      {text:'人都上车了，山火就追在车尾！',mood:'panic'},
      {text:'渡鸦把锁藏进了锅炉。',img:'assets/loco/sighting.webp'},
      {text:'前面有下坡。放空锅炉，借坡滑过去。'},
    ],
    ending:[
      {text:'最后一节也过桥了！人都平安。',mood:'joy'},
      {text:'工人把假调令和锁上的印记一起播了出去。'},
      {text:'渡鸦被赶出了专线。车站又归大家了。',mood:'joy'},
    ],
    steps:['甩开山火','润滑车轴','稳住锅炉','爬上山坡','借坡拆锁','冲过大桥'],
  },
};

export function status(s){
  const d=s.route,p=d.phase;
  if(d.job==='signal')return p==='lit'?'放汽回笛':p==='sound'?'汽笛应答':p==='clear'?'收笛蓄汽':'看绿灯';
  if(d.job==='bend'){
    if(p==='escape')return '稳住车轮';
    if(p==='exit')return '出弯提速';
  }
  if(d.job==='brake'){
    if(p==='depart')return '蓄汽开车';
    if(p==='reverse')return '退回黄线';
    if(p==='doors')return '等人上齐';
    if(p==='parked')return d.stops===1?'试刹合格':s.stage===6?'锁住刹车':'站台停稳';
  }
  if(s.ep===2 && s.stage===3 && !s.clearedSand)return '清理沙管';
  if(s.dump)return s.crest>0?'等到坡顶':'排空锅炉';
  if(s.lastSpan!=null)return s.lastSpan<=0?'全车过桥':'还差'+Math.ceil(s.lastSpan)+'米';
  if(s.empty)return '滑行拆锁';
  return scripts[s.ep].steps[Math.max(0,s.stage-1)];
}
