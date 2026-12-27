// 每章独立成篇，结尾只记该章的胜利。序号用于奖章和旧版存档迁移。
export const CHAPTERS = {
  engine: {code:'01',title:'山谷邮路',name:'阿岚',face:'lan',meter:'高度',role:'邮航飞行员',hook:'渡鸦集团要买断山谷邮路。停航令下达时，最后一箱药已经装上阿岚的邮机。',proof:'药箱送达，假的停航令上了电台。山谷保住了自己的邮路。',hint:'看右上角的亮缸，先修旁边那一只。'},
  sub: {code:'02',title:'沉默的证人',name:'老周',face:'zhou',meter:'余深',role:'救援潜航员',hook:'渡鸦集团撞沉救援艇，又把海沟里的污油赖在它身上。老周得先找到活着的目击者。',proof:'老周在发布会镜头前浮出水面。幸存者、漆皮和油样把渡鸦的谎言拆穿了。',hint:'关门隔水，开门转移人员。'},
  v8: {code:'03',title:'八号车的申诉',name:'小野',face:'ye',meter:'车距',role:'赛车手',hook:'父亲被判违规的第三年，小野把八号车开回渡鸦集团的赛道。只有冠军能在直播席发言。',proof:'小野带着缸里的封签站上领奖台。裁判撤销了父亲的处罚，渡鸦的车检记录遭到查封。',hint:'入弯减速，出弯加速。失去领先仍有机会追回来。'},
  tbm: {code:'04',title:'空白地层',name:'陆禾',face:'lu',meter:'地面稳定度',role:'盾构机司机',hook:'渡鸦集团说楼下全是岩石。陆禾手里的刀盘突然变轻了，耳机里传来三声敲击。',proof:'陆禾救出了工友。两只夹子和原始地层记录，迫使渡鸦承认违规施工。',hint:'先看地面的反应。压力偏高就排土。'},
  fan: {code:'05',title:'穿过封锁',name:'林姐',face:'lin',meter:'速度余量',role:'救援机驾驶员',hook:'渡鸦集团宣布雪原上空封航。林姐载着救援队，收到一条只准去渡鸦货场的指令。',proof:'追兵扑了空。救援机落地时，雪地里的第一盏手灯亮了。',hint:'用发动机的热化冰，留意即将到来的尾流。'},
  loco: {code:'06',title:'火线专列',name:'石叔',face:'shi',meter:'火距',role:'机车司机',hook:'山火逼近，渡鸦集团却接管了疏散专线。石叔看到红灯下面，还有一盏工人架起的绿灯。',proof:'列车赶在火线前通过大桥。工人公开了假调令，渡鸦失去了专线。',hint:'蓄汽和放汽要跟着站台信号、弯道和坡度切换。'},
  clock: {code:'07',title:'不灭的灯塔',name:'阿澈',face:'che',meter:'距礁石',role:'引航员',hook:'渡鸦集团想让船都去它经营的废港。阿澈要靠旧航海钟，查出究竟是灯塔慢了还是浮标动了。',proof:'三艘船驶过暗礁。拖索上的铅封指向渡鸦，无人灯塔的灯一秒也没错。',hint:'点左舵或右舵避开礁石，另一只手跟灯号敲钟。'},
  rocket: {code:'08',title:'最后的频段',name:'唐工',face:'tang',meter:'燃料',role:'航天总工程师',hook:'渡鸦集团要封掉灾区最后一条公共通信线路。唐工把临时中继装上了旧火箭。',proof:'求救信号传遍全网，救援队抵达。渡鸦交出了中继站。',hint:'关火才能发信，火箭掉低了就点火。'},
};
const FACES = {lan:'engine/lan-calm',zhou:'sub/zhou-calm',ye:'v8/ye-calm',lin:'crew/lin-calm',shi:'crew/shi-calm',lu:'crew/lu-calm',che:'crew/che-calm',tang:'crew/tang-calm'};
export const portrait=c=>'assets/'+FACES[c.face]+'.webp';
export const relic=id=>CHAPTERS[id] ? 'assets/crew/badge-'+id+'.svg' : '';
export const pad = n => String(n).padStart(2, '0');
export const clock = s => pad(Math.floor(s / 60)) + '′' + pad(Math.floor(s % 60)) + '″';
export function storyTarget(rows,last) {
  const missing=rows.findIndex(r=>!r.n && !r.h);
  if(missing>=0)return missing;
  return Math.max(0,rows.findIndex(r=>r.id===last));
}
const safe = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;

