import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
R = np.random.RandomState(21); CAM = (0, 0, 20)
T = lambda x, y: -2+118*SS(50, 470, y)*(.80+.24*np.sin(x/150+.4))+5*(fbm(x/50, y/50, 4, 3)-.5)
def M(x, y):  # two broad limestone peaks (the "horns" the town is named after)
    wx = x+320*(fbm(x/500, y/500, 41, 4)-.5); wy = y+320*(fbm(x/500+5, y/500, 43, 4)-.5); r = .55*fbm(wx/900+1.3, wy/900, 23, 8, True)+.45*fbm(wx/420, wy/420+4, 27, 7, True)
    e = .34+.78*np.exp(-((x-760)/520)**2)+.66*np.exp(-((x+520)/430)**2); z = 560*e*(.45+.85*np.clip(r, 0, 1))*SS(560, 2100, y)
    return 70+z/(1+(z/640)**4)**.25
blue = [mat('b%d' % i, a, c, .25, .9, .25, 2) for i, (a, c) in enumerate([((.055, .20, .58), (.10, .30, .70)), ((.16, .38, .74), (.26, .50, .82)), ((.34, .56, .82), (.48, .68, .88))])]; white = mat('white', (.78, .80, .84), (.90, .91, .93), .25, .9, .25, 2)
dark = mat('dark', (.02, .04, .10)); lamp = glow('lamp', (1, .32, .06), 1.5); roof = mat('roof', (.36, .115, .050), (.52, .20, .09), .8, .8, .5, 3); kas = mat('kas', (.50, .24, .12), (.60, .33, .18), .25, .95, .4, 1.5); tile = mat('tile', (.02, .22, .30), (.05, .38, .46), 3., .3, 0, 1, .5); gold = mat('gold', (.80, .45, .12), rough=.25)
grid('ground', T, np.linspace(-420, 420, 300), np.linspace(20, 700, 260), mat('gr', (.22, .22, .12), (.30, .27, .18), .05))
m = mat('rock', (.075, .115, .040), (.36, .33, .31), .0075, .95, .9, .02); N = m.node_tree.nodes; L = m.node_tree.links; ge = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L.new(ge.outputs['Normal'], s.inputs[0]); q = N.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = .58; q.color_ramp.elements[1].position = .84; q.color_ramp.elements[0].color = (.40, .36, .34, 1); q.color_ramp.elements[1].color = (.085, .125, .045, 1); L.new(s.outputs[2], q.inputs[0]); L.new(q.outputs[0], N['Principled BSDF'].inputs['Base Color'])
grid('mount', M, np.linspace(-2300, 2300, 1300), np.linspace(520, 3000, 620), m)
cl = [mat('cl%d' % i, c) for i, c in enumerate([(.72, .30, .05), (.84, .82, .78), (.58, .07, .07), (.10, .30, .52), (.70, .52, .10)])]; lf0 = mat('leaf0', (.035, .10, .025), (.08, .17, .04), 2.); fl = mat('flower', (.62, .05, .12)); pt = mat('pot', (.42, .15, .07)); door = mat('door', (.02, .09, .34))
wood = mat('wood', (.13, .07, .035)); stepm = mat('step', (.52, .68, .86), (.70, .80, .90), .6)
b = Build('town', blue+[white, dark, lamp, roof, kas, tile, gold, wood]+cl+[lf0, fl, pt, door, stepm]); SL = dict(trim=2, door=19, wood=10, lamp=5, dark=4, cloth=[11, 12, 13, 14, 15], leaf=16, flower=17, pot=18); W, D, LA, RO, KA, TI, GO = 3, 4, 5, 6, 7, 8, 9
H = lambda x, y: float(T(np.array([float(x)]), np.array([float(y)]))[0]); K = (38, 236)
lane = lambda y: -.16*y+5*np.sin(y/23)  # the stepped street that climbs through town
def hs(x, y, z, w, d):
    u = R.rand(); h = 4.2+R.rand()**1.4*8.5; rz = (R.rand()-.5)*.5; fr = R.rand() < .44; wall = W if u < .48 else int(R.choice(3, p=(.25, .4, .35))); y < 300 and adorn(b, R, x, y, z, w, d, h, rz, SL, not fr, y < 190); house(b, R, x, y, z, w, d, h, rz, wall, D, LA, trim=(1 if wall == W else W) if R.rand() < .6 else None, base=int(R.randint(3)) if wall == W and R.rand() < .75 else None, roof=RO if fr else None, lit=.36)
