const LAP=2700;
// 先兆从能看见损伤的路段开始。接下来是否真的坏，仍由玩家有没有抢先修好决定。
export const road=[
  [165,'Boot','断线烫坏了旁边的线皮！'],
  [611,'Flood','油积在喷嘴里了，抽掉它！'],
  [1630,'Guard','',0,{omen:{from:965,label:'护网快掉了',say:'碎石路快到了，先扣护网能少裂一截。'}}],
  [2120,'Stay','水箱支架歪了！',0,{omen:{from:1220,label:'支架在晃',say:'水箱还在晃，支架也松了。'}}],
  [1645,'Mist','水箱挨了石子，吸走水雾！'],
  [1690,'Core','能现在减速焊，也能撑到弯里！'],
  [LAP-42,'Vane','先保风扇，还是先压住皮带？'],
  [LAP-42,'Roller','先保风扇，还是先压住皮带？'],
  [LAP+841,'Stone','拉杆里卡了颗石子。'],
  [LAP+1820,'Spring','油门收不回来了！先装弹簧！',0,{omen:{from:LAP+1365,label:'弹簧要掉了',say:'换上新弹簧，弯里才好收油。'}}],
  [LAP+1560,'Sand','沙子进拉杆了，吸干净再打油。'],
  [LAP+1950,'Duct','水还在少，外面却是干的！拿探针找！'],
  [LAP*2+577,'Gasket','垫片顶不住了，水在往外渗！'],
  [LAP*2+1025,'Header','排气漏火了，先烤热再拧。',1],
  [LAP*2+1570,'Filter','回油慢，看看滤芯！'],
  [LAP*2+2440,'Lead','七缸也哑了！',3,{omen:{from:LAP*2+1870,label:'七缸线有刀口',say:'七缸的线也有刀口，趁没断赶紧换。'}}],
  [LAP*3+584,'Hood','引擎盖掀起来了，扣回去！',0,{omen:{from:LAP*2+2320,label:'车盖要弹开了',say:'锁扣蹦起来了，赶紧给它按回去！'}}],
  [LAP*3+150,'Clamp','下水管崩了！能拧紧，也能先抢位置。',1],
  [LAP*3+1180,'Bearing','轴承干磨，喷凉再补油！',0,{omen:{from:LAP*3+844,label:'轴承发烫',say:'轴承越来越烫，趁现在换油！'}}],
  [LAP*3+1430,'Scorch','进气管在冒火星！'],
  [LAP*3+2000,'Core','最后一弯，减速补住焊缝！',0,{last:true}]
];

// 预紧轮松开后，带子只有在带负载加速时才逐渐跳出槽。先收油或者先压回去都能保住它。
// 真断了就用原本的皮带换件流程。放着不修不能重复触发同一次断裂。
export function consequences(state,s,e,dt,out){
  if(s.stopped||s.finished||state.once.has('looseBelt')||!e.roller)return;
  state.tension=(state.tension||0)+dt*(s.thr>.53?1:-.14);
  if(state.tension>6.3){
    state.once.add('looseBelt');
    out.push(['Belt','皮带跳出去了，水泵停了！']);
  }
}
