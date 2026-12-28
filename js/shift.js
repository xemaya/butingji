// 每章独立成篇，结尾只记该章的胜利。序号用于奖章和旧版存档迁移。
export const CHAPTERS = {
  engine: {code:'01',title:'飞越雪山送药',name:'阿岚',face:'lan',meter:'距离',role:'邮航飞行员',hook:'大雪封了山。渡鸦要接管邮路，阿岚却刚刚接到诊所的电话。那里的药只够用到今晚。',proof:'医生接过药箱，递回来一张字条。上面写着“明天照飞”。',hint:'从最后一个亮缸往两边修。进雨里滑翔。'},
  sub: {code:'02',title:'沉船里的证人',name:'老周',face:'zhou',meter:'航程',role:'救援潜航员',hook:'渡鸦说海上的油是救援队漏的。老周把推进器一关，沉船里传来三声敲击。',proof:'镜头对准了浮出水面的样本箱。广播哑了，舱里又传来三声敲击。',hint:'绿线够不够到下一块石头？悬停补好漏口，能推得更远。'},
  v8: {code:'03',title:'八号车的复仇',name:'小野',face:'ye',meter:'车距',role:'赛车手',hook:'三年前，渡鸦让爸爸丢了冠军。今天，小野开着爸爸的八号车，挑战十七号。',proof:'冠军回来了。爸爸笑了一声。“下一场，让我开。”',hint:'收油让水停喷，再焊水箱。'},
  tbm: {code:'04',title:'地底的求救声',name:'陆禾',face:'lu',meter:'领先积水',role:'盾构机司机',hook:'隔壁隧道塌了，地下传来敲击声。照渡鸦的图往前挖，怎么一点土都没有？',proof:'阳光照进来，两名工友一起走出了隧道。',hint:'见石渣继续推，空转没土就停下来。'},
  fan: {code:'05',title:'雪原紧急空投',name:'林姐',face:'lin',meter:'高度',role:'救援机驾驶员',hook:'雪崩埋住了营地。救援车就在机舱里，渡鸦的无人机却封住了翻山的近路。',proof:'两顶白伞落在雪地里。风雪中，两对车灯朝埋住的帐篷开了过去。',hint:'看火往哪烧。火舌舔到油管，先灭火。'},
  mech: { code: '06', title:'火海上的断桥', name: '石叔', face: 'shi', meter: '主缆承力', role: '机甲驾驶员', hook:'矿区起火，救援车压穿了桥板。舱外全是毒烟，十二个矿工一个也下不来。渡鸦的限重锁偏偏卡在这时。', proof:'十二盏灯都移到了接应车上。“老石，你那条腿呢？”“回头捡。”', hint: '撑住，腿抬起来才拔得动。快撑不住就落脚。' },
  fusion: {code:'07',title:'停电的寒夜',name:'叶宁',face:'ning',meter:'供电',role:'夜班值守员',hook:'零下四十度，全城断电，八个区的暖气都停了。隔江望去，渡鸦的机房灯火通明。',proof:'江两岸冒起白汽。电话那头，妈妈笑了。“宁宁，暖气烫手了。”',hint:'稳环把磁靴拉回来，再送电。'},
  rocket: {code:'08',title:'坠落的空间站',name:'唐工',face:'tang',meter:'航程',role:'航天总工程师',hook:'渡鸦回收船一拉，没脱开的废舱把空间站也拽了下来。六个人还在站里。今天的货运飞船，得先去救人。',proof:'朝阳照亮六扇窗。“唐工，货还送吗？”“送。你们六个，都来签收。”',hint:'点火看漏在哪，关火再去修。'},
};
const FACES = {lan:'engine/lan-calm',zhou:'sub/zhou-calm',ye:'v8/ye-calm',lin:'crew/lin-calm',shi:'crew/shi-calm',lu:'crew/lu-calm',ning:'crew/ning-calm',tang:'crew/tang-calm'};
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
