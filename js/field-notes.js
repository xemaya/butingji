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
    ['第二道敲门声','两只胶囊都扣好了，我才割断那根管子。沉船没影了。背后传来三下敲击，跟海底听见的一样。'],
    ['两层漆','样本拿上来时，我的手套蹭掉了一层新漆。底下那只黑鸟露了头。救援队的编号才刷上去不久。'],
    ['被拽走的灯','我听着海水滴在样本箱上，没敢动扳手。等那束光突然往回一甩，我才让他们把箱子收进来。'],
    ['发布会','水刚漫过舷窗，我就听见他们在念悼词。我把机械臂举得高高的。那排镜头齐刷刷转过来了。'],
  ],
  v8:[
    ['剪口和紫漆','断线的铜芯齐得像拿剪子剪过。焊水箱又刮下一点紫漆。爸，你还记得车检台那把钳子吗？'],
    ['父亲的左弯','三年前他们说父亲在左弯犯了错。今天我在同一个弯听见了干磨声。那两个固定孔，有人用锉刀动过。'],
    ['缸里的封签','我的发动机熄了，耳机里还响着十七号的计时。拆盖时我把封签号念给父亲听。他那边传来翻纸的声音。'],
    ['八号车的原件','镜头移开以后，爸才肯松开手。那张车检单让他攥皱了，偏偏留着一个平整的角。上面是个 K。'],
  ],
  tbm: [
    ['出土口', '刀盘忽然跑得飞快，一粒土都没掉下来。阿满把图纸铺平，我们从那里画上了第一个洞。'],
    ['三楼', '最重的那根柱子刚从头顶过去，阿满说那盏灯不晃了。说完他又低下头，听见下面有人敲。'],
    ['三声', '我敲了一下，他们回三下。门一开，两盏头灯先照亮了那卷原图。'],
    ['谁在说话', '天都亮了，广播还在说底下没有被困人员。那两个小子抢着要跟它说句话。'],
  ],
  fan: [
    ['一簇火', '那簇火正好烤着冻住的阀门。我收了油，看着最后一片冰往下掉。'],
    ['顺风', '第三架压过头顶时，我已经把油门攥紧了。它们的尾流正好把我们托过了缺口。'],
    ['熄火以后', '机头朝下的时候，后舱比我这里还静。整圈火接上，掌声隔着两道门都听得清。'],
    ['灯火', '那两架追兵撞在一起的时候，山口被火光照亮了一瞬。下一刻，营地的灯也亮了。'],
  ],
  mech: [
    ['第一步', '腿刚抬起来，后座那杯水就洒了一半。有人喊了句“没事，接着走”。那会儿我连气都没敢喘。'],
    ['两秒', '烧焦的木板掉下去，数到二才听见响。这座桥，我往下看过那一回就够了。'],
    ['空杯子', '杯子滚回桌子中间，舱壁上敲了两下。收到，都坐稳了。'],
    ['清点', '三条腿，十二个人。渡鸦来算我欠了多少零件，我先把十二个名字念完了。'],
  ],
  clock:[
    ['多出的一拍','我小时候常趴在窗边数灯号。两闪，一停。那晚岸上的灯没错，海面上多了一下。'],
    ['盐水线','我沿着盐渍摸到一根绷紧的钢索。浪退了，它还在往前跑。浮标在被人拖着走。'],
    ['一枚铅封','浪一打过来，那枚铅封差点就脱了钳口。我把盐霜蹭掉。鸦印边上，清清楚楚一个十七。'],
    ['灯塔准点','最后一条船过礁后，船长在无线电里问谁校准了灯塔。我说没人。它一直都很准。'],
  ],
  rocket:[
    ['最后一次呼叫','我在封塔前收到一截没发完的求救信号。把中继绑上旧火箭时，台里的小姑娘还握着发报键。'],
    ['反方向的震动','震动一路往下传。我在前方夹住管子，再拔出振子。它的编号和渡鸦送来的那批备件只差一位。'],
    ['断钩','最后一齿松开的时候，回收船翻了个身。我看着油表，催山里长话短说。那头答应得很快。'],
    ['收到','电台里一连串杂音。有人在问，六副担架带齐了没。我等了一晚上，就想听见这一句。'],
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
  let item=get('notes.new',null);
  if(item?.id==='v8'&&item.edition!==3&&Number.isInteger(item.n)&&item.n>1)item={...item,n:item.n-1};
  if(!item || !Object.hasOwn(NOTES,item.id) || !Number.isInteger(item.n))return null;
  return entries(get,item.id)[item.n-1]?.open?{id:item.id,n:item.n}:null;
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
