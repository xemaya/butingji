// 声音：动作、工具、助手的声音都继承 ../audio.js，这里只加机器自己的。转速掉了、哪里坏了，要听得出来
import { A as Base } from '../audio.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {},
  thump(v) { this.tn(44 + 26 * v, .22, .5, 'sine', 30, 0, this.eng); this.nz(.05, 700 + 500 * v, 2, .10, 0, 0, 0, this.eng); }, // 主轴每转一圈一下，这就是机器的心跳
});
