// 各章主角自己的记录。只展示赢过的场次，查看手记不改变进度。
import { CHAPTERS, pad, portrait } from './shift.js';
import { readEpisodes } from './episode.js';
import { recordsFor, RACES } from './v8/races.js';
import { sceneOf } from './stories.js';

export const NOTES={
  engine:[
    ['玻璃杯里的油','起飞前我留了一杯油。对着闪电一照，杯底有半指水。刚才给我加油的那个人，劝我把飞机卖给渡鸦。'],
    ['风向录音','我把油门旁的录音键按下去，请塔台再报一次风。那人又说向左。挡风玻璃上的雨，一道道往右跑。'],
    ['一箱河石','补给箱里的石头和火花塞一样重。出库单上盖的是村邮局的章。可那些空白单据，上个月就报失了。'],
    ['盖错的戳','钢楔上那只缺了角的鸦，和停航令上的一模一样。村医在回执背面写了四个字，“明天照飞”。'],
  ],
  sub:[
    ['第二道敲门声','第一个人进来了。我正要关门，门板上又响了两下。他回头对我说，师父还在外面。'],
    ['两层漆','样本拿上来时，我的手套蹭掉了一层新漆。底下那只黑鸟露了头。救援队的编号才刷上去不久。'],
    ['被拽走的灯','我听着海水滴在样本箱上，没敢动扳手。等那束光突然往回一甩，我才让他们把箱子收进来。'],
    ['发布会','他们正给救援队念悼词。我让第二个进舱的老头先爬出去，他对着一排镜头举起了那块漆皮。'],
  ],
  v8:[
    ['剪口','有人问我，赢第一场是什么感觉。我一直在想那截点火线。橡胶发黑，里面的铜却切得齐齐整整。'],
    ['紫漆样片','碎片刮破了水箱。那点紫漆和断线上的一模一样。出发前，只有渡鸦的车检台碰过这两个地方。'],
    ['父亲的左弯','三年前他们说父亲在左弯犯了错。今天我在同一个弯听见了干磨声。那两个固定孔，有人用锉刀动过。'],
    ['缸里的封签','我的发动机熄了，耳机里还响着十七号的计时。拆盖时我把封签号念给父亲听。他那边传来翻纸的声音。'],
    ['八号车的原件','领奖台上，我把封签按在旧车检单的空格里。直播镜头推近了。父亲凑近话筒。“下一场让我开。”'],
  ],
  tbm:[
    ['空白地层','图纸上写着整块硬岩，刀盘却轻得像在空转。我停下推进，第一次听见了工人敲管子的声音。'],
    ['楼脚的粉笔线','左边卸载时，楼脚那道粉笔线慢慢对上了。工地外面有人守着那条线，等我告诉她能不能回家。'],
    ['内门','门开了一条缝，一卷图纸先伸了出来。那两个人把原始记录缝进了工作服，图上四处空洞一处不少。'],
    ['卡住的指针','我盯着楼脚走完最后一段，把两只夹子和原始记录交给了调查员。外面的人跑过去抱住了第二个出来的工友。'],
  ],
  fan:[
    ['结冰的探头','我把那份通告的时间对了三遍。渡鸦说我们全机结冰时，我们还没飞进第一朵云。'],
    ['云里的黑影','对方叫我跟紧引导机。它连续三次从我们前面横切。每一次，机舱里担架上的扣子都绷得笔直。'],
    ['后舱的掌声','扇叶又转起来时，后舱有人拍起了手。无线电里安静了两秒，渡鸦又发了一遍去货场的指令。'],
    ['第一盏手灯','我用尾焰引开第一架，又收油让后面两架撞在了一起。雪地上亮起一盏手灯，接着整条跑道都亮了。'],
  ],
  loco:[
    ['三声汽笛','我带过的学徒知道，绿灯亮一下，我就回一声汽笛。第三声响过，那小子真把道岔扳过来了。'],
    ['两份调令','假调令上连老站长的签字都学得像。他们漏了一件事。旧线过了第三个弯，还有条近道能进站。'],
    ['站台边的白线','刹车响了一声，第一道门对上了站台。最后上来的是个提鸟笼的孩子。他问我会不会把车开回家。'],
    ['过桥','等最后一节车厢过了桥，我把锁交给站长，让那孩子拉响了汽笛。整整三声。桥那头，我的学徒用绿灯回了三下。'],
  ],
  clock:[
    ['多出的一拍','我小时候常趴在窗边数灯号。两闪，一停。那晚岸上的灯没错，海面上多了一下。'],
    ['盐水线','我沿着盐渍摸到一根绷紧的钢索。浪退了，它还在往前跑。浮标在被人拖着走。'],
    ['一枚铅封','船身贴着两道移动的标门。我腾出一只手夹下铅封，上面压着渡鸦废港的泊位号。'],
    ['灯塔准点','最后一条船过礁后，船长在无线电里问谁校准了灯塔。我说没人。它一直都很准。'],
  ],
  rocket:[
    ['最后一次呼叫','我在封塔前收到一截没发完的求救信号。把中继绑上旧火箭时，台里的小姑娘还握着发报键。'],
    ['反方向的震动','震动一路往下传。我在前方夹住管子，再拔出振子。它的编号和渡鸦送来的那批备件只差一位。'],
    ['断钩','我在液面落下去时拔出抓钩。回收船没能拖走火箭。燃料只够再点几次火，我让电台把话说短一点。'],
    ['收到','第一次关火，我听清了村名。第二次，我听见有人数担架。第三次，电台里那个姑娘叫出了我的名字。“唐工，收到。”'],
  ],
};

export function entries(get,id) {
  const read=h=>id==='v8'?recordsFor({get},h):readEpisodes({get},id,h);
  const n=read(false), h=read(true);
  return NOTES[id].map(([title,body],i)=>{
    const task=id==='v8'?RACES[i]:sceneOf(id,i+1);
    const open=!!(n[i+1]?.rank||h[i+1]?.rank);
    return {open,task:task.title, title:open?title:'尚未收录',
      text:open?body:'完成《'+task.title+'》，就能读到'+CHAPTERS[id].name+'的这段记录。'};
  });
}
export function latestEntry(get) {
  const item=get('notes.new',null);
  if(!item || !Object.hasOwn(NOTES,item.id) || !Number.isInteger(item.n))return null;
  return entries(get,item.id)[item.n-1]?.open?item:null;
}
export function notebook(get,id,selected) {
  const rows=entries(get,id), c=CHAPTERS[id];
  const i=selected ?? rows.reduce((last,r,index)=>r.open?index:last,0);
  const r=rows[i], tabs=rows.map((a,k)=>
    `<button data-action="note-${k}" aria-pressed="${k===i}" data-won="${+a.open}" aria-label="第${k+1}场 ${a.task} ${a.open?'已收录':'未收录'}"><i>${pad(k+1)}</i>${a.task}</button>`).join('');
  return `<article class="field-page">
    <figure><img src="assets/crew/plate-${id}.svg" alt=""><figcaption>${c.code}　/　${c.title}</figcaption></figure>
    <div class="field-paper"><div class="field-who"><img src="${portrait(c)}" alt=""><b>${c.name}</b><span>${c.role}</span><em>${pad(i+1)} / ${pad(rows.length)}</em></div>
    <h3>${r.title}</h3><p>${r.text}</p></div>
  </article><nav class="field-tabs" aria-label="按场次翻阅">${tabs}</nav>`;
}
