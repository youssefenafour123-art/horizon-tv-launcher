# Shared: renderer, five lights, painterly finish, haze baked into transparency (so the live sky shows through far land)
import bpy, bmesh, math, sys, os, numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
OPT = dict(a.split('=') for a in A if '=' in a)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'land', 'test' if 'test' in A else 'raw'); SCALE = int(OPT.get('scale', 50)); SPP = int(OPT.get('spp', 32))
LIGHTS = OPT.get('lights', 'low_am,day,low_pm,dusk,night').split(',')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
# ---------- noise (numpy value noise, smooth) ----------
def vnoise(x, y, seed=0):
    r = np.random.RandomState(seed).rand(256, 256)
    xi = np.floor(x).astype(int); yi = np.floor(y).astype(int); fx = x-xi; fy = y-yi
    fx = fx*fx*fx*(fx*(fx*6-15)+10); fy = fy*fy*fy*(fy*(fy*6-15)+10)
    g = lambda i, j: r[i & 255, j & 255]
    return (g(xi, yi)*(1-fx)+g(xi+1, yi)*fx)*(1-fy)+(g(xi, yi+1)*(1-fx)+g(xi+1, yi+1)*fx)*fy
def fbm(x, y, seed=0, o=4, ridged=False):
    s = 0; a = .5; t = 0
    for k in range(o):
        n = vnoise(x*2.03**k+k*17.3, y*2.03**k+k*9.1, seed+k)
        if ridged: n = (1-np.abs(n*2-1))**2
        s = s+a*n; t += a; a *= .5
    return s/t
