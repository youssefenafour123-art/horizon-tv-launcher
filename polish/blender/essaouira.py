import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
R = np.random.RandomState(4); CAM = (0, 0, 15)
white = [mat('w0', (.74, .72, .68), (.86, .84, .80), .25, .9, .3, 2), mat('w1', (.66, .60, .52), (.78, .72, .64), .25, .9, .3, 2), mat('w2', (.80, .79, .77), (.90, .89, .87), .25, .9, .2, 2)]
dark = mat('dark', (.03, .035, .05)); lamp = glow('lamp', (1, .30, .05), 1.5); blue = mat('blue', (.03, .14, .46), (.06, .22, .58), .8, .6); stone = mat('stone', (.42, .28, .165), (.58, .42, .27), .35, .95, .7, 1.8); tile = mat('tile', (.02, .20, .16), (.04, .32, .26), 3., .3); gold = mat('gold', (.80, .45, .12), rough=.25); red = mat('red', (.45, .05, .03))
sea = water('sea', (.010, .085, .125), (.5, 1.2, 1), .9, .55, .16); sea.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .32
N = sea.node_tree.nodes; L = sea.node_tree.links; at = N.new('ShaderNodeAttribute'); at.attribute_name = 'foam'; cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (.008, .075, .125, 1); cr.color_ramp.elements[1].color = (.80, .88, .90, 1); e1 = cr.color_ramp.elements.new(.32); e1.color = (.030, .200, .235, 1); L.new(at.outputs['Fac'], cr.inputs[0]); L.new(cr.outputs[0], N['Principled BSDF'].inputs['Base Color'])
# the town sits on a low rocky point that comes in from the right
S = lambda x, y: SS(-26, 10, x-.10*(y-170)+14*np.sin(y/37)+10*(fbm(x/22, y/22, 7, 3)-.5))*SS(118, 150, y+.10*x)*(1-SS(430, 520, y))
T = lambda x, y: -5+S(x, y)*(8.5+30*SS(178, 420, y))+3.2*fbm(x/7, y/7, 9, 4)*S(x, y)
rock = mat('rock', (.040, .030, .026), (.19, .125, .080), .30, .9, 1., 1.6, .35)
def crag(x, y, h): s = 1.15; q = h/s; f = np.floor(q); t = q-f; return (f+SS(.55, .95, t))*s  # flat ledges, as on that coast
T0 = T; T = lambda x, y: np.where(S(x, y) > .01, T0(x, y)+S(x, y)*SS(190, 165, y)*3.6*(fbm(x/9, y/7, 91, 5, True)-.45), -5)
grid('point', lambda x, y: np.where(T(x, y) < 6, crag(x, y, T(x, y)+.6*fbm(x/2.2, y/2.2, 93, 3)), T(x, y)), np.linspace(-90, 420, 1100), np.linspace(100, 540, 620), rock)
def reef(x, y): f = fbm(x/21, y/15, 77, 6, True); m = np.exp(-((x+30-.05*y)/50)**2)*SS(64, 90, y)*(1-SS(200, 260, y)); return -3.2+11.5*np.clip(f-.42, 0, 1)*m
grid('reef', lambda x, y: crag(x, y, reef(x, y)+1.1*fbm(x/2.4, y/2.4, 95, 4, True)*(reef(x, y) > -1.4)), np.linspace(-170, 90, 900), np.linspace(50, 275, 700), rock)
def swell(x, y):  # waves rolling towards us, sharp at the crest
    w = y+7*(fbm(x/60, y/60, 51, 3)-.5)*2+.16*x; a = .55+.9*fbm(x/48, y/30, 53, 3); c1 = (.5+.5*np.sin(w*2*np.pi/23))**2.6; c2 = (.5+.5*np.sin((w*.9+.35*x)*2*np.pi/9.5+1))**1.8
    return a, c1, c2, 1.35*a*c1+.34*c2+.18*fbm(x/2.6, y/2.1, 55, 3)-.75
