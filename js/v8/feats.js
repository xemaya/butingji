// 每场的巧处。光跑得远拿 A，跑得远又做到这一手才给 S。
export const FEATS = {
  1: { how: '隐患全在坏掉之前拆掉，直道上一脚不松', yes: '巧手：隐患提前拆光，直道一脚没松', done: (s, G) => !G.ripe && s.coastTime < .3 },
  2: { how: '头一个左弯就看清挡片，轴承一格不掉', yes: '巧手：头一个左弯就找到了挡片', done: (s, G) => G.event?.jobs?.Oil?.done && G.foundAt > 0 && G.foundAt < s.road.corners[0].b + 60 && !s.worn },
  3: { how: '换好气门和链条，牵引别超过 36 秒', yes: '两样都换齐，牵引不超过 36 秒', done: s => s.valve && s.chain && s.pitTime <= 36 },
  4: { how: '拆掉限速锁，趁十七号冒烟抢一次内线', yes: '限速锁拆掉了，内线也抢到了', done: (s,G)=>G.lockOff>0&&s.gaps>0 },
};
const key = hard => 'v8.feats.4.' + (hard ? 'h' : 'n');
// 队长的记录按米数重算等级，没地方放这一手，所以单独记一笔。两边都在才显示 S。
export function keepFeat(store, hard, id, feat) { if (feat) store.set(key(hard), { ...store.get(key(hard), null), [id]: true }); }
export function capped(store, hard, records) {
  const have = store.get(key(hard), null) || {};
  return Object.fromEntries(Object.entries(records).map(([id, r]) => [id, r.rank === 'S' && !r.legacy && !have[id] ? { ...r, rank: 'A' } : r]));
}
