import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
R = np.random.RandomState(15); CAM = (0, 0, 9)
def peaks0(x, y): wx = x+700*(fbm(x/800, y/800, 61, 4)-.5); wy = y+700*(fbm(x/800+5, y/800, 63, 4)-.5); r = .6*fbm(wx/1900+4.2, wy/1900, 65, 8, True)+.4*fbm(wx/900, wy/900+2, 67, 7, True); z = 2050*np.clip(r, 0, 1)**1.15*SS(2300, 4900, y)*(.72+.42*np.exp(-((x-700)/1500)**2)); return -60+z/(1+(z/1500)**4)**.25
def peaks(x, y): # the High Atlas: long broad shoulders, folded red rock, snow only up high
    wx = x+620*(fbm(x/1100, y/1100, 61, 4)-.5); wy = y+620*(fbm(x/1100+5, y/1100, 63, 4)-.5)
    base = fbm(wx/2600+4.2, wy/2600, 65, 4); rid = fbm(wx/1500+1.1, wy/1500+2, 67, 8, True); gul = fbm(wx/330, wy/620, 69, 6, True)
    z = (420+1250*base**1.1)*(.50+.62*rid)+170*(gul-.5); z = z*SS(2300, 4700, y)*(.70+.42*np.exp(-((x-620)/1700)**2)+.16*np.exp(-((x+2200)/900)**2))
    return -60+z/(1+(z/1350)**4)**.25
grid('peaks', peaks, np.linspace(-5200, 5200, 1500), np.linspace(2300, 7600, 560), snowrock(520, 1020, (.235, .125, .085)))
SH = lambda x, y: SS(0, 46, y-330-26*np.sin(x/95+1.2)-20*np.sin(x/41)-.0011*(x-60)**2*np.sign(60-x)*.25)
def shore(x, y): return -3+SH(x, y)*(5+150*fbm(x/420+1.5, y/520, 71, 5)*SS(430, 1500, y)+4*fbm(x/30, y/30, 5, 4))
gm = mat('grass', (.120, .150, .050), (.33, .225, .105), .016, .95, .6, .2); grid('shore', shore, np.linspace(-1500, 1500, 900), np.linspace(270, 2500, 620), gm)
near = lambda x, y: -3+7.5*(1-SS(10, 40, y+.0060*x*abs(x)+3*np.sin(x/6)))+.9*fbm(x/4, y/4, 8, 4); grid('near', near, np.linspace(-60, 60, 400), np.linspace(5, 60, 240), gm)
mesh('lake', [(-2500, 4, 0), (2500, 4, 0), (2500, 900, 0), (-2500, 900, 0)], [(0, 1, 2, 3)], water('lake', (.012, .05, .065), (.10, .55, 1), .35, .05, .02))
mud = [mat('m%d' % i, a, c, .3, .95, .4, 2) for i, (a, c) in enumerate([((.40, .195, .10), (.52, .28, .155)), ((.34, .16, .085), (.46, .235, .13)), ((.55, .36, .22), (.66, .46, .30))])]; dark = mat('dark', (.03, .018, .012)); lamp = glow('lamp', (1, .28, .04), 1.5); tile = mat('tile', (.02, .20, .10), (.04, .30, .16), 3., .3); gold = mat('gold', (.80, .45, .12), rough=.25)
b = Build('village', mud+[dark, lamp, tile, gold]); H = lambda x, y: float(shore(np.array([float(x)]), np.array([float(y)]))[0])
def hs(x, y, z, w, d): house(b, R, x, y, z, w, d, 5+R.rand()*5, (R.rand()-.5)*.5, int(R.randint(3)), 3, 4, lit=.5)
V = (104, 470); town(b, R, lambda x, y: shore(x, y), 2600, lambda y: 300, (385, 590), (8, 14), hs, lambda x, y: ((x-V[0])/92)**2+((y-V[1])/95)**2 > 1 or H(x, y) < 1.2)
minaret(b, 84, 450, H(84, 450), 7.5, 31, .3, 2, 5, 3, 4, 6); b.done()
tr = mat('trunk', (.12, .075, .045)); lf = mat('leaf', (.050, .125, .040), (.130, .200, .070), .6, .6, 0, 1, .3); C = [conifer('c%d' % i, tr, lf, R, 13+i, .20+.03*i, i % 2 == 0) for i in range(4)]; B = bushes(lf, R)
xs = R.uniform(-1, 1, 5200); ys = 345+R.rand(5200)**1.3*900; X = xs*ys*.66; Z = shore(X, ys); F = fbm(X/130, ys/130, 90, 3)
for i in range(5200):
    if Z[i] < .8 or F[i] < .53 or ((X[i]-V[0])/80)**2+((ys[i]-V[1])/95)**2 < 1: continue
    inst(C[i % 4], (X[i], ys[i], Z[i]-.3), R.rand()*6, .75+.75*R.rand())
for i in range(160): x = R.uniform(-45, 45); y = 9+R.rand()*30; z = float(near(np.array([x]), np.array([y]))[0]); z > .2 and inst(B[i % 3], (x, y, z-.1), R.rand()*6, .25+.5*R.rand())
Mn = people(R)
for i in range(34): x = R.uniform(30, 170); y = 372+R.rand()*40; zz = H(x, y); zz > .6 and inst(Mn[i % 8], (x, y, zz), R.rand()*6, 1.5)
for x, y, s in ((78, 470, .8), (128, 480, .8), (150, 455, .6)): spot((x, y, H(x, y)+9), CAM, s=s)
camera(CAM, 33, 700); render('atlas', mist=(300, 9000), haze=.42, paint=7)
