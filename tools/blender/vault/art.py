# 金库门要的几张图：小野憋着气、林姐（占位，等破译机那边定样）、来电时的现场
# 造型和灯光直接用 ../v8/partner.py 里的那套（小野的头盔、脸、领口都在那里），这里只加新表情、新的人和场景
# Blender -b -P art.py -- 输出目录 gasp,lin,scene 边长 采样 [partner.py 在哪]    scene 是 2:1，边长算高
import sys, os
A = sys.argv[sys.argv.index('--') + 1:]; SRC = A[4] if len(A) > 4 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../v8/partner.py')
src = open(SRC).read(); exec(compile(src[:src.index('\nfor md in MOODS')], SRC, 'exec')); base_face = face
L = np.linspace; M = lambda n: bpy.data.materials[n]
def rod(a, b, r, m, r2=None): return tube([np.array(a) + (np.array(b) - np.array(a)) * t for t in L(0, 1, 12)], r, m, taper=[1 + ((r2 or r) / r - 1) * t for t in L(0, 1, 12)])
def cube(p, s, m, rot=(0, 0, 0), bev=.02):
    x, y, z = [q / 2 for q in s]; o = obj('c', [(a, b, c) for a in (-x, x) for b in (-y, y) for c in (-z, z)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, False); o.location = p; o.rotation_euler = rot; w = o.modifiers.new('b', 'BEVEL'); w.width = bev; w.segments = 3; return o

def face(h, mood):
    if mood != 'gasp': return base_face(h, mood)
    base_face(h, 'calm'); ink, hair, cheek = M('ink'), M('hair'), M('cheek'); keep = {'skin'}
    # 平常那张脸的眼睛、眉毛、嘴全拿掉，换成憋着气的
    for o in list(C.objects):
        m = o.data.materials[0].name.split('.')[0] if getattr(o.data, 'materials', None) and len(o.data.materials) else ''
        if m in ('ink', 'lite', 'cheek') or m == 'hair' and o.type == 'CURVE' or m == 'hair' and o.name.startswith('pn'): bpy.data.objects.remove(o, do_unlink=True)
    dx, cz = .290, .045
    for s in (-1, 1):
        stroke(h, [(s * (dx - .105), cz), (s * (dx + .015), cz + .055), (s * (dx + .125), cz + .098)], .036, .010, ink); stroke(h, [(s * (dx - .105), cz), (s * (dx + .015), cz - .050), (s * (dx + .125), cz - .088)], .036, .010, ink)  # 眼睛挤成一团
        stroke(h, [(s * (dx + .15 * t), cz + .255 - .055 * t * 1.0) for t in L(-1, 1, 16)], .031, .010, hair)
        patch(h, outl(.185, .165, 2, 64), s * .40, cz - .285, .0, mat('puff', '#f3906c', .5, sss=.1), 16, .085, .02)  # 两边腮帮子鼓着
    stroke(h, [(.075 * t, cz - .345 + .012 * sin(t * 9)) for t in L(-1, 1, 24)], .024, .012, ink)
    drop = mat('drop', '#a8e2ee', .05, 0, 1, emit='#5fb7cc', es=.35); p = h.at(.50, .30, .05); pn(H(.052, .040, .066, 2, p), drop, 24); tube([p + np.array([0, 0, .03 + .09 * t]) for t in L(0, 1, 10)], .044, drop, taper=[1 - .93 * t for t in L(0, 1, 10)])

def lin():  # 林姐：短发，戴着报务员的耳机
    skin = mat('skin', '#ffcfab', .46, 0, .12, sss=.10); hair = mat('hairl', '#33231d', .40, 0, .35); shell = mat('shell', '#f1eee2', .30, 0, .7); gum = mat('gum', '#1b2322', .55); teal = mat('teal', '#2b7a62', .34, 0, .5); wool = mat('wool', '#8c3b34', .8); shirt = mat('shirt', '#efe6d2', .7)
    h = H(.80, .80, .84, 2.25, (0, -.115, -.10)); pn(h, skin, 70); base_face(h, 'calm')
    for o in list(C.objects):  # 刘海重梳成偏分
        if o.type == 'MESH' and o.data.materials and o.data.materials[0].name.startswith('hair') and o.name.startswith('patch'): bpy.data.objects.remove(o, do_unlink=True)
    for o in C.objects:
        if getattr(o.data, 'materials', None) and len(o.data.materials) and o.data.materials[0].name.startswith('hair'): o.data.materials[0] = hair
    g = H(.92, .90, .95, 2.3, (0, .07, -.02)); a = pn(g, hair, 80); ol = [(x, z - .28) for x, z in outl(.665, .66, 2.6, 160)]; cut = prism(ol, -3, -.02, hair); w = a.modifiers.new('b', 'BOOLEAN'); w.object = cut; w.operation = 'DIFFERENCE'; w.solver = 'EXACT'; join(a); bpy.data.objects.remove(cut, do_unlink=True)
    for s, x0, l in ((-1, -.60, .62), (1, .60, .62)): rod((x0 * 1.17, -.30, .05), (x0 * 1.10, -.36, -.66), .16, hair, .10)
    for i, (x0, x1, z) in enumerate(((.30, -.58, .30), (.30, -.44, .40), (.32, .60, .34))): tube([h.at(x0 + (x1 - x0) * t, .60 - (.60 - z) * t ** 1.7, .03) for t in L(0, 1, 24)], .105, hair, taper=[1 - .55 * t for t in L(0, 1, 24)])
    tube([(1.03 * cos(t), .04, 1.06 * sin(t) - .02) for t in L(.06, pi - .06, 60)], .050, gum); tube([(1.04 * cos(t), .0, 1.10 * sin(t) - .02) for t in L(.8, pi - .8, 40)], .066, shell)
    for s in (-1, 1): lathe(rnd_prof(.27, -.10, .08, .05), (s * .93, -.02, -.10), (s, 0, 0), gum); lathe(rnd_prof(.20, .02, .13, .04), (s * .95, -.02, -.10), (s, 0, 0), teal); lathe(rnd_prof(.09, .10, .155, .02), (s * .95, -.02, -.10), (s, 0, 0), shell)
    tube([(-1.03, -.10, -.18), (-.98, -.50, -.42), (-.72, -.92, -.56), (-.44, -1.05, -.57)], .026, gum); pn(H(.085, .062, .062, 2.4, (-.40, -1.06, -.57)), gum, 24)
    pn(H(.94, .62, .46, 2.6, (0, .16, -1.42)), wool, 50); lathe(rnd_prof(.40, -.30, .16, .06), (0, .04, -1.02), (0, -.08, 1), shirt); [cube((s * .20, -.52, -1.10), (.34, .05, .20), shirt, (.5, s * .5, s * -.25), .02) for s in (-1, 1)]

def scene():  # 小野抱着账本，背后一格保险箱开着，圆门正在合上，门缝外面站着半个人影
    build('joy'); suit = M('suit'); cream = M('cream'); gum = M('gum'); wall = mat('wall', '#4c5a50', .55, .5); boxm = mat('boxm', '#66756a', .42, .7); brass = mat('brass', '#b98a3a', .35, 1); dark = mat('dark', '#070a0a', .9); door = mat('door', '#7c8b86', .34, .85); cover = mat('cover', '#7c2230', .5, 0, .3); page = mat('page', '#e8dcbc', .8); fl = mat('fl', '#2c2a26', .6); man = mat('man', '#020303', 1)
    # 身子和抱着的账本
    pn(H(.92, .60, 1.05, 2.6, (0, .20, -2.35)), suit, 50); BR = (-.10, 0, .10); cube((.02, -.92, -1.93), (1.18, .20, .92), page, BR, .02); [cube((.02 + d * .02, -.92 + d * .125, -1.93 + d * .012), (1.26, .05, 1.0), cover, BR, .02) for d in (-1, 1)]; cube((-.60, -.93, -1.99), (.07, .30, 1.0), cover, BR, .03); cube((.06, -1.082, -1.80), (.52, .02, .22), brass, BR, .01)
    for s in (-1, 1): rod((s * .88, .06, -1.55), (s * 1.10, -.45, -2.20), .24, suit, .20); rod((s * 1.10, -.45, -2.20), (s * .52, -1.02, -2.10), .20, suit, .15); lathe(rnd_prof(.19, -.05, .06, .03), (s * .60, -1.0, -2.10), (-s, -.35, .1), cream); pn(H(.17, .14, .15, 2.2, (s * .43, -1.10, -2.07)), gum, 24)
    # 后墙，一格一格的保险箱；左上那格开着
    Y = 4.2; cube((-1.0, Y + .35, .1), (13, .3, 9), wall)
    for i in range(-7, 2):
        for j in range(-5, 5):
            x, z = i * .92 - .1, j * .62 + .1; op = (i, j) == (-3, 1)
            if op: cube((x, Y + .06, z), (.80, .30, .50), dark, bev=.01); cube((x - .42, Y - .42, z), (.05, .78, .50), boxm, (0, 0, .30), .015); continue
            cube((x, Y + .06, z), (.84, .22, .54), boxm, bev=.03); lathe(rnd_prof(.05, 0, .06, .015), (x + .22, Y - .06, z), (0, -1, 0), brass)
    # 圆门：门洞外面是亮的走廊，门板绕右边的轴，还差一道缝；人影让门板挡住一半
    cx, cz, R = 3.55, .0, 2.05; cube((cx + .7, Y - .15, cz), (6.0, .5, 9), wall); lathe([(R + .02, -.05), (R + .30, -.05), (R + .30, .12), (R + .24, .18), (R + .06, .18), (R + .02, .12)], (cx, Y - .40, cz), (0, -1, 0), door, 160); lathe([(0, 0), (R, 0)], (cx, Y - .415, cz), (0, -1, 0), mat('hall', '#ffd9a0', .9, emit='#ffcf8c', es=3.2), 160)
    px, py = cx - 1.30, Y - .46  # 只有剪影：帽子、肩膀、大衣
    K = 1.32
    for a_, c_, q_, z_ in ((.155, .20, 2, .56), (.31, .035, 2.4, .70), (.175, .13, 3, .80), (.37, .62, 3.2, -.24), (.30, .48, 4, -.80)): pn(H(a_ * K, .05, c_ * K, q_, (px, py, cz + (z_ + .05) * K)), man, 24)
    a = math.radians(37); hx, hy = cx + R, Y - .52; ax = (sin(a) * -1, -cos(a), 0); mx, my = hx - R * cos(a), hy - R * sin(a) * .9; lathe([(0, 0), (R - .04, 0), (R - .04, .26), (R - .16, .36), (0, .36)], (mx + .10, my, cz), ax, door, 160); lathe([(R * .62, .36), (R * .70, .36), (R * .70, .42), (R * .62, .42)], (mx + .10, my, cz), ax, brass, 120); lathe(rnd_prof(.34, .30, .52, .05), (mx + .10, my, cz), ax, brass)
    u = Vector((cos(a), -sin(a) * -1 * -1, 0)); n = Vector(ax)
    for k in range(12): t = k / 12 * 2 * pi; q = Vector((mx + .10, my, cz)) + n * .40 + Vector((cos(t) * cos(a), -cos(t) * sin(a) * -1, sin(t))) * R * .84; lathe(rnd_prof(.10, -.02, .10, .03), q, ax, brass, 40)
    cube((0, 1, -3.4), (16, 9, .2), fl)

def stage2():
    def area(p, t, size, e, col): l = bpy.data.lights.new('a', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = e; l.color = hexc(col)[:3]; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o)
    area((-3.6, -4.2, 3.4), (-.2, 0, -.6), 2.2, 330, '#fff0da'); area((2.6, -4.0, .4), (0, 0, -.6), 3.0, 90, '#bfe0e0'); area((2.0, 3.0, .8), (-.2, 0, -.2), .8, 260, '#ffc27a'); area((-2.6, .6, 4.4), (-2.6, 4.2, .4), 1.4, 230, '#ffe2b4'); area((4.4, -1.0, 3.6), (3.2, 3.6, .2), 1.6, 130, '#cfe6e6')
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = hexc('#1c2624'); w.node_tree.nodes['Background'].inputs[1].default_value = .5
    c = bpy.data.cameras.new('c'); c.lens = 50; o = bpy.data.objects.new('c', c); o.location = (.95, -9.9, .55); o.rotation_euler = (Vector((1.02, 0, -.66)) - o.location).to_track_quat('-Z', 'Y').to_euler(); C.objects.link(o); S.camera = o

for md in MOODS:
    for o in list(C.objects): bpy.data.objects.remove(o, do_unlink=True)
    for q in list(bpy.data.materials): bpy.data.materials.remove(q)
    if md == 'scene': r.resolution_x, r.resolution_y, r.film_transparent = PX * 2, PX, False; scene(); stage2()
    else: r.resolution_x = r.resolution_y = PX; r.film_transparent = True; lin() if md == 'lin' else build(md); stage()
    r.filepath = f'{OUT}/{md}.png'; bpy.ops.render.render(write_still=True); print('DONE', r.filepath)
