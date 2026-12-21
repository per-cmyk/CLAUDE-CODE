# Ray-traced stills of the exported model, with Blender's Python module (pip install bpy).
#   python scripts/blender_render.py build/yacht.glb site/renders [shot,shot,...] [--draft]
# Coordinates in SHOTS are naval: x aft from the stem, y to starboard, z above the waterline.
import sys, math, os
import bpy, bmesh
from mathutils import Vector

glb, outdir = sys.argv[1], sys.argv[2]
only = sys.argv[3].split(',') if len(sys.argv) > 3 and not sys.argv[3].startswith('--') else None
draft = '--draft' in sys.argv
L = 17.9
N = lambda x, y, z: Vector((L / 2 - x, -y, z))  # naval -> Blender

LOW, MAIN = -0.2, 0.62
SHOTS = {
    # name: (camera, look-at, focal length mm, kind)
    'saloon':      ((13.05, -0.15, MAIN + 1.62), (10.2, 0.35, MAIN + 0.95), 14, 'in'),
    'saloon-aft':  ((10.25, -0.9, MAIN + 1.6), (13.2, 0.9, MAIN + 0.8), 14, 'in'),
    'nav':         ((11.75, 0.55, MAIN + 1.55), (10.0, 1.7, MAIN + 0.95), 17, 'in'),
    'galley':      ((11.15, 0.1, MAIN + 1.6), (12.7, -1.9, MAIN + 0.75), 15, 'in'),
    'owner':       ((6.7, -0.75, LOW + 1.6), (3.3, 0.25, LOW + 0.75), 13, 'in'),
    'owner-aft':   ((3.5, -1.35, LOW + 1.45), (6.6, 0.3, LOW + 0.8), 13, 'in'),
    'guest':       ((8.1, 0.7, LOW + 1.5), (9.2, -1.6, LOW + 0.8), 14, 'in'),
    'crew':        ((8.95, 0.3, LOW + 1.5), (8.85, 2.3, LOW + 0.75), 13, 'in'),
    'cockpit':     ((16.9, 1.0, MAIN + 1.75), (13.4, -0.3, MAIN + 0.9), 16, 'out'),
    'ext-bow':     ((-10.5, -12.5, 2.6), (8.2, 0.0, 6.0), 30, 'out'),
    'ext-stern':   ((27.5, -9.5, 4.2), (9.5, 0.0, 4.5), 32, 'out'),
    'ext-deck':    ((17.5, -7.5, 9.5), (8.0, 0.0, 1.2), 26, 'out'),
}
# partitions removed for a shot, as naval boxes (x0, x1, y0, y1) tested against object centres
HIDE = {'guest': [(7.9, 9.95, -0.3, -0.1), (8.4, 9.5, -0.2, 0.2)], 'crew': [(7.4, 8.9, 0.9, 1.0)]}
EXPO = {'saloon': -1.3, 'saloon-aft': -1.2, 'nav': -1.2, 'galley': -1.1, 'cockpit': -0.5, 'owner': -0.9, 'owner-aft': -1.0}
# warm lights where the deckhead fittings would be: (x, y, z, watts, size)
LIGHTS = [
    (4.3, 0.0, 1.62, 70, 1.4), (6.2, -1.3, 1.5, 30, 0.6), (6.0, 1.4, 1.5, 25, 0.5),
    (8.9, -1.3, 1.5, 40, 0.8), (7.4, -1.6, 1.5, 15, 0.4), (8.9, 1.7, 1.5, 30, 0.7), (7.9, 1.3, 1.5, 12, 0.3),
    (8.0, 0.45, 1.6, 20, 0.5),
    (11.0, 0.0, 2.55, 60, 1.6), (12.4, 0.0, 2.55, 60, 1.6),
]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
scene = bpy.context.scene
objs = [o for o in scene.objects if o.type == 'MESH']

def mat_of(o):
    return o.data.materials[0].name.split('.')[0] if o.data.materials else ''

# the web model stacks three clipped copies of the hull; keep one
for o in objs:
    if mat_of(o) in ('stripe', 'antifoul', 'inner') or o.name.startswith('hoop'):
        bpy.data.objects.remove(o, do_unlink=True)
objs = [o for o in scene.objects if o.type == 'MESH']

def principled(name, color, rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k].default_value = v
    return m

