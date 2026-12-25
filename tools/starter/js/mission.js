// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真
import { G } from './game.js';
import { FAULTS } from './faults.js';
const clear = () => G.faults.length === 0;

export function* mission() {
  const K = FAULTS.filter(F => new F().need() >= 0), N = K.length; // 只出手上有工具能修的
  yield 1.6; if (!G.hard) G.hud.say('转速到零，机器就停了。'); yield G.hard ? 1 : 3;
  for (let i = 0; i < N; i++) { G.add(new K[i]()); if (!i && !G.hard) G.hud.say('先点亮着的工具，再点亮圈。'); if (!G.hard || i % 2) yield clear; yield 1.2; } // 一、一处一处来，每种见一次；严苛两处两处来
  for (let i = 0; i < N; i += 2) { G.add(new K[i]()); yield .8; G.add(new K[(i + 1 + (N >> 1)) % N]()); yield clear; yield 1; } // 二、两处一起坏，要挑先修哪处
  for (const i of [0, N >> 1, N - 1]) { G.add(new K[i]()); yield .6; } if (!G.hard) G.hud.say('三处一起坏了。', 'panic'); yield clear; yield .8; // 三、最后一口气三处
  G.win();
}
