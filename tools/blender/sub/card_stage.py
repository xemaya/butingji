"""选关大图的布景：每台机器共用同一间近黑的急诊车间、同一盏无影灯、同一个机位。只依赖 bpy，任何场景都能直接引用。

    from card_stage import stage, shoot
    stage(lo, hi)                         # lo、hi：机器在世界坐标里的包围盒两角。默认 y 朝上、+z 是正面（和游戏里一样）
    shoot('assets/cards/engine.webp')     # 1080×1440，自动压到 300 KB 以内

约定：冷白无影灯从正上方打下来；背后两侧各一道淡淡的青色边光；60 毫米镜头，机位略低于机器中心；
机器在画面中间偏上，下方四分之一留暗给文字用；画面里不放文字。
尺寸全部按机器大小折算，所以机器用什么单位都行。灯光要改就改下面的 KEY、RIM、FILL，两台机器会一起变。
"""
import bpy, os
from math import cos, pi, sin
from mathutils import Matrix, Vector

W, H, LENS, SENSOR = 1080, 1440, 60., 36.          # 竖幅，长边对应 36 毫米
MID, WIDE, TALL = .415, .98, .70                    # 机器中心离画面上沿多远；机器最宽、最高占画面多少
KEY = dict(k=95., beam=3600., cone=.52, col=(.84, .94, 1.), r=.55, up=2.3, front=.62)   # 无影灯：灯面亮度、光柱功率、光柱张角、颜色、灯盘半径、离机器中心多高、往前挪多少
RIM = dict(k=15., col=(.12, .74, .84))              # 青色边光
FILL = dict(k=1.7, col=(.55, .72, .80))             # 镜头这边的一点补光，免得正面全黑
HAZE = .030                                         # 机器身后的浮尘，让灯柱隐约看得见；不放在机器前面，免得发灰；0 关掉

def _mat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); build(t, o); return m
def _emit(c, k):
    def f(t, o): e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = k; t.links.new(e.outputs[0], o.inputs[0])
    return f
def _floor(R):  # 深灰环氧地坪，半干半湿，映得出一点机器的影子
    def f(t, o):
        n = t.nodes.new; L = t.links.new; b = n('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = (.010, .013, .015, 1); g = n('ShaderNodeTexCoord'); a = n('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 1.1 / R; a.inputs['Detail'].default_value = 8; r = n('ShaderNodeMapRange'); r.inputs[1].default_value = .38; r.inputs[2].default_value = .62; r.inputs[3].default_value = .16; r.inputs[4].default_value = .52
        L(g.outputs['Object'], a.inputs['Vector']); L(a.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Roughness']); u = n('ShaderNodeBump'); u.inputs['Strength'].default_value = .05; L(a.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal']); L(b.outputs[0], o.inputs[0])
    return f
def _wall(t, o): b = t.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = (.012, .018, .020, 1); b.inputs['Roughness'].default_value = .7; t.links.new(b.outputs[0], o.inputs[0])

