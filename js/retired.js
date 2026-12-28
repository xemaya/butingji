// 换章后的旧手记仍按原编号及原赛制解锁。此模块没有写存档的入口。
const old={
  loco:[
    ['三声汽笛','我带过的学徒知道，绿灯亮一下，我就回一声汽笛。第三声响过，那小子真把道岔扳过来了。'],
    ['两份调令','假调令上连老站长的签字都学得像。他们漏了一件事。旧线过了第三个弯，还有条近道能进站。'],
    ['站台边的白线','刹车响了一声，第一道门对上了站台。最后上来的是个提鸟笼的孩子。他问我会不会把车开回家。'],
    ['过桥','等最后一节车厢过了桥，我把锁交给站长，让那孩子拉响了汽笛。整整三声。桥那头，我的学徒用绿灯回了三下。'],
  ],
  clock:[
    ['多出的一拍','我小时候常趴在窗边数灯号。两闪，一停。那晚岸上的灯没错，海面上多了一下。'],
    ['盐水线','我沿着盐渍摸到一根绷紧的钢索。浪退了，它还在往前跑。浮标在被人拖着走。'],
    ['一枚铅封','浪一打过来，那枚铅封差点就脱了钳口。我把盐霜蹭掉。鸦印边上，清清楚楚一个十七。'],
    ['灯塔准点','最后一条船过礁后，船长在无线电里问谁校准了灯塔。我说没人。它一直都很准。'],
  ],
  v8:[
    ['剪口','有人问我，赢第一场是什么感觉。我一直在想那截点火线。橡胶发黑，里面的铜却切得齐齐整整。'],
    ['紫漆样片','碎片刮破了水箱。那点紫漆和断线上的一模一样。出发前，只有渡鸦的车检台碰过这两个地方。'],
    ['父亲的左弯','三年前他们说父亲在左弯犯了错。今天我在同一个弯听见了干磨声。那两个固定孔，有人用锉刀动过。'],
    ['缸里的封签','我的发动机熄了，耳机里还响着十七号的计时。拆盖时我把封签号念给父亲听。他那边传来翻纸的声音。'],
    ['八号车的原件','镜头移开以后，爸才肯松开手。那张车检单让他攥皱了，偏偏留着一个平整的角。上面是个 K。'],
  ],
};
const names={loco:'蒸汽机车',clock:'航海钟',v8:'V8 · 五场赛制'};
function result(get,id,n,hard) {
  const level=hard?'h':'n';
  if(id==='v8'){
    for(const edition of [2,1]){
      const r=get(`v8.races.${edition}.${level}`,null)?.[n];
      if(Number.isFinite(r?.delta)&&r.delta>0&&r.delta<20000)return '+'+r.delta.toFixed(1)+' 米';
    }
    return '';
  }
  const r=get(`stories.1.${id}.${level}`,null)?.[n];
  if(!/^[SABC]$/.test(r?.rank)||!Number.isSafeInteger(r.score)||r.score<0)return '';
  return r.rank+'　'+r.score+' 分';
}
export function legacyEntries(get) {
  return Object.entries(old).flatMap(([id,rows])=>rows.flatMap(([title,text],k)=>{
    const n=k+1,standard=result(get,id,n,false),hard=result(get,id,n,true);
    if(!standard&&!hard)return [];
    return [{id,n,title,text,label:names[id],standard,hard}];
  }));
}
