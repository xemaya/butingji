// 低风扇一层，内轴两层。转子转慢、转速不同步、边缘擦过外壳都能听到。
import { A as Base } from '../audio.js';
export const S=Object.assign(Object.create(Base),{
  on:false,mute:false,loops:{},
  motor(s) {
    if(!this.on)return;
    if(this.powerBus!==this.x){
      this.powerBus=this.x;
      for(const [k,f,vol,type] of [['fan',108,.068,'triangle'],['shaft',397,.023,'sine'],['air',861,.010,'sine']]){
        const o=this.x.createOscillator(),g=this.x.createGain();g.gain.value=0;
        o.type=type;o.frequency.value=f;o.connect(g);g.connect(this.eng);o.start();
        this.loops[k]={g,fl:o,vol,v:0};
      }
    }
    const n=s.rpm,h=s.core,a=1-.26*s.surge-.12*s.loss*(1+Math.sin(s.elapsed*26));
    this.loop('fan',a*n,38+n*73);this.loop('shaft',a*h*.66,145+147*h);
    this.loop('air',a*h*.47,(145+147*h)*2.032+23*s.rattle);
    this.loop('hum',.22+.4*n,75+n*55);this.loop('wind',.20+.56*n,240+365*n);
  },
  rub(k) {
    if(!this.on)return;
    this.nz(.191,2440,1.34,.18*k,522,'bandpass',0,this.eng);
    this.tn(587,.16,.064*k,'triangle',330,0,this.eng);
    this.tn(121,.18,.122*k,'sine',81,0,this.eng);
  },
  throttle(off){
    if(!this.on)return;
    this.nz(.57,off?1450:280,.9,.38,off?430:1730,'bandpass',0,this.eng);
    this.tn(off?157:83,.39,.10,'triangle',off?83:157,0,this.eng);
    this.click(.61);
  },
  squall() {
    if(!this.on)return;
    this.nz(1.9,163,1.8,.72,58,'lowpass',0,this.eng);
    this.nz(.92,1580,.73,.32,185,'bandpass',0,this.eng);
    this.tn(83,.76,.26,'sine',37,this.T(.18),this.eng);
  },
  rise(){
    if(!this.on)return;
    this.nz(1.74,270,.79,.79,1100,'bandpass',0,this.eng);
    this.tn(83,1.41,.19,'triangle',183,0,this.eng);
    this.tn(294,1.52,.05,'sine',475,0,this.eng);
  },
});