def stage(lo, hi, front=(0, 0, 1), up=(0, 1, 0), turn=0., drop=.10, floor=True, scene=None):
    """搭好布景并放好相机，返回相机。turn 让机位绕着机器转（弧度，正数往右）；drop 是机器离地的距离，按机器大小算。"""
    sc = scene or bpy.context.scene; lo, hi = Vector(lo), Vector(hi); up = Vector(up).normalized(); fr = Vector(front).normalized(); fr = (Matrix.Rotation(turn, 3, up) @ fr).normalized(); rt = up.cross(fr).normalized()
    P = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]; mid = (lo + hi) / 2; ext = lambda d: max((p - mid).dot(d) for p in P); hw, hh, hd = ext(rt), ext(up), ext(fr); R = max(hw, hh)
    at = lambda x, y, z: mid + rt * x * R + up * y * R + fr * z * R   # 布景坐标：右、上、前，以机器大小为 1
    col = bpy.data.collections.new('card stage'); sc.collection.children.link(col)
    def quad(name, w, h, p, look, m, cam=False, disc=0):
        V = [(cos(i * 2 * pi / disc) * w * R, sin(i * 2 * pi / disc) * w * R, 0) for i in range(disc)] if disc else [(-w * R / 2, -h * R / 2, 0), (w * R / 2, -h * R / 2, 0), (w * R / 2, h * R / 2, 0), (-w * R / 2, h * R / 2, 0)]
        me = bpy.data.meshes.new(name); me.from_pydata(V, [], [tuple(range(len(V)))]); me.materials.append(m); o = bpy.data.objects.new(name, me); col.objects.link(o); z = (Vector(look) - Vector(p)).normalized(); x = (rt if abs(z.dot(up)) > .9 else up.cross(z)).normalized(); x = (x - z * x.dot(z)).normalized(); y = z.cross(x)
        o.matrix_world = Matrix(((x.x, y.x, z.x, p[0]), (x.y, y.y, z.y, p[1]), (x.z, y.z, z.z, p[2]), (0, 0, 0, 1))); o.visible_camera = cam; return o
    def beam(p, to, watts, cone, soft):
        l = bpy.data.lights.new('beam', 'SPOT'); l.energy = watts * R * R; l.color = KEY['col']; l.spot_size = cone; l.spot_blend = .6; l.shadow_soft_size = soft * R; o = bpy.data.objects.new('beam', l); col.objects.link(o); o.matrix_world = Matrix.Translation(p) @ (to - p).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    # 无影灯：一个灯盘上七个灯头，影子是软的、叠在一起的
    k = _mat('theatre lamp', _emit(KEY['col'], KEY['k'])); aim = at(0, -.1, .05)
    for i in range(7):
        a, q = i * pi / 3, 0 if i == 6 else KEY['r']; c = at(cos(a) * q, KEY['up'], KEY['front'] + sin(a) * q * .8); quad('lamp', .19, 0, c, aim, k, disc=32)
        beam(c, aim, KEY['beam'] / 7, KEY['cone'], .10)
    z = -hd / R - 1.1; beam(at(0, 2.5, z), at(0, -1, z), KEY['beam'] * .9, .70, .16)   # 同一盏灯漏到机器身后的光柱，把轮廓托出来
    # 青色边光：背后左右两条窄灯，只勾轮廓
    r = _mat('rim', _emit(RIM['col'], RIM['k']))
    room = bpy.data.collections.new('card room'); edge = []  # 边光只照机器，不染地面和墙
    for s, w in ((-1, 1.), (1, .7)): edge.append(quad('rim', .28 * w, 2.4, at(s * 1.85, .55, -1.55), at(s * .35, .1, -.1), r))
    quad('fill', 2.6, 1.6, at(-1.1, .7, 3.6), at(0, 0, 0), _mat('fill', _emit(FILL['col'], FILL['k'])))
    if floor: y = -hh / R - drop; room.objects.link(quad('floor', 14, 14, at(0, y, 0), at(0, y + 1, 0), _mat('floor', _floor(R)), True)); room.objects.link(quad('wall', 14, 9, at(0, y + 4.5, -3.4), at(0, y + 4.5, 0), _mat('wall', _wall), True))
    if HAZE:
        def fog(t, o): v = t.nodes.new('ShaderNodeVolumeScatter'); v.inputs['Color'].default_value = (.8, .93, 1, 1); v.inputs['Density'].default_value = HAZE / R; v.inputs['Anisotropy'].default_value = .25; t.links.new(v.outputs[0], o.inputs['Volume'])
        bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object; [q.objects.unlink(b) for q in list(b.users_collection)]; col.objects.link(b); b.name = 'haze'; b.data.materials.append(_mat('haze', fog)); s = Matrix.Identity(4)
        for j, (d, l) in enumerate(((rt, 10), (up, 8), (fr, 2.7))): s.col[j] = (*(d * l * R), 0)
        s.col[3] = (*at(0, 1.2, -hd / R - 1.5), 1); b.matrix_world = s; room.objects.link(b)
    for e in edge:
        e.light_linking.receiver_collection = room
        for q in room.collection_objects: q.light_linking.link_state = 'EXCLUDE'
    w = sc.world or bpy.data.worlds.new('card'); sc.world = w; w.use_nodes = True; g = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND') if any(n.type == 'BACKGROUND' for n in w.node_tree.nodes) else None
    if g:
        for l in list(g.inputs[0].links): w.node_tree.links.remove(l)
        g.inputs[0].default_value = (.010, .016, .019, 1); g.inputs[1].default_value = 1
    # 相机：先按机器大小退到位，再用移轴把机器放到中间偏上，横竖线不会歪
    tv = SENSOR / 2 / LENS; th = tv * W / H; D = max(hw / (th * WIDE), hh / (tv * TALL)) + hd; c = bpy.data.cameras.new('card'); o = bpy.data.objects.new('card', c); col.objects.link(o); c.sensor_fit = 'VERTICAL'; c.sensor_height = SENSOR; c.lens = LENS; low = .16 * R
    p = mid + fr * D - up * low; z = (p - (mid - up * low * .35)).normalized(); x = up.cross(z).normalized(); y = z.cross(x); o.matrix_world = Matrix(((x.x, y.x, z.x, p.x), (x.y, y.y, z.y, p.y), (x.z, y.z, z.z, p.z), (0, 0, 0, 1)))
    e = o.matrix_world.inverted() @ mid; c.shift_y = (e.y / -e.z) / (2 * tv) - (.5 - MID); c.clip_start = D * .02; c.clip_end = D * 20
    c.dof.use_dof = True; c.dof.focus_distance = D - hd * .8; c.dof.aperture_fstop = 1.5 / R; sc.camera = o
    v = sc.view_settings; v.view_transform = 'AgX'; v.look = 'AgX - Medium High Contrast'; v.exposure = 0; v.gamma = 1; return o

def shoot(path, spp=256, scale=1., kb=300, scene=None):
    """渲染并存成 webp，从高画质往下试，直到不超过 kb。"""
    sc = scene or bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, int(100 * scale); cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.max_bounces = 8; cy.volume_bounces = 0; cy.sample_clamp_indirect = 6; r.use_stamp = False; r.image_settings.color_mode = 'RGB'
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True); r.image_settings.file_format = 'WEBP'; bpy.ops.render.render(); im = bpy.data.images['Render Result']
    for q in (92, 88, 84, 80, 75, 70, 62, 54):
        r.image_settings.quality = q; im.save_render(os.path.abspath(path), scene=sc); n = os.path.getsize(path) / 1024
        if n <= kb: break
    print(f'{os.path.basename(path)}：画质 {q}，{n:.0f} KB'); return path
