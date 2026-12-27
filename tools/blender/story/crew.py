"""陆禾、石叔、阿澈和唐工的立体对讲头像。
JH_BAKE_CPU=1 blender -b -P tools/blender/story/crew.py -- /tmp/heads lu-calm,shi-panic,che-joy,tang-alert 384 32
每人支持 calm, alert, panic, joy。用 cwebp -resize 256 256 将透明 PNG 编码到 assets/crew。
"""
import math
import sys
from pathlib import Path
import numpy as np
from math import pi, sin, cos, sqrt
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from people import H, face, render, mat, obj, pn, patch, outl, tube, ball, lathe, rnd_prof

TAU = pi * 2
L = np.linspace


def pod(center, size, paint, exponent=2.2, n=32):
    return pn(H(*size, exponent, center), paint, n)


def roundel(p, normal, radius, depth, color):
    return lathe(rnd_prof(radius, -depth/2, depth/2, min(depth*.39, radius*.22)), p, normal, color, 64)


def bands(profile, material, q=2, segments=96):
    """Elliptical lathe. Each ring has its own centre and proportions."""
    verts = []
    for z, rx, ry, y in profile:
        for a in L(0, TAU, segments, endpoint=False):
            x, t = sin(a), -cos(a)
            verts.append((rx*math.copysign(abs(x)**(2/q), x),
                          y+ry*math.copysign(abs(t)**(2/q), t), z))
    faces = []
    for j in range(len(profile)-1):
        for i in range(segments):
            p = j*segments+i
            k = j*segments+(i+1) % segments
            faces.append((p, k, k+segments, p+segments))
    return obj('profile', verts, faces, material)


def curve(controls, count=32):
    a, b, c, d = map(Vector, controls)
    return [a*(1-t)**3 + b*(3*t*(1-t)**2) + c*(3*t*t*(1-t)) + d*t**3 for t in L(0, 1, count)]


def strand(controls, width, depth, coat):
    """Tapered solid locks with an elliptical cross-section along the curve."""
    points = curve(controls, 36)
    n, verts, faces = 20, [], []
    for j, point in enumerate(points):
        t = j/(len(points)-1)
        tangent = (points[min(j+1, len(points)-1)]-points[max(j-1, 0)]).normalized()
        side = Vector((0, -1, 0)).cross(tangent).normalized()
        normal = tangent.cross(side)
        bow = max(.002, sin(pi*t))**.57 * (1.18-.41*t)
        for a in L(0, TAU, n, endpoint=False):
            verts.append(point+side*(width*cos(a)*bow)+normal*(depth*sin(a)*bow))
    for j in range(len(points)-1):
        for i in range(n):
            a = j*n+i
            b = j*n+(i+1) % n
            faces.append((a, b, b+n, a+n))
    return obj('lock', verts, faces, coat)


def hairline(paint, asym=0, back=-.69, lift=.43, size=.97):
    # The cloth cap and bangs sit over a curved scalp that extends to the nape.
    verts, faces = [], []
    n, m = 144, 38
    for j in range(m+1):
        t = j/m
        for i in range(n):
            a = TAU*i/n
            side = sin(a)
            cut = max(0, min(1, (.68-cos(a))/.45))
            cut = cut*cut*(3-2*cut)
            h = (lift+asym*side-.033*side**2)*(1-cut)+back*cut
            start = math.asin(max(-.98, min(.95, (h-.004)/size)))
            b = start+(pi*.5-.0001-start)*t
            r = max(.0001, cos(b))**.885
            verts.append((size*r*side, .035-.98*r*cos(a), .004+size*sin(b)))
    for j in range(m):
        for i in range(n):
            a = j*n+i
            b = j*n+(i+1) % n
            faces.append((a, b, b+n, a+n))
    o = obj('hair', verts, faces, paint)
    o.modifiers.new('inner', 'SOLIDIFY').thickness = .065
    bevel = o.modifiers.new('rim', 'BEVEL')
    bevel.width = .023
    bevel.segments = 3
    return o


def head(size, level, mood, skin, brows, **kw):
    h = H(*size, 2.22, (0, -.074, level))
    pn(h, skin, 60)
    face(h, 'shout' if mood == 'alert' else mood, brows, skin=skin, **kw)
    for k in (-1, 1):
        pod((k*(size[0]-.026), -.123, level-.07), (.128, .093, .159), skin, 2.22, 22)
    return h


