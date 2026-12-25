// 和第一台共用的东西都从这里进。界面那边合并后，只改这两行：
export { mountMate } from './mate.js';   // → '../mate.js'
export { WORD, RANK, TITLE } from './words.js';   // → '../words.js'
