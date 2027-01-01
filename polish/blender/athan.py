# The athan page: close to the Koutoubia, looking up, people walking to the mosque, open sky for the words.
# Builds on koutoubia.py (same minaret, mountains, hall); only the view, the garden and the forecourt are its own.
import os
s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'koutoubia.py'), encoding='utf8').read()
def sub(a, b):
    global s
    assert s.count(a) == 1, a; s = s.replace(a, b)
sub("CAM = (0, 0, 16)", "CAM = (0, 0, 6)")
sub("D = 285; X0 = (1012-960)*36/33/1920*D", "D = 168; X0 = (1420-960)*36/33/1920*D")
sub("return -200+z/(1+(z/1750)**4)**.25", "return -90+.46*z/(1+(z/1750)**4)**.25")
sub("default_value = 1450; mr.inputs[2].default_value = 1750", "default_value = 900; mr.inputs[2].default_value = 1250")
sub("def ground(x, y): return 1.2*fbm(x/40, y/40, 3, 3)", "def ground(x, y): return .25*fbm(x/40, y/40, 3, 3)")
sub("lamp if i % 2 else dark)\nfor o in", "lamp)\nfor o in")
sub("-q-.2, -q+.1, dark)", "-q-.2, -q+.1, lamp)")
a = s.index('# ---- ramparts'); b = s.index("tr = mat('trunk'"); s = s[:a]+s[b:]
a = s.index("for i in range(420):"); b = s.index("bu = []")
s = s[:a]+'''for i in range(300): # garden behind and beside the mosque, none in front of the minaret
    y = 205+R.rand()**1.4*420; x = (R.rand()*2-1)*(40+y*.6)
    inst(P[R.randint(5)], (x, y, -.5), R.rand()*6.3, .6+.4*R.rand())
for x, y, k in ((-62, 128, .8), (-70, 140, .95), (-52, 150, .72), (78, 128, .95), (86, 122, .8), (71, 142, .8)): inst(P[int(abs(x)) % 5], (x, y, 0), x, k)
'''+s[b:]
a = s.index("for i in range(520):"); b = s.index("# a soft fill")
s = s[:a]+'''for i in range(340): y = 200+R.rand()*380; x = (R.rand()*2-1)*(50+y*.6); inst(bu[i % 3], (x, y, .2), R.rand()*6, 1.5+2.6*R.rand())
for i in range(70): x = -78+R.rand()*160; y = 122+R.rand()*3 if x < X0-62 or x > X0+24 else 138; inst(bu[i % 3], (x, y, .1), R.rand()*6, .7+.7*R.rand())
# paved forecourt: a pale path with darker bands leading to the prayer hall
pv = mat('pave', (.40, .25, .16), (.52, .34, .22), .8, .75, .25, 3.); bd = mat('band', (.24, .12, .08), (.32, .17, .11), .8, .8)
box(-95, 110, 40, 126, -1, .30, pv)
for y in np.arange(43.5, 126, 7.5): box(-95, 110, y, y+.5, -1, .315, bd)
for x in np.arange(-90, 110, 10.): box(x, x+.5, 40, 126, -1, .315, bd)
# lantern posts along the path
lan = glow('lantern', (1, .30, .05), 6.); iron = mat('iron', (.03, .028, .03), rough=.5)
def post(x, y, h=4.2):
    box(x-.07, x+.07, y-.07, y+.07, 0, h, iron); box(x-.34, x+.34, y-.34, y+.34, h, h+.10, iron); box(x-.25, x+.25, y-.25, y+.25, h+.10, h+.85, lan); prism([(x-.40, h+.85), (x+.40, h+.85), (x, h+1.35)], y-.36, y+.36, iron)
    l = bpy.data.lights.new('pl', 'POINT'); l.color = (1, .45, .16); l.energy = 0; l.shadow_soft_size = .4; o = bpy.data.objects.new('pl', l); o.location = (x, y-.7, h+.3); sc.collection.objects.link(o); GLOW.append((S(l), 900))
def pool(x, y, z, e): l = bpy.data.lights.new('pool', 'POINT'); l.color = (1, .42, .14); l.energy = 0; l.shadow_soft_size = 2; o = bpy.data.objects.new('pool', l); o.location = (x, y, z); sc.collection.objects.link(o); GLOW.append((S(l), e))
for i in range(7): pool(X0-9-i*7.6, 150-3.2*(6-i)*.0+i*3.2, 2.5, 2600)
pool(X0-3, 150, 3, 1900); pool(X0+7, 151, 3, 1700)
for x in (-64, -44, -24, -4, 16): post(x, 112)
for x in (-50, -22, 6, 34, 60): post(x, 84)
# worshippers on their way, in twos and threes, facing the hall
Mn = people(R)
for i, (x, y) in enumerate(((-58, 96), (-47, 104), (-38, 90), (-29, 108), (-17, 98), (-9, 88), (-2, 106), (7, 96), (13, 110), (24, 92), (33, 103), (47, 95), (57, 106), (-33, 118), (-12, 119), (4, 119), (70, 98))):
    for k in range(1+(i*7 % 3)): inst(Mn[(i*3+k*5) % 8], (x+k*1.05, y+k*.6, .3), 2.6+R.rand()*1.1, (1.08, 1.0, .74)[k if i % 4 == 0 else k % 2])
'''+s[b:]
a = s.index("for p, s in (((-46"); s = s[:a]+"camera(CAM, 33, 880); STATE['night'] = ((.22, .42, 1), 1.9, 34, -96, (.018, .045, .190), (.045, .105, .340), 1.3, 1., .5); render('athan', mist=(200, 9000), haze=.5, paint=5)\n"
exec(compile(s, 'athan', 'exec'))
