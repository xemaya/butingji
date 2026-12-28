#!/usr/bin/env python3
"""Open a story through the real menu, play each part with synthetic pointers, and check its save."""
import argparse, datetime, json, mimetypes, re, zipfile
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
names='engine sub v8 tbm fan loco clock rocket'.split()
args=argparse.ArgumentParser()
args.add_argument('--apk',type=Path)
args.add_argument('--out',type=Path,required=True)
args.add_argument('--size',default='750x270')
args.add_argument('--ids',nargs='+',choices=names,default=names)
args.add_argument('--hard',action='store_true')
args.add_argument('--left',action='store_true')
args.add_argument('--slow',type=float,default=1)
args.add_argument('--seed',type=int,default=1227)
args.add_argument('--episode',type=int)
args.add_argument('--selectors',action='store_true')
args.add_argument('--single',action='store_true')
args.add_argument('--cornering',action='store_true',help='V8 only: lift on the yellow corner indicator and reapply sooner on straights')
args.add_argument('--shots',action='store_true')
args.add_argument('--idle',action='store_true',help='Leave controls alone after teaching. Inspect actual loss, retry and return to picker.')
args.add_argument('--turn',action='store_true',help='Pause mid-scene, change orientation and aspect ratio, resume and keep playing')
args.add_argument('--archive',action='store_true',help='Isolated saves for previous version, hard resume and story notes')
args.add_argument('--campaign',action='store_true',help='Follow the next chapter buttons in a single save')
opt=args.parse_args()
if opt.campaign:
    start=names.index(opt.ids[0])
    assert not opt.archive and not opt.idle and not opt.selectors and not opt.episode and opt.ids==names[start:start+len(opt.ids)]
opt.out.mkdir(exist_ok=True,parents=True)
zipdata=zipfile.ZipFile(opt.apk) if opt.apk else None
w,h=map(int,opt.size.split('x'))
base='http://localhost'
errors=[]; measured=[]; boards=[]
def serve(route):
    u=urlsplit(route.request.url); rel=unquote(u.path).lstrip('/')
    if u.hostname!='localhost':errors.append('external '+u.hostname);return route.abort()
    if rel=='favicon.ico':return route.fulfill(status=204)
    path=(root/rel).resolve()
    if not path.is_relative_to(root) or rel.startswith('.'):return route.abort()
    try:
        data=zipdata.read('assets/www/'+rel) if zipdata and not rel.startswith('tools/test/') else path.read_bytes()
        route.fulfill(status=200,body=data,content_type=mimetypes.guess_type(rel)[0] or 'application/octet-stream')
    except (KeyError,FileNotFoundError):errors.append('missing '+rel);route.fulfill(status=404,body='missing')
def dump():
    info=dict(build=opt.apk.name if zipdata else 'source',size=[w,h],side='L' if opt.left else 'R',hard=opt.hard,
        seed=opt.seed,slow=opt.slow,chapters=boards,runs=measured,errors=errors)
    (opt.out/'report.json').write_text(json.dumps(info,ensure_ascii=False,indent=2))
def take(page,name,delay=370):
    page.wait_for_timeout(delay)
    if opt.shots: page.screenshot(path=opt.out/(name+'.png'))
def new(browser):
    c=browser.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,device_scale_factor=1)
    c.route('**/*',serve)
    c.add_init_script('{let n='+str(opt.seed)+';Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}')
    p=c.new_page()
    p.on('pageerror',lambda e:errors.append((e.stack or str(e))[:620]))
    p.on('console',lambda m:errors.append(m.text[:430]) if m.type=='error' else None)
    p.set_default_timeout(25000)
    p.goto(base+'/index.html?phone',wait_until='domcontentloaded')
    p.wait_for_function('frames[0]?.HOME?.s.live?.ready&&!frames[0].document.getElementById("boot-desk")')
    return c,p,p.frames[1]
