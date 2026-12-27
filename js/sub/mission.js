// 第二章四场短篇。每场独立开局，挑哪一场问 ../episode.js
import { episode } from '../episode.js';
import { Rescue } from './ep1.js';
import { Press } from './ep2.js';
import { Hide } from './ep3.js';
import { Rise } from './ep4.js';

export const EPISODES = [
  { id: 1, title: '放人过来', brief: '救援队的小艇被撞坏了，两个人要从船尾进来。', goal: '把两个人都送进载人球。', ending: '两个人都活着。他们看见渡鸦在沟底排污，还要赖给救援队。' },
  { id: 2, title: '压低船头', brief: '船底卡在沟沿上，爪子离渡鸦的排污管还差一截。', goal: '把爪子压进管口，取两管污水、一块漆皮。', ending: '漆皮有两层：外面是救援队的编号，底下是渡鸦的标。' },
  { id: 3, title: '别出声', brief: '样本在船外的箱子里。渡鸦的黑艇正打着灯找它。', goal: '保住样本箱，甩掉黑艇。', ending: '黑艇被自己的钢缆拽翻了。样本还在。' },
  { id: 4, title: '浮出水面', brief: '压载铁抛不掉，船还在沉。渡鸦已经在水面上开发布会了。', goal: '抛掉压载铁，把样本带出水面。', ending: '渡鸦刚宣布救援队的船沉了，老周就在镜头前浮了上来。样本和漆皮，全拍到了。' },
];
export const story = () => { const n = episode('sub'); return n === 1 ? new Rescue() : n === 2 ? new Press() : n === 3 ? new Hide() : new Rise(); };