// 计时只用游戏本身的 dt。对话、选单和抢救间的演出不吃掉下一次换工具的机会。
export class Shift {
  constructor() {
    this.time = this.active = this.perfect = this.total = this.chain = this.longest = this.links = this.misses = 0;
    this.window = this.cool = 0;
    this.last = this.bound = -1;
    this.tools = new Set();
    this.series = [];
    this.pending = false; this.points = 0; this.steps = 0; this.crisis=0; this.turns=0;
  }
  tick(dt, d, engaged) {
    if (!(dt > 0) || !Number.isFinite(d.main)) return;
    this.time += dt;
    const value=d.record??d.main;
    if(Number.isFinite(value))this.minimum=Math.min(this.minimum??Infinity,value);
    if (this.series.length === 0 || this.time >= this.nextSample) {
      this.series.push(Math.round(d.record ?? d.main)); this.nextSample = this.time + .6;
      if (this.series.length > 900) this.series.shift();
    }
    this.cool = Math.max(0, this.cool - dt);
    if (d.seeing || d.notes?.length || !d.cards?.length && !d.spots?.length && !engaged) return;
    this.active += dt;
    if(d.low || d.drop || d.cards?.length>=2) this.crisis+=dt;
    if (this.window && !engaged) this.window = Math.max(0, this.window - dt);
  }
  closeMeter(value) {
    if(!Number.isFinite(value))return;
    this.minimum=Math.min(this.minimum??Infinity,value);
    this.series.push(Math.round(value));
  }
  wrong() { this.pending = false; this.bound = -1; this.window = this.chain = 0; this.misses++; }
  grab(tool) {
    this.bound = tool;
    this.pending = this.window > 0 && this.last >= 0 && tool !== this.last;
  }
  // 同一个故障中真正的换手也可接上。回退重做不能在同一处反复刷分。
  transition(fault, tool, quality) {
    if(tool<0 || !fault) return;
    this.tools.add(tool); this.steps++;
    if(quality<3) {this.pending=false;this.window=0;this.chain=0;return;}
    if(this.pending && this.bound===tool && tool!==this.last && this.window>0) {
      this.chain=Math.min(9,this.chain+1);
    } else this.chain=1;
    this.pending=false; this.last=tool; this.bound=-1; this.window=3.4;
  }
  rate(q, tool, combo) {
    if (tool < 0) tool = this.bound;
    this.total++;
    if (q === 4) this.perfect++;
    if (tool >= 0) this.tools.add(tool);
    this.longest = Math.max(this.longest, safe(combo));
    const link = q >= 3 && this.pending && this.bound === tool && tool !== this.last && this.window > 0;
    this.chain = link ? this.chain + 1 : q >= 3 ? 1 : 0;
    this.pending = false;
    if (link) {this.links++;this.points+=Math.min(200,40*this.chain);}
    this.window = this.chain && tool >= 0 ? 3.4 : 0;
    this.last = tool;
    return link;
  }
  summary() {
    return { time: Math.round(this.time), perfect: this.perfect, total: this.total, combo: this.longest,
      links: this.links, tools: this.tools.size, misses: this.misses, bonus: this.points, crisis: Math.round(this.crisis), turns:this.turns };
  }
}

// 同一次结算只由本关写记录，主界面沿用旧的 best.*。旧存档不会虚构手势数据。
export function capture(store, id, run, hard, rank, score) {
  if (!Object.prototype.hasOwnProperty.call(CHAPTERS,id) || !/^[SABC]$/.test(rank) || run.saved) return;
  run.saved = true;
  const key = 'shift.' + id, old = store.get(key, null), now = run.summary();
  store.set(key, {
    wins: safe(old?.wins) + 1, combo: Math.max(safe(old?.combo), now.combo),
    links: Math.max(safe(old?.links), now.links), precise: safe(old?.precise) + now.perfect,
    clean: !!old?.clean || (now.misses === 0 && now.total > 0 && now.tools >= 4),
    last: { ...now, hard: !!hard, rank, score: safe(score) }
  });
  store.set('shift.last', id);
}
export function achievements(records) {
  const n = records.filter(x=>x.n || x.h).length;
  const count = f => records.filter(f).length;
  const max = k => Math.max(0,...records.map(x=>safe(x.stats?.[k])));
  const badge = (name, detail, actual, goal) => ({name, detail, value:Math.min(actual,goal), goal, done:actual >= goal});
  return [
    badge('第一通电话', '救回一台机器', n, 1),
    badge('一气呵成', '单局达到八连击', max('combo'), 8),
    badge('左右开弓', '单局完成四次换工具连修', max('links'), 4),
    badge('眼准手稳', '用过四种工具且没拿错一次', count(x=>x.stats?.clean), 1),
    badge('金手指', '累计完成一百次精准操作', records.reduce((a,x)=>a+safe(x.stats?.precise),0), 100),
    badge('分秒必争', '在严苛难度修好任意机器', count(x=>x.h), 1),
    badge('八次胜利', '赢得八章的纪念章', n, 8),
    badge('全线免检', '八关都取得 S 评级', count(x=>x.n?.rank==='S'||x.h?.rank==='S'), 8)
  ];
}