def collar_loop(rx, ry, z, r, cloth, fall=.025):
    tube([(rx*sin(a), .012-ry*cos(a), z-fall*cos(a)) for a in L(0, TAU, 90, endpoint=False)], r, cloth, True)


def cheek_lines(h, material):
    for k in (-1, 1):
        for j in range(2):
            p = [h.at(k*(.463+t*.086), -.088+j*.06+t*((.05 if j else -.022)), .004)
                 for t in L(0, 1, 9)]
            tube(p, .009, material, taper=list(L(1, .33, 9)))


def lashes(h, mood, offset, scale):
    if mood=='joy':
        return
    height={'panic':.112, 'alert':.094}.get(mood,.080)
    end=offset+.112*scale*{'alert':1.22, 'panic':1.32}.get(mood,1.12)
    ink=mat('lash', '#34231f', .41)
    for k in (-1,1):
        path=[h.at(k*(end-.024+.084*t),height+.026*t+.022*t*t,.014) for t in L(0,1,20)]
        tube(path,.021,ink,taper=list(L(1,.075,20)))


def lu(mood):
    skin = mat('skin', '#e5aa7b', .47, 0, .13, sss=.09)
    hair = mat('umber', '#35231e', .48, .01, .17)
    strand_grey = mat('streaks', '#9c8875', .47)
    helmet = mat('hardhat', '#ffc414', .31, .10, .62)
    gold = mat('edge', '#dc7c08', .38, .12, .32)
    rubber = mat('rubber', '#1b282e', .46, .08, .18)
    nickel = mat('nickel', '#b3c5be', .24, .71, .22)
    white = mat('reflector', '#fff4d0', .40, .1, .14)
    led = mat('lamp', '#fffff1', .14, .04, .35, '#fffae5', 2.3)
    glass = mat('glass', '#527276', .13, .66, .7)
    vest = mat('hi-vis', '#f17816', .56, .04)
    suit = mat('jacket', '#164344', .56)
    h = head((.859,.841,.874), -.13, mood, skin, '#3a2720', eye_scale=.96,
             eye_gap=.304, slope=.027, brow=.036, blush='#cd704a')
    lashes(h,mood,.304,.96)
    cheek_lines(h, mat('fold', '#bd7b54', .62))
    hairline(hair, -.08, -.71, .418)
    for k in (-1,1):
        strand([(k*.631,-.469,.56),(k*.963,-.44,.29),(k*.839,-.51,-.368),(k*.699,-.464,-.579)],.123,.084,hair)
        strand([(k*.744,-.576,.33),(k*.825,-.54,.28),(k*.817,-.583,.026),(k*.814,-.523,-.18)],.036,.021,strand_grey)
        # 通风耳罩，外圈亮黄，内圈深灰。
        for s,r,w,c in [(.931,.202,.155,rubber),(.997,.166,.099,helmet),(1.044,.107,.042,nickel)]:
            roundel((k*s,-.096,-.097),(k,0,0),r,w,c)
    # 左肩有低发辫，工作服立领和两条反光肩带。
    for j in range(6):
        pod((-.781+.028*cos(j), -.271+.092*sin(j*pi/2), -.57-.105*j),(.164-.009*j,.175,.161),hair,2,22)
    roundel((-.764,-.292,-1.126),(.09,0,1),.127,.071,helmet)
    pod((0,.05,-1.04),(.356,.34,.40),skin)
    body = H(1.114,.74,.526,2.6,(0,.073,-1.455))
    pn(body,vest,53)
    collar_loop(.47,.410,-.992,.115,suit)
    for k in (-1,1):
        patch(body,outl(.091,.302,3.5,48),.505*k,.15,.014,white,10,.014,.027)
    patch(body,outl(.158,.285,3.3),0,.148,.02,suit,10,.01)
    # 安全帽实际有完整帽沿和三个凸棱。头灯的旋钮、镜框、灯芯分开建。
    prof = [(0,.94),(.08,1),(.33,.984),(.52,.91),(.70,.784),(.82,.62),(.918,.451),(.978,.228),(1,.003)]
    bands([(.346+.723*t,r*1.011,r*1.028,.022) for t,r in prof],helmet,2.12)
    bands([(.34,.849,.94,-.066),(.343,1.012,1.126,-.083),(.366,1.037,1.15,-.083),(.405,1.041,1.145,-.083),(.428,1.008,1.117,-.079),(.440,.932,1.015,-.06)],helmet)
    bands([(.332,.932,.967,-.028),(.342,1.014,1.115,-.081),(.364,1.025,1.136,-.081)],gold)
    for k in (-1,0,1):
        pts=[(k*.437,.016-.99*cos(a)*sqrt(1-(k*.42)**2),.393+.702*sin(a)*sqrt(1-(k*.42)**2)) for a in L(.285,2.79,44)]
        tube(pts,.059 if k else .079,helmet)
    bands([(.48,1.006,1.045,.022),(.496,1.021,1.048,.022),(.583,1.013,1.034,.022),(.591,.986,1.017,.022)],rubber)
    pod((0,-1.034,.594),(.284,.114,.187),rubber,3.85)
    pod((0,-1.117,.595),(.239,.070,.145),nickel,3.35)
    pod((0,-1.156,.595),(.194,.046,.119),glass,3.1)
    pod((0,-1.184,.595),(.146,.037,.084),led,2.88)
    for k in (-1,1): roundel((k*.235,-1.145,.603),(0,-1,0),.024,.031,glass)


