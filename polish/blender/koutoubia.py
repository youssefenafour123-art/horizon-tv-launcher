import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
R = np.random.RandomState(5); CAM = (0, 0, 16)
stone = mat('stone', (.43, .190, .115), (.60, .310, .200), .30, .93, .45, 1.6); ram = mat('ram', (.50, .190, .095), (.66, .300, .160), .16, .95, .6, 1.1); dark = mat('dark', (.045, .024, .018)); tile = mat('tile', (.02, .22, .24), (.05, .38, .36), 3., .25, 0, 1, .5); gold = mat('gold', (.80, .45, .12), rough=.25); gold.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 1
lamp = glow('lamp', (1, .26, .035), 1.); wash = glow('wash', (1, .55, .24), .0)
snow = bpy.data.materials.new('snow'); snow.use_nodes = True; N = snow.node_tree.nodes; L = snow.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .8
ge = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(ge.outputs['Position'], sp.inputs[0]); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .0035; nz.inputs['Detail'].default_value = 9; L.new(ge.outputs['Position'], nz.inputs[0])
sn = N.new('ShaderNodeSeparateXYZ'); L.new(ge.outputs['Normal'], sn.inputs[0]); m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY_ADD'; L.new(nz.outputs[0], m1.inputs[0]); m1.inputs[1].default_value = 900; L.new(sp.outputs[2], m1.inputs[2]); m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY_ADD'; L.new(sn.outputs[2], m2.inputs[0]); m2.inputs[1].default_value = 900; L.new(m1.outputs[0], m2.inputs[2])
mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 1450; mr.inputs[2].default_value = 1750; L.new(m2.outputs[0], mr.inputs[0]); mx = N.new('ShaderNodeValToRGB'); mx.color_ramp.elements[0].color = (.16, .13, .15, 1); mx.color_ramp.elements[1].color = (.88, .90, .96, 1); L.new(mr.outputs[0], mx.inputs[0]); L.new(mx.outputs[0], b.inputs['Base Color'])
def atlas(x, y): r = fbm(x/2600+1.3, y/2600, 23, 8, True); wx = x+900*(fbm(x/900, y/900, 41, 4)-.5); wy = y+900*(fbm(x/900+5, y/900, 43, 4)-.5); r = .62*fbm(wx/2300+1.3, wy/2300, 23, 8, True)+.38*fbm(wx/1100, wy/1100+4, 27, 7, True); z = 2500*np.clip(r, 0, 1)**1.1*np.clip((y-5200)/2400, 0, 1)*(.86+.22*np.sin(x/2100+.9)); return -200+z/(1+(z/1750)**4)**.25
grid('atlas', atlas, np.linspace(-7800, 7800, 1500), np.linspace(5200, 10500, 520), snow)
def ground(x, y): return 1.2*fbm(x/40, y/40, 3, 3)
gr = mat('ground', (.20, .125, .06), (.16, .17, .06), .03); grid('ground', ground, np.linspace(-900, 900, 200), np.linspace(20, 5200, 300), gr)
def prism(pts, y0, y1, m, name='p'): # outline in x,z pulled along y
    n = len(pts); V = [(x, y0, z) for x, z in pts]+[(x, y1, z) for x, z in pts]; return mesh(name, V, [tuple(range(n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)], m)
def box(x0, x1, y0, y1, z0, z1, m): return prism([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y0, y1, m)
def arch(cx, z0, w, h, n=18, horse=.25): # horseshoe outline
    r = w/2*1.08; zc = z0+h-r; a0 = -horse; return [(cx+w/2*.92, z0)]+[(cx+r*math.cos(a), zc+r*math.sin(a)) for a in np.linspace(a0, math.pi-a0, n)]+[(cx-w/2*.92, z0)]
def dup(objs, M):
    for o in objs: n = bpy.data.objects.new(o.name, o.data); n.matrix_world = M @ o.matrix_world; sc.collection.objects.link(n)
from mathutils import Matrix
# ---- the Koutoubia (built at the origin, then placed)
D = 285; X0 = (1012-960)*36/33/1920*D; W = 12.8/2; Hh = 61
before = set(sc.objects)
box(-W, W, -W, W, -2, Hh, stone)
F0 = set(sc.objects)
def frame(cx, z, w, h, lit=False):
    prism(arch(cx, z, w*1.34, h*1.12), -W-.28, -W+.2, stone); prism(arch(cx, z, w*1.12, h*1.04), -W-.42, -W+.2, stone); prism(arch(cx, z+.05, w, h), -W-.45, -W, lamp if lit else dark)
for z, k in ((9, 1), (21, 2), (33, 2), (45, 3)):
    box(-W*.84, W*.84, -W-.16, -W+.1, z-1.2, z-.8, stone); box(-W*.84, W*.84, -W-.16, -W+.1, z+8.6, z+9, stone)
    for i in range(k): cx = (i-(k-1)/2)*W*1.5/k; frame(cx, z, 2.9 if k < 3 else 2.2, 6.4, k == 1 or (i == 0 and z == 33))
for j in range(9): # woven net of lozenges above the top windows
    for i in range(7):
        cx = (i-3)*1.55+(j % 2)*.775; z = 54.6+j*.34
        if abs(cx) < W*.86: prism([(cx, z-.30), (cx+.62, z), (cx, z+.30), (cx-.62, z)], -W-.20, -W, stone)
box(-W-.05, W+.05, -W-.22, -W+.1, 58.2, 60.2, tile)
for i in range(16): cx = -W+.4+i*(2*W-.8)/15; prism([(cx, 58.4), (cx+.34, 59.2), (cx, 60), (cx-.34, 59.2)], -W-.28, -W, stone)
face = [o for o in sc.objects if o not in F0]
for a in (1, 2, 3): dup(face, Matrix.Rotation(a*math.pi/2, 4, 'Z'))
box(-W-.4, W+.4, -W-.4, W+.4, Hh, Hh+.7, stone)
for i in range(6):
    c = -W+.9+i*(2*W-1.8)/5
    for s in (-1, 1): box(c-.55, c+.55, s*W-.3, s*W+.3, Hh+.6, Hh+1.9, stone); box(c-.28, c+.28, s*W-.3, s*W+.3, Hh+1.8, Hh+2.6, stone); box(s*W-.3, s*W+.3, c-.55, c+.55, Hh+.6, Hh+1.9, stone); box(s*W-.3, s*W+.3, c-.28, c+.28, Hh+1.8, Hh+2.6, stone)
q = 3.3; box(-q, q, -q, q, Hh, Hh+11, stone); box(-q-.1, q+.1, -q-.1, q+.1, Hh+9.3, Hh+10.2, tile)
for cx in (-1.45, 1.45): prism(arch(cx, Hh+3, 1.7, 4.8), -q-.2, -q+.1, dark)
def dome(z, r, n=14, m=stone):
    V = []; F = []; s = 40
    for i in range(n+1):
        t = i/n*math.pi/2
        for k in range(s): a = k*2*math.pi/s; rr = r*math.cos(t)*(1+.05*abs(math.sin(a*6))); V.append((rr*math.cos(a), rr*math.sin(a), z+r*1.15*math.sin(t)))
    for i in range(n):
        for k in range(s): F.append((i*s+k, i*s+(k+1) % s, (i+1)*s+(k+1) % s, (i+1)*s+k))
    mesh('dome', V, F, m, True)
dome(Hh+11, 2.9)
for z, r in ((Hh+15.4, 1.05), (Hh+17.1, .78), (Hh+18.4, .52)): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(0, 0, z)); bpy.context.object.data.materials.append(gold); bpy.ops.object.shade_smooth()
box(-.10, .10, -.10, .10, Hh+13, Hh+20.5, gold)
# prayer hall with its rows of pitched green roofs
roof = mat('roof', (.045, .17, .075), (.09, .25, .11), 1., .4, 0, 1, .4)
box(-W-58, -W+1, 2, 50, -2, 8.5, stone); box(W-1, W+22, 2, 50, -2, 8.5, stone)
for i in range(7): cx = -W-4.2-i*8.2; prism([(cx-3.9, 8.4), (cx+3.9, 8.4), (cx, 12)], 1.2, 50, roof); prism(arch(cx, 0, 3.6, 6.2), 1.7, 2.2, lamp if i % 2 else dark)
for o in sc.objects:
    if o not in before: o.matrix_world = Matrix.Translation((X0, D, 0)) @ Matrix.Rotation(-.42, 4, 'Z') @ o.matrix_world
# floodlight on the minaret after dark
for dx in (-16, 15):
    l = bpy.data.lights.new('flood', 'SPOT'); l.color = (1, .42, .14); l.energy = 0; l.spot_size = 1.1; l.shadow_soft_size = 1.5; o = bpy.data.objects.new('flood', l); o.location = (X0+dx, D-30, 1.5); o.rotation_euler = (Vector((X0, D, 42))-o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    class S: # follows the same switch as the windows
        def __init__(s, l): s.l = l; s.inputs = {'Emission Strength': s}
        @property
        def default_value(s): return 0
        @default_value.setter
        def default_value(s, v): s.l.energy = v
    GLOW.append((S(l), 42000))
# ---- ramparts
Y = 92; 
def wall(x0, x1, y): 
    box(x0, x1, y, y+2.2, -3, 7.2, ram)
    for x in np.arange(x0+.5, x1-.5, 1.7): box(x, x+.95, y, y+.7, 7.1, 8.2, ram); prism([(x, 8.15), (x+.95, 8.15), (x+.475, 8.75)], y, y+.7, ram)
    for z in (2.6, 5.0):
        for x in np.arange(x0+1, x1, 2.6): box(x, x+.20, y-.02, y+.1, z, z+.2, dark)
def tow(x, y, w=6, h=10):
    box(x-w/2, x+w/2, y-2.2, y+3.4, -3, h, ram)
    for i in range(4): a = x-w/2+i*(w-.9)/3; box(a, a+.9, y-2.2, y-1.5, h-.05, h+1.1, ram); prism([(a, h+1.05), (a+.9, h+1.05), (a+.45, h+1.65)], y-2.2, y-1.5, ram)
gx = -24.; wall(-90, gx-6, Y); wall(gx+6, 100, Y)
for x in (-72, -49, 2, 22, 42, 62): tow(x, Y)
# Bab: the great gate
box(gx-8, gx+8, Y-1.6, Y+4, -3, 12.4, ram)
for w, z, d, m in ((8.6, 9.6, .5, stone), (7.3, 8.8, .8, ram), (6.0, 8.0, 1.0, stone), (4.6, 7.2, 1.25, lamp)): prism(arch(gx, -1.5, w, z+1.5, 26, .35), Y-1.6-d*.5, Y+1, m)
box(gx-7.2, gx+7.2, Y-1.85, Y-1.5, 10.3, 11.2, tile)
for i in range(9): a = gx-7.8+i*1.8; box(a, a+1.1, Y-1.6, Y-.9, 12.3, 13.4, ram); prism([(a, 13.35), (a+1.1, 13.35), (a+.55, 14)], Y-1.6, Y-.9, ram)
tr = mat('trunk', (.17, .095, .05), (.28, .17, .09), 2.); lf = mat('leaf', (.055, .125, .032), (.145, .215, .055), .6, .6, 0, 1, .35)
P = [palm('p%d' % i, tr, lf, 11+i*1.6, i+20) for i in range(5)]
for i in range(420):
    y = 110+R.rand()**1.5*520; x = (R.rand()*2-1)*(60+y*.62)
    if abs(x-X0*y/D) < 12+y*.02 and y < D: continue
    inst(P[R.randint(5)], (x, y, -.5), R.rand()*6.3, .65+.5*R.rand())
for x, y, s in ((-31, 62, .95), (-36, 70, .75), (37, 64, .9)): inst(P[int(abs(x)) % 5], (x, y, 0), x, s)
bu = []
for j in range(3):
    V = []
    for _ in range(460): a = R.rand()*6.3; e = R.rand()*1.57; r = .75+.3*R.rand(); c = np.array((r*math.cos(a)*math.cos(e), r*math.sin(a)*math.cos(e), r*.8*math.sin(e))); V += [tuple(c+R.randn(3)*.1) for _ in range(3)]
    o = mesh('bush', V, [(i*3, i*3+1, i*3+2) for i in range(460)], lf); o.location = (0, -9999, 0); bu.append(o)
for i in range(520): y = 98+R.rand()*420; x = (R.rand()*2-1)*(60+y*.62); inst(bu[i % 3], (x, y, .2), R.rand()*6, 1.5+3.2*R.rand())
# lanterns along the wall, people by the gate and the walk
lan = glow('lantern', (1, .34, .06), 9.)
for x in np.arange(-84, 96, 9.): 
    if abs(x-gx) > 9: box(x-.16, x+.16, Y-.5, Y-.2, 3.4, 4.0, lan)
Mn = people(R)
for i in range(9): x = (gx-3, gx+2, gx+9, gx-13, 1, 17, 34, 49, -52)[i]+R.rand()*2; y = 80+R.rand()*9; [inst(Mn[(i*3+k) % 8], (x+k*1.0, y+k*.5, .6), R.rand()*6, 1.12) for k in range(1+(i % 3 != 1))]
# a soft fill so the walls facing us are not flat shadow; it follows the time of day
fl = bpy.data.lights.new('fill', 'SUN'); fl.angle = .6; fo = bpy.data.objects.new('fill', fl); fo.rotation_euler = Vector((.55, -1, .55)).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(fo); FILL = {'low_am': ((1, .60, .46), .55), 'day': ((1, .92, .80), .45), 'low_pm': ((1, .50, .22), .8), 'dusk': ((1, .42, .40), .3), 'night': ((.30, .48, 1), .35)}
sc.render.use_persistent_data = False
def hook(s, *_): n = os.path.basename(s.render.filepath)[:-4].split('-')[-1]; fl.color, fl.energy = FILL[n]
bpy.app.handlers.render_pre.append(hook)
for p, s in (((-46, 150, 9), .8), ((92, 190, 9), .7)): spot(p, CAM, s=s)
camera(CAM, 33, 700); render('koutoubia', mist=(260, 9500), haze=.42, paint=7)
