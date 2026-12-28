// 首句从章节简报同一个故事条目读取，避免旧存档跳过新版开场。
export const opening = (n,scene) => [{text:scene.opening,mood:'alert'}];
const radio=text=>({text,face:'assets/crew/radio.svg',name:'工友'});
export const ending={
  1:[{text:'听见没有？咱们走起来了！',mood:'joy'}],
  2:[radio('老石，我刚才从窗户往下看……底下什么都没了。')],
  3:[radio('老石，能坐回去了吗？'),{text:'慢点，一个一个来。',mood:'joy'}],
  4:[radio('老石，你那条腿呢？'),{text:'回头捡。',mood:'joy'}],
};
ending['4late']=ending[4];