ys = np.concatenate([np.linspace(12, 150, 620), np.linspace(150.4, 420, 420), np.geomspace(421, 15000, 200)]); U = np.linspace(-1, 1, 1100); Uu, Yy = np.meshgrid(U, ys); Xx = Uu*(40+Yy*.75); a, c1, c2, Zz = swell(Xx, Yy); calm = 1-SS(300, 900, Yy)*.9
ter = np.maximum(reef(Xx, Yy), T(Xx, Yy)); surf = SS(-3.1, -1.1, ter)*(.45+.75*fbm(Xx/3.2, Yy/2.4, 57, 5)); crest = SS(.74, .99, c1)*SS(.92, 1.25, a)*(.35+1.1*fbm(Xx/2.8, Yy/1.3, 59, 5)); trail = SS(.56, .70, fbm(Xx/9, Yy/3.2, 60, 6))*.55*SS(.15, .8, c1)
foam = np.clip(.30*c1*a+np.maximum(np.maximum(surf, crest), trail)*(1-SS(500, 1500, Yy)*.6), 0, 1)
so_ = grid('sea', lambda p, q_: Zz*calm*(1-.6*SS(-3, -1, ter)), U, ys, sea); co = np.stack([Xx.ravel(), Yy.ravel(), (Zz*calm*(1-.6*SS(-3, -1, ter))).ravel()], 1).astype('f4'); so_.data.vertices.foreach_set('co', co.ravel()); at_ = so_.data.attributes.new('foam', 'FLOAT', 'POINT'); at_.data.foreach_set('value', foam.ravel().astype('f4')); so_.data.update()
cl = [mat('cl%d' % i, c) for i, c in enumerate([(.55, .07, .04), (.80, .78, .72), (.68, .36, .06), (.07, .20, .48), (.10, .26, .17)])]; lf0 = mat('leaf0', (.035, .10, .025), (.08, .17, .04), 2.); fl = mat('flower', (.62, .05, .12)); pt = mat('pot', (.42, .15, .07)); wood = mat('wood', (.16, .09, .045))
SL = dict(trim=5, door=5, wood=10, lamp=4, dark=3, cloth=[11, 12, 13, 14, 15], leaf=16, flower=17, pot=18)
b = Build('town', white+[dark, lamp, blue, stone, tile, gold, red, wood]+cl+[lf0, fl, pt]); D, LA, BL, ST, TI, GO, RE = 3, 4, 5, 6, 7, 8, 9
H = lambda x, y: float(T(np.array([float(x)]), np.array([float(y)]))[0])
def hs(x, y, z, w, d):
    h = 7+R.rand()*7.5; rz = (R.rand()-.5)*.25; adorn(b, R, x, y, max(z, 2), w, d, h, rz, SL, True, False); house(b, R, x, y, max(z, 2), w, d, h, rz, int(R.randint(3)), D, LA, trim=BL if R.rand() < .8 else None, lit=.38)
town(b, R, T, 5000, lambda y: 330, (186, 470), (8, 14), hs, lambda x, y: x < 24+.10*(y-170) or x > 60+y*.62)
# the sea wall, its towers and the harbour bastion
P = [(6, 176), (40, 166), (78, 160), (118, 156), (160, 152)]
for (x0, y0), (x1, y1) in zip(P, P[1:]):
    n = math.hypot(x1-x0, y1-y0); rz = math.atan2(y1-y0, x1-x0); L0 = ((x0+x1)/2, (y0+y1)/2, 0); b.box(L0, rz, -n/2, n/2, 0, 4, -4, 12, ST); b.box(L0, rz, -n/2, n/2, -.3, 0, 9.4, 10, ST)
    for i in range(int(n/2.4)): c = -n/2+1.2+i*2.4; b.box(L0, rz, c-.75, c+.75, -.1, 1.1, 11.9, 13.5, ST)
    for i in range(3): c = -n/2+n*(i+.5)/3; b.box(L0, rz, c-.5, c+.5, -.1, .4, 6, 7.2, D)
