#!/usr/bin/env python3
"""Use real AudioBufferSourceNode playback in a muted, isolated browser. No system recording."""
import argparse, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser()
ap.add_argument('--base',default='http://127.0.0.1:8810')
ap.add_argument('--out',required=True,type=Path)
opt=ap.parse_args()
opt.out.mkdir(parents=True,exist_ok=True)
issues=[]
records=[]
ids='engine sub v8 tbm fan mech fusion rocket'.split()
tracks=['torque','depth','redline','torque','redline','torque','depth','redline']
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
    page=b.new_page(viewport={'width':764,'height':353},has_touch=True,is_mobile=True,device_scale_factor=1)
    page.route('**/favicon.ico',lambda r:r.fulfill(status=204))
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('response',lambda r:issues.append([r.status,r.url]) if r.status>=400 else None)
    def boot():
        page.goto(opt.base+'/index.html?phone')
        page.wait_for_function("frames[0]?.HOME")
        page.evaluate('frames[0].HOME.skipIntro()')
        page.wait_for_function('frames[0]?.HOME?.s?.live?.ready && !frames[0].document.getElementById("boot-desk")')
        return page.frames[1]
    d=boot()
    def tap(key):
        d.locator('[data-action="'+key+'"]').tap()
    def live(theme):
        d.wait_for_function('t=>HOME.score.track?.key===t && HOME.score.ready && HOME.score.ctx.state==="running"',arg=theme,timeout=7500)
        result=d.evaluate("""()=>{const s=HOME.score,v=s.track;return {track:v.key,
           length:v.src.buffer.duration,rate:v.src.buffer.sampleRate,loop:v.src.loop,
           start:v.src.loopStart,end:v.src.loopEnd,offset:v.offset,mode:s.scene,level:s.level}}""")
        assert result['loop'] and abs(result['length']-result['end'])<.06 and result['level']>0,result
        return result
    def off():
        d.wait_for_function('!HOME.score.track&&!HOME.score.pending&&!HOME.score.level',timeout=3800)
    def listen(label):
        q=d.evaluate("""async()=>{const s=HOME.score,det=s.ctx.createAnalyser();det.fftSize=2048;
          const buf=new Float32Array(det.fftSize);s.track.gain.connect(det);
          let mx=0;
          for(let i=0;i<12;i++){
            await new Promise(f=>setTimeout(f,47));det.getFloatTimeDomainData(buf);
            for(const v of buf)mx=Math.max(mx,Math.abs(v));
          }
          s.track.gain.disconnect(det);return mx;}""")
        assert q>.0005 and q<.97,(label,q)
        return round(q,5)
    assert not d.locator('#casestrip,.desk-show,.station-id').count()
    tap('options')
    title=live('night');title['amplitude']=listen('night');records.append(title)
    d.locator('input[data-mix=music]').fill('0');off()
    assert d.locator('[data-action=toggle-sound]').get_attribute('aria-checked')=='true'
    page.reload()
    page.wait_for_function("frames[0]?.HOME")
    page.evaluate('frames[0].HOME.skipIntro()')
    page.wait_for_function('frames[0]?.HOME?.s.live?.ready && !frames[0].document.getElementById("boot-desk")')
    d=page.frames[1];tap('options');off()
    assert d.locator('input[data-mix=music]').input_value()=='0'
    d.locator('input[data-mix=music]').fill('90');live('night');tap('close')
    tap('options');tap('toggle-sound');off();tap('toggle-sound');live('night');tap('close')
    for n,(stage,theme) in enumerate(zip(ids,tracks)):
        d.evaluate('i=>HOME.to(i)',n)
        d.wait_for_function('i=>HOME.s.live?.ready && HOME.s.live.i===i',arg=n)
        d.locator('#deck iframe.ok').wait_for()
        page.touchscreen.tap(531,190)
        d.wait_for_function('HOME.s.state==="show"')
        item=live(theme);assert item['mode']=='preview'
        item['id']=stage;item['amplitude']=listen(stage)
        page.touchscreen.tap(471,182)
        d.locator('[data-reel=exit]').tap()
        d.wait_for_function('HOME.s.state==="title"')
        live('night')
        tap('start')
        d.wait_for_function('HOME.s.state==="play"')
        s=next(f for f in page.frames if '/'+stage+'.html' in f.url)
        s.wait_for_function('window.JH?.G?.hud?.on')
        live(theme)
        # Some scene generators open their call in the next frame.
        s.wait_for_function('JH.G.hud.calling || JH.G.hud.reading?.act')
        if s.evaluate('!!JH.G.hud.calling'):
            s.locator('.h-call.on .h-skip').tap(timeout=6000)
        s.wait_for_function('JH.G.hud.host.live() && !JH.G.hud.calling')
        s.locator('.h-pz').tap()
        s.wait_for_function('JH.G.hud.paused',timeout=5500)
        off()
        s.evaluate('JH.G.hud.sound()')
        s.evaluate('JH.G.hud.pause(false)')
        page.wait_for_timeout(120);off()
        s.evaluate('JH.G.hud.sound()')
        item['resumed']=live(theme)['offset']
        assert item['resumed']>0
        s.evaluate('JH.G.hud.pause(true)')
        s.locator('.h-page.on .h-o').filter(has_text='退出').tap()
        d.wait_for_function('HOME.s.state==="title"')
        live('night')
        records.append(item)
        print(stage,item,flush=True)
        (opt.out/'report.json').write_text(json.dumps(dict(cues=records,issues=issues),indent=2,ensure_ascii=False)+'\n')
    assert not issues,issues
    page.goto('about:blank',wait_until='commit')
    page.close()
