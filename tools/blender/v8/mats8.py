"""V8 自己的材质，做法和 ../mats.py 一样：每个都有底色、粗糙、金属、法线，还有烘焙用的两个口"""
import mats
from mats import *

def turned(rot, f, *a, **k):
    """车削纹默认绕 z；零件的轴是 x 或 y 时把坐标转过去"""
    class C(B):
        def __init__(s, n): B.__init__(s, n); s.P = s.vscale(s.P, 1., rot)
    mats.B = C
    try: return f(*a, **k)
    finally: mats.B = B
XA, YA = (0, pi / 2, 0), (pi / 2, 0, 0)

def build8():
    M = {}
    def wetx(s, col, r, m, n1, n2):  # 夜里跑过的车：朝上的面落了一层薄灰
        n = s.xyz(s.geo.outputs['Normal'])[1]; k = s.mul(s.st(s.add(n, s.mul(s.f('SUBTRACT', n1, .5), .9)), .55, 1.05), .35); return s.mix(k, col, (.10, .085, .065)), s.add(r, s.mul(k, .25)), s.f('SUBTRACT', m, s.mul(k, .5))
    # 砂铸铝：缸体、缸盖、油底壳
    M['calu'] = metal('calu', (.60, .605, .60), (.49, .495, .495), .46, .10, 'cast', .30, wear=.6, wc=(.80, .80, .79), wr=.24, dirt=.62, dc=(.045, .036, .026), dd=.10, oil=.30, scr=.15, extra=wetx)
    M['calud'] = metal('calud', (.30, .305, .31), (.22, .225, .23), .52, .12, 'cast', .50, wear=.4, dirt=.6, dc=(.030, .024, .018), oil=.4, scr=.1)
    def flame(s, col, r, m, n1, n2):  # 缸盖开窗的里面是燃烧室：熏黑的，亮的活塞顶才跳得出来
        p = s.xyz(s.P); x = None
        for a, b in ((-1.93, -1.11), (-.89, -.07), (.07, .89), (1.11, 1.93)): u = s.f('SUBTRACT', s.f('ABSOLUTE', s.f('SUBTRACT', p[0], (a + b) / 2)), (b - a) / 2); x = u if x is None else s.f('MINIMUM', x, u)
        k = s.mul(s.mul(s.st(x, .030, .006), s.mul(s.st(p[2], .895, .875), s.st(p[2], .585, .605))), s.mul(s.st(p[1], .455, .425), s.st(p[1], .012, .030))); k = s.mul(k, s.lerp(n1, .86, .98)); return s.mix(k, col, (.020, .0165, .014)), s.lerp(k, r, .72), s.f('SUBTRACT', m, s.mul(k, .85), clamp=True)
    M['caluh'] = metal('caluh', (.60, .605, .60), (.49, .495, .495), .46, .10, 'cast', .30, wear=.6, wc=(.80, .80, .79), wr=.24, dirt=.62, dc=(.045, .036, .026), dd=.10, oil=.30, scr=.15, extra=lambda s, col, r, m, n1, n2: flame(s, *wetx(s, col, r, m, n1, n2), n1, n2))
    M['mach'] = metal('mach', (.68, .68, .67), (.60, .60, .60), .24, .08, 'grind', .14, wear=.3, wr=.14, dirt=.45, dc=(.05, .038, .024), dd=.05, oil=.35, scr=.35)
    M['cutr'] = metal('cutr', (.52, .040, .010), (.47, .034, .008), .62, .05, 'smooth', .05, dirt=.22, dc=(.10, .010, .006), dd=.04, oil=0, scr=0, metal=0.)  # 切口：薄边全是棱，不能做掉漆，不然整条发粉
    def cov(s, col, r, m, n1, n2): return col, r, m
    M['cover'] = paint('cover', (.60, .060, .016), (.47, .042, .012), .40, .62, prim=(.34, .30, .24), under=(.62, .62, .60), bs=.30, oil=.22, dirt=.55, dc=(.030, .016, .010), dd=.07, sc=1.2)
    def burnt(s, col, r, m, n1, n2):  # 缸口往下一截烧黑，再往下是磨亮的
        k = s.mul(s.st(s.add(s.xyz(s.P)[1], s.mul(s.f('SUBTRACT', n1, .5), .10)), 1.60, 1.80), .92); return s.mix(k, col, (.020, .016, .013)), s.add(r, s.mul(k, .34)), s.f('SUBTRACT', m, s.mul(k, .8))
    M['liner'] = metal('liner', (.20, .20, .205), (.15, .152, .157), .26, .08, 'hone', .20, dirt=0, oil=.3, scr=.12, extra=burnt)
    def sooty(s, col, r, m, n1, n2):  # 缸口平面：每个缸口外面一圈积炭，越远越淡
        p = s.xyz(s.P); o = p[2]; d = None
        for x in (-1.5, -.5, .5, 1.5): u = s.f('SUBTRACT', p[0], x); q = s.f('SQRT', s.add(s.mul(u, u), s.mul(o, o))); d = q if d is None else s.f('MINIMUM', d, q)
        k = s.mul(s.st(s.add(d, s.mul(s.f('SUBTRACT', n1, .5), .09)), .475, .405), .88); return s.mix(k, col, (.030, .024, .019)), s.add(r, s.mul(k, .30)), s.f('SUBTRACT', m, s.mul(k, .7))
    M['deck'] = metal('deck', (.60, .60, .59), (.53, .53, .53), .27, .06, 'grind', .06, wear=.2, wr=.16, dirt=.40, dc=(.05, .038, .024), dd=.05, oil=.30, scr=.05, extra=sooty)
    M['frac'] = metal('frac', (.80, .80, .79), (.62, .62, .62), .34, .16, 'cast', .7, dirt=0, oil=0, scr=0, sc=3.); M['grip'] = metal('grip', (.050, .052, .056), (.036, .038, .041), .46, .08, 'cast', .12, wear=.5, wc=(.26, .26, .26), wr=.36, dirt=.4, oil=.1, scr=.2, metal=0.)
    M['gask'] = metal('gask', (.105, .11, .115), (.07, .075, .08), .50, .10, 'smooth', .1, dirt=.3, oil=.3, metal=.3)
    M['copper'] = metal('copper', (.78, .36, .20), (.58, .24, .12), .27, .14, 'smooth', .12, wear=.35, wc=(.92, .52, .34), wr=.15, dirt=.45, tarn=.45, tc=(.19, .075, .035), oil=.3)
    M['bronze'] = metal('bronze', (.66, .44, .24), (.52, .33, .16), .28, .12, 'turn', .14, wear=.4, wc=(.86, .66, .40), dirt=.5, oil=.5)
    M['steel'] = metal('steel', (.60, .60, .59), (.51, .51, .51), .25, .10, 'turn', .18, wear=.35, wr=.14, dirt=.50, oil=.4, dd=.05)
    M['steelx'] = turned(XA, metal, 'steelx', (.60, .60, .59), (.51, .51, .51), .25, .10, 'turn', .18, wear=.35, wr=.14, dirt=.50, oil=.4, dd=.05); M['blk2x'] = turned(XA, metal, 'blk2x', (.060, .063, .067), (.040, .042, .046), .33, .10, 'turn', .18, wear=.6, wc=(.46, .46, .45), wr=.22, dirt=.5, oil=.3)
    M['bright'] = metal('bright', (.70, .70, .69), (.60, .60, .60), .20, .08, 'grind', .08, wear=.4, wr=.12, dirt=.4, dd=.03, oil=.25, scr=.3, sc=2.)
    M['forge'] = metal('forge', (.66, .655, .65), (.56, .56, .565), .30, .10, 'peen', .12, wear=.7, wc=(.84, .84, .82), wr=.16, dirt=.40, oil=.3)
    M['blk'] = metal('blk', (.045, .047, .051), (.030, .031, .034), .36, .12, 'grind', .08, wear=.75, wc=(.42, .42, .42), wr=.26, dirt=.35, oil=.3, sc=1.6)
    M['blk2'] = metal('blk2', (.060, .063, .067), (.040, .042, .046), .33, .10, 'turn', .18, wear=.6, wc=(.46, .46, .45), wr=.22, dirt=.5, oil=.3)
    M['blkp'] = paint('blkp', (.020, .022, .024), (.028, .030, .032), .40, .6, prim=(.09, .09, .09), oil=.25, dirt=.6, dc=(.05, .042, .034))
    M['brass'] = metal('brass', (.80, .55, .20), (.66, .42, .14), .25, .12, 'grind', .10, wear=.55, wc=(.92, .70, .32), wr=.14, dirt=.50, dc=(.06, .035, .013), tarn=.35, tc=(.30, .17, .055), oil=.25, dd=.05)
    M['rubber'] = metal('rubber', (.018, .018, .019), (.030, .028, .026), .60, .12, 'cast', .15, dirt=.3, oil=.25, scr=.2, wc=(.05, .05, .05), metal=0.)
    M['hose'] = metal('hose', (.030, .115, .165), (.022, .086, .130), .42, .10, 'cast', .10, dirt=.55, dc=(.030, .026, .022), oil=.25, scr=.2, wc=(.06, .16, .21), metal=0.)
    M['oil'] = metal('oil', (.012, .007, .003), (.008, .005, .002), .10, .02, 'smooth', .02, dirt=0, oil=0, scr=0, metal=0.)
    # 活塞：顶上亮，靠边一圈有积炭
    def carbon(s, col, r, m, n1, n2):  # 顶上一片积炭，靠进气那边和边沿被油气洗得亮些
        p = s.xyz(s.P); q = s.f('SQRT', s.add(s.mul(p[0], p[0]), s.mul(p[2], p[2]))); k = s.st(s.add(s.mul(s.f('SUBTRACT', n1, .5), .34), s.add(q, s.mul(p[2], -.16))), .33, .16); k = s.mul(k, s.lerp(s.st(n2, .38, .66), .55, .96)); return s.mix(k, col, s.mix(s.st(n1, .4, .6), (.060, .052, .046), (.150, .125, .105))), s.add(r, s.mul(k, .34)), s.f('SUBTRACT', m, s.mul(k, .8))
    M['pist'] = turned(YA, metal, 'pist', (.84, .83, .81), (.76, .75, .74), .27, .07, 'turn', .12, wear=.35, wc=(.92, .91, .89), dirt=.25, dd=.03, oil=.15, scr=.12)
    M['pistc'] = metal('pistc', (.88, .88, .87), (.80, .80, .79), .27, .08, 'grind', .10, wear=.4, wc=(.94, .94, .93), dirt=.35, dc=(.05, .040, .032), dd=.05, oil=.08, scr=.10, extra=carbon)
    M['ringm'] = turned(YA, metal, 'ringm', (.16, .165, .17), (.11, .115, .12), .30, .08, 'turn', .12, dirt=.3, oil=.4)
    def seat(s, col, r, m, n1, n2): k = s.st(s.add(n1, s.mul(n2, .3)), .50, .80, 0, .7); return s.mix(k, col, (.36, .22, .12)), s.add(r, s.mul(k, .2)), m
    M['valve'] = metal('valve', (.58, .57, .55), (.46, .45, .43), .30, .10, 'turn', .14, dirt=.45, dc=(.07, .045, .03), dd=.04, oil=.2); M['valvx'] = metal('valvx', (.46, .38, .31), (.35, .28, .22), .40, .10, 'turn', .12, dirt=.45, oil=.05, extra=seat)
    M['valvh'] = exhaust('valvh', (0, -.13, 0), .34)
    M['ceramic'] = metal('ceramic', (.80, .77, .70), (.74, .70, .62), .14, .06, 'smooth', .05, dirt=.4, dc=(.12, .08, .05), scr=0, oil=0, metal=0.)
    M['zincy'] = metal('zincy', (.62, .55, .34), (.50, .43, .24), .32, .12, 'grind', .10, wear=.5, dirt=.5, oil=.2, sc=2.)
    M['chrome'] = metal('chrome', (.78, .78, .775), (.70, .70, .70), .15, .07, 'turn', .06, wear=.3, wc=(.86, .86, .85), wr=.12, dirt=.45, dc=(.05, .038, .026), dd=.05, oil=.15, scr=.35, sc=1.5)
    M['anr'] = metal('anr', (.55, .030, .020), (.42, .022, .016), .26, .08, 'turn', .10, wear=.55, wc=(.70, .60, .58), dirt=.4, oil=.15, sc=2.); M['anb'] = metal('anb', (.030, .075, .34), (.022, .055, .26), .26, .08, 'turn', .10, wear=.55, wc=(.60, .63, .72), dirt=.4, oil=.15, sc=2.)
    M['braid'] = metal('braid', (.50, .50, .49), (.36, .36, .36), .36, .10, 'weave', .7, dirt=.6, dd=.05, oil=.15, scr=0)
    M['amber'] = metal('amber', (.46, .20, .035), (.36, .15, .025), .40, .08, 'smooth', .1, dirt=.45, oil=.4, scr=.4, wc=(.6, .36, .12), metal=0.)
    M['mark'] = paint('mark', (.86, .56, .03), (.76, .47, .02), .36, .35, prim=(.4, .3, .1), oil=.05, dirt=.25)
    M['exh'] = exhaust('exh', (-.2, .95, 1.75), 2.7)
    M['weld'] = metal('weld', (.36, .32, .29), (.26, .22, .20), .36, .14, 'smooth', .1, wear=.5, dirt=.45, tarn=.7, tc=(.12, .12, .19), oil=0)
    M['wrap'] = metal('wrap', (.23, .19, .145), (.165, .135, .10), .82, .06, 'weave', .5, dirt=.6, oil=.1, scr=0, metal=0.)
    M['boot'] = metal('boot', (.46, .050, .020), (.36, .038, .016), .46, .08, 'cast', .08, dirt=.45, dc=(.03, .02, .015), oil=.12, scr=.25, wc=(.55, .12, .07), metal=0.); M['cable'] = metal('cable', (.40, .040, .016), (.30, .030, .014), .44, .08, 'cast', .1, dirt=.5, oil=.1, scr=.2, wc=(.5, .1, .06), metal=0.)
    M['redp'] = paint('redp', (.56, .030, .016), (.46, .024, .013), .28, .5, prim=(.30, .28, .25), oil=.1, dirt=.4)
    M['enamelw'] = paint('enamelw', (.74, .70, .58), (.66, .61, .49), .34, .35, prim=(.3, .28, .22), oil=.08, dirt=.45)
    M['tread'] = metal('tread', (.105, .100, .092), (.155, .145, .128), .80, .08, 'cast', .45, dirt=.65, dc=(.24, .20, .15), oil=.0, scr=.35, wc=(.22, .21, .19), metal=0.)
    M['tyre'] = metal('tyre', (.026, .026, .027), (.042, .040, .037), .72, .10, 'cast', .35, dirt=.5, dc=(.075, .062, .048), oil=.05, scr=.3, wc=(.06, .058, .055), metal=0.)
    # 车头
    M['frame'] = paint('frame', (.135, .148, .155), (.105, .116, .122), .36, .6, prim=(.24, .10, .06), under=(.50, .49, .47), oil=.15, dirt=.65, dc=(.045, .036, .026), dd=.12)
    M['tub'] = paint('tub', (.055, .062, .068), (.040, .046, .052), .42, .45, prim=(.20, .21, .21), under=(.55, .55, .54), oil=.15, dirt=.6, dc=(.055, .045, .034), dd=.16)
    M['skin'] = paint('skin', (.010, .042, .056), (.008, .034, .046), .17, .22, prim=(.30, .30, .29), under=(.56, .56, .55), oil=.0, dirt=.35, dc=(.040, .034, .026), dd=.10, sc=.6); M['skino'] = metal('skino', (.62, .112, .026), (.56, .096, .022), .24, .06, 'smooth', .04, dirt=.25, dc=(.10, .03, .012), oil=0, scr=.10, wc=(.50, .16, .07), metal=0.); M['skinw'] = metal('skinw', (.60, .56, .46), (.55, .51, .42), .28, .06, 'smooth', .04, dirt=.30, oil=0, scr=.10, wc=(.45, .42, .36), metal=0.)  # 拉花是薄薄一层，也不做掉漆
    M['skind'] = metal('skind', (.026, .076, .096), (.022, .066, .084), .34, .08, 'smooth', .04, dirt=.35, oil=0, scr=.2, wc=(.05, .10, .12), metal=0.); M['skindd'] = metal('skindd', (.007, .026, .036), (.006, .022, .030), .40, .08, 'smooth', .04, dirt=.35, oil=0, scr=.2, wc=(.03, .06, .07), metal=0.)  # 车门号码：同色系的暗圆，不抢眼
    M['primer'] = metal('primer', (.045, .048, .050), (.032, .035, .037), .70, .08, 'cast', .2, dirt=.6, dc=(.06, .05, .038), oil=.0, scr=.3, wc=(.12, .12, .12), metal=0.)
    M['alush'] = metal('alush', (.56, .565, .57), (.47, .475, .48), .34, .10, 'grind', .10, wear=.4, dirt=.6, dc=(.05, .04, .03), dd=.12, oil=.15, scr=.55, extra=wetx)
    M['foil'] = metal('foil', (.40, .265, .100), (.33, .215, .080), .42, .08, 'smooth', .05, dirt=.40, oil=.05, scr=.12, wc=(.55, .42, .22))
    M['disc'] = metal('disc', (.27, .255, .245), (.20, .188, .18), .38, .10, 'turn', .30, dirt=.35, tarn=.4, tc=(.16, .10, .07), oil=0)
    def grain(s, col, r, m, n1, n2):  # 木底板涂了黑，磨出来的地方露木纹
        q = s.noise(s.vscale(s.P, (1.1, 20., 20.)), 1., 5., .65); k = s.mul(s.st(s.add(q, s.mul(s.f('SUBTRACT', n1, .5), .5)), .56, .74), .75); col = s.mix(k, col, (.040, .030, .020)); r = s.add(r, s.mul(k, .15))
        w = s.lerp(s.st(s.mul(s.xyz(s.P)[0], -1.), 3.5, 6.6), .40, 1.)  # 越靠前沿蹭得越多：顺着车走的方向一道道
        a = s.mul(s.mul(s.st(s.noise(s.vscale(s.P, (.40, 7., 7.)), 1., 4., .6), .56, .68), s.st(n2, .36, .60)), s.mul(w, .75)); b = s.mul(s.st(s.noise(s.vscale(s.P, (.55, 38., 38.)), 1., 3., .55), .60, .66), s.mul(w, .8)); return s.mix(b, s.mix(a, col, (.075, .058, .040)), (.150, .118, .080)), s.add(r, s.mul(a, .12)), m
    M['wood'] = metal('ply', (.0085, .0082, .008), (.0055, .0055, .0055), .52, .10, 'grind', .20, wear=.4, wc=(.07, .055, .038), wr=.7, dirt=.35, dc=(.018, .015, .0115), oil=0, scr=.35, metal=0., extra=grain); M['ply'] = M['wood']
    s = B('glass'); M['glass'] = s.done((.006, .009, .011), 0., .06); s = B('led'); M['led'] = s.done((.95, .93, .88), 0., .3); p = s.t.nodes['BSDF']; p.inputs['Emission Color'].default_value = (1, .93, .82, 1); p.inputs['Emission Strength'].default_value = 3.
    def fins(s, col, r, m, n1, n2):  # 散热片：横着一排排扁管，中间是细密的翅片
        p = s.xyz(s.P); y = s.f('FRACT', s.mul(p[1], 1 / .092)); k = s.st(s.f('ABSOLUTE', s.f('SUBTRACT', y, .5)), .30, .36); z = s.f('ABSOLUTE', s.f('SINE', s.mul(p[2], 170.))); return s.mix(k, s.mix(s.st(z, .2, .9), (.010, .012, .013), (.20, .21, .215)), (.42, .43, .435)), s.lerp(k, .5, .34), m
    M['fin'] = metal('fin', (.4, .4, .4), rough=.4, bump='smooth', bs=.05, dirt=.0, scr=0, oil=0, metal=.85, extra=fins)
    def belt(s, col, r, m, n1, n2): return col, r, m
    M['belt'] = metal('belt', (.022, .022, .024), (.034, .032, .030), .50, .10, 'cast', .1, dirt=.3, oil=.05, scr=.5, wc=(.09, .09, .09), metal=0.)
    return M
