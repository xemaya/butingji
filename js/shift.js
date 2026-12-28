// 每章独立成篇，结尾只记该章的胜利。序号用于奖章和旧版存档迁移。
export const CHAPTERS = {
  engine: {code:'01',title:'山谷邮路',name:'阿岚',face:'lan',meter:'距离',role:'邮航飞行员',hook:'渡鸦想买下这条邮路。药箱刚上飞机，停航令就追到了机库。阿岚，你还飞吗？',proof:'村医在药箱的回执上写了四个字。“明天照飞。”',hint:'看右上的虚线。爬升攒够高度，再滑翔检修。'},
  sub: {code:'02',title:'沉默的证人',name:'老周',face:'zhou',meter:'航程',role:'救援潜航员',hook:'渡鸦说海上的油是救援艇漏的。老周潜到海沟边，听见沉船里有人在敲门。',proof:'渡鸦正在岸上念悼词，老周冒出了水面。镜头拍到了两管污水和那块漆皮。',hint:'绿线够不够到下一块石头？悬停补好漏口，能推得更远。'},
  v8: {code:'03',title:'八号车的申诉',name:'小野',face:'ye',meter:'车距',role:'赛车手',hook:'三年前，渡鸦说八号车违规。今天，小野开着父亲那辆车回来了。赢了，才轮得到他说话。',proof:'直播镜头前，两道 K 印对上了。裁判刚把名次还给父亲，老爷子就来讨车钥匙。',hint:'收油让水停喷，焊完了再把距离抢回来。'},
  tbm: {code:'04',title:'空白地层',name:'陆禾',face:'lu',meter:'领先积水',role:'盾构机司机',hook:'渡鸦说楼里早没人了。陆禾抬头一看，三楼有盏灯在晃。地下还传来了敲击声。',proof:'工友抱着原图走出隧道。陆禾抬头看了一眼，三楼那盏灯稳稳地亮着。',hint:'空转就停，刀盘发沉就接着往前钻。积水还在追。'},
  fan: {code:'05',title:'穿过封锁',name:'林姐',face:'lin',meter:'高度',role:'救援机驾驶员',hook:'救援队就坐在后舱。渡鸦说飞机冻住了，非要林姐去他们的货场迫降。',proof:'追兵撞在了一起。林姐把救援队送到了雪原，跑道尽头就是营地。',hint:'加速让冰化开，快到红线就减速。'},
  mech: { code: '06', title: '最后一步', name: '石叔', face: 'shi', meter: '主缆承力', role: '机甲驾驶员', hook: '山火烧断了下山的路。渡鸦要石叔扔下救生舱，不然就锁死机甲的腿。', proof: '机甲踏上对岸，桥在身后塌了。救生舱的窗户，一扇都没黑。', hint: '腿压着的时候，锁销拔不动。' },
  fusion: {code:'07',title:'不落的太阳',name:'叶宁',face:'ning',meter:'供电',role:'夜班值守员',hook:'渡鸦掐断了外线，逼市里签下独家供电合同。叶宁第一次独自守夜。九楼那扇窗，还亮着吗？',proof:'黑缆已经剪断，八片街区的灯全亮了。老城九楼那扇窗也亮着。',hint:'光快贴墙就稳环，退回去再送电。'},
  rocket: {code:'08',title:'最后的频段',name:'唐工',face:'tang',meter:'航程',role:'航天总工程师',hook:'渡鸦掐断了山里的电台。唐工找到一枚旧火箭，想把最后一段求救信号送出去。',proof:'松岭村，六副担架，从东边进。接到消息的救援队已经翻过了山口。',hint:'点火看漏在哪，关火再去修。'},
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