def hull_material():
    m = bpy.data.materials.new('hull_two_sided'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sep.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
    mapz = nt.nodes.new('ShaderNodeMapRange'); mapz.inputs['From Min'].default_value = -1; mapz.inputs['From Max'].default_value = 1
    nt.links.new(sep.outputs['Z'], mapz.inputs['Value']); nt.links.new(mapz.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position = 0; e[0].color = (0.012, 0.016, 0.02, 1)                 # antifoul
    e[1].position = (0.05 + 1) / 2; e[1].color = (0.55, 0.045, 0.035, 1)    # boot stripe
    e3 = ramp.color_ramp.elements.new((0.13 + 1) / 2); e3.color = (0.56, 0.59, 0.61, 1)  # bare aluminium
    metal = nt.nodes.new('ShaderNodeMath'); metal.operation = 'GREATER_THAN'; metal.inputs[1].default_value = 0.13
    nt.links.new(sep.outputs['Z'], metal.inputs[0])
    outer = nt.nodes.new('ShaderNodeBsdfPrincipled'); outer.inputs['Roughness'].default_value = 0.42
    nt.links.new(ramp.outputs[0], outer.inputs['Base Color']); nt.links.new(metal.outputs[0], outer.inputs['Metallic'])
    inner = nt.nodes.new('ShaderNodeBsdfPrincipled'); inner.inputs['Base Color'].default_value = (0.86, 0.84, 0.8, 1); inner.inputs['Roughness'].default_value = 0.8
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(geo.outputs['Backfacing'], mix.inputs[0]); nt.links.new(outer.outputs[0], mix.inputs[1]); nt.links.new(inner.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m

def glass_material():
    m = bpy.data.materials.new('glazing'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    g = nt.nodes.new('ShaderNodeBsdfGlass'); g.inputs['Color'].default_value = (0.86, 0.92, 0.93, 1); g.inputs['Roughness'].default_value = 0; g.inputs['IOR'].default_value = 1.1
    t = nt.nodes.new('ShaderNodeBsdfTransparent'); t.inputs['Color'].default_value = (0.82, 0.9, 0.92, 1)
    lp = nt.nodes.new('ShaderNodeLightPath'); mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mix.inputs[0]); nt.links.new(g.outputs[0], mix.inputs[1]); nt.links.new(t.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m

def emission(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1); e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], out.inputs['Surface']); return m

REPLACE = {
    'topsides': hull_material(),
    'transom': principled('alu', (0.56, 0.59, 0.61), 0.42, 1.0),
    'deck': principled('deckpaint', (0.72, 0.73, 0.72), 0.85),
    'house': principled('gelcoat', (0.9, 0.89, 0.86), 0.35),
    'glass': glass_material(),
    'hullglass': principled('darkglass', (0.01, 0.014, 0.018), 0.05, 0.0),
    'daylight': emission('daylight', (0.85, 0.93, 1.0), 2.5),
    'sail': principled('sail', (0.05, 0.055, 0.06), 0.7),
    'sailLight': principled('sail2', (0.075, 0.08, 0.085), 0.7),
    'steel': principled('stainless', (0.75, 0.76, 0.77), 0.18, 1.0),
    'carbon': principled('carbonfibre', (0.012, 0.013, 0.015), 0.32, 0.0),
    'solar': principled('pv', (0.01, 0.02, 0.06), 0.12, 0.3),
    'keel': principled('foil', (0.02, 0.03, 0.04), 0.5),
    'int_white': principled('lacquer', (0.88, 0.87, 0.84), 0.45),
    'int_linen': principled('linen', (0.93, 0.92, 0.89), 0.95),
    'int_duvet': principled('duvet', (0.2, 0.3, 0.38), 0.95),
    'int_fabric': principled('fabric', (0.62, 0.56, 0.47), 0.95),
    'int_fabricDark': principled('fabric_dark', (0.07, 0.11, 0.15), 0.95),
    'int_top': principled('worktop', (0.8, 0.79, 0.76), 0.22),
    'int_tile': principled('tile', (0.45, 0.5, 0.52), 0.3),
}
SOFT = {'int_linen': 0.035, 'int_duvet': 0.03, 'int_fabric': 0.045, 'int_fabricDark': 0.045}

for o in objs:
    k = mat_of(o)
    if k in REPLACE:
        o.data.materials[0] = REPLACE[k]
    elif o.data.materials:
        # imported wood and plain colours: a little gloss on the veneer
        b = o.data.materials[0].node_tree.nodes.get('Principled BSDF')
        if b and k in ('int_veneer', 'sole'): b.inputs['Roughness'].default_value = 0.38
    me = o.data
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    is_box = len(bm.verts) == 8
    bm.to_mesh(me); bm.free()
    if is_box and o.name.startswith('interior') or (is_box and k in SOFT):
        d = o.dimensions; w = min(SOFT.get(k, 0.008), 0.3 * min(d))
        if w > 0.002:
            mod = o.modifiers.new('bevel', 'BEVEL'); mod.width = w; mod.segments = 4 if k in SOFT else 2; mod.limit_method = 'ANGLE'
            for p in me.polygons: p.use_smooth = True
    elif not is_box:
        for p in me.polygons: p.use_smooth = True

# sea: a flat sheet with a hole where the hull sits, so no water shows inside
wl = []
for o in objs:
    if mat_of(o) != 'hull_two_sided': continue
    bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world)
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1))
    wl += [v.co.copy() for v in cut['geom_cut'] if isinstance(v, bmesh.types.BMVert)]
    bm.free()
