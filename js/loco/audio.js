// 车轮每一圈有四声排汽。漏汽就少第三声，断汽只剩轮轨声，重启后逐拍补齐。
import { A as Base } from '../audio.js';
export const S=Object.assign(Object.create(Base),{
  on:false, mute:false, loops:{},
  exhaust(beat,rpm,steam,leaking,hot) {
    if(!this.on)return;
    const accent=beat===1?1:beat===3?.83:.65;
    this.nz(.066,beat%2?1250:730,2,.115*accent,380,0,0,this.eng);
    this.tn(114,.072,.126*accent,'triangle',62,0,this.eng);
    if(steam<.06||leaking&&beat===3)return;
    const amp=(.46+.54*steam)*accent;
    this.nz(.265,280+rpm*330,.83,.78*amp,126,'bandpass',0,this.eng);
    this.nz(.12,1230,1.55,.203*amp,380,'bandpass',this.T(.016),this.eng);
    this.tn(64+rpm*28,.193,.212*amp,'sine',34,0,this.eng);
    if(hot&&beat===1)this.tn(1288,.12,.06,'sine',1281,this.T(.02),this.eng);
  },
  valve(on) { this.nz(.10,on?690:1160,2,.32,on?1600:440); this.tn(on?173:267,.09,.20,'triangle',60); },
  whistle() {
    if(!this.on)return;
    this.nz(.82,2100,2,.092,420,'bandpass',0,this.eng);
    for(const f of [335,405,518]){
      this.tn(.92*f,.66,.074,'sine',f,0,this.eng,1);
      this.tn(f,.58,.038,'sine',.84*f,this.T(.24),this.eng,1);
    }
  },
});
