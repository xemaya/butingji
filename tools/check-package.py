#!/usr/bin/env python3
"""Play fresh campaigns from an APK's packaged website. Only the synthetic hand comes from tools/test."""
import sys
import argparse
import os
import http.server
import json
import mimetypes
from pathlib import Path
import threading
import time
from urllib.parse import unquote, urlsplit
import zipfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
args = argparse.ArgumentParser()
args.add_argument('apk',type=Path)
args.add_argument('--out',required=True,type=Path)
args.add_argument('--size',default='764x353')
args.add_argument('--seed',type=int,default=20261227)
args.add_argument('--start',type=int, default=1)
args.add_argument('--stop',type=int,default=8)
args.add_argument('--side',type=int,choices=(-1,1),default=1)
args.add_argument('--hard',action='store_true')
args.add_argument('--slow',type=float,default=1,help='Scale simulated finger durations, 1 is normal')
args.add_argument('--detour',action='store_true',help='Exit after the first win, try a later stage, verify resume after restart')
args.add_argument('--smoke',action='store_true')
args.add_argument('--feedback',action='store_true',help='Verify the vibration requests emitted by tool selections in every stage')
args.add_argument('--lessons',action='store_true',help='Check the crew timing cues in the eight introductory lessons')
a = args.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
w,h=map(int,a.size.split('x'))
errors=[]
z=zipfile.ZipFile(a.apk)
files=z.namelist()
if any(n.endswith(('.keystore','.pem','.jks')) for n in files):raise ValueError('unexpected package entry')
names=['engine','sub','v8','tbm','fan','loco','clock','rocket']
for name in names:
    assert 'assets/www/'+name+'.html' in files, name
assert not z.testzip()

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path=unquote(urlsplit(self.path).path).lstrip('/')
        mime=mimetypes.guess_type(path)[0] or 'application/octet-stream'
        if path.startswith('tools/test/') and path.rsplit('/',1)[1] in {'play.js','look.js','thumb.js','helm.js'}:
            data=(ROOT/'test'/path.rsplit('/',1)[1]).read_bytes()
        elif 'assets/www/'+path in files:
            data=z.read('assets/www/'+path)
        elif path=='favicon.ico':
            self.send_response(204);self.end_headers();return
        else:
            errors.append('Missing '+path)
            self.send_error(404);return
        self.send_response(200)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        try:self.wfile.write(data)
        except (ConnectionResetError,BrokenPipeError):pass
    def log_message(self,*v):pass

class Server(http.server.ThreadingHTTPServer):
    request_queue_size=64
    def handle_error(self,request,client_address):
        if not isinstance(sys.exc_info()[1], (BrokenPipeError,ConnectionResetError)): super().handle_error(request,client_address)

http=Server(('127.0.0.1',0),Handler)
thread=threading.Thread(target=http.serve_forever,daemon=True);thread.start()
origin='http://127.0.0.1:'+str(http.server_port)
report=[]
def dump():
    (a.out/'report.json').write_text(json.dumps({'build':a.apk.name,'sizes':[w,h],'seed':a.seed,'side':a.side,'hard':a.hard,'slow':a.slow,'stages':report,'errors':errors},ensure_ascii=False,indent=2))