def bast(x, y, w, h):
    L0 = (x, y, 0); b.box(L0, 0, -w/2, w/2, -w/2, w/2, -5, h, ST, .96); b.box(L0, 0, -w/2-.2, w/2+.2, -w/2-.2, w/2+.2, h-2.6, h-2, ST)
    n = int(w/2.2)
    for i in range(n+1): c = -w/2+i*w/n; b.box(L0, 0, c-.6, c+.6, -w/2, -w/2+.9, h-.1, h+1.6, ST); b.box(L0, 0, -w/2, -w/2+.9, c-.6, c+.6, h-.1, h+1.6, ST)
    for sx in (-1, 1): # corner turrets
        Q = (x+sx*(w/2-.6), y-w/2+.6, 0); O = [(1.5*math.cos(t), 1.5*math.sin(t)) for t in np.linspace(0, 6.283, 13)[:-1]]; b.prism(Q, 0, O, h-3, h+3.6, ST); b.prism(Q, 0, O, h+3.6, h+5.4, ST, .15); b.box(Q, 0, -.3, .3, -1.6, -1.3, h+1, h+2.2, D)
    b.front(L0, 0, arch(0, h*.35, w*.16, h*.28), -w/2-.1, .3, LA)
bast(2, 178, 17, 19); bast(78, 160, 11, 15); bast(160, 152, 13, 17)
minaret(b, 70, 262, H(70, 262), 7, 31, .1, 2, TI, D, LA, GO, 1); minaret(b, 158, 330, H(158, 330), 6.5, 29, .2, 1, TI, D, LA, GO); b.done()
def boat(x, y, s, rz, c):
    q = Build('boat', [blue, red, white[2], wood]); V = []; n = 9
    for i in range(n):
        t = i/(n-1)*2-1; w = 1.25*(1-abs(t)**2.6)+.04; z = .9+.75*abs(t)**2.2
        V += [(t*4, -w*.45, -.3), (t*4, -w, z), (t*4, w, z), (t*4, w*.45, -.3)]
    for i in range(n-1):
        for j in range(3): q.F.append((i*4+j, i*4+4+j, i*4+5+j, i*4+1+j)); q.I.append([c, 3, c][j])
    q.V = V; 
    for z, y0 in ((1.25, -1.02), (1.25, .96)): q.box((0, 0, 0), 0, -2.9, 2.9, y0, y0+.08, .85, 1.05, 2)
    q.box((0, 0, 0), 0, -1.2, -1.05, -.07, .07, .3, 4.6, 3); q.box((0, 0, 0), 0, .4, 2., -.6, .6, .5, 1.9, 2); o = q.done(); o.location = (x, y, 0); o.scale = (s, s, s); o.rotation_euler = (0, 0, rz)
for i, (x, y, s) in enumerate(((-72, 150, 1.25), (-52, 166, 1.2), (-96, 182, 1.25), (-30, 192, 1.2), (-64, 214, 1.3), (-118, 236, 1.3), (-20, 140, 1.15), (-150, 320, 1.4))): boat(x, y, s, (R.rand()-.5)*1.2, 0 if i % 4 else 1)
tr = mat('trunk', (.16, .10, .05)); lf = mat('leaf', (.035, .085, .03), (.08, .13, .045), .6, .6, 0, 1, .3); C = [palm('p%d' % i, tr, lf, 13+i*2, i+3) for i in range(3)]
for i, (x, y) in enumerate(((112, 232), (98, 250), (120, 240), (205, 260), (230, 300), (48, 215), (54, 222))): inst(C[i % 3], (x, y, H(x, y)), R.rand()*6, 1.25+.3*R.rand())
Mn = people(R)
for p in ROOFS: inst(Mn[R.randint(8)], p, R.rand()*6, 1.3)
for i in range(16): k = R.randint(4); t = R.rand(); (x0, y0), (x1, y1) = P[k], P[k+1]; inst(Mn[i % 8], (x0+(x1-x0)*t, y0+(y1-y0)*t+2, 12), R.rand()*6, 1.3) # strolling on the sea wall
smoke(R, H, CAM, ((96, 290, .8), (140, 260, .7)))
camera(CAM, 33, 700); render('essaouira', mist=(170, 3200), haze=.46, paint=6)