def che(mood):
    skin = mat('skin', '#ffc395', .42, 0, .10, sss=.088)
    hair = mat('ocean', '#222237', .41, 0, .26)
    glint = mat('steel-blue', '#393d52', .46, .09, .09)
    wool = mat('pearl', '#fff6dc', .55, .02, .12)
    navy = mat('band', '#103862', .49, .04, .16)
    blue = mat('watch coat', '#155b9c', .51, .05, .08)
    collar = mat('lapel', '#0f395f', .46)
    brass = mat('brass', '#ecb649', .27, .48, .36)
    light = mat('gold', '#ffcf55', .43, .18, .14)
    head((.866,.844,.878), -.127, mood, skin, '#282137', eye_scale=1.035,
         eye_gap=.293, slope=.007, smile=.014, brow=.038, blush='#ed8567')
    hairline(hair, .069, -.325, .46)
    # 帽檐露出的短鬓角、三束向前弯的额发。
    for k in (-1,1):
        strand([(k*.675,-.36,.643),(k*.875,-.342,.23),(k*.91,-.34,-.198),(k*.75,-.422,-.298)],.123,.113,hair)
        pod((k*.902,-.185,-.178),(.113,.109,.138),skin,2,23)
    for pts,w in [
        ([(-.22,-.58,.634),(-.122,-.802,.46),(-.227,-.94,.385),(-.481,-.817,.349)], .128),
        ([(.071,-.56,.642),(.183,-.803,.481),(.032,-.928,.419),(-.14,-.936,.345)], .139),
        ([(.314,-.534,.631),(.482,-.675,.499),(.388,-.833,.383),(.233,-.915,.358)],.121)]:
        strand(pts,w,.084,hair)
    strand([(-.671,-.53,.52),(-.619,-.687,.405),(-.683,-.644,.234),(-.832,-.47,.148)],.109,.114,hair)
    strand([(-.77,-.551,.46),(-.734,-.604,.38),(-.748,-.624,.258),(-.805,-.529,.229)],.025,.027,glint)
    # 水手帽向上翻，窄蓝带上用铜杆和铜环做出锚形五金，没有文字。
    bands([(.498,.77,.81,.022),(.498,.931,.947,.018),(.548,.989,.991,.018),
           (.733,.983,.987,.024),(.830,.997,.997,.026),(.834,.91,.91,.026)],navy)
    bands([(.776,.934,.944,.03),(.804,.999,1.002,.026),(.938,1.028,1.056,.018),
           (.976,1.025,1.042,.02),(.997,.98,1.013,.026),(1.059,.80,.86,.026),
           (1.096,.52,.55,.022),(1.11,.001,.001,.011)],wool)
    bands([(.546,.97,.963,.015),(.571,.997,1.001,.015),(.602,.998,1.002,.015),(.606,.978,.987,.015)],light)
    def pin(x,z):
        return x,-.995+.495*x*x,z
    tube([pin(.032*cos(a),.767+.032*sin(a)) for a in L(0,TAU,34,endpoint=False)],.012,light,True)
    tube([pin(0,.736),pin(0,.601)],.016,light)
    tube([pin(-.07,.711),pin(.07,.711)],.013,light)
    for k in (-1,1):
        tube([pin(k*.112*t,.608+.069*t*t) for t in L(0,1,19)],.014,light)
        ball(pin(k*.107,.679),.020,brass)
    # 小领巾与制服，镜头下沿也能看见白蓝燕尾领。
    pod((0,0,-.958),(.344,.318,.34),skin)
    body=H(1.045,.699,.506,2.48,(0,.076,-1.409))
    pn(body,blue,50)
    collar_loop(.522,.39,-.965,.131,collar,.084)
    for k in (-1,1):
        pts=curve([(k*.63,-.379,-.911),(k*.526,-.62,-1.065),(k*.198,-.685,-1.156),(0,-.71,-1.221)])
        tube(pts,.109,wool,taper=list(L(1,.48,len(pts))))
        tube([(q.x,q.y-.084,q.z+.009) for q in pts],.018,navy)
        pod((k*.849,-.194,-1.159),(.16,.198,.08),navy,3)
        pod((k*.841,-.21,-1.114),(.12,.153,.036),brass,3)
    pod((0,-.719,-1.116),(.105,.086,.102),light,2.6)