def select(p,home,id):
    ix=names.index(id)
    home.locator('.desk-grid').tap()
    take(p,'grid',310)
    home.locator('[data-action=pick-'+str(ix)+']').tap()
    home.wait_for_function('(i)=>HOME.s.cur===i && HOME.s.live?.ready',arg=ix)
    if opt.selectors:
        take(p, id+'-poster')
        # The painted panel has a sloped edge. Fitting into the viewport alone
        # does not guarantee that the end of a subtitle is still on the panel.
        bounds=home.evaluate("""i=>{
          const e=document.querySelectorAll('.po')[i], plate=e.querySelector('.sl'),
            text=e.querySelector('.tx p'), box=text.getBoundingClientRect(),
            edge=plate.getBoundingClientRect(), slope=new DOMMatrix(getComputedStyle(plate).transform).c;
          return {text:text.innerText,gap:edge.right+slope*(box.bottom-edge.top)-box.right,
            start:box.left,below:document.querySelector('#go').getBoundingClientRect().top-box.bottom};
        }""",ix)
        if not bounds['text'] or min(bounds['gap'],bounds['start'],bounds['below'])<2:
            errors.append((id,'poster',bounds))
    home.locator('#hard' if opt.hard else '#go').tap()
    if opt.hard and home.locator('[data-action=confirmHard]').is_visible():
        home.locator('[data-action=confirmHard]').tap()