cx = sum(v.x for v in wl) / len(wl)
wl.sort(key=lambda v: math.atan2(v.y, (v.x - cx) * 0.3))
ring = [Vector(((v.x - cx) * 0.995 + cx, v.y * 0.985, 0)) for v in wl]
far = [Vector((cx + 1500 * math.cos(math.atan2(v.y, (v.x - cx) * 0.3)), 1500 * math.sin(math.atan2(v.y, (v.x - cx) * 0.3)), 0)) for v in wl]
n = len(ring)
me = bpy.data.meshes.new('sea'); me.from_pydata(ring + far, [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
sea = bpy.data.objects.new('sea', me); scene.collection.objects.link(sea)
sm = bpy.data.materials.new('sea'); sm.use_nodes = True
nt = sm.node_tree; b = nt.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.012, 0.07, 0.1, 1); b.inputs['Roughness'].default_value = 0.06
noise = nt.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 0.35; noise.inputs['Detail'].default_value = 6
bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35; bump.inputs['Distance'].default_value = 0.6
nt.links.new(noise.outputs['Fac'], bump.inputs['Height']); nt.links.new(bump.outputs[0], b.inputs['Normal'])
sea.data.materials.append(sm)

# sky and sun
world = bpy.data.worlds.new('sky'); scene.world = world; world.use_nodes = True
wn = world.node_tree; bg = wn.nodes['Background']
sky = wn.nodes.new('ShaderNodeTexSky')
for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
    try: sky.sky_type = t; break
    except Exception: pass
try:
    sky.sun_elevation = math.radians(34); sky.sun_rotation = math.radians(float(os.environ.get('SUN', 60))); sky.sun_intensity = 1.0
except Exception as e: print('sky params', e)
wn.links.new(sky.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.04

for (x, y, z, w, size) in LIGHTS:
    ld = bpy.data.lights.new('led', 'AREA'); ld.energy = w * 0.8; ld.size = size; ld.color = (1.0, 0.86, 0.72)
    lo = bpy.data.objects.new('led', ld); lo.location = N(x, y, z); scene.collection.objects.link(lo)

scene.render.engine = 'CYCLES'
c = scene.cycles
c.samples = 24 if draft else 96; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
c.max_bounces = 8; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 8
c.caustics_reflective = False; c.caustics_refractive = False
try: c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: print('denoise', e)
scene.render.threads_mode = 'AUTO'
scene.render.resolution_x, scene.render.resolution_y = (800, 500) if draft else (1600, 1000)
scene.render.image_settings.file_format = 'JPEG'; scene.render.image_settings.quality = 90
try: scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print('view', e)

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.sensor_width = 36; cam.data.clip_start = 0.05
sails = [o for o in scene.objects if o.type == 'MESH' and mat_of(o) in ('sail', 'sail2')]
os.makedirs(outdir, exist_ok=True)
for name, (pos, look, lens, kind) in SHOTS.items():
    if only and name not in only: continue
    p, t = N(*pos), N(*look)
    cam.location = p; cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
    scene.view_settings.exposure = {'in': 0.5, 'out': 0.7}[kind] + EXPO.get(name, 0)
    for o in scene.objects:
        if o.type != 'MESH' or o.name == 'sea': continue
        c = o.matrix_world @ (sum((Vector(v) for v in o.bound_box), Vector()) / 8)
        x, y = L / 2 - c.x, -c.y
        o.hide_render = any(x0 <= x <= x1 and y0 <= y <= y1 for (x0, x1, y0, y1) in HIDE.get(name, []))
    scene.render.filepath = os.path.join(outdir, name + '.jpg')
    bpy.ops.render.render(write_still=True)
    print('rendered', name, flush=True)
