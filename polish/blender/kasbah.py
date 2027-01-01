import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
R = np.random.RandomState(12)
def hill(x, y): return 50*np.exp(-np.abs((x-42)/82)**2.3-((y-235)/78)**2)+3.5*(fbm(x/30, y/30, 4, 4)-.3)*np.clip((y-95)/60, 0, 1)
def land(x, y):
    bank = np.clip((y-76-5*np.sin(x/17)-4*np.sin(x/41+1))/9, 0, 1); bank = bank*bank*(3-2*bank); near = np.clip((34+4*np.sin(x/9)+.10*x-y)/9, 0, 1)
    return -1.6+bank*4.0+near*3.4+hill(x, y)*bank+bank*.9*fbm(x/7, y/7, 9, 3)
earth = mat('earth', (.34, .135, .060), (.50, .235, .110), .05, .95, .5, .7)
g = np.concatenate([np.linspace(6, 120, 330), np.linspace(121, 420, 420)]); grid('land', land, np.linspace(-330, 330, 900), g, earth)
rock = mat('rock', (.26, .115, .075), (.42, .215, .145), .004, .95, 1., .03)
grid('ridge', lambda x, y: -20+250*fbm(x/620+3, y/620, 15, 6, True)*np.clip((y-700)/700, 0, 1)*(.75+.25*np.sin(x/500)), np.linspace(-1700, 1700, 800), np.linspace(700, 2400, 340), rock)
# river: still water that mirrors the sky
w = bpy.data.materials.new('w'); w.use_nodes = True; N = w.node_tree.nodes; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (.02, .05, .06, 1); b.inputs['Roughness'].default_value = .04; b.inputs['Specular IOR Level'].default_value = .9
n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .5; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.35, 1.6, 1); ge = N.new('ShaderNodeNewGeometry'); L = w.node_tree.links; L.new(ge.outputs['Position'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs[0]); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .07; L.new(n.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
mesh('water', [(-400, 4, 0), (400, 4, 0), (400, 110, 0), (-400, 110, 0)], [(0, 1, 2, 3)], w)
clay = [mat('c%d' % i, a, c, .35, .95, .35, 2.2) for i, (a, c) in enumerate([((.44, .185, .085), (.56, .265, .130)), ((.37, .145, .065), (.50, .22, .105)), ((.50, .235, .120), (.62, .325, .180))])]
dark = mat('dark', (.028, .016, .011)); lamp = glow('lamp', (1, .26, .035), 1.3); wood = mat('wood', (.12, .06, .03))
def block(x, y, z, w_, d, h, m, taper=.05, face=True, tower=False, depth=14):
    t = 1-taper*(h/10); V = []; F = []; MI = []
    def box(x0, x1, y0, y1, z0, z1, mi=0, k=1.):
        b = len(V); cx = (x0+x1)/2; cy = (y0+y1)/2
        for zz, kk in ((z0, 1), (z1, k)): V.extend([(cx+(x0-cx)*kk, cy+(y0-cy)*kk, zz), (cx+(x1-cx)*kk, cy+(y0-cy)*kk, zz), (cx+(x1-cx)*kk, cy+(y1-cy)*kk, zz), (cx+(x0-cx)*kk, cy+(y1-cy)*kk, zz)])
        for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)): F.append(tuple(b+i for i in f)); MI.append(mi)
    a, e = w_/2, d/2; box(-a, a, -e, e, -depth, h, 0, t); at, et = a*t, e*t
    # parapet and stepped corners
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        s = .9 if tower else .7; X = sx*(at-s*.5); Y = sy*(et-s*.5); box(X-s/2, X+s/2, Y-s/2, Y+s/2, h-.1, h+1.3); box(X-s*.28, X+s*.28, Y-s*.28, Y+s*.28, h+1.2, h+1.9)
    nn = int(w_/1.9)
    for i in range(1, nn): X = -at+i*2*at/nn; box(X-.32, X+.32, -et, -et+.5, h-.1, h+.65)
    if face:
        k = lambda zz: e*(1-(1-t)*(max(zz, -depth)+depth)/(h+depth))
        for zz in np.arange(1.8, h-1.6, 2.6):
            for X in np.arange(-at+1.3, at-.9, 2.3):
                if R.rand() < .62: ww = .30+.12*R.rand(); hh = .62+.3*R.rand(); Y = -k(zz)-.03; lit = R.rand() < .42; box(X-ww, X+ww, Y, Y+.3, zz, zz+hh*1.25, 2 if lit else 1)
        if tower: # carved brick bands near the top
            for j in range(3):
                zz = h-1.5-j*.95
                for X in np.arange(-at+.6, at-.4, .85): box(X-.20, X+.20, -k(zz)-.10, -k(zz)+.2, zz, zz+.5, 0 if j % 2 else 1)
    o = mesh('b', V, F, [m, dark, lamp]); o.data.polygons.foreach_set('material_index', MI); o.location = (x, y, z); o.rotation_euler = (0, 0, (R.rand()-.5)*.28); return o