def board(p,home,id):
    home.wait_for_function('(i)=>HOME.s.cur===i&&HOME.s.state==="play"',arg=names.index(id))
    game=next(f for f in p.frames if '/'+id+'.html' in f.url)
    v=id=='v8';total=5 if v else 4
    tab='data-race' if v else 'data-episode'
    q=game.locator('[data-pk=choose][data-ready="1"]' if v else '.episodes[data-ready="1"]')
    q.wait_for()
    assert q.locator('['+tab+']').count()==total
    def check():
        return q.evaluate("""root=>{const B=[...root.querySelectorAll('button')];let bad=[];
            for(const b of B){const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
              if(!b.contains(document.elementFromPoint(x,y))||r.y<-.5||r.bottom>innerHeight+1||r.x<-.5||
                  r.right>innerWidth+1||r.height<36||b.scrollWidth>b.clientWidth+2||b.scrollHeight>b.clientHeight+2)
                bad.push([b.innerText,r.x,r.y,r.width,r.height,b.scrollWidth,b.scrollHeight]);}
            return bad;}""")
    take(p,id+'-board')
    bounds=check()
    for k in range(1,total+1):
        q.locator('['+tab+'="'+str(k)+'"]').tap()
        assert q.locator('[aria-pressed=true]').get_attribute(tab)==str(k)
        bounds+=check()
    if bounds:errors.append((id,'bounds',bounds[:3]))
    boards.append(dict(id=id,count=total,bounds=bounds))
    if opt.selectors:
        q.locator('[data-act=exit]').tap()
        home.wait_for_function('HOME.s.state==="title"')
        return
    if opt.idle:return fail_routes(p,game,id,q,tab,total)
    n=opt.episode or 1
    q.locator('['+tab+'="'+str(n)+'"]').tap()
    q.locator('[data-act=go]').tap()
    if (root/'tools/test'/(id+'.js')).is_file() and id not in ('v8','clock'):
        ext=id
    else: ext=None
    for n in ([opt.episode] if opt.episode else range(1,total+1)):
        game.wait_for_function('args=>JH.G.hud.on && (args.v ? JH.G.raceId : JH.G.hud.currentScene?.id)===args.n',arg=dict(n=n,v=v))
        take(p,f'{id}-{n}-enter',270)
        if opt.turn:pause_rotate(p,game,id,n)
        result=game.evaluate("""async a=>{
          const {Player}=await import('/tools/test/play.js');
          const {G}=JH,h=G.hud;
          const player=new Player(window,{side:a.side,slow:a.slow,raceCrew:a.v&&!a.single});
          player.cornering=!!a.cornering;
          if(player.helm && a.single)player.helm.single=true;
          if(a.ext){ const m=await import('/tools/test/'+a.ext+'.js'); const drive=m.drive||m.driveLoco; if(drive)await drive(player); }
          const game=await player.game(540);
          const out={...game,screen:JH.UI?.screen||G.state,summary:h.log.run.summary(),
            issues:player.look.bad,active:G.faults?.filter(f=>!f.done).map(f=>f.label),objective:h.reading?.objective,
            prompts:[h.e.mate.innerText,h.e.pal?.innerText,h.e.tip.innerText].join(' '),
            shifts:player.dualTaps,overlaps:player.overlaps};
          player.free(true);JH.frame(1/60,true);
          return out;
        }""",dict(side=-1 if opt.left else 1,slow=opt.slow,v=v,single=opt.single,cornering=opt.cornering,ext=ext))
        print(id,n,result['win'],result['rank'],result['time'],result['summary']['total'],result.get('delta'),str(result['issues'])[:140],result.get('note','')[:48],flush=True)
        measured.append(dict(id=id,n=n,turned=opt.turn,**result));dump()
        end=game.locator('.pk-finish[data-ready="1"]' if v else '.h-page.on:not([aria-label="暂停"])')
        end.wait_for(timeout=5500);take(p,f'{id}-{n}-finish',500)
        if result['issues']:errors.append([id,n,result['issues']])
        assert result['win'] and result['end'],result
        key=('v8.races.2.' if v else 'stories.1.'+id+'.')+('h' if opt.hard else 'n')
        records=p.evaluate('k=>JSON.parse(localStorage.getItem("butingji."+k))',key)
        assert records and records[str(n)]['rank'],records
        if not opt.episode:assert len(records)==n
        if not opt.episode and n<total:
            milestone=p.evaluate('k=>JSON.parse(localStorage.getItem("butingji.shift."+k))',id)
            assert not milestone,('early award',id,milestone)
        nextone=not opt.episode and (n<total or opt.campaign and id!=opt.ids[-1])
        ctl='[data-act='+('next' if nextone else 'exit')+']' if v else '.h-next' if nextone else '.h-row button:last-child'
        end.locator(ctl).tap()
    if not opt.campaign or id==opt.ids[-1]:
        home.wait_for_function('HOME.s.state==="title"')
        p.reload(wait_until='domcontentloaded')
        p.wait_for_function('frames[0]?.HOME?.s.live?.ready&&!frames[0].document.getElementById("boot-desk")')
        home=p.frames[1];home.locator('[data-action=case]').tap()
        take(p,'journal-'+id)
        if not opt.episode:assert home.locator('.rings img').count()==(len(opt.ids) if opt.campaign else 1)
        assert home.locator('.rings .active').get_attribute('data-action')=='ring-'+str(names.index(id))
        home.locator('[data-action=notes]').tap()
        which=opt.episode or total
        assert home.locator('.field-tabs [aria-pressed=true]').get_attribute('data-action')=='note-'+str(which-1)
        assert p.evaluate('JSON.parse(localStorage.getItem("butingji.notes.new"))') is None
        take(p,'read-'+id)
    dump()