try:
    with sync_playwright() as pw:
        select={'executable_path':os.environ['TEST_CHROMIUM']} if os.getenv('TEST_CHROMIUM') else {'channel':'chrome'}
        browser=pw.chromium.launch(**select,headless=True,args=['--enable-unsafe-swiftshader','--disable-renderer-backgrounding'])
        c=browser.new_context(viewport={'width':w,'height':h},has_touch=True,device_scale_factor=1)
        p=c.new_page()
        p.set_default_timeout(45000)
        p.on('pageerror',lambda e:errors.append(str(e.stack or e)[:800]))
        p.on('request',lambda r:errors.append('External '+r.url) if not r.url.startswith((origin+'/','data:','blob:')) else None)
        if a.seed: c.add_init_script(f"{{ let n={a.seed}; Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296); }}")
        def shot(name,ms=350):
            p.wait_for_timeout(ms)
            p.screenshot(path=str(a.out/(name+'.png')))
            shifts=p.evaluate('''()=>[window,frames[0],frames[0]?.frames[0]].filter(Boolean).flatMap((ctx,index)=>
              [...ctx.document.querySelectorAll('body,#app,#deck,.po.on,.st,iframe,.h-page.on')].filter(x=>x.offsetWidth>0)
              .map(x=>({index,node:x.id||x.className||x.tagName,delta:x.scrollLeft,top:x.scrollTop,
               x:x.getBoundingClientRect().x,w:x.offsetWidth})).filter(o=>o.delta||o.top||Math.abs(o.x)>.1))''')
            if shifts:
                print('Viewport',name,shifts[:6],flush=True)
                if any(x['delta'] or x['top'] or x['node']=='h-page on' and x['x'] for x in shifts):
                    errors.append(['scrolled-stage',name,shifts[:6]])
        def waitMenu():
            p.wait_for_function('frames[0]?.HOME?.s.live?.ready && !frames[0].document.getElementById("boot-desk")')
            return p.frames[1]
        p.goto(origin+'/index.html?phone',wait_until='domcontentloaded')
        desk=waitMenu()
        if a.lessons:
            c.add_init_script('window.JH_HOLD=window.JH_BOT=true;')
            for stage in names:
                p.goto(origin+'/'+stage+'.html?phone#full-0',wait_until='domcontentloaded')
                p.wait_for_function('window.JH?.G?.hud?.on && JH.G.state==="play"')
                p.evaluate("""async ()=>{
                    const {Player}=await import('/tools/test/play.js');
                    const sim=new Player(window);
                    for(let i=0;i<500&&!sim.hud.les&&!JH.G.sim.lesson;i++){
                        await sim.step(4);
                        if(sim.hud.calling)await sim.story();
                    }
                    sim.free(true);
                    JH.frame(1/60,true);
                }""")
                details=[]
                if stage=='clock':
                    # Both direction buttons must work without the former toggle.
                    for side in (-1,1):
                        p.wait_for_function('n=>JH.G.sim.guide===n',arg=side)
                        await_key='ArrowLeft' if side<0 else 'ArrowRight'
                        await_button='helmL' if side<0 else 'helmR'
                        shot(stage+'-dir-'+str(side),150)
                        assert p.evaluate('(k)=>JH.G.hud.e[k].classList.contains("guide")',await_button)
                        p.keyboard.down(await_key)
                        assert p.evaluate('JH.G.sim.dir')==side
                        p.evaluate('()=>{for(let i=0;i<110&&JH.G.sim.guide;i++)JH.frame(1/60,false);JH.frame(1/60,true)}')
                        p.keyboard.up(await_key)
                        p.evaluate('()=>{for(let i=0;i<80;i++)JH.frame(1/60,false);JH.frame(1/60,true)}')
                        assert p.evaluate('JH.G.sim.dir===0')
                        details.append({'direction':side,'released':True})
                    assert p.evaluate('!JH.G.sim.lesson')
                    report.append({'id':stage,'steps':details})
                    dump()
                    continue
                for step in (0,1):
                    if step:
                        p.evaluate("""()=>{
                            const {r,G,frame}=JH, draw=r.render;
                            r.render=()=>{};
                            try{for(let i=0;i<600&&G.hud.les?.st===0;i++)frame(1/60,true);}
                            finally{r.render=draw;}
                            frame(1/60,true);
                        }""")
                    shot(stage+'-lesson-'+str(step),200)
                    d=p.evaluate("""()=>{
                        const h=JH.G.hud,range=document.createRange();
                        range.selectNodeContents(h.e.veil);
                        const a=range.getBoundingClientRect(), b=h.e.pal.getBoundingClientRect();
                        return {step:h.les?.st,text:h.e.veil.textContent,label:h.e.pal.innerText,
                            cue:h.e.pal.classList.contains('return-now'),
                            fits:a.width>0&&a.left>=b.right&&a.right<=innerWidth&&a.top>0&&a.bottom<=innerHeight};
                    }""")
                    print(stage,d,flush=True)
                    details.append(d)
                    if d.get('step')!=step or not d['fits'] or d['cue'] and step==0 or stage=='loco' and step and not d['cue']:
                        errors.append([stage,d])
                    if stage=='tbm':
                        # The highlighted words directly under the dial are also real controls.
                        dial=p.locator('.h-mini')
                        box=dial.bounding_box()
                        dial.tap(position={'x':box['width']*(29 if step else 89)/118,'y':box['height']*.75})
                    else:
                        p.locator('.h-pal .ring').tap()
                    p.evaluate('JH.frame(1/60,true)')
                assert p.evaluate('!JH.G.hud.les && !JH.G.hud.e.pal.classList.contains("return-now")')
                report.append({'id':stage,'steps':details})
                dump()
            if errors:raise RuntimeError(errors[:3])
            sys.exit(0)
        if a.feedback:
            desk.locator('[data-action="options"]').tap()
            desk.locator('[data-action="toggle-buzz"]').tap()
            assert desk.locator('[data-action="toggle-buzz"]').get_attribute('aria-checked')=='false'
            c.add_init_script('window.JH_HOLD=window.JH_BOT=true;')
            for stage in names[a.start-1:a.stop]:
                p.goto(origin+'/'+stage+'.html?phone#full-0',wait_until='domcontentloaded')
                p.wait_for_function('window.JH?.G?.hud?.on && JH.G.state==="play"')
                # Give the page a real user activation. The recorder below prevents actual vibration.
                p.keyboard.press('Shift')
                r=p.evaluate("""async ()=>{
                    const {Player}=await import('/tools/test/play.js');
                    const player=new Player(window), h=player.hud, log=[];
                    navigator.vibrate=pattern=>{log.push(pattern);return true};
                    for(let i=0;i<200;i++) {
                        await player.step(6);
                        if(await player.story())continue;
                        if(h.live() && player.spot() && !h.les && !h.calling)break;
                    }
                    const disabledAtStart=!h.buz, requests=[], picked=[];
                    for(const k of [0,1,2,3,4,5]) {
                        if(k===2||k===4){
                            h.pause(true);
                            h.pz.querySelector('.buz').click();
                            h.pause(false);
                        }
                        log.length=0;
                        await player.tool(k);
                        picked.push(h.tool);
                        requests.push(log.filter(x=>x===8).length);
                        if(!h.buz && log.length) requests[requests.length-1]=log.length;
                    }
                    const result={disabledAtStart,picked,requests,disabledAtEnd:!h.buz,
                        active:navigator.userActivation.hasBeenActive,coarse:matchMedia('(pointer:coarse)').matches};
                    player.free(true);
                    return result;
                }""")
                print(stage,r,flush=True)
                report.append({'id':stage,**r})
                if (not all(r[k] for k in ('disabledAtStart','disabledAtEnd','active','coarse')) or
                    r['picked']!=list(range(6)) or r['requests']!=[0,0,1,1,0,0]): errors.append([stage,r])
                dump()
            if errors:raise RuntimeError(errors[:2])
            print('Each tool switch made one request when enabled and none when disabled')
            sys.exit(0)
        shot('title')
        desk.locator('.desk-grid').tap()
        shot('stages')
        assert desk.locator('.desk-card').count()==8
        if a.smoke:
            for i,name in enumerate(names):
                if i: desk.locator('#dots .n').tap()
                desk.locator('[data-action="pick-'+str(i)+'"]').tap()
                desk.wait_for_function('(i)=>HOME.s.live?.i===i && HOME.s.live?.ready',arg=i)
                shot('select-'+name,600)
                print(name,'ready',flush=True)
                dump()
            if errors:raise RuntimeError(errors[:3])
            sys.exit(0)
        desk.locator('[data-action="pick-'+str(a.start-1)+'"]').tap()
        desk.wait_for_function('(i)=>HOME.s.live?.i===i && HOME.s.live?.ready',arg=a.start-1)
        desk.locator('#hard' if a.hard else '#go').tap()
        if a.hard:
            shot('hard-first')
            desk.locator('[data-action="confirmHard"]').tap()
        for ix in range(a.start-1,a.stop):
            stage=names[ix]
            print('playing',stage,flush=True)
            if stage=='v8' and 'assets/www/js/v8/paddock.js' in files:
                p.wait_for_function("frames[0].HOME.s.cur===2 && frames[0].HOME.s.state==='play' && frames[0].frames[0]?.JH?.UI.screen==='select'")
                game=next(f for f in p.frames if '/v8.html' in f.url)
                choice=game.locator('[data-pk=choose][data-ready="1"]')
                choice.wait_for()
                assert choice.locator('[data-race]').count()==5
                shot('v8-meet')
                choice.locator('[data-act=go]').tap()
                for race_id in range(1,6):
                    game.wait_for_function("id=>JH.G.hud.on && JH.G.raceId===id",arg=race_id)
                    r=game.evaluate("""async ({side,slow})=>{
                        const {Player}=await import('/tools/test/play.js');
                        const player=new Player(window,{side,slow,raceCrew:true});
                        const a=await player.game(500), {G}=JH, s=G.sim;
                        const bad=player.look.bad;
                        player.free(true);
                        JH.frame(1/60,true);
                        return {...a,bad,summary:G.hud.log.run.summary(),passes:s.passes,shifts:player.dualTaps,overlaps:player.overlaps,pit:s.pitTime,other:s.other,player:s.distance};
                    }""",dict(side=a.side,slow=a.slow))
                    print(stage,race_id,r['win'],r['rank'],r['delta'],r['bad'],flush=True)
                    report.append({'id':f'v8-{race_id}',**r});dump()
                    panel=game.locator('[data-pk=finish][data-ready="1"]')
                    panel.wait_for()
                    shot('v8-'+str(race_id)+'-result',480)
                    assert r['end'] and r['win'] and r['delta']>0,r
                    assert abs(r['player']-r['other']-r['delta'])<=.101
                    assert panel.locator('.pk-stamp').text_content()==r['rank']
                    assert panel.locator('.pk-cards').text_content()=='+'+format(r['delta'],'.1f')+'米'
                    assert panel.evaluate("""e=>[...e.querySelectorAll('button')].every(b=>{
                     const r=b.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight+1 && r.left>=-1 && r.right<=innerWidth+1
                    })""")
                    if r['bad']: errors.append([stage,race_id,r['bad']])
                    if race_id<5:
                        assert not game.evaluate("!!JSON.parse(localStorage.getItem('butingji.best.v8'))")
                    cmd='exit' if race_id==5 and ix==a.stop-1 else 'next'
                    panel.locator('[data-act='+cmd+']').tap()
                continue
            p.wait_for_function("""i=>{
                const m=frames[0], game=m.frames[0]?.JH?.G;
                return m.HOME.s.cur===i && m.HOME.s.state==='play' && game?.hud?.on;
            }""",arg=ix)
            shot(stage+'-open',650)
            game=next(f for f in p.frames if '/'+stage+'.html' in f.url)
            r=game.evaluate("""async ({side,slow})=>{
                const {Player}=await import('/tools/test/play.js');
                const player = new Player(window,{side,slow});
                const a=await player.game(500);
                const hud=JH.G.hud;
                const stats=hud.log.run.summary(), end=hud.end, rect=end.getBoundingClientRect();
                const buttons=Array.from(end.querySelectorAll('button:not(.gone)'));
                const visible=buttons.every(e=>{const b=e.getBoundingClientRect();return b.top>=0 && b.bottom<=innerHeight+1 && b.left>=0 && b.right<=innerWidth+1});
                const bad=player.look.bad;
                player.free(true);
                return {win:a.win,rank:a.rank,taps:a.taps,time:a.time,summary:stats,text:end.innerText,visible,bad};
            }""",dict(side=a.side,slow=a.slow))
            print(stage,r['win'],r['rank'],r['summary'],r['bad'],errors[:2],flush=True)
            report.append({'id':stage,**r});dump()
            shot(stage+'-result')
            if not r['win'] or not r['visible']:raise RuntimeError(stage+' result: '+r['text'])
            if r['bad']:errors.append([stage,r['bad']])
            if ix==a.stop-1:
                game.locator('.h-page.win .h-row button').last.tap()
                break
            if ix==0 and a.detour:
                game.locator('.h-page.win .h-row button').last.tap()
                desk.wait_for_function("HOME.s.state==='title'")
                p.evaluate("APP.back()")
                desk.wait_for_function("HOME.desk.mode==='home' && HOME.s.cur===1 && HOME.s.live?.ready")
                shot('after-first')
                desk.locator('.desk-grid').tap()
                desk.locator('[data-action="pick-5"]').tap()
                desk.wait_for_function("HOME.s.cur===5 && HOME.s.live?.ready")
                desk.locator('#hard').tap()
                shot('notice')
                desk.locator('[data-action="close"]').tap()
                desk.locator('#go').tap()
                desk.wait_for_function("HOME.s.state==='play'")
                later=next(f for f in p.frames if '/loco.html' in f.url)
                later.locator('.h-call.on .h-skip').tap(timeout=6000)
                p.wait_for_timeout(650)
                p.evaluate("APP.back()")
                pause=later.locator('.h-page.on[aria-label="暂停"]')
                pause.wait_for(timeout=5000)
                shot('pause-reminder')
                pause.get_by_text('退出',exact=True).tap()
                desk.wait_for_function("HOME.s.state==='title'")
                p.evaluate("APP.back()")
                p.reload(wait_until='domcontentloaded')
                desk=waitMenu()
                assert desk.evaluate('HOME.s.cur')==1
                assert desk.locator('#desk').get_attribute('data-current')=='sub'
                shot('after-detour')
                print('Stage 6 detour did not skip the remaining story',flush=True)
                desk.locator('.desk-play').tap()
                continue
            game.locator('.h-next').tap()
        desk.wait_for_function("HOME.s.state==='title'")
        p.reload(wait_until='domcontentloaded')
        desk=waitMenu();shot('after-reload')
        desk.locator('[data-action="case"]').tap()
        shot('journal')
        assert desk.locator('.rings img').count()==a.stop-a.start+1,'lost progress after restart'
        p.evaluate("APP.back()")
        desk.locator('[data-action="badges"]').tap()
        shot('achievements')
        assert desk.locator('.awarded').count()>=1
        p.evaluate("APP.back()")
        desk.locator('[data-action="options"]').tap()
        desk.locator('[data-action="toggle-sound"]').tap()
        desk.locator('[data-action="toggle-buzz"]').tap()
        p.reload(wait_until='domcontentloaded');desk=waitMenu()
        desk.locator('[data-action="options"]').tap()
        for opt in ['sound','buzz']:
            assert desk.locator('[data-action="toggle-'+opt+'"]').get_attribute('aria-checked')=='false'
        shot('settings')
        print('Restart + scores + inventory + audio & vibration settings passed',flush=True)
        if errors:raise RuntimeError(errors[:4])
        dump()
        p.goto('about:blank',wait_until='commit')
        c.close()
        # The Playwright context manager owns browser and driver shutdown. The isolated
        # browser context above has already flushed writes and released the game's resources.
finally:
    dump();http.shutdown();http.server_close();z.close()