H = lambda x, y: float(land(np.array([float(x)]), np.array([float(y)]))[0])
put = []
def free(x, y, r): return all((x-a)**2*.8+(y-b)**2*.55 > ((r+c)*.43)**2 for a, b, c in put)
for i in range(1500):
    x = 42+R.randn()*52; y = 130+R.rand()*105; z = H(x, y); wd = 6.5+R.rand()*7.5
    if z < 4.5 or not free(x, y, wd): continue
    put.append((x, y, wd)); tw = R.rand() < .34; h = (9+R.rand()*6) if tw else (4.5+R.rand()*5); block(x, y, z, wd*(.62 if tw else 1), 6+R.rand()*4, h, clay[R.randint(3)], .09 if tw else .03, True, tw)
    if R.rand() < .3 and not tw: block(x+wd*.38, y-1.2, z, 3.6, 3.6, h+4.5, clay[R.randint(3)], .09, True, True)
top = H(42, 235); block(42, 238, top, 20, 12, 7.5, clay[1], .04, True, True); block(35, 236, top, 5.5, 5.5, 13, clay[0], .08, True, True); block(50, 236, top, 5.5, 5.5, 11, clay[2], .08, True, True)
# outer wall with towers
for i in range(13):
    x = -42+i*14.2; y = 117+3*math.sin(i*.8)+.0016*(x-42)**2; z = H(x, y); block(x, y, z, 15, 2.2, 4.6, clay[i % 3], .02, False)
    if i % 2 == 0: block(x+7, y-.8, H(x+7, y), 5.6, 5.6, 11+2*(i % 4), clay[(i+1) % 3], .10, True, True)
tr = mat('trunk', (.17, .095, .05), (.28, .17, .09), 2.); lf = mat('leaf', (.035, .085, .022), (.095, .150, .035), .6, .6, 0, 1, .35)
P = [palm('p%d' % i, tr, lf, 9+i*1.3, i) for i in range(5)]
for i in range(190):
    x = R.uniform(-190, 210); y = 86+R.rand()**1.6*34+.0005*x*x; 
    if 14 < x < 62 and R.rand() < .55: continue
    inst(P[R.randint(5)], (x, y, H(x, y)-.2), R.rand()*6.3, .62+.45*R.rand())
for x, y, s in ((-15.5, 25, .78), (-18.5, 28, .95), (-12.6, 29, .6), (19.5, 27, .8), (22.5, 30, 1.)): inst(P[int(abs(x)) % 5], (x, y, H(x, y)-.3), x, s)
bush = [mesh('bush%d' % j, *(lambda V: (V, [(i*3, i*3+1, i*3+2) for i in range(len(V)//3)]))([tuple(np.array(q)+np.array(o)) for _ in range(420) for q in [(lambda a, e, r: (r*math.cos(a)*math.cos(e), r*math.sin(a)*math.cos(e), r*.8*math.sin(e)))(R.rand()*6.3, R.rand()*1.57, .75+.3*R.rand())] for o in (R.randn(3)*.10, R.randn(3)*.10, R.randn(3)*.10)]), lf) for j in range(3)]
for b in bush: b.location = (0, -9999, 0)
for i in range(420): x = R.uniform(-200, 220); y = 82+R.rand()*26+.0005*x*x; inst(bush[i % 3], (x, y, H(x, y)-.1), R.rand()*6, .35+.75*R.rand()**2)
Mn = people(R)
for i in range(14): x = R.uniform(-60, 95); y = 89+R.rand()*12; inst(Mn[i % 8], (x, y, H(x, y)), R.rand()*6, 1.15)
for x, y, s in ((8, 165, .8), (72, 175, .8), (52, 215, .6)): spot((x, y, H(x, y)+10), (0, 0, 8), horizon=690, s=s)
camera((0, 0, 8), 33, 690); render('kasbah', mist=(160, 2600), haze=.55, paint=8)
