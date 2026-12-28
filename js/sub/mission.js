// 第二章四场短篇，《沉默的证人》。每场独立开局，挑哪一场问 ../episode.js
import { episode } from '../episode.js';
import { Knock } from './ep1.js';
import { Press } from './ep2.js';
import { Hide } from './ep3.js';
import { Rise } from './ep4.js';

import {sceneOf} from '../stories.js';
export const EPISODES=[1,2,3,4].map(n=>sceneOf('sub',n));
export const story = () => { const n = episode('sub'), E = n === 1 ? new Knock() : n === 2 ? new Press() : n === 3 ? new Hide() : new Rise(); E.scene = EPISODES[n - 1]; return E; };
