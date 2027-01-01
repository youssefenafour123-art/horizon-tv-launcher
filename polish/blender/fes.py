import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
R = np.random.RandomState(8); CAM = (0, 0, 24)
T = lambda x, y: 2+92*SS(70, 560, y)*(.82+.20*np.sin(x/170+.9))+5*(fbm(x/60, y/60, 4, 3)-.5)
wl = [mat('w%d' % i, a, c, .22, .95, .3, 2) for i, (a, c) in enumerate([((.60, .38, .19), (.74, .51, .29)), ((.68, .48, .28), (.82, .63, .42)), ((.50, .28, .13), (.63, .39, .20)), ((.78, .64, .46), (.88, .76, .59))])]
dark = mat('dark', (.035, .022, .016)); lamp = glow('lamp', (1, .30, .05), 1.4); tile = mat('tile', (.015, .17, .09), (.03, .28, .16), 3., .3, 0, 1, .5); gold = mat('gold', (.80, .45, .12), rough=.25); roof = mat('roof', (.020, .13, .055), (.055, .22, .10), 1., .4, .3, 3, .4); wood = mat('wood', (.10, .045, .02))
gr = mat('gr', (.40, .27, .15), (.30, .24, .11), .05); grid('ground', T, np.linspace(-420, 420, 300), np.linspace(30, 760, 260), gr)
hl = mat('hill', (.115, .125, .045), (.30, .215, .11), .012, .95, .6, .04); grid('hills', lambda x, y: 20+330*fbm(x/720+5, y/800, 31, 5)*SS(650, 1500, y)+20*fbm(x/90, y/90, 3, 4), np.linspace(-2200, 2200, 800), np.linspace(650, 3200, 300), hl)
cl = [mat('cl%d' % i, c) for i, c in enumerate([(.55, .07, .04), (.78, .74, .66), (.68, .36, .06), (.07, .16, .36), (.10, .26, .17)])]; lf0 = mat('leaf0', (.035, .10, .025), (.08, .17, .04), 2.); fl = mat('flower', (.62, .05, .12)); pt = mat('pot', (.42, .15, .07)); door = mat('door', (.07, .16, .12))
b = Build('town', wl+[dark, lamp, tile, gold, roof, wood]+cl+[lf0, fl, pt, door]); SL = dict(trim=1, door=18, wood=9, lamp=5, dark=4, cloth=[10, 11, 12, 13, 14], leaf=15, flower=16, pot=17); D, LA, TI, GO, RO, WO = 4, 5, 6, 7, 8, 9
H = lambda x, y: float(T(np.array([float(x)]), np.array([float(y)]))[0])
MQ = (9, 262)
def hs(x, y, z, w, d):
    h = 5+R.rand()**1.6*8; rz = (R.rand()-.5)*.35; y < 330 and adorn(b, R, x, y, z, w, d, h, rz, SL, True, y < 170); house(b, R, x, y, z, w, d, h, rz, int(R.choice(4, p=(.36, .30, .22, .12))), D, LA, lit=.36)
town(b, R, T, 9000, lambda y: 40+y*.60, (72, 600), (7, 13), hs, lambda x, y: (abs(x-MQ[0]-20) < 42 and abs(y-MQ[1]-22) < 34) or (abs(x-MQ[0]-14) < 34 and 210 < y < 240 and R.rand() < .5))
# the great mosque: rows of green roofs around a court, white minaret
z = H(*MQ)+3
for i in range(6): L = (MQ[0]+4+i*9.2, MQ[1]+24, z); b.box(L, 0, -4.7, 4.7, -22, 22, -16, 7, 3); b.hip(L, 0, 9.6, 45, 7, 3.6, RO); b.front(L, 0, arch(0, 0, 3.6, 5.2), -22.2, .3, LA if i % 2 else D)
minaret(b, MQ[0]-4, MQ[1]+4, z, 8.4, 40, .18, 3, TI, D, LA, GO, 1)
for x, y, w, h, m in ((118, 330, 6.4, 31, 0), (-118, 360, 6.2, 30, 1), (62, 430, 6.4, 30, 3), (196, 440, 6.5, 32, 1), (-40, 500, 6.2, 28, 0), (-215, 470, 6.4, 30, 3)): minaret(b, x, y, H(x, y), w, h, R.rand()*.5, m, TI, D, LA, GO)
for x, y in ((-62, 190), (90, 232), (150, 300), (-150, 300)): L = (x, y, H(x, y)+2); b.box(L, .2, -8, 8, -8, 8, -14, 8, 3); b.hip(L, .2, 17, 17, 8, 6.5, RO); b.prism((x, y, L[2]+14), 0, [(.35*math.cos(t), .35*math.sin(t)) for t in np.linspace(0, 6.28, 9)[:-1]], 0, 2.4, GO, .2)
b.done()
tr = mat('trunk', (.17, .095, .05)); lf = mat('leaf', (.035, .085, .025), (.085, .135, .040), .6, .6, 0, 1, .3); P = [palm('p%d' % i, tr, lf, 11+i*1.6, i+3) for i in range(3)]; C = [conifer('c%d' % i, tr, lf, R, 12, .10) for i in range(2)]; B = bushes(lf, R)
for i in range(150): y = 90+R.rand()*520; x = R.uniform(-1, 1)*(40+y*.6); inst([*P, *C][R.randint(5)], (x, y, H(x, y)), R.rand()*6, .7+.5*R.rand())
for i in range(1500): y = 620+R.rand()**1.5*900; x = R.uniform(-1, 1)*y*.62; inst(B[i % 3], (x, y, 20+330*float(fbm(np.array([x/720+5]), np.array([y/800]), 31, 5)[0])*float(SS(650, 1500, np.array([y]))[0])+10), R.rand()*6, 3+4*R.rand())
M = people(R)
for p in ROOFS: inst(M[R.randint(8)], p, R.rand()*6, 1.2)
smoke(R, H, CAM, ((-78, 250, .8), (96, 300, .8), (-30, 380, .6), (168, 380, .6)))
camera(CAM, 33, 700); render('fes', mist=(90, 1350), haze=.60, paint=6)
