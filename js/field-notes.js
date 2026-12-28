// 各章主角自己的记录。只展示赢过的场次，查看手记不改变进度。
import { CHAPTERS, pad, portrait } from './shift.js';
import { readEpisodes } from './episode.js';
import { recordsFor, RACES } from './v8/races.js';
import { sceneOf } from './stories.js';

export const NOTES={
  engine:[
    ['药箱', '刚才撞到舱门那一下，我以为药瓶全碎了。回头一看，还好，都是整的。'],
    ['峡谷', '地上说没风。你看这条飘带，线头都叫风扯没了。'],
    ['备件箱', '那堆石头底下，压着一张盖好章的出库单。我把上面的灰擦了，留着。'],
    ['回信', '医生递过来一张回执。就四个字，明天照飞。我把它夹在了航图里。'],
  ],
  sub:[
    ['第二道敲门声','两只胶囊都扣好了，我才割断那根管子。沉船没影了。背后传来三下敲击，跟海底听见的一样。'],
    ['两层漆','两管水摆在一起，哪根管子在排污一眼就知道。机械臂把漆皮翻过来，底下那只黑鸟连嘴都还没磨花。'],
    ['被拽走的灯','一路都怕出声。最后我把钩子往旧锚上一挂，挑了块最响的铁皮，结结实实敲了一下。'],
    ['发布会','水刚漫过舷窗，我就听见他们在念悼词。我把机械臂举得高高的。那排镜头齐刷刷转过来了。'],
  ],
  v8:[
    ['剪断的线', '那根线的断口像刀切的一样齐。我把照片发给爸，他说，看看车检台那把钳子，缺没缺一块漆。'],
    ['第三个弯', '那段录像结束后，爸又倒回去看了一遍。这次他没看方向盘，他一直盯着油压表。'],
    ['维修车', '我问爸怎么还会开这个。他说，这几年你去训练，我都开它跟在后头。'],
    ['下一场', '颁奖台离车库有一百多米。爸拿着我的钥匙，一路上都没还我。'],
  ],
  tbm: [
    ['铅笔印', '刀盘转得飞快，一点土都没出来。阿满把图纸摊开，我在那儿画了第一个洞。'],
    ['三楼', '最后一根柱子刚从头顶过去，那束光就稳了。闪一下，又闪一下。她看见我们了。'],
    ['敲门', '我敲一下，他们回三下。后来那声音轻得我都不敢喘气。门开了，亮起两盏头灯。'],
    ['谁在说话', '广播还在念地下没有人。走在我前头的那个小子，扭过脸来问我，那我是谁？'],
  ],
  fan: [
    ['两辆履带车', '起飞前我挨个拽了四条绑带。刚才飞机那么一颠，后舱说车没挪窝，我才松了口气。'],
    ['顺风', '那家伙从机翼上掠过去，近得我能看清它肚子上的铆钉。谢谢你这一阵风。'],
    ['黑灯', '灯灭了，后舱一点动静都没有。灯一亮，耳机里十几个人一块儿喊，把我吓了一跳。'],
    ['车灯', '雪太大，底下什么都看不清。一对灯拐向帐篷，另一对也跟上去了。'],
  ],
  mech: [
    ['十二盏灯', '舱里说人齐了，我还是挨个数了遍灯。数到第十二盏，才敢把舱背起来。'],
    ['最后一只脚', '桥掉下去的时候，有人问我刚才踩的那块板呢。我说，别回头看。'],
    ['往左挤', '我才喊了一声，舱里就有人说，都别动，我个头最大，我先过去。'],
    ['回头捡', '他们说要给我凑钱装条新腿。我让他们先拆开饭盒。折腾这一路，菜都凉了。'],
  ],
  fusion: [
    ['手术灯', '护士让我别挂电话。过了一会儿，我听见她说，医生，两只手都空出来了，不用再举手电了。'],
    ['第一缕白汽', '电话里传来咚的一声。我以为又有管子爆了。对面笑着说，是热水到了。'],
    ['最后几圈', '飞轮越转越慢，我跟着数圈。再抬头看，满城黑压压的，就那座楼亮着。'],
    ['妈妈的电话', '妈，把手从暖气上拿开，烫。说完我才发现，自己笑出声了。'],
  ],
  rocket: [
    ['送货单', '我的送货单上写着滤芯、苹果、两双拖鞋。最后一行是我自己加的，六个人，平安。'],
    ['数窗户', '远看是一串黄点。我把脸贴到玻璃上，数到第六个，才舍得松开手。'],
    ['差一点', '那截废舱擦着船边过去，近得我能看清上面的螺丝。站长问我吓着没，我说等会儿再问。'],
    ['签收', '“唐工，货还送吗？”我说，送。你们六个，谁也别想让别人代签。'],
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
