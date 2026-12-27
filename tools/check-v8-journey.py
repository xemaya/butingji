#!/usr/bin/env python3
"""V8 赛程冒烟测试。只在隔离的浏览器里写入临时存档。
python3 tools/check-v8-journey.py --apk "$APK" --out /tmp/v8-journey
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import runpy
lib=runpy.run_path(str(Path(__file__).with_name('check-v8.py')))
out=lib['opt'].out
base='http://localhost'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
 c=b.new_context(viewport={'width':764,'height':353},has_touch=True,is_mobile=True,device_scale_factor=1)
 c.add_init_script('''{let n=1227;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}''')
 c.route('**/*',lib['serve'])
 p=c.new_page();p.set_default_timeout(28000)
 errors=[];p.on('pageerror',lambda e:errors.append(e.stack or str(e)))
 def take(key):p.wait_for_timeout(420);p.screenshot(path=out/(key+'.png'))
 def load():
    p.goto(base+'/index.html?phone',wait_until='domcontentloaded')
    p.wait_for_function('frames[0]?.HOME?.s.live?.ready && !frames[0].document.getElementById("boot-desk")')
    home=p.frames[1]
    home.locator('.desk-grid').tap()
    home.locator('[data-action=pick-2]').tap()
    home.wait_for_function("HOME.s.cur===2 && HOME.s.live?.ready")
    home.locator('#go').tap()
    home.wait_for_function("HOME.s.state==='play'")
    frame=next(f for f in p.frames if '/v8.html' in f.url)
    board=frame.locator('.pk-choose[data-ready="1"]');board.wait_for()
    return home,frame,board
 def enter(q,id):
    q.locator(f'[data-race="{id}"]').tap()
    assert q.locator('[aria-pressed=true]').get_attribute('data-race')==str(id)
    q.locator('[data-act=go]').tap()
 def store(key):return p.evaluate('k=>JSON.parse(localStorage.getItem("butingji."+k))',key)
 try:
    home,frame,q=load()
    # 先跳到决赛，实际打一整局。
    enter(q,5)
    frame.wait_for_function('JH.G.raceId===5 && JH.G.state==="play"')
    r=frame.evaluate(lib['game'],dict(hand='R',slow=1,trace=False,latePit=False,dual=True))
    print('final by itself',r.get('delta'),r.get('issues'),flush=True)
    assert r['win'] and not r['issues'],r
    frame.locator('[data-pk=finish][data-ready="1"]').wait_for()
    take('early-final')
    assert store('best.v8') is None and store('shift.v8') is None
    assert list(store('v8.races.1.n'))==['5']
    assert frame.locator('.pk-finish [data-act=next]').count()==0
    frame.locator('.pk-finish [data-act=races]').tap()
    q.wait_for();assert q.locator('[aria-pressed=true]').get_attribute('data-race')=='1'
    frame.evaluate('window.JH_HOLD=false')
    enter(q,2);frame.locator('.h-call.on .h-skip').tap()
    p.wait_for_timeout(550);frame.evaluate('APP.back()' if lib['z'] else 'dispatchEvent(new KeyboardEvent("keydown",{code:"Escape"}))')
    pause=frame.locator('.h-page[aria-label=暂停].on')
    pause.wait_for()
    assert '沸点' in pause.inner_text(),pause.inner_text()
    take('race2-pause')
    pause.get_by_role('button',name='重来').tap()
    frame.wait_for_function('JH.G.raceId===2 && JH.G.hud.on && !JH.G.paused')
    # 不输入跑至爆缸，确认自然退赛与重来没有成绩。
    f=frame.evaluate("""()=>{JH_HOLD=true;const {G,frame}=JH;G.hud.endCall(true);
       for(let i=0;i<10500 && G.state!=='done';i++)frame(1/60,false);
       frame(1/60,true);return {state:G.state,id:G.raceId,broken:G.sim.broken,boils:G.sim.boils}}""")
    print('no input',f,flush=True);assert f['broken'] and f['boils']==3
    frame.locator('.pk-finish[data-ready="1"]').wait_for()
    take('no-input-dnf')
    assert list(store('v8.races.1.n'))==['5']
    frame.locator('.pk-finish [data-act=retry]').tap()
    assert frame.evaluate('JH.G.raceId===2 && !JH.G.over && JH.G.sim.t===0')
    frame.evaluate('JH_HOLD=false')
    home,frame,q=load()
    assert q.locator('[aria-pressed=true]').get_attribute('data-race')=='1'
    assert q.locator('[data-won="1"]').count()==1
    take('after-reload')
    assert not store('v8.races.1.h')
    frame.evaluate('APP.back()' if lib['z'] else 'dispatchEvent(new KeyboardEvent("keydown",{code:"Escape"}))')
    home.wait_for_function('HOME.s.state==="title"')
    old={'n':{'rank':'A','score':96220}}
    p.evaluate('r=>localStorage.setItem("butingji.best.v8",JSON.stringify(r))',old)
    home,frame,q=load()
    assert store('best.v8')==old
    assert q.locator('[data-race="5"] .pk-gap').inner_text().replace(' ','').startswith('+'+str(r['delta']))
    print('Legacy rank preserved. No false copper ring, no cross-difficulty progress, retry/exit/reload passed.',flush=True)
    assert not errors,errors
 finally:
    if errors:print(errors)
    take('last')
    c.close();b.close()
