// 每场的巧处。光跑得远拿 A，跑得远又做到这一手才给 S。
export const FEATS = {
  1: { how: '隐患全在坏掉之前拆掉，直道上一脚不松', yes: '巧手：隐患提前拆光，直道一脚没松', done: (s, G) => !G.ripe && s.coastTime < .3 },
  2: { how: '头一个左弯就看清挡片，轴承一格不掉', yes: '巧手：头一个左弯就找到了挡片', done: (s, G) => G.foundAt > 0 && G.foundAt < s.road.corners[0].b + 60 && !s.worn },
  3: { how: '气门和链条都换好，一共只挂 20 秒拖车', yes: '巧手：两样都换齐，拖车只挂了不到 20 秒', done: s => s.valve && s.chain && s.pitTime < 20 },
  4: { how: '第四圈左弯过半之前，把限速锁敲掉', yes: '巧手：左弯没过半就把锁敲掉了', done: (s, G) => G.lockOff > 0 && G.lockOff < s.road.lap * 3 + 530 },
};
const key = hard => 'v8.feats.' + (hard ? 'h' : 'n');
// 队长的记录按米数重算等级，没地方放这一手，所以单独记一笔。两边都在才显示 S。
export function keepFeat(store, hard, id, feat) { if (feat) store.set(key(hard), { ...store.get(key(hard), null), [id]: true }); }
export function capped(store, hard, records) {
  const have = store.get(key(hard), null) || {};
  return Object.fromEntries(Object.entries(records).map(([id, r]) => [id, r.rank === 'S' && !r.legacy && !have[id] ? { ...r, rank: 'A' } : r]));
}
