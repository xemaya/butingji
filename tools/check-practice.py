#!/usr/bin/env python3
"""在隔离浏览器核对旧版进度、首页及暂停练习。除旧版成绩样本外，不写入或修改游戏状态。"""
import argparse
import json
import math
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:8810')
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('--sizes',default='764x353,750x270,650x390,844x390,1360x800')
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
results={}
errors=[]
old=['engine','sub','v8','vault','cipher','loco','clock','rocket']
sample={('best' if k=='engine' else 'best.'+k):{'n':{'rank':'A','score':12100+i}} for i,k in enumerate(old)}
sample.update({'shift.active':'vault','shift.last':'cipher','shift.vault':{'wins':7},'shift.cipher':{'wins':22}})
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--mute-audio'])
    for size in args.sizes.split(','):
        w,h=map(int,size.split('x'))
        c=browser.new_context(viewport={'width':w,'height':h},has_touch=True,device_scale_factor=1)
        c.route('**/favicon.ico',lambda r:r.fulfill(status=204))
        p=c.new_page()
        p.set_default_timeout(18000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
        p.goto(args.base+'/index.html?phone',wait_until='domcontentloaded')
        p.evaluate('data=>{for(const [k,v] of Object.entries(data))localStorage.setItem("butingji."+k,JSON.stringify(v))}',sample)
        p.reload(wait_until='domcontentloaded')
        p.wait_for_function('frames[0]?.HOME?.s?.live?.ready&&!frames[0].document.getElementById("boot-desk")')
        desk=p.frames[1]
        def snap(name):
            p.wait_for_timeout(120)
            p.screenshot(path=args.out/(size+'-'+name+'.png'))
        def tap(selector):desk.locator(selector).tap()
        def guard(f):
            bad=f.evaluate("""()=>[...document.querySelectorAll(".bench button,.bench-feedback,.bench-view,.bench h2")].filter(e=>{
                const r=e.getBoundingClientRect();
                return r.x<0||r.y<0||r.right>innerWidth+.3||r.bottom>innerHeight+.3||!r.width||!r.height
                       ||e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2;
            }).map(e=>[e.className,e.textContent,e.getBoundingClientRect().toJSON()])""")
            assert not bad,(size,bad)
        def saved():
            return p.evaluate('Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith("butingji.")))')
        assert desk.locator('#desk').get_attribute('data-current')=='engine'
        assert desk.locator('.station-id,#casestrip,.desk-show').count()==0
        assert desk.evaluate('HOME.s.cur')==0
        tap('.desk-grid')
        assert desk.locator('.desk-card em').count()==0
        actual=saved()
        for k,v in sample.items():
            assert json.loads(actual['butingji.'+k])==v
        assert desk.evaluate("HOME.s.cur") == 0
        assert desk.locator('.desk-card').count()==8
        assert desk.locator('.desk-card').nth(3).locator('em').count()==0
        assert desk.locator('.desk-card').nth(4).locator('em').count()==0
        snap('old-save')
        tap('[data-action="close"]')
        mem=saved()
        tap('[data-action="practice"]')
        desk.wait_for_function('document.querySelectorAll(".bench nav img").length===6 && [...document.querySelectorAll(".bench nav img")].every(x=>x.naturalWidth)')
        guard(desk)
        snap('bench')
        board=desk.locator('.bench canvas')
        q=board.bounding_box()
        x=q['x']+q['width']/2
        y=q['y']+q['height']/2
        sc=min(q['width']/302,q['height']/122)
        def xy(pt):return x+pt[0]*sc,y+pt[1]*sc
        def press(pt):p.touchscreen.tap(*xy(pt))
        dev=c.new_cdp_session(p)
        def contact(kind,pt=None):
            points=[] if pt is None else [{'x':xy(pt)[0],'y':xy(pt)[1],'id':3,'force':.6}]
            dev.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':points})
        def swipe(a,b,delay=0):
            contact('Start',a)
            for i in range(1,13):
                contact('Move',tuple(s+(t-s)*i/12 for s,t in zip(a,b)))
            if delay:p.wait_for_timeout(delay)
            contact('End')
        completed=[]
        for k,action,from_pt in ((0,'turn',(0,0)),(1,'drag',(-50,0)),(1,'fit',(50,0)),(2,'trace',(-66,8)),(2,'heat',(0,0)),(3,'paint',(0,0)),(4,'scan',None),(5,'pull',(0,0)),(5,'push',(0,0))):
            tap('[data-instrument="'+str(k)+'"]')
            tap('[data-motion="'+action+'"]')
            guard(desk)
            if from_pt:
                press(from_pt)
                assert desk.locator('.bench').get_attribute('data-state')=='work',(size,action)
            if action=='turn':
                contact('Start',(30,0))
                for i in range(1,43): contact('Move',(30*math.cos(i*.206),30*math.sin(i*.206)))
                contact('End')
            elif action in ['drag','fit']:swipe(from_pt,(-from_pt[0],0))
            elif action=='trace':swipe(from_pt,(66,-6))
            elif action=='paint':
                contact('Start',(0,0))
                p.wait_for_timeout(1450)
                contact('End')
                assert desk.locator('.bench').get_attribute('data-state')=='work'
                swipe((-49,0),(49,0),450)
                assert desk.locator('.bench').get_attribute('data-state')=='work'
                snap('paint')
                swipe((49,18),(-49,18),460)
                if desk.locator('.bench').get_attribute('data-state')!='done':
                    swipe((-48,-18),(49,-18),460)
            elif action=='heat':
                contact('Start',(2,2))
                p.wait_for_timeout(1600)
                contact('End')
            elif action=='scan':swipe((-63,0),(45,0),1050)
            else:
                sign=1 if action=='pull' else -1
                swipe((-50*sign,-28*sign),(50*sign,28*sign),390)
            p.wait_for_timeout(75)
            if desk.locator('.bench').get_attribute('data-state')!='done':
                snap('error-'+action)
                raise AssertionError((size,action,desk.locator('.bench-feedback').inner_text()))
            completed.append(action)
        snap('checked')
        tap('[data-leave]')
        assert mem==saved()
        tap('.desk-grid')
        tap('[data-action="pick-3"]')
        desk.wait_for_function("HOME.s.live?.ready && HOME.s.cur===3")
        tap('#go')
        p.wait_for_function('frames[0].HOME.s.state==="play"')
        stage=next(f for f in p.frames if '/tbm.html' in f.url)
        stage.locator('.episodes[data-ready="1"] [data-act=go]').tap()
        stage.wait_for_function('JH.G.hud.on')
        stage.locator('.h-call.on .h-skip').tap()
        stage.wait_for_function('JH.G.hud.les')
        stage.locator('.h-pal').tap()
        stage.wait_for_function('JH.G.hud.les?.st===1')
        stage.locator('.h-pal').tap()
        # The first fault is hidden until the player halts the cutter and scans it.
        stage.wait_for_function('JH.G.hud.on&&!JH.G.hud.les&&JH.G.hud.one&&JH.G.hud.now-JH.G.hud.oneT>.45')
        stage.locator('.h-pal .ring').tap()
        stage.wait_for_function('JH.G.hud.on&&!JH.G.hud.one&&JH.G.hud.reading?.cards?.length')
        stage.locator('.h-pz').tap()
        stage.wait_for_function('JH.G.hud.paused')
        snap('pause')
        state='[JH.G.time,JH.G.sim.support,JH.G.score,JH.G.tool,JH.G.hud.log.run.time,JH.G.hud.log.run.misses]'
        a=stage.evaluate(state)
        mem=saved()
        stage.locator('.learn-tools').tap()
        stage.locator('[data-instrument="3"]').tap()
        guard(stage)
        snap('pause-bench')
        p.keyboard.press('Escape')
        stage.locator('.bench').wait_for(state='detached')
        assert stage.evaluate('JH.G.hud.paused') and stage.evaluate(state)==a and saved()==mem
        stage.get_by_text('继续',exact=True).tap()
        stage.wait_for_function('!JH.G.hud.paused')
        results[size]={'oldScoresKept':8,'newAwards':0,'story':1,'motions':completed,'pauseStatePreserved':True}
        print(size,'OK',flush=True)
        c.close()
        (args.out/'result.json').write_text(json.dumps({'results':results,'errors':errors},ensure_ascii=False,indent=2))
assert not errors,errors
