#!/usr/bin/env python3
"""本地航海钟专项。先启动 python3 tools/serve.py 8837。需要 Playwright 和 Chrome。"""
import argparse
import json
import math
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:8837')
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--sizes', default='764x353,750x270,650x390,844x390,1360x800')
parser.add_argument('--batch', type=int, default=0, help='附加每种手速及错误操作各 N 局')
args = parser.parse_args()
args.out.mkdir(exist_ok=True, parents=True)
report = {}
errors = []


def verify(page, w, h):
    ev = page.evaluate
    cdp = page.context.new_cdp_session(page)
    page.set_viewport_size({'width': w, 'height': h})
    page.goto(args.base + '/clock.html?phone#full-0')
    page.wait_for_function("!!window.JH")
    page.add_style_tag(content='*,*::after,*::before{animation:none!important;transition:none!important}')
    ev("""() => {
      const {G} = JH;
      window.G = G;
      window.h = G.hud;
      window.advance = n => {
        for (let i = 0; i < n; i++) JH.frame(1/60, false);
        JH.UI.frame(n/60);
      };
      window.contacts = [];
      for (const event of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart'])
        addEventListener(event, e => contacts.push([event,e.isTrusted,e.pointerId,e.touches?.length]),true);
    }""")

    def target(node):
        return ev('()=>{const r=(' + node + ').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}')

    def touch(event, *points):
        cdp.send('Input.dispatchTouchEvent', {
            'type': 'touch' + event,
            'touchPoints': [dict(x=x, y=y, id=i, radiusX=10, radiusY=10, force=.7) for x, y, i in points],
        })

    def shot(name, draw=True):
        if draw:
            ev('JH.frame(0, true)')
        page.wait_for_timeout(50)
        page.screenshot(path=args.out / f'{w}-{name}.png')

    # 从开场跳到教学。两次转向都走真实浏览器触控。
    page.touchscreen.tap(*target('h.box2.querySelector(".h-skip")'))
    ev('advance(75)')
    assert ev('G.sim.lesson===1 && G.sim.guide===-1 && !h.calling')
    shot('learn')
    left, right = target('h.e.helmL'), target('h.e.helmR')
    for pos, direction in [(left, -1), (right, 1)]:
        touch('Start', (*pos, 1))
        assert ev('G.sim.dir') == direction
        ev('()=>{for(let i=0;i<100 && G.sim.guide;i++)JH.frame(1/60,false);advance(6)}')
        touch('End')
        ev('advance(76)')
    ev('advance(72)')
    assert ev('!G.sim.lesson && G.first()?.key==="Nut" && !G.sim.dir')
    shot('wide')
    box = ev("""()=>Object.fromEntries(['num','pal','mini','helmL','helmR','rail'].map(k=>{
      const r=h.e[k].getBoundingClientRect();return [k,[r.left,r.top,r.width,r.height]];
    }))""")
    assert box['pal'][0] + box['pal'][2] <= w - 70
    assert min(*box['helmL'][2:], *box['helmR'][2:]) >= 44
    # 同时会坏的三个组合只测投影，不向当前任务中添加故障。
    gap = ev("""async()=>{
      const {Seam,Dust,Nut,Cup,Pin,Stop,Cart}=await import('/js/clock/faults.js');
      let min=Infinity;
      for (const group of [[Seam,Dust],[Nut,Cup,Pin],[Stop,Cart,Seam]]) {
        const points=group.map(F=>G.scr(new F().a()));
        for (const a of points) for (const b of points)
          if (a!==b) min=Math.min(min,Math.hypot(a.x-b.x,a.y-b.y));
      }
      return min;
    }""")
    assert gap>=56, gap

    # 一指掌舵，另一指画圈。依次释放第一、第二指，独立跟踪是否抢触。
    page.touchscreen.tap(*target('h.tools[0]'))
    ev('advance(8)')
    page.touchscreen.tap(*ev('()=>{const q=G.scr(G.first().a());return [q.x,q.y]}'))
    ev('advance(35)')
    assert ev('h.grip.mode==="turn" && h.grip.t?.key==="Nut"')

    def path(i):
        return (w * .75 + 35 * math.cos(i * .17), h * .58 + 35 * math.sin(i * .17), 2)

    touch('Start', (*left, 1))
    touch('Start', (*left, 1), path(0))
    for i in range(1, 20):
        touch('Move', (*left, 1), path(i))
        ev('advance(2)')
    assert ev('G.sim.dir===-1 && h.grip.touch && h.grip.t.p>.1')
    repaired = ev('h.grip.t.p')
    if w == 764:
        shot('touch')
        ev("""async a=>{
          const {Thumb}=await import('/tools/test/thumb.js');
          a.forEach(([x,y],i)=>{
            const t=Object.assign(new Thumb(window,i?1:-1),{on:true,x,y});
            t.draw();document.querySelector('#thumb').id='thumb-mark-'+i;
          });
        }""", [left, path(19)])
        shot('fingers', False)
        ev("document.querySelectorAll('[id^=thumb-mark-]').forEach(x=>x.remove())")
    touch('End', (*left, 1))
    assert ev('G.sim.dir===0 && h.grip.touch && h.grip.t.key==="Nut"')
    touch('Start', (*right, 3), path(19))
    for i in range(20, 34):
        touch('Move', (*right, 3), path(i))
        ev('advance(2)')
    assert ev('h.grip.t.p') > repaired
    touch('End', path(33))
    assert ev('G.sim.dir===1 && !h.grip.touch')
    touch('End')
    assert ev('!G.sim.dir && contacts.some(a=>a[1] && a[3]===2)')
    touch('Start', (*left, 1))
    touch('Cancel')
    assert ev('!G.sim.dir && contacts.some(a=>a[0]==="pointercancel" && a[1])')

    # 长按不换向，松手只停横移。失焦、暂停、退出、同时按两方向都不能残留方向。
    x = ev('G.sim.x')
    page.touchscreen.tap(*right)
    assert x < ev('G.sim.x') < x + .15
    x, start = ev('[G.sim.x,G.sim.travel]')
    ev('advance(80)')
    assert ev('G.sim.x') == x and ev('G.sim.travel') > start + 1
    page.keyboard.down('ArrowLeft')
    ev('advance(40)')
    assert ev('G.sim.dir') == -1 and ev('G.sim.x') < x
    page.keyboard.down('ArrowRight')
    assert ev('G.sim.dir') == 0
    page.keyboard.up('ArrowLeft')
    assert ev('G.sim.dir') == 1
    page.keyboard.press('Escape')
    paused = ev('G.sim.travel')
    ev('advance(60)')
    assert ev('G.paused && !G.sim.dir') and ev('G.sim.travel') == paused
    page.keyboard.press('Escape')
    page.keyboard.up('ArrowRight')
    page.keyboard.down('ArrowLeft')
    ev('window.dispatchEvent(new Event("blur"))')
    page.keyboard.up('ArrowLeft')
    page.keyboard.press('f')
    assert ev('!G.paused && !G.sim.dir && !h.held && h.e.pal.disabled')
    touch('Start', (*right, 1))
    ev('h.host.quit()')
    touch('End')
    assert ev('G.state==="menu" && !G.sim.dir && h.inputs.size===0')
    return dict(layout=box, trustedPair=True, turnProgress=repaired, nearest=gap)