def pause_rotate(p,game,id,n):
    # Step actual instructional gestures, then pause on the first live objective.
    game.evaluate("""async ()=>{
      const {Player}=await import('/tools/test/play.js');
      const {G}=JH,h=G.hud,r=new Player(window);
      for(let i=0;i<200;i++){
        if(h.les||h.calling){await r.story();continue;}
        if(h.host.live()&&h.log.run.time>2&&h.reading?.act&&!h.palBusy&&!G.sim.lesson)break;
        await r.step(3);
      }
      r.free(true); JH.frame(1/60,true);
    }""")
    game.locator('.h-pz').tap()
    pause=game.locator('.h-page.on[aria-label="暂停"]')
    pause.wait_for(timeout=3500)
    snapshot="""()=>{
      const {G}=JH,s=G.sim,h=G.hud;
      return [G.raceId||h.currentScene.id,h.log.run.time,G.score,G.tool,G.time,s.t,s.elapsed,s.lv,
          s.d,s.v,s.other,s.air,s.progress,s.support,G.faults.map(f=>[f.label,f.st,f.p]),h.paused];
    }"""
    before=game.evaluate(snapshot)
    for a,b in [(h,w),(844,390),(w,h)]:
        p.set_viewport_size(dict(width=a,height=b))
        game.wait_for_function('d=>Math.abs(innerWidth-d.w)<2&&Math.abs(innerHeight-d.h)<2',
                               arg=dict(w=max(a,b),h=min(a,b)),timeout=4000)
        game.evaluate("""()=>{
          for(let i=0;i<90;i++)JH.frame(1/60,false);
          JH.frame(1/60,true);
        }""")
        rects=pause.evaluate("""root=>[...root.querySelectorAll('button')].filter(e=>{
          const b=e.getBoundingClientRect();
          return b.width>0 && (b.x<-.5||b.y<-.5||b.right>innerWidth+1||b.bottom>innerHeight+1||
                !e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)));
        }).map(e=>e.innerText)""")
        assert not rects,('pause controls',a,b,rects)
        assert before==game.evaluate(snapshot),('moved while paused',before,game.evaluate(snapshot))
        if a<b:take(p,f'{id}-{n}-turned',120)
    pause.get_by_text('继续',exact=True).tap()
    assert not game.evaluate('JH.G.hud.paused')
    game.evaluate('JH.frame(1/60,true)')
    assert game.evaluate('JH.G.hud.log.run.time')>before[1]
    take(p,f'{id}-{n}-resumed',100)

def fail_routes(p,game,id,q,tab,total):
    v=id=='v8'
    for n in ([opt.episode] if opt.episode else range(1,total+1)):
        q.locator('['+tab+'="'+str(n)+'"]').tap()
        q.locator('[data-act=go]').tap()
        ready='args=>JH.G.hud.on && (args.v ? JH.G.raceId : JH.G.hud.currentScene?.id)===args.n'
        game.wait_for_function(ready,arg=dict(n=n,v=v))
        result=game.evaluate("""async v=>{
          const {Player}=await import('/tools/test/play.js');
          const {G,UI}=JH,h=G.hud,p=new Player(window);
          if(p.helm)p.helm.off=true;
          const end=()=>v?UI.screen==='result':h.end.classList.contains('on');
          while(p.time<420&&!end()){
            if(h.calling||h.les){await p.story();continue;}
            await p.step(12);
          }
          const r={ended:end(),elapsed:Math.round(p.time),
            won:v?G.res?.won:h.end.classList.contains('win'),
            reason:v?G.res?.reason:h.end.querySelector('p').innerText,
            active:G.faults.filter(x=>!x.done).map(x=>x.label),
            action:h.one?.text,phase:G.state,goal:h.reading?.objective,help:h.e.tip.innerText};
          p.free(true); JH.frame(1/60,true); return r;
        }""",v)
        print('idle',id,n,result['elapsed'],result.get('reason',''),result['ended'],flush=True)
        row=dict(id=id,n=n,**result);measured.append(row);dump()
        if not result['ended'] or result['won'] or not result.get('reason'):
            raise AssertionError((id,n,result))
        end=game.locator('[data-pk=finish][data-ready="1"]' if v else '.h-page.on:not([aria-label="暂停"])')
        end.wait_for(timeout=5000)
        take(p,f'{id}-{n}-loss',340)
        assert not p.evaluate('key=>localStorage.getItem(key)','butingji.shift.'+id)
        assert not p.evaluate('key=>localStorage.getItem(key)','butingji.stories.1.'+id+'.n')
        valid=end.evaluate("""e=>[...e.querySelectorAll('button')].every(b=>{
            const r=b.getBoundingClientRect();return !r.width || (r.x>=-1&&r.right<=innerWidth+1&&r.y>=-1&&r.bottom<=innerHeight+1)
        })""")
        assert valid,'controls overflowing the loss screen'
        end.locator('[data-act=retry]' if v else '.h-re').tap()
        game.wait_for_function(ready,arg=dict(n=n,v=v))
        assert game.evaluate('JH.G.hud.log.run.time<.1')
        # The simulation can restart underneath an invisible HUD after a loss.
        game.wait_for_timeout(650)
        ui=game.evaluate("""()=>{
          const hud=JH.G.hud.root, css=getComputedStyle(hud);
          return {opacity:+css.opacity,visible:css.visibility==='visible',lost:!!hud.closest('.lost'),
            on:hud.classList.contains('on'),width:hud.getBoundingClientRect().width};
        }""")
        row['retryHud']=ui
        take(p,f'{id}-{n}-retry',0)
        assert ui['on'] and not ui['lost'] and ui['visible'] and ui['opacity']>.95 and ui['width']>0,('retry HUD',ui)
        row['retry']=True
        game.evaluate("""async v=>{
          const {Player}=await import('/tools/test/play.js');
          const {G,UI}=JH,h=G.hud,p=new Player(window);
          if(p.helm)p.helm.off=true;
          while(p.time<420 && !(v?UI.screen==='result':h.end.classList.contains('on'))){
            if(h.calling||h.les){await p.story();continue;}
            await p.step(12);
          }
          p.free(true);JH.frame(1/60,true);
        }""",v)
        end.wait_for(timeout=5500)
        end.locator('[data-act=races]' if v else '.h-choose').tap()
        q.wait_for(timeout=5500)
        assert q.locator('[aria-pressed=true]').get_attribute(tab)==str(n)
        assert q.locator('[data-won="1"]').count()==0
        row['back']=True;dump()
    q.locator('[data-act=exit]').tap()