town(b, R, T, 9000, lambda y: 40+y*.58, (52, 500), (5.5, 12.5), hs, lambda x, y: (abs(x-K[0]) < 27 and abs(y-K[1]-6) < 20) or (y < 215 and abs(x-lane(y)) < 7.6))
for i, y in enumerate(np.arange(50, 214, 1.15)):
    L = (float(lane(y)), float(y), H(lane(y), y)); b.box(L, 0, -2.7, 2.7, -.6, .6, -3, .45, 20 if i % 4 else 1)
    for s in (-1, 1):
        b.box(L, 0, s*2.95-.25, s*2.95+.25, -.6, .6, -3, 1.0, 1 if i % 9 < 5 else 3)
        if R.rand() < .30: pot(b, R, L, 0, s*2.95, 0, 1.0, SL)
# the old kasbah and the mosque's minaret
z = H(*K)
for x0, y0, w, h in ((-20, -8, 9, 17), (20, -8, 9, 15), (-20, 18, 9, 16), (20, 18, 9, 20)):
    L = (K[0]+x0, K[1]+y0, z); b.box(L, .1, -w/2, w/2, -w/2, w/2, -14, h, KA, .97)
    for i in range(4): c = -w/2+.9+i*(w-1.8)/3; b.box(L, .1, c-.6, c+.6, -w/2, -w/2+.6, h-.1, h+1.5, KA); b.box(L, .1, -w/2, -w/2+.6, c-.6, c+.6, h-.1, h+1.5, KA)
    b.front(L, .1, arch(0, h*.55, 1.6, 2.8), -w/2-.1, .3, LA)
for i in range(13): L = (K[0]-16+i*2.7, K[1]-9, z); b.box(L, 0, -1.4, 1.4, -1, 1, -14, 8, KA); b.box(L, 0, -.6, .6, -1, -.4, 7.9, 9.2, KA)
minaret(b, K[0]-34, K[1]+14, H(K[0]-34, K[1]+14), 7, 30, .2, W, TI, D, LA, GO, 1); minaret(b, 150, 360, H(150, 360), 6, 25, .4, KA, TI, D, LA, GO); minaret(b, -130, 330, H(-130, 330), 6, 24, .1, W, TI, D, LA, GO, 0); b.done()
tr = mat('trunk', (.14, .09, .05)); lf = mat('leaf', (.030, .085, .025), (.080, .145, .040), .6, .6, 0, 1, .3); C = [conifer('c%d' % i, tr, lf, R, 12+i, .09+i*.05) for i in range(3)]; B = bushes(lf, R)
for i in range(190): y = 70+R.rand()*480; x = R.uniform(-1, 1)*(40+y*.58); inst([*C, *B][R.randint(6)], (x, y, H(x, y)), R.rand()*6, 1. if R.rand() < .6 else 1.4)
xs = R.uniform(-1, 1, 3800); ys = 530+R.rand(3800)**1.4*900; X = xs*ys*.62; Z = M(X, ys)
for i in range(3800): inst(C[i % 3] if i % 3 else B[i % 2], (X[i], ys[i], Z[i]-1), R.rand()*6, 1.2+1.1*R.rand() if i % 3 else 4+4*R.rand())
Mn = people(R)
for p in ROOFS: inst(Mn[R.randint(8)], p, R.rand()*6, 1.2)
for i in range(22): y = 58+R.rand()*150; x = lane(y)+(R.rand()-.5)*3.6; inst(Mn[i % 8], (x, y, H(lane(y), y)+.4), R.rand()*6, 1.25)
smoke(R, H, CAM, ((-95, 240, .8), (88, 210, .8), (105, 330, .6)))
camera(CAM, 33, 700); render('chefchaouen', mist=(90, 2000), haze=.56, paint=6)