# 整局按画面选择工具和操舵，刻意让过收尾第三拍，再试两次错拍。
# 这段用测试拇指发指针事件，真实双指的覆盖范围见 verify。
PLAY = """async ({hard,side,collect,retry}) => {
  const {Player}=await import('/tools/test/play.js');
  const p=new Player(window,{side}), l=p.look, saved=new Set();
  const box=l.boxes.bind(l);
  l.boxes=()=>{
    const boxes=box();
    for(const b of [h.e.helmL,h.e.helmR])if(!b.parentNode.inert && l.seen(b))
      boxes.push({n:b.dataset.helm=='1'?'右舵':'左舵',b:l.rect(b),e:b});
    return boxes;
  };
  let seed=733;
  Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  JH.UI.told={}; JH.UI.go(hard);
  const take=async name=>{
    saved.add(name);
    p.render.call(JH.r,JH.scene,G.cam);
    await new Promise(resolve=>{window.capture=name;window.resume=resolve});
  };
  const step=p.step.bind(p);
  let progress=0, tray, peak=0, first=0, red=0, time=0;
  p.step=async n=>{
    await step(n);
    if(!h.on || h.calling || G.rv || G.sim.lesson)return;
    if(l.d.progress<progress || l.d.progress>1)throw Error('任务进度逆行或越界');
    progress=l.d.progress;
    const list=G.faults.filter(f=>!f.done);
    peak=Math.max(peak,list.length);
    if(G.time<30)first=Math.max(first,list.length);
    if(h.giving){
      const slot=l.rect(h.e.part.querySelector('.plate'));
      if(!tray || slot.l<tray.l)tray=slot;
    }
    if(G.sim.err>=.68)red+=G.time-time;
    time=G.time;
    if(!collect)return;
    if(h.giving && !saved.has('tray'))await take('tray');
    if(G.scan?.x?.on && G.scan.x.still>.2 && !saved.has(G.scan.key))await take(G.scan.key);
    if(G.cur?.key==='Pin' && l.pen.beat && l.pen.beat[3]<.23 && !saved.has('beat'))await take('beat');
    if(!G.cur && list.length>1 && G.ct>=.98 && !saved.has('storm'))await take('storm');
    if(l.t?.key==='Prime' && l.t.n===2 && l.pen.beat && l.pen.beat[3]<.17 && !saved.has('last'))await take('last');
  };
  const work=p.work.bind(p);
  let attempt;
  p.work=async t=>{
    if(retry && t.key==='Prime' && t.n===2 && !attempt) {
      await p.step(83);
      attempt={kept:t.n,loss:[]};
      if(!hard)for(let k=0;k<2;k++){
        await p.until(()=>t.late()>.27 && t.late()<.34,1.5);
        const v=G.sim.v;
        p.thumb.down(h.W*.74,h.H*.64);p.thumb.up();
        attempt.loss.push(v-G.sim.v);
        await p.step(12);
      }
    }
    return work(t);
  };
  const run=await p.game(340);
  const cover=key=>Math.max(0,...Object.values(l.kinds).map(k=>k[key]));
  const ret={run,side,hard,progress:G.progress,made:G.made,stage:G.leg,peak,first,
    turns:p.helm.presses,left:p.helm.left,right:p.helm.right,both:p.helm.overlaps,red,
    cues:saved.size,issues:l.bad,checks:l.n,tray,attempt,eye:l.eyes,
    hand:cover('hand'),tip:cover('tip'),hud:cover('ui'),kinds:l.kinds};
  p.free(true);
  return ret;
}"""


