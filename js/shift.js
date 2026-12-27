// 八台机器共用一段经历。只有打完一关才记入，浏览、重试和演示不会推进故事。
export const CHAPTERS = {
  engine: { code: 'T', title: '迟到的邮件', name: '阿岚', face: 'lan', meter: '高度', role: '邮航飞行员', hook: '雷雨里的邮机上，有一只寄给你的旧箱子。', proof: '师傅的工具箱里，压着一张海图。', hint: '把风送到过热的一边。焊后用液氮枪来回涂。' },
  sub:    { code: 'A', title: '海沟来电', name: '老周', face: 'zhou', meter: '余深', role: '潜航员', hook: '海图的尽头，老周捞起一只铁盒。深潜器却浮不起来了。', proof: '铁盒里只有账本的封皮，完整的账在鸦牌厂。', hint: '先抢回供电。水跨过黄线前，隔开进水舱。' },
  v8:     { code: 'K', title: '最后五圈', name: '小野', face: 'ye', meter: '领先', role: '赛车手', hook: '鸦牌厂只请冠军入场。陪小野赢下五场，找到师傅退赛的真相。', proof: '铜圈证明师傅的车被动过手脚。小野带着冠军通行证，冲进了塌方的厂区。', hint: '弯里点减速让水温回落，出弯立刻加速。' },
  tbm:    { code: 'E', title: '地下回声', name: '小野', face: 'ye', meter: '地面稳定度', role: '救援队员', hook: '厂区地面开裂了。林姐和工友被困在另一头，小野要给他们打通一条路。', proof: '刀盘破开最后一层岩壁。林姐抱着账本，赶上了最后一架运输机。', hint: '指针偏低就推进，偏高就排土。尽量留在中间。' },
  fan:    { code: 'O', title: '穿过风暴', name: '林姐', face: 'lin', meter: '速度余量', role: '运输机驾驶员', hook: '雷暴吞没了运输机。一台引擎已经停了，另一台也在剧烈颤动。', proof: '飞机穿出了云层。林姐翻到账本最后一页，港口的末班车马上发车。', hint: '速度低就加速，温度高就减速。等扇叶转进窗口。' },
  loco:   { code: 'V', title: '火线过桥', name: '石叔', face: 'shi', meter: '火距', role: '火车司机', hook: '通往海港的最后一班车，正被山火追上。', proof: '阀里藏着船名。阿岚去接船了，她缺一只准钟。', hint: '一手修，一手放汽。过坡顶再放空滑行。' },
  clock:  { code: 'E', title: '丢失的一拍', name: '阿岚', face: 'lan', meter: '距礁石', role: '领航员', hook: '礁群里，两声滴答对不上。领航船正在偏离航道。', proof: '晨雾散了。发射船传来师傅的声音。', hint: '船会向前走。点左或右绕开礁石，空出另一只手修钟。' },
  rocket: { code: 'R', title: '交班', name: '师傅', face: 'master', meter: '燃料', role: '急诊室创办人', hook: '三年没响过的频道接通了。师傅正在火箭上。', proof: '“以后急诊室归你。门口那盏灯，记得留给我。”', hint: '霜重就省油，喷管变红再降温。关火后先救点火口。' },
};
const FACES={lan:'engine/lan-calm',zhou:'sub/zhou-calm',ye:'v8/ye-calm',lin:'crew/lin-calm',shi:'crew/shi',master:'rocket/story/shifu-calm'};
export const portrait = c => 'assets/'+FACES[c.face]+'.webp';
export const relic = id => CHAPTERS[id] ? `assets/crew/ring-${CHAPTERS[id].code.toLowerCase()}.svg` : '';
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
    badge('接班人', '收齐八枚铜圈', n, 8),
    badge('全线免检', '八关都取得 S 评级', count(x=>x.n?.rank==='S'||x.h?.rank==='S'), 8)
  ];
}
