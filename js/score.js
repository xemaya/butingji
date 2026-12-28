// 整个应用持有一个配乐播放器。关卡里的撞击、机械节拍和对白由关卡自己的总线播放。
const themes={
  night:   {duration:30, title:'值班灯'},
  torque:  {duration:48, title:'燃点'},
  depth:   {duration:45, title:'暗流'},
  redline: {duration:40, title:'冲线'},
};
const sets={engine:'torque',sub:'depth',v8:'redline',tbm:'torque',fan:'redline',loco:'torque',clock:'depth',mech:'torque',fusion:'depth',rocket:'redline'};
const levels={menu:.63,preview:.60,play:.58,alarm:.52,brief:.50,instruction:.54,listen:.39,work:.56,result:.52,paused:0};
export class Score {
  constructor(context,settings){
    this.context=context;
    this.settings=settings;
    this.scene='menu';this.key='night';this.machine='';
    this.enabled=false;this.hidden=false;this.epoch=0;
    this.track=null;this.level=0;this.saved=new Map();
    this.ready=false;
  }
  activate(){
    if(this.hidden || this.settings('mute',false) || !this.settings('music',true))return;
    const ctx=this.context();
    if(!ctx)return;
    this.ctx=ctx;this.enabled=true;
    this.update();
  }
  change(machine,scene){
    if(!Object.prototype.hasOwnProperty.call(levels,scene))return;
    this.machine=machine;this.scene=scene;
    this.key=scene==='menu'?'night':sets[machine]||'night';
    this.update();
  }
  configure(){
    if(this.settings('mute',false)||!this.settings('music',true)){
      this.enabled=false;this.update();
    }else this.activate();
  }
  hide(hidden){
    this.hidden=hidden;
    if(hidden)this.update();
    else if(this.enabled)this.activate();
  }
  ramp(node,value,time){
    const now=this.ctx.currentTime;
    if(node.cancelAndHoldAtTime)node.cancelAndHoldAtTime(now);
    else {const last=node.value;node.cancelScheduledValues(now);node.setValueAtTime(last,now);}
    node.linearRampToValueAtTime(value,now+time);
  }
  retire(fade){
    const current=this.track;
    if(!current)return;
    const {src,gain,key,offset,started}=current;
    this.saved.set(key,(offset+Math.max(0,this.ctx.currentTime-started))%src.loopEnd);
    this.ramp(gain.gain,0,fade);
    src.stop(this.ctx.currentTime+fade+.01);
    this.track=null;
  }
  gain(){
    const setting=this.settings('musicLevel',90);
    return levels[this.scene]*(Number.isFinite(setting)?Math.min(100,Math.max(0,setting)):90)/90;
  }
  update(){
    const live=this.enabled && !this.hidden && this.scene!=='paused';
    const goal=live ? this.gain() : 0;
    if(!live){
      if(this.pending){this.pending.cancel.abort();this.pending=null;this.epoch++;}
      this.retire(.035);
      this.level=0;this.ready=false;
      return;
    }
    if(this.track?.key===this.key){
      if(this.pending){this.pending.cancel.abort();this.pending=null;this.epoch++;}
      if(goal!==this.level)this.ramp(this.track.gain.gain,goal,goal<this.level?.075:.38);
      this.level=goal;
      return;
    }
    if(this.pending?.key===this.key)return;
    if(this.pending)this.pending.cancel.abort();
    if(this.track)this.retire(.32);
    const id=++this.epoch,key=this.key;
    const cancel=new AbortController();
    this.pending={key,cancel};this.ready=false;this.level=0;
    this.open(key,id,cancel.signal);
  }
  async open(key,id,signal){
    const x=this.ctx;
    try{
      let buffer=this.bufferKey===key?this.buffer:null;
      if(!buffer){
        const url=new URL('../assets/music/'+key+'.mp3',import.meta.url);
        const res=await fetch(url,{signal});
        if(!res.ok)throw Error('audio '+res.status);
        const data=await res.arrayBuffer();
        if(signal.aborted||id!==this.epoch)return;
        buffer=await x.decodeAudioData(data);
      }
      if(signal.aborted||id!==this.epoch||this.hidden||!this.enabled)return;
      this.bufferKey=key;this.buffer=buffer;
      const src=x.createBufferSource(),gain=x.createGain();
      src.buffer=buffer;src.loop=true;src.loopStart=0;
      src.loopEnd=Math.min(themes[key].duration,buffer.duration);
      gain.gain.value=0;src.connect(gain).connect(x.destination);
      src.onended=()=>{src.disconnect();gain.disconnect();};
      const offset=(this.saved.get(key)||0)%src.loopEnd;
      src.start(0,offset);
      this.track={key,src,gain,offset,started:x.currentTime};
      this.level=this.gain();
      this.ramp(gain.gain,this.level,.25);
      this.lastError=null;this.ready=true;
    }catch(e){
      if(id===this.epoch&&!signal.aborted){
        this.lastError=key+': '+e.message;
        console.warn('配乐载入失败',this.lastError);
      }
    }finally{if(id===this.epoch)this.pending=null;}
  }
  dispose(){
    this.hide(true);this.buffer=null;this.bufferKey='';
  }
}