def archive(p,home):
    # Isolated save fixtures exercise migration and presentation, never counted as gameplay.
    def reload():
        p.reload(wait_until='domcontentloaded')
        p.wait_for_function('frames[0]?.HOME?.s.live?.ready&&!frames[0].document.getElementById("boot-desk")')
        return p.frames[1]
    p.evaluate("""ids=>{
        ids.forEach(id=>localStorage.setItem('butingji.best'+(id==='engine'?'':'.'+id),JSON.stringify({n:{rank:'S',score:77777}})));
        localStorage.setItem('butingji.v8.races.1.n',JSON.stringify({4:{rank:'S',delta:330.4}}));
    }""",names)
    home=reload()
    home.locator('[data-action=case]').tap()
    assert home.locator('.rings img').count()==0
    assert '旧版' in home.locator('.case-paper').inner_text()
    home.locator('[data-action=notes]').tap()
    assert home.locator('[data-won="1"]').count()==0
    assert '尚未收录' in home.locator('.field-paper').inner_text()
    take(p,'notes-locked')
    home.locator('[data-action=close]').tap()
    home.locator('.rings').wait_for()
    home.locator('[data-action="ring-2"]').tap()
    assert '1 / 5' in home.locator('.case-paper').inner_text()
    home.locator('[data-action=close]').tap()
    home.locator('.desk-grid').tap()
    home.locator('[data-action=pick-2]').tap()
    home.wait_for_function('HOME.s.cur===2 && HOME.s.live?.ready')
    home.locator('#go').tap()
    home.wait_for_function('HOME.s.state==="play"')
    v8=next(f for f in p.frames if '/v8.html' in f.url)
    row=v8.locator('[data-pk=choose][data-ready="1"] [data-race="4"]')
    assert '旧赛制' in row.inner_text() and '330' not in row.inner_text()
    take(p,'legacy-race')
    v8.locator('[data-act=exit]').tap()
    home.wait_for_function('HOME.s.state==="title"')
    p.evaluate("""()=>{
        const s=(key,v)=>localStorage.setItem('butingji.'+key,JSON.stringify(v));
        s('stories.1.clock.h',{1:{rank:'A',score:1728}});
        s('story.resume','clock');s('story.hard',true);
    }""")
    home=reload()
    assert home.locator('#desk').get_attribute('data-current')=='clock'
    assert '继续严苛' in home.locator('.desk-play').inner_text()
    home.locator('.desk-play').tap()
    home.wait_for_function('HOME.s.state==="play"')
    game=next(f for f in p.frames if '/clock.html' in f.url)
    pick=game.locator('.episodes[data-ready="1"]')
    assert pick.locator('[aria-pressed=true]').get_attribute('data-episode')=='2'
    assert '严苛' in pick.locator('.ep-heading').inner_text()
    pick.locator('[data-act=exit]').tap()
    home.wait_for_function('HOME.s.state==="title"')
    p.evaluate("""ids=>{
        const s=(k,v)=>localStorage.setItem('butingji.'+k,JSON.stringify(v));
        ids.forEach(id=>{
          const v=id==='v8', records={};
          for(let i=1;i<=(v?5:4);i++) records[i]=v?{rank:'A',delta:31+i}:{rank:'A',score:7200+i};
          s(v?'v8.races.2.n':'stories.1.'+id+'.n',records);
        });
        s('story.resume','');
    }""",names)
    home=reload()
    home.locator('[data-action=case]').tap()
    assert home.locator('.rings img').count()==8
    take(p,'complete-journal')
    for ix,id in enumerate(names):
        home.locator('[data-action="ring-'+str(ix)+'"]').tap()
        home.locator('[data-action=notes]').tap()
        home.wait_for_function('[...document.querySelectorAll(".field-page img")].every(i=>i.naturalWidth)')
        count=5 if id=='v8' else 4
        assert home.locator('[data-won="1"]').count()==count
        issues=[]
        for n in range(count):
            b=home.locator('[data-action="note-'+str(n)+'"]')
            b.tap()
            assert b.get_attribute('aria-pressed')=='true'
            issues+=home.locator('#drawer').evaluate("""root=>{
              const nodes=[...root.querySelectorAll('button, .field-paper, .field-paper p, .field-paper h3, .field-who, .field-tabs, figure')];
              return nodes.filter(e=>{
                const r=e.getBoundingClientRect(), button=e.tagName==='BUTTON';
                return r.x<0 || r.y<0 || r.bottom>innerHeight+1 || r.right>innerWidth+1 || e.scrollWidth>e.clientWidth+2 ||
                  e.scrollHeight>e.clientHeight+2 || button && (!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||r.height<37)
              }).map(e=>[e.tagName,e.textContent.slice(0,8),e.clientHeight,e.scrollHeight,e.clientWidth,e.scrollWidth]);
            }""")
        if issues:errors.append((id,'notes',issues[:4]))
        boards.append(dict(id=id,notes=count,issues=issues))
        take(p,'notes-'+id,190)
        home.locator('[data-action="close"]').tap()
        home.locator('.rings').wait_for()
    print('Archive fixtures',w,h,'8 chapters / 33 entries',len(errors),'issues',str(errors)[:420],flush=True)
    dump()

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
    if opt.archive:
        ctx,page,home=new(b)
        try:archive(page,home)
        except Exception as ex:
            errors.append(['archive',str(ex)[:420]]);dump()
            page.screenshot(path=opt.out/'archive-error.png')
            raise
        finally:
            page.goto('about:blank',wait_until='commit');ctx.close()
    for id in ([] if opt.archive else opt.ids):
        try:
            if not opt.campaign or id==opt.ids[0]:
                ctx,page,home=new(b)
                select(page,home,id)
            board(page,home,id)
        except Exception as ex:
            print('FAIL',id,str(ex)[:520],flush=True);errors.append([id,str(ex)[:620]])
            try:page.screenshot(path=opt.out/(id+'-error.png'),timeout=2000)
            except Exception:pass
            if opt.campaign:break
        finally:
            dump()
            # Close each page while its event loop is still alive. Playwright owns the browser.
            if not opt.campaign:
                page.goto('about:blank',wait_until='commit');ctx.close()
    if opt.campaign:
        page.goto('about:blank',wait_until='commit');ctx.close()
if errors:raise SystemExit(1)
