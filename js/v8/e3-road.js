// 03-3。海拔、表速和车距都不参与发题。路面冲击按本车的里程，维修后果只读真实挂钩和换件。
const LAP=2700;
const early=(from,label,say)=>({omen:{from,label,say}});
export const road=[
  [72,'Knock','咣咣响的是哪根气门？用探针看看。'],
  [455,'Distributor','点火慢了，拧回分电盘！',0,early(293,'分电盘在抖','分电盘松了，先把它拧紧。')],
  [761,'Pushrod','推杆蹭着盖板了。',0,early(569,'推杆在响','滴答响的那根，已经磨到盖板了。')],
  [1140,'Manifold','进气管张了口，听见漏气没？',0,early(963,'进气口有缝','管口松开了，夹回去还能焊。')],
  [1480,'Cover','把摇臂盖松开，等会儿就能直接换。',0,early(1230,'摇臂盖卡死','趁直道，把盖子上生锈的螺母松开。')],
  [2280,'Scald','三缸烧红了！',0,early(1940,'三缸发热','看三缸，颜色已经不对了。')],
  [2510,'Shoe','接驳弯太颠，弹簧座滑开了！',0,early(2270,'弹簧座松了','弹簧座有点歪，趁弯里松油门压回去。')],
  [LAP+938,'Rocker','摇臂盖冒烟，快吸走！',0,early(LAP+630,'盖边冒烟','盖子下面冒烟了。')],
  [2*LAP+1470,'Tension','旧张紧臂顶偏了！',0,early(2*LAP+918,'张紧臂发抖','张紧臂歪了，得把支点扶正。')],
  [2*LAP+1980,'Mud','水箱糊住了！',0,early(2*LAP+1670,'水箱挂草','进风口挂上了草皮，趁早吸掉。')],
  [3*LAP+214,'Rebound','链条又往外弹了！',0,early(2*LAP+2490,'链轮晃了','链轮在晃，先敲紧挡片。')],
  [3*LAP+760,'Hose','水管在漏，先喷凉！',0,early(3*LAP+390,'水管在渗水','水珠冒出来了，别等它喷。')],
  [3*LAP+1220,'Intake','进气管开裂，少了一缸！',0,early(3*LAP+893,'歧管张口','靠车头的歧管裂了，赶紧夹回去！')],
  [3*LAP+1700,'Lead','五缸断火了！',2,early(3*LAP+1430,'五缸线在跳','点火线磨破了，换一根。')],
  [3*LAP+2320,'Throttle','油门拉杆卡住了！',0,early(3*LAP+2085,'油门发涩','拉杆粘住了，小野踩不下去。')],
];

export function consequences(state,s,e,dt,out){
  if(s.stopped||s.finished)return;
  const d=s.distance;
  const emit=(type,test,why,arg,how)=>{
    const key='pit3:'+type;
    if(!test||state.once.has(key))return;
    state.once.add(key);out.push([type,why,arg,how]);
  };
  // 接驳区末端 2640 米。没约、取消、没减速，或直接点火离开，都留着下一圈的决定权。
  const first=d>=2640, second=d>=LAP+2640;
  emit('TowEye',s.hook,'拖钩座有裂纹！能挂，先修就轻些。');
  emit('PushBack',first&&!s.valve,'车还在跑，先把气门顶回去！');
  emit('NearbySeal',first&&!s.valve&&d>=LAP+310,'旁边那缸漏气了。先喷凉，再焊住。');
  emit('Slot',first&&!s.valve&&d>=LAP+1050,'气门回了位，摇臂槽还歪着。');
  // 不论抬了几次拖钩，只要气门还没换，仍旧走原来的回位路线。
  emit('SeatLeak',s.valve&&s.release&&d>s.release.at+48,'新气门座漏气，先抽掉气泡！');
  emit('Starter',s.release&&s.valve&&d>s.release.at+328,'刚才重启，马达烫起来了！');
  emit('LinkOil',first&&d>=LAP+(s.valve?290:1380)&&!s.chain,'链条在抖。给张紧轮补油！');
  emit('Trailing',s.release&&d>s.release.at+643,'脱钩了，可绳头还挂着！');
  emit('Tooth',s.chain&&s.release&&d>s.release.at+248,'新链子一绷，露出一颗断齿。');
  emit('Slack',!s.valve&&s.pad&&d>=LAP+1860,'垫圈顶住了，可摇臂还在打滑。');
  emit('UpperSeal',first&&s.valve&&d>=2*LAP+2120,'刚换过的垫片渗油了。');
  // 第二次接驳也已经过去，才可以切掉过长的旧链。校正并不等于换上了新链。
  emit('Shorten',second&&!s.chain,'没人再送新链了。把长出的两节切掉。');
  emit('Guide',s.trimmed&&!s.chain,'链子短了，给导板垫高一点。');
  emit('Match',s.guided&&!s.chain,'收油对记号，圈合上再敲。');
  emit('Shavings',second&&!s.valve&&d>=2*LAP+760,'铁屑堵在链罩里了。');
  emit('Washer',second&&!s.valve&&s.pad&&d>=2*LAP+1790,'垫圈撑不住了！换一片新的。');
  emit('Crumbs',second&&!s.valve&&d>=2*LAP+2300,'缸里还剩渣，敲松再吸走！');
}
