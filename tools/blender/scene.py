"""零件登记、场景拼装、灯光、渲染。"""
import bpy, sys, os, time
import lib
from lib import *

class Reg:
    def __init__(s): s.parts = []; s.stacks = {}; s.geo = {}
    def __call__(s, node, mat, geo, tfs=None, d=1., stack=None):
        if id(geo) not in s.geo: s.geo[id(geo)] = (geo, orient(geo))
        geo = s.geo[id(geo)][1]; tfs = tfs or [Matrix.Identity(4)]; key = stack or f'{node}.{len(s.parts)}'; first = key not in s.stacks; s.stacks.setdefault(key, len(s.parts)); s.parts.append(dict(node=node, mat=mat, geo=geo, tfs=[Matrix(t) for t in tfs], d=d, stack=key, first=first))

def to_mesh(name, g, mat, ang=38):
    me = bpy.data.meshes.new(name); me.from_pydata(g.v.tolist(), [], g.f); me.materials.append(mat)
    for u in ('src', 'at'): l = me.uv_layers.new(name=u); l.data.foreach_set('uv', (g.uv if g.uv is not None else np.zeros((len(me.loops), 2))).astype(np.float32).ravel())
    me.validate(clean_customdata=False); me.shade_smooth()
    if g.nrm is not None and len(g.nrm) == len(me.vertices): me.normals_split_custom_set_from_vertices(g.nrm.tolist())
    else: me.set_sharp_from_angle(angle=radians(ang))
    me.update(); return me
def ob(name, me, col, m=None):
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if m is not None: o.matrix_world = m
    return o
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'
    if os.environ.get('JH_BAKE_CPU') == '1':
        sc.cycles.device = 'CPU'
        print('Cycles CPU', flush=True)
        return sc
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.refresh_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    sc.cycles.device = 'GPU'; return sc
def emit(col, w, h, c, k, p, at=(0, 0, 0)):
    me = bpy.data.meshes.new('L'); me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)]); m = bpy.data.materials.new('L'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = k; o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); me.materials.append(m)
    b = ob('L', me, col); b.location = p; b.rotation_euler = (Vector(at) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); b.visible_camera = False; return b
def lights(sc):
    """和游戏里的反射环境同一套布置：左上大灯箱、右侧窄条、下方暖光、雷雨天"""
    c = bpy.data.collections.new('lights'); sc.collection.children.link(c); emit(c, 11, 7, (.70, .85, .90), 7, (-9, 11, 9)); emit(c, 2, 16, (.64, .82, .84), 6, (14, 2, 5)); emit(c, 14, 1.4, (1, 1, 1), 5, (0, 14, -4)); emit(c, 9, 4, (1, .42, .14), 1.6, (4, -11, 9)); emit(c, 3, 3, (1, 1, 1), 5, (3, 5, 16))
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); tc = t.nodes.new('ShaderNodeTexCoord'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sx.inputs[0]); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; t.links.new(sx.outputs[1], mr.inputs[0]); r = t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.018, .026, .028, 1); e[1].position = 1; e[1].color = (.20, .30, .33, 1)
    for p, col in ((.42, (.035, .05, .05)), (.5, (.17, .22, .17)), (.60, (.075, .12, .125))): x = e.new(p); x.color = (*col, 1)
    t.links.new(mr.outputs[0], r.inputs[0]); b = t.nodes.new('ShaderNodeBackground'); t.links.new(r.outputs[0], b.inputs[0]); o = t.nodes.new('ShaderNodeOutputWorld'); t.links.new(b.outputs[0], o.inputs[0])
    s = bpy.data.lights.new('key', 'SUN'); s.energy = 4.; s.angle = .05; s.color = (.80, .93, 1.); k = bpy.data.objects.new('key', s); c.objects.link(k); k.rotation_euler = (Vector((5, -7, -9))).to_track_quat('-Z', 'Y').to_euler(); return c
def cam(sc, pos, look, fov=36, up=(0, 1, 0), dof=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); c.sensor_fit = 'VERTICAL'; c.angle = radians(fov); z = (Vector(pos) - Vector(look)).normalized(); x = Vector(up).cross(z).normalized(); y = z.cross(x); o.matrix_world = Matrix((( x.x, y.x, z.x, pos[0]), (x.y, y.y, z.y, pos[1]), (x.z, y.z, z.z, pos[2]), (0, 0, 0, 1))); sc.camera = o
    if dof: c.dof.use_dof = True; c.dof.focus_distance = dof[0]; c.dof.aperture_fstop = dof[1]
    return o
def shoot(sc, path, w=1360, h=800, spp=64):
    r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 93; r.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print(f'  render {path} {time.time() - t:.0f}s')