def tang(mood):
    skin = mat('skin','#f3bf98',.48,.02,.16,sss=.12)
    silver = mat('pewter','#b4c0d1',.42,.19,.22)
    high = mat('silver','#d8e1ed',.39,.16,.14)
    ash = mat('slate','#778298',.48,.17,.16)
    black = mat('neck seal','#26374b',.38,.23,.09)
    white = mat('EVA shell','#e6eff0',.3,.18,.49)
    amber = mat('orange tabs','#f56619',.28,.25,.25)
    nickel = mat('hardware','#98abb4',.21,.87,.19)
    signal = mat('cool light','#80deff',.18,.06,.16,'#73eeff',1.6)
    h = head((.823,.819,.842), -.051,mood,skin,'#666476',eye_gap=.288,eye_scale=.948,
             brow=.034,slope=.013,blush='#d8856a')
    lashes(h,mood,.288,.948)
    cheek_lines(h,mat('crease','#c88869',.62))
    hairline(ash, .125, -.494, .443, .974)
    # 非对称银发。每片发束是沿着样条扫出的椭圆实体，在耳边剪短，后侧露出通讯接头。
    waves=[
        ([(.477,-.39,.696),(.382,-.492,1.092),(-.181,-.232,1.129),(-.563,.03,.644)],.181,.228,silver),
        ([(.548,-.274,.711),(.821,-.106,.977),(.959,.034,.38),(.861,-.257,-.245)],.183,.14,high),
        ([(.459,-.61,.745),(.673,-.70,.682),(.893,-.558,.443),(.754,-.37,-.09)],.171,.122,silver),
        ([(.48,-.625,.718),(.613,-.754,.512),(.725,-.76,.304),(.67,-.588,.077)],.071,.077,high),
        ([(.475,-.521,.773),(.177,-.694,.964),(-.481,-.764,.671),(-.757,-.46,.076)],.220,.183,silver),
        ([(.47,-.613,.708),(.24,-.902,.647),(-.401,-.907,.588),(-.737,-.585,.187)],.116,.109,high),
        ([(.434,-.673,.726),(.294,-.914,.493),(.006,-.969,.449),(-.289,-.902,.413)],.092,.096,silver),
        ([(-.08,-.49,.816),(-.536,-.28,.944),(-.936,-.379,.581),(-.892,-.267,-.2)],.225,.198,silver),
        ([(-.489,-.439,.603),(-.78,-.529,.482),(-.81,-.637,.001),(-.758,-.431,-.359)],.137,.094,high),
        ([(-.687,-.42,.565),(-.834,-.62,.28),(-.911,-.566,-.074),(-.828,-.26,-.346)],.061,.095,ash),
    ]
    for points,w,d,color in waves:
        strand(points,w,d,color)
    # 橙色快扣绕过耳后，与颈部锁环成一套。侧面发光的仪器缝只占一个小点。
    for k in (-1,1):
        for x,r,d,m in [(.819,.275,.21,black),(.914,.252,.151,white),(.977,.20,.117,amber),
                        (1.025,.134,.059,nickel),(1.05,.11,.049,black),(1.078,.061,.027,signal)]:
            roundel((k*x,-.157,-.228),(k,0,0),r,d,m)
        tube(curve([(k*.932,-.311,-.096),(k*.933,-.43,-.008),(k*.918,-.420,.083),(k*.908,-.456,.207)]),.042,amber)
        pod((k*.85,-.412,-.294),(.077,.07,.133),white,2.7,22)
    # 压力服肩部、颈圈和扣锁。灰色密封垫夹在银白壳体和橙色压环之间。
    pod((0,.064,-1.315),(1.082,.721,.534),white,2.47,48)
    collar_loop(.602,.533,-.863,.136,black,.039)
    collar_loop(.669,.636,-.939,.095,amber,.045)
    collar_loop(.692,.642,-1.046,.138,white,.051)
    collar_loop(.691,.652,-1.123,.096,nickel,.055)
    pod((0,-.774,-1.104),(.213,.091,.126),black,3.4)
    pod((0,-.844,-1.096),(.139,.052,.079),amber,3.4)
    for k in (-1,1):
        pod((k*.859,-.045,-1.171),(.205,.44,.217),white,2.7)
        pod((k*.892,-.187,-1.19),(.166,.376,.087),amber,2.6)
        pod((k*.498,-.608,-1.044),(.101,.083,.087),black,2.74)
        pod((k*.498,-.681,-1.047),(.071,.037,.024),signal,2.33,17)