def play(page, w, side, hard=False):
    config = dict(side=side, hard=hard, collect=side > 0 and not hard, retry=w == 764 and side > 0)
    page.evaluate("""cfg=>{
      window.result=window.capture=window.failed=null;
      (""" + PLAY + """)(cfg).then(r=>window.result=r,e=>window.failed=e.stack);
    }""", config)
    while True:
        page.wait_for_function('window.result||window.capture||window.failed', timeout=60000)
        if page.evaluate('window.failed'):
            raise RuntimeError(page.evaluate('window.failed'))
        name = page.evaluate('window.capture')
        if not name:
            break
        page.screenshot(path=args.out / f'{w}-{name}.png')
        page.evaluate('window.capture=null;window.resume()')
    data = page.evaluate('window.result')
    print(w, 'hard' if hard else 'standard', side, data['run']['win'], data['run']['time'],
          'checks', data['checks'], 'turns', data['turns'], 'issues', data['issues'], data.get('attempt'), flush=True)
    assert data['run']['win'] and data['made'] == 22 and data['progress'] == 1
    assert data['peak'] <= 3 and (hard or data['first'] == 1)
    assert data['turns'] and data['left'] and data['right']
    # 触点跟着夹爪伸出，检查送达位置和与海图、舵键间的间隔。
    tray = data['tray']
    assert .75 <= (tray['l']+tray['r'])/(2*w) <= .815, tray
    assert tray['t'] > 55 and tray['r'] < w - 58, tray
    if config['retry']:
        assert data['attempt']['kept'] == (1 if hard else 2)
        if not hard:
            assert data['attempt']['loss'] == [3.5, 0]
    assert not data['issues'] and max(data['hand'], data['tip'], data['hud']) < 0.005, {key:entry for key,entry in data['kinds'].items() if max(entry['hand'],entry['tip'],entry['ui']) > 0}
    return data


def batch(page):
    page.evaluate("async()=>{await import('/tools/bot-clock.js')}")
    settings = [
        {}, dict(steer='single'), dict(steer='singleRush'), dict(skill=.5, think=3), dict(hard=True),
        dict(hard=True, skill=.5, think=3), dict(steer='never'), dict(steer='left'),
        dict(steer='right'), dict(tapping='spam'), dict(hard=True, eye=0),
    ]
    groups = []
    for config in settings:
        group = page.evaluate('([cfg,n])=>bots([cfg],n)', [config, args.batch])[0]
        print(group, flush=True)
        groups.append(group)
    return groups


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.environ.get('CHROME_CHANNEL', 'chrome'), headless=True,
                                 args=['--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
                                       '--disable-renderer-backgrounding'])
    for size in args.sizes.split(','):
        width, height = map(int, size.split('x'))
        pg = browser.new_page(viewport={'width': width, 'height': height}, has_touch=True)
        pg.on('pageerror', lambda msg: errors.append(str(msg)))
        pg.add_init_script('window.JH_HOLD=1;window.JH_BOT=1;')
        row = report[size] = verify(pg, width, height)
        row['plays'] = [play(pg, width, hand) for hand in [1, -1]]
        if width == 764:
            row['plays'].append(play(pg, width, 1, True))
            if args.batch:
                row['batch'] = batch(pg)
        pg.close()
        (args.out / 'steer.json').write_text(json.dumps(report, ensure_ascii=False, indent=1, allow_nan=False))
assert not errors, errors
