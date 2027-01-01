import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
CAM = (0, 0, 17)
def crest(y): u=(y-55)/285; return -34+150*np.clip(u,0,3)**1.15*np.sign(np.maximum(u,0))-46*np.sin(np.clip(u,0,1.4)*2*np.pi)*(.35+.65*np.clip(u,0,1))      # the big dune's winding crest
def dunes(x, y):
    wx = x+38*(fbm(x/170, y/170, 3, 3)-.5)*2; wy = y+30*(fbm(x/140+9, y/140, 5, 3)-.5)*2
    def ridge(u, lam, sk): # slow windward rise, sharp crest, steep lee side
        t = (u/lam) % 1; return np.where(t < sk, (t/sk)**1.45, ((1-t)/(1-sk))**1.05)
    amp = .35+.9*fbm(x/260, y/260, 11, 2)
    h = 15*ridge(wx*.80+wy*.60, 190, .70)*amp+5.5*ridge(wx*.95-wy*.22+40, 74, .66)*amp*np.clip((y-170)/220, 0, 1)+1.2*fbm(x/26, y/26, 21, 3)
    far = np.clip((y-450)/900, 0, 1); h = h*(1+2.6*far)
    # hero dune: an S-shaped crest climbing to a peak
    yc = np.clip((y-70)/300, 0, 1); zc = 3+70*np.sin(np.clip((y-35)/620, 0, 1)*np.pi)**1.35; d = x-crest(y)+5*(fbm(x/60, y/60, 31, 2)-.5)
    big = zc-np.where(d < 0, -d*.50, d*.50)-.0004*d*d
    return smax(h*(1-.5*np.exp(-((y-130)/110)**2)), big, 1.2)-9*np.exp(-((y-0)/55)**2)-9*np.exp(-(y/17)**2)
g = np.concatenate([np.linspace(4, 120, 440), np.linspace(121, 620, 900), np.linspace(623, 2600, 420)])
sand = bpy.data.materials.new('sand'); sand.use_nodes = True; N = sand.node_tree.nodes; L = sand.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .82; b.inputs['Specular IOR Level'].default_value = .18
geo = N.new('ShaderNodeNewGeometry'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .012; n.inputs['Detail'].default_value = 5; L.new(geo.outputs['Position'], n.inputs[0]); r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = (.50, .150, .032, 1); r.color_ramp.elements[1].color = (.72, .270, .070, 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
mp = N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, .5); L.new(geo.outputs['Position'], mp.inputs[0]); wv = N.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = .55; wv.inputs['Distortion'].default_value = 5; wv.inputs['Detail'].default_value = 2; wv.inputs['Detail Scale'].default_value = .5; L.new(mp.outputs[0], wv.inputs[0]); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .16; bu.inputs['Distance'].default_value = .2; L.new(wv.outputs[1], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
# the sheet widens with distance
def sheet(u, y): return u*(60+y*.95)
U = np.linspace(-1, 1, 1100); Uu, Y = np.meshgrid(U, g); X = sheet(Uu, Y); Z = dunes(X, Y)
o = grid('dunes', lambda a, b_: Z, U, g, sand); co = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1).astype('f4'); o.data.vertices.foreach_set('co', co.ravel()); o.data.update()
# camels
cm = mat('camel', (.21, .110, .055)); cl = mat('cloth', (.34, .055, .035)); wh = mat('white', (.75, .68, .58))
def camel(name, rider):
    bm = bmesh.new()
    from mathutils import Matrix
    def ball(p, s, mi=0):
        q = bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1, matrix=Matrix.Translation(p) @ Matrix.Diagonal((*s, 1)))
        for v in q['verts']:
            for f in v.link_faces: f.material_index = mi; f.smooth = True
    def limb(a, b_, r1, r2, mi=0):
        a = Vector(a); b_ = Vector(b_); d = b_-a; q = bmesh.ops.create_cone(bm, segments=9, radius1=r1, radius2=r2, depth=d.length, matrix=Matrix.Translation((a+b_)/2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        for v in q['verts']:
            for f in v.link_faces: f.material_index = mi; f.smooth = True
    ball((0, 0, 1.5), (.85, .34, .40)); ball((-.05, 0, 1.92), (.36, .24, .36)); ball((.75, 0, 1.45), (.3, .24, .32))
    limb((.9, 0, 1.45), (1.25, 0, 1.35), .17, .13); limb((1.22, 0, 1.33), (1.50, 0, 2.05), .13, .09); ball((1.50, 0, 2.05), (.10, .1, .1)); limb((1.46, 0, 2.10), (1.85, 0, 1.98), .12, .07)
    for x, s, k in ((.62, .15, .16), (.50, -.15, -.18), (-.58, .15, -.14), (-.66, -.15, .20)): limb((x, s, 1.4), (x+k*.5, s, .75), .15, .075); limb((x+k*.5, s, .75), (x+k, s, 0), .075, .055)
    limb((-.85, 0, 1.55), (-1.0, 0, .95), .04, .03)
    if rider: limb((-.05, 0, 1.95), (-.05, 0, 2.75), .30, .17, 1); ball((-.05, 0, 2.92), (.15, .15, .17), 2); ball((-.05, 0, 1.95), (.45, .40, .18), 1)
    else: ball((0, .32, 1.55), (.38, .18, .30), 2); ball((0, -.32, 1.55), (.38, .18, .30), 1)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); [me.materials.append(m) for m in (cm, cl, wh)]; o = bpy.data.objects.new(name, me); o.location = (0, -9999, 0); sc.collection.objects.link(o); return o
ca, cb = camel('a', True), camel('b', False)
import random; random.seed(4)
for i in range(7):
    y = 178+i*11; x = float(crest(y)); z = float(dunes(np.array([x-.6]), np.array([y]))[0]); dx = float(crest(y+2)-crest(y-2)); inst(ca if i % 3 != 1 else cb, (x-.6, y, z-.05), math.atan2(4, dx)+math.pi, 1.9)
Mn = people(random and np.random.RandomState(2)) # the guide walks ahead, two follow
for i, y in enumerate((169, 250.5, 254)): x = float(crest(y)); inst(Mn[(4, 0, 2)[i]], (x-.6, y, float(dunes(np.array([x-.6]), np.array([y]))[0])-.05), 0, 1.75)
STATE['night'] = ((.34, .48, .95), *STATE['night'][1:])
for k, f, x in (('low_am', .8, 0), ('day', .62, -.12), ('low_pm', .47, 0), ('dusk', .8, 0), ('night', .8, 0)): s = list(STATE[k]); s[1] *= f; s[6] *= .8; s[8] += x; STATE[k] = tuple(s)
n = list(STATE['night']); n[0:4] = [(.18, .33, 1), 2.9, 20, 80]; STATE['night'] = tuple(n)  # the moon on the near side of the great dune
camera(CAM, 30); render('sahara', mist=(120, 2200), haze=.5)