def soot(h, cx, cz, width, height, seed):
    """两笔煤灰的边缘随皮肤曲率起伏，颗粒疏密由曲面上的距离和噪声共同决定。"""
    dust = mat('coal dust', '#2d211a', .94)
    nodes = dust.node_tree.nodes
    wire = dust.node_tree.links.new
    attr = nodes.new('ShaderNodeAttribute')
    attr.attribute_name = 'coverage'
    grain = nodes.new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value = 87
    grain.inputs['Detail'].default_value = 3
    grain.inputs['Roughness'].default_value = .62
    wire(nodes.new('ShaderNodeTexCoord').outputs['Object'], grain.inputs['Vector'])
    mult = nodes.new('ShaderNodeMath')
    mult.operation = 'MULTIPLY'
    wire(grain.outputs['Fac'], mult.inputs[0])
    wire(attr.outputs['Fac'], mult.inputs[1])
    threshold = nodes.new('ShaderNodeMapRange')
    threshold.inputs[1].default_value = .065
    threshold.inputs[2].default_value = .438
    threshold.inputs[4].default_value = .887
    wire(mult.outputs[0], threshold.inputs[0])
    blend = nodes.new('ShaderNodeMixShader')
    wire(threshold.outputs[0], blend.inputs[0])
    wire(nodes.new('ShaderNodeBsdfTransparent').outputs[0], blend.inputs[1])
    wire(nodes['Principled BSDF'].outputs[0], blend.inputs[2])
    wire(blend.outputs[0], nodes['Material Output'].inputs['Surface'])
    rings, n = 18, 84
    contour = []
    for a in L(0, TAU, n, endpoint=False):
        d = 1+.10*sin(9*a+seed)+.08*cos(17*a-seed)+.058*sin(23*a+seed)
        x, z = width*cos(a)*d, height*sin(a)*d
        contour.append((x-.28*z, z+.605*x))
    stain = patch(h, contour, cx, cz, .013, dust, rings, .001, .004)
    edge = stain.data.attributes.new('coverage', 'FLOAT', 'POINT')
    mask = [1.04] + [max(0, 1-(r/rings)**2.15) for r in range(1,rings+2) for _ in range(n)]
    edge.data.foreach_set('value', mask)