def smax(a, b, k): h = np.clip(.5+.5*(a-b)/k, 0, 1); return b*(1-h)+a*h+k*h*(1-h)
def grid(name, f, xs, ys, mat):
    X, Y = np.meshgrid(xs, ys); Z = f(X, Y); nx, ny = len(xs), len(ys)
    v = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    i = np.arange(nx*ny).reshape(ny, nx); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel().astype('f4'))
    me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel().astype('i4')); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype='i4'))
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(q), dtype=bool)); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def mesh(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    for m in (mat if isinstance(mat, list) else [mat]): me.materials.append(m)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def inst(o, loc, rz=0, s=1, rx=0):
    n = bpy.data.objects.new(o.name, o.data); n.location = loc; n.rotation_euler = (rx, 0, rz); n.scale = (s, s, s) if not hasattr(s, '__len__') else s; sc.collection.objects.link(n); return n
# ---------- materials ----------
def mat(name, c1, c2=None, scale=1., rough=.9, bump=0., bscale=8., spec=.2, detail=6):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Base Color'].default_value = (*c1, 1)
    tc = N.new('ShaderNodeNewGeometry')
    if c2:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(tc.outputs['Position'], n.inputs['Vector'])
        r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68; r.color_ramp.elements[0].color = (*c1, 1); r.color_ramp.elements[1].color = (*c2, 1)
        L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    if bump:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bscale; n.inputs['Detail'].default_value = 8; L.new(tc.outputs['Position'], n.inputs['Vector'])
        u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .3; L.new(n.outputs[0], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal'])
    return m
GLOW = []
def glow(name, c, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.03, .02, .015, 1); b.inputs['Emission Color'].default_value = (*c, 1); GLOW.append((b, strength)); return m
# ---------- palm ----------
def palm(name, trunk, leaf, h=9., seed=0, fr=26):
    R = np.random.RandomState(seed); V = []; F = []; M = []
    lean = R.rand()*.9-.45; n = 14
    for i in range(n+1):
        t = i/n; r = .24*(1-.35*t)*(1+.10*(i % 2)); cx = lean*h*.22*t*t
        for k in range(8): a = k*math.pi/4; V.append((cx+r*math.cos(a), r*math.sin(a), h*t))
    for i in range(n):
        for k in range(8): F.append((i*8+k, i*8+(k+1) % 8, i*8+8+(k+1) % 8, i*8+8+k)); M.append(0)
    top = Vector((lean*h*.22, 0, h))
    for j in range(fr):
        az = j*2.399+R.rand()*.3; up = 1.25-1.75*(j/fr)+R.rand()*.15; Ln = h*.36*(.85+.3*R.rand()); d = Vector((math.cos(az), math.sin(az), 0)); side = Vector((-d.y, d.x, 0)); P = []; p = top.copy(); a = up
        for i in range(15): P.append((p.copy(), a)); p = p+(d*math.cos(a)+Vector((0, 0, 1))*math.sin(a))*(Ln/14); a -= .145
        for i in range(1, 15):
            p, a = P[i]; fwd = (d*math.cos(a)+Vector((0, 0, 1))*math.sin(a)); w = Ln*.30*math.sin(math.pi*min(1, (i+1.5)/17))**.7
            for sgn in (-1, 1):
                for u in (0, .5):
                    q = p-fwd*(Ln/14*u); b = len(V); dr = Vector((0, 0, -1))*w*(.45+.25*R.rand())
                    V += [tuple(q), tuple(q+fwd*Ln*.016), tuple(q+side*sgn*w*.8+fwd*w*.5+dr)]; F.append((b, b+1, b+2)); M.append(1)
    o = mesh(name, V, F, [trunk, leaf]); o.data.polygons.foreach_set('material_index', M); o.location = (0, -9999, 0); return o
# ---------- lights: (sun colour, strength, elevation, azimuth from view axis, sky top, sky horizon, sky strength, glow, exposure) ----------
STATE = {
 'low_am': ((1, .52, .40), 5.2, 11, -98, (.20, .24, .52), (1.0, .56, .52), 1.05, .0, .15),
 'day':    ((1, .93, .80), 4.8, 42, 98, (.22, .44, .95), (.75, .86, 1.0), 1.0, .0, 0),
 'low_pm': ((1, .43, .13), 7.4, 13, 98, (.30, .23, .50), (1.0, .48, .22), 1.10, .12, .15),
 'dusk':   ((1, .36, .30), 1.5, 6, 96, (.13, .12, .40), (.85, .34, .44), .75, .7, .45),
 'night':  ((.30, .52, 1), 4.2, 30, -78, (.010, .030, .150), (.030, .080, .300), 1.05, 1.5, .85)}
def camera(loc, lens=32, horizon=700):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.clip_end = 20000; c.shift_y = (horizon-540)/1920; o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = (math.pi/2, 0, 0); sc.collection.objects.link(o); sc.camera = o
def px(x, y, d, cam=(0, 0, 0), lens=32, horizon=700): # stage pixel at distance d -> world
    k = 36/lens/1920*d; return (cam[0]+(x-960)*k, cam[1]+d, cam[2]-(y-horizon)*k)
def render(name, mist=(60, 2500), haze=.45, paint=0, sunsize=1.2):
    paint = float(OPT.get('paint', 0)) # the painterly filter smeared leaves and walls on a big screen: off
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.max_bounces = 5; cy.filter_width = 1.1; cy.transparent_max_bounces = 4
    pr = bpy.context.preferences.addons['cycles'].preferences; dev = 'CPU'
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            pr.compute_device_type = t; pr.get_devices(); g = [d for d in pr.devices if d.type == t]
            if g:
                for d in pr.devices: d.use = d.type == t
                cy.device = 'GPU'; dev = t; break
        except Exception: pass
    print('DEVICE', dev, flush=True)
    sc.render.resolution_x = 1920; sc.render.resolution_y = 1080; sc.render.resolution_percentage = SCALE; sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.use_persistent_data = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links; bg = N['Background']; g = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); ra = N.new('ShaderNodeValToRGB'); L.new(g.outputs['Generated'], sp.inputs[0]); L.new(sp.outputs[2], ra.inputs[0]); L.new(ra.outputs[0], bg.inputs[0]); ra.color_ramp.elements[1].position = .55
    w.mist_settings.start = mist[0]; w.mist_settings.depth = mist[1]; w.mist_settings.falloff = 'LINEAR'; vl = sc.view_layers[0]; vl.use_pass_mist = True
    sl = bpy.data.lights.new('s', 'SUN'); sl.angle = math.radians(sunsize); so = bpy.data.objects.new('s', sl); sc.collection.objects.link(so)
    t = bpy.data.node_groups.new('comp', 'CompositorNodeTree'); sc.compositing_node_group = t; t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    rl = t.nodes.new('CompositorNodeRLayers'); out = t.nodes.new('NodeGroupOutput'); last = rl.outputs['Image']
    if paint:
        k = t.nodes.new('CompositorNodeKuwahara'); 
        for s in k.inputs:
            if s.name == 'Size': s.default_value = paint*SCALE/100
            if s.name == 'Type': s.default_value = 'Anisotropic'
            if s.name == 'Uniformity': s.default_value = 4
            if s.name == 'Sharpness': s.default_value = .6
        t.links.new(last, k.inputs['Image']); last = k.outputs[0]
    gla = t.nodes.new('CompositorNodeGlare'); print('GLARE', [(i.name, getattr(i, 'default_value', None)) for i in gla.inputs], flush=True) # soft glow around lit windows
    for i in gla.inputs:
        v = {'Type': 'Bloom', 'Threshold': 1.4, 'Strength': .55, 'Size': .45, 'Saturation': 1.}.get(i.name)
        if v is not None: i.default_value = v
    t.links.new(last, gla.inputs['Image']); last = gla.outputs[0]
    m = t.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = -haze; m.inputs[2].default_value = 1; t.links.new(rl.outputs['Mist'], m.inputs[0])
    sa = t.nodes.new('CompositorNodeSetAlpha'); 
    for s in sa.inputs:
        if s.name == 'Type': s.default_value = 'Apply Mask'
    if hasattr(sa, 'mode'): sa.mode = 'APPLY'
    t.links.new(last, sa.inputs['Image']); t.links.new(m.outputs[0], sa.inputs['Alpha']); t.links.new(sa.outputs[0], out.inputs[0])
    for n in LIGHTS:
        c, e, el, az, zt, hz, ws, gl, ex = STATE[n]; sl.color = c; sl.energy = e; d = Vector((math.sin(math.radians(az))*math.cos(math.radians(el)), math.cos(math.radians(az))*math.cos(math.radians(el)), math.sin(math.radians(el)))); so.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        ra.color_ramp.elements[0].color = (*hz, 1); ra.color_ramp.elements[1].color = (*zt, 1); bg.inputs[1].default_value = ws; sc.view_settings.exposure = ex
        for b, s in GLOW: b.inputs['Emission Strength'].default_value = s*gl
        sc.render.filepath = os.path.join(OUT, f'{name}-{n}.png'); bpy.ops.render.render(write_still=True); print('DONE', n, flush=True)
# ---------- signs of life ----------
def people(R, n=8):  # small figures in hooded djellabas
    out = []
    cols = [((.44, .34, .23), (.52, .42, .30)), ((.30, .15, .08), (.38, .20, .11)), ((.50, .09, .05), (.60, .14, .08)), ((.07, .15, .34), (.11, .22, .44)), ((.50, .46, .38), (.58, .53, .45)), ((.12, .24, .15), (.17, .32, .20)), ((.60, .32, .07), (.70, .42, .12)), ((.16, .13, .12), (.24, .19, .17))]
    skin = mat('skin', (.22, .11, .06))
    for j in range(n):
        V = []; F = []; M = []; k = 10; pr = [(.19, .12), (.21, .5), (.19, .95), (.24, 1.32), (.20, 1.42), (.09, 1.50), (.13, 1.60), (.12, 1.72), (.03, 1.86)]
        for r, z in pr:
            for i in range(k): a = i*2*math.pi/k; V.append((r*math.cos(a), r*.8*math.sin(a), z))
        for i in range(len(pr)-1):
            for q in range(k): F.append((i*k+q, i*k+(q+1) % k, i*k+k+(q+1) % k, i*k+k+q)); M.append(0)
        st_ = (R.rand()-.5)*.35
        for sx in (-1, 1): # feet mid-step, arms a little away from the body
            for (x0, y0, z0), (x1, y1, z1), r, mi in (((sx*.09, 0, .3), (sx*.09, sx*st_, 0), .055, 1), ((sx*.22, 0, 1.36), (sx*.31, -sx*st_*.7, .78), .065, 0)):
                i0 = len(V); V += [(x0-r, y0-r, z0), (x0+r, y0-r, z0), (x0, y0+r, z0), (x1-r, y1-r, z1), (x1+r, y1-r, z1), (x1, y1+r, z1)]; F += [(i0, i0+1, i0+4, i0+3), (i0+1, i0+2, i0+5, i0+4), (i0+2, i0, i0+3, i0+5)]; M += [mi]*3
        b = len(V); V += [(-.09, -.15, 1.52), (.09, -.15, 1.52), (.08, -.15, 1.68), (-.08, -.15, 1.68)]; F.append((b, b+1, b+2, b+3)); M.append(1)
        o = mesh('man%d' % j, V, F, [mat('dj%d' % j, *cols[j % 8], 2.), skin], True); o.data.polygons.foreach_set('material_index', M); o.location = (0, -9999, 0); out.append(o)
    return out
def spot(p, cam, lens=33, horizon=700, s=1.):  # where a smoke column starts on the 1920x1080 stage
    k = 1920*lens/36/(p[1]-cam[1]); print('SPOT %d %d %.2f' % (960+(p[0]-cam[0])*k, horizon-(p[2]-cam[2])*k, s), flush=True)