def driver_cap():
    crown = mat('midnight twill', '#1b414f', .51, .13, .08)
    seam = mat('welt', '#132e3b', .55)
    band = mat('cap band', '#162935', .44, .11, .15)
    patent = mat('polished visor', '#1e1b20', .22, .34, .45)
    bronze = mat('bronze bezel', '#a96621', .37, .56, .25)
    gold = mat('brushed brass', '#ffbb4b', .33, .58, .36)

    def profile(rows, coat):
        # 前高后低的帽冠和微斜帽墙，中心章坐在帽冠的前额。
        verts, cells = [], []
        n = 120
        for z, rx, ry, tilt in rows:
            for a in L(0, TAU, n, endpoint=False):
                x, y = rx*sin(a), -ry*cos(a)
                verts.append((x, y, z+.057*x-tilt*y+.047))
        for j in range(len(rows)-1):
            for i in range(n):
                a = j*n+i
                b = j*n+(i+1) % n
                cells.append((a, b, b+n, a+n))
        return obj('driver cap', verts, cells, coat)

    profile([(.319,.852,.857,.196),(.322,.911,.929,.198),
             (.375,.941,.969,.184),(.504,.968,.969,.166),
             (.568,.921,.917,.164)], band)
    profile([(.524,.953,.932,.155),(.546,1.009,.937,.137),
             (.60,1.044,1.047,.126),(.688,1.029,1.052,.137),
             (.778,1.021,1.023,.134),(.841,.978,.974,.123),
             (.891,.903,.884,.114),(.936,.766,.761,.111),
             (1.015,.608,.602,.108),(1.066,.434,.416,.082),
             (1.103,.234,.232,.066),(1.117,.001,.001,0)], crown)
    profile([(.522,.959,.964,.155),(.53,.993,.997,.15),
             (.548,.997,.992,.152)], seam)
    # 硬质帽檐是弯曲的薄壳，在两侧收窄并没入帽墙。
    n, m = 104, 12
    verts, faces = [], []
    for j in range(m+1):
        v = j/m
        for a in L(-1.249,1.249,n):
            w = cos(a)
            x = (.873+v*.103)*sin(a)
            y = -(.891+v*.315)*w
            z = .379+.066*x+.251*w-.115*v+.027*sin(pi*v)
            verts.append((x,y,z))
    for j in range(m):
        for i in range(n-1):
            a = j*n+i
            faces.append((a, a+n, a+n+1, a+1))
    peak = obj('visor',verts,faces,patent)
    peak.modifiers.new('thickness','SOLIDIFY').thickness = .038
    tube(verts[-n:], .013, patent)

    ribbon = []
    for j in range(5):
        for t in L(-1.055,1.055,114):
            x, y = .988*sin(t), -.996*cos(t)
            ribbon.append((x,y,.39+.025*j+.052*x-.242*y))
    faces = [(k,k+1,k+115,k+114) for j in range(4) for k in range(114*j,114*j+113)]
    strap = obj('chinstrap',ribbon,faces,gold)
    strap.modifiers.new('thickness','SOLIDIFY').thickness=.017
    for k in (-1,1):
        pos = (k*.849,-.551,.584+k*.04)
        normal = (.71*k,-.69,.10)
        roundel(pos,normal,.088,.061,bronze)
        roundel(Vector(pos)+Vector(normal)*.028,normal,.069,.058,gold)
    for radius,y,thick,paint in [(.166,-1.027,.109,bronze),(.153,-1.081,.058,gold),
                                  (.129,-1.108,.044,bronze),(.109,-1.125,.055,gold)]:
        roundel((0,y,.867),(0,-1,.06),radius,thick,paint)


def shi(mood):
    """石叔。保留左颊煤痕、圆形帽章、白鬓和在左侧打结的红领巾。"""
    import people
    skin = mat('skin','#efb68d',.47,0,.11,sss=.10)
    ash = mat('grizzled hair','#646064',.47,.08,.10)
    white = mat('temple white','#aaa4a1',.49,.09,.09)
    grey = mat('wave','#969496',.53,.07,.07)
    ear = mat('ear','#dd9168',.58)
    scarf = mat('scarf','#b82e26',.54,0,.13)
    shade = mat('scarf fold','#85241f',.56)
    linen = mat('linen','#e1c4a0',.72)
    bib = mat('engineer overalls','#534643',.65)
    leather = mat('work straps','#51403b',.50,0,.11)
    brass = mat('belt brass','#e5a844',.32,.58,.25)

    h = H(.794,.81,.776,2.46,(0,-.062,.036))
    pn(h,skin,64)
    face(h, 'shout' if mood == 'alert' else mood, '#422e27',
         eye_gap=.276, eye_scale=.921, brow=.048, slope=.019,
         smile=.012, blush='#efb68d', skin=skin)
    pod(h.at(0,-.12,.002),(.062,.052,.057),skin,2,19)
    patch(h,outl(.093,.052,2,44),.466,-.207,.008,mat('rose','#e07a52',.53),8,.005,.012)
    soot(h,-.483,-.165,.127,.061,.268)
    soot(h,-.458,-.295,.102,.055,2.218)
    pod((0,.219,.054),(.878,.744,.796),ash,2.33,46)
    for k in (-1,1):
        pod((k*.864,-.173,-.079),(.181,.167,.203),skin,2.25,27)
        pod((k*.904,-.296,-.085),(.087,.045,.107),ear,2.06,20)
        strand([(k*.724,-.266,.49),(k*.878,-.323,.27),
                (k*.806,-.456,-.12),(k*.647,-.53,-.377)],.145,.119,ash)
        strand([(k*.641,-.501,.496),(k*.871,-.445,.269),
                (k*.927,-.279,.187),(k*.962,-.07,.081)],.129,.118,grey)
        for i in range(3):
            z=.398-i*.158
            pts=[(k*.687,-.476,z),(k*.816,-.54,z-.113),
                 (k*.825,-.486,z-.202),(k*.743,-.387,z-.297)]
            strand(pts,.113,.066,grey)
            strand([(x,y-.062,v-.013) for x,y,v in pts],.019,.014,white)
        pod((k*.735,-.456,-.108),(.087,.107,.192),grey,2.8,24)

    driver_cap()
    pod((0,0,-.773),(.413,.358,.294),skin)
    pod((0,.111,-1.253),(1.002,.678,.536),linen,2.35,44)
    pod((0,-.144,-1.431),(.822,.579,.496),bib,2.36,35)
    for k in (-1,1):
        strap = curve([(k*.643,.086,-.811),(k*.664,-.328,-.874),
                       (k*.593,-.637,-.896),(k*.493,-.711,-1.278)])
        tube(strap,.115,leather)
        pod((.479*k,-.719,-.974),(.119,.069,.094),leather,3.4,17)
        buckle=[(.479*k+x,-.787,-.974+z-.161*k*x) for x,z in outl(.115,.079,5,54)]
        tube(buckle,.021,brass,True)
    # 领巾的正面是有厚度的折叠布片，两端从肩头的结里伸出。
    collar_loop(.529,.47,-.765,.134,shade,.022)
    verts, faces = [], []
    n=42
    for j in range(17):
        v=j/16
        for i in range(n):
            t=i/(n-1)*2-1
            verts.append((.619*t*(1-.89*v),-.756+.273*t*t*(1-v)-.064*sin(pi*v),
                          -.798-.30*v+.046*t*t+.021*t))
    for j in range(16):
        for i in range(n-1):
            a=j*n+i
            faces.append((a,a+n,a+n+1,a+1))
    fold=obj('neckerchief',verts,faces,scarf)
    fold.modifiers.new('thickness','SOLIDIFY').thickness=.043
    tube(curve([(-.672,-.399,-.732),(-.431,-.942,-.859),
                (.252,-.857,-.913),(.599,-.373,-.756)]),.09,scarf)
    for dz in [-.12,.115]:
        strand([(-.612,-.392,-.773),(-.799,-.37,-.748),
                (-.918,-.401,-.73+dz),(-1.081,-.407,-.818+dz*1.78)],.127,.102,scarf)
    pod((-.668,-.474,-.778),(.144,.119,.123),scarf,2.35,27)
    # 司机朝车头看。头、肩和帽上的硬件使用同一个转轴。
    for item in people.C.objects:
        item.rotation_euler.z=math.radians(6.4)


if __name__ == '__main__':
    render({'lu': lu, 'shi': shi, 'che': che, 'tang': tang}, lens=81.7)
