# Building blocks shared by the town scenes: houses, minarets, trees, water
from common import *
class Build:
    def __init__(s, name, mats): s.name = name; s.m = mats; s.V = []; s.F = []; s.I = []
    def prism(s, loc, rz, pts, z0, z1, mi, k=1.):  # footprint pts (x,y) pulled from z0 to z1, top scaled by k
        c, n = math.cos(rz), math.sin(rz); b = len(s.V); q = len(pts)
        for z, kk in ((z0, 1.), (z1, k)):
            for x, y in pts: s.V.append((loc[0]+(x*c-y*n)*kk, loc[1]+(x*n+y*c)*kk, loc[2]+z))
        for i in range(q): s.F.append((b+i, b+(i+1) % q, b+q+(i+1) % q, b+q+i)); s.I.append(mi)
        s.F.append(tuple(range(b+q, b+2*q))); s.I.append(mi)
    def box(s, loc, rz, x0, x1, y0, y1, z0, z1, mi, k=1.): s.prism(loc, rz, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, mi, k)
    def front(s, loc, rz, pts, y, d, mi):  # outline in x,z standing on the front face
        c, n = math.cos(rz), math.sin(rz); b = len(s.V); q = len(pts)
        for yy in (y, y+d):
            for x, z in pts: s.V.append((loc[0]+x*c-yy*n, loc[1]+x*n+yy*c, loc[2]+z))
        s.F.append(tuple(range(b, b+q))); s.I.append(mi)
        for i in range(q): s.F.append((b+i, b+q+i, b+q+(i+1) % q, b+(i+1) % q)); s.I.append(mi)
    def hip(s, loc, rz, w, d, z, h, mi):  # pitched roof
        c, n = math.cos(rz), math.sin(rz); b = len(s.V); r = max(0, w-d)/2 if w > d else 0; rr = max(0, d-w)/2
        for x, y, zz in ((-w/2, -d/2, z), (w/2, -d/2, z), (w/2, d/2, z), (-w/2, d/2, z), (-r, -rr, z+h), (r, rr, z+h)): s.V.append((loc[0]+x*c-y*n, loc[1]+x*n+y*c, loc[2]+zz))
        for f in (((0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)) if w > d else ((0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5))): s.F.append(tuple(b+i for i in f)); s.I.append(mi)
    def done(s):
        o = mesh(s.name, s.V, s.F, s.m); o.data.polygons.foreach_set('material_index', s.I); return o
def arch(cx, z0, w, h, n=12, horse=.3):
    r = w/2*1.06; zc = z0+h-r; return [(cx+w/2*.9, z0)]+[(cx+r*math.cos(a), zc+r*math.sin(a)) for a in np.linspace(-horse, math.pi+horse, n)]+[(cx-w/2*.9, z0)]
# a flat-roofed house: wall/base/dark/lamp/wood/roof are material slots
def house(b, R, x, y, z, w, d, h, rz, wall, dark, lamp, trim=None, base=None, roof=None, lit=.4, blue=None):
    L = (x, y, z); a, e = w/2, d/2; b.box(L, rz, -a, a, -e, e, -14, h, wall)
    if base is not None: b.box(L, rz, -a-.05, a+.05, -e-.05, e+.05, -14, h*(.35+.3*R.rand()), base)
    if roof is not None: b.hip(L, rz, w+.9, d+.9, h, .30*min(w, d), roof)
    else:
        t = .3
        for q in ((-a, a, -e, -e+t), (-a, a, e-t, e), (-a, -a+t, -e, e), (a-t, a, -e, e)): b.box(L, rz, *q, h-.05, h+.75, wall)
        if R.rand() < .35: p = (R.rand()-.5)*w*.4; b.box(L, rz, p-1.3, p+1.3, 0, 2.6, h, h+2.3, wall)
    nx = max(1, int(w/2.6))
    for zz in np.arange(1.2, h-1.5, 2.9):
        for i in range(nx):
            if R.rand() < .28: continue
            cx = (i+.5)/nx*w-a; ww = .38+.14*R.rand(); hh = 1.+.5*R.rand(); m = lamp if R.rand() < lit else dark
            if trim is not None: b.box(L, rz, cx-ww-.16, cx+ww+.16, -e-.10, -e+.1, zz-.16, zz+hh+.16, trim)
            if R.rand() < .3: b.front(L, rz, arch(cx, zz, ww*2, hh+.3, 8), -e-.16, .2, m)
            else: b.box(L, rz, cx-ww, cx+ww, -e-.16, -e+.1, zz, zz+hh, m)
    for s in (-1, 1):
        if R.rand() < .7: zz = h*.5; b.box(L, rz, s*a-.1, s*a+.1, -.5, .4, zz, zz+1.1, lamp if R.rand() < lit else dark)
def minaret(b, x, y, z, w, h, rz, wall, tile, dark, lamp, gold, band=None):
    L = (x, y, z); a = w/2; b.box(L, rz, -a, a, -a, a, -14, h, wall)
    for k in range(4):
        q = rz+k*math.pi/2
        for zz, n in ((h*.30, 1), (h*.52, 1), (h*.72, 2)):
            b.box(L, q, -a*.86, a*.86, -a-.12, -a+.1, zz-.9, zz-.5, wall)
            for i in range(n):
                cx = (i-(n-1)/2)*a*.95; ww = w*(.30 if n == 1 else .24); b.front(L, q, arch(cx, zz, ww*1.4, h*.115+.5), -a-.14, .2, band if band is not None else wall); b.front(L, q, arch(cx, zz, ww, h*.105), -a-.22, .2, lamp if i == 0 and n == 2 else dark)
        b.box(L, q, -a*.84, a*.84, -a-.13, -a+.1, h*.865, h*.865+h*.085, tile)
        for i in range(7):
            cx = -a*.72+i*a*.24
            for j in range(2): zz = h*.865+h*.021+j*h*.042; r = h*.019; b.front(L, q, [(cx, zz-r), (cx+r, zz), (cx, zz+r), (cx-r, zz)], -a-.20, .1, wall)
        for i in range(5): cx = -a+a*.2+i*a*.4; s = a*.13; b.box(L, q, cx-s, cx+s, -a, -a+.35, h-.05, h+w*.14, wall); b.box(L, q, cx-s*.5, cx+s*.5, -a, -a+.35, h, h+w*.22, wall)
    q = a*.5; H = h*.20; b.box(L, rz, -q, q, -q, q, h, h+H, wall)
    for k in range(4): b.front(L, rz+k*math.pi/2, arch(0, h+H*.15, q*.9, H*.6), -q-.06, .1, lamp); b.box(L, rz+k*math.pi/2, -q, q, -q-.08, -q+.1, h+H*.84, h+H*.96, tile)
    O = [(q*.95*math.cos(t), q*.95*math.sin(t)) for t in np.linspace(0, 2*math.pi, 17)[:-1]]; zz = h+H
    for s, hh in ((1, .5), (.93, .35), (.74, .28), (.45, .16)): b.prism(L, rz, [(u*s, v*s) for u, v in O], zz, zz+hh*q, wall, .8); zz += hh*q
    for r in (.30, .22, .15): b.prism(L, 0, [(u*r, v*r) for u, v in O], zz, zz+q*r, gold, 1.25); zz += q*r; b.prism(L, 0, [(u*r*1.25, v*r*1.25) for u, v in O], zz, zz+q*r, gold, .5); zz += q*r
def bushes(lf, R, n=3):
    B = []
    for j in range(n):
        V = []
        for _ in range(420): a = R.rand()*6.3; e = R.rand()*1.57; r = .75+.3*R.rand(); c = np.array((r*math.cos(a)*math.cos(e), r*math.sin(a)*math.cos(e), r*.8*math.sin(e))); V += [tuple(c+R.randn(3)*.1) for _ in range(3)]
        o = mesh('bush', V, [(i*3, i*3+1, i*3+2) for i in range(420)], lf); o.location = (0, -9999, 0); B.append(o)
    return B
def conifer(name, trunk, leaf, R, h=10, spread=.24, flat=False):  # cedar when flat
    V = []; F = []; M = []
    for k in range(6): a = k*math.pi/3; V += [(.16*math.cos(a), .16*math.sin(a), 0), (.05*math.cos(a), .05*math.sin(a), h*.95)]
    for k in range(6): i = k*2; j = (k+1) % 6*2; F.append((i, j, j+1, i+1)); M.append(0)
    for _ in range(1500):
        t = R.rand()**.8; t = np.floor(t*9+R.rand()*.35)/9 if flat else t; z = h*(.12+.86*min(t, 1)); r = h*spread*(1-t)**.75*(.25+.75*R.rand()**.5)+.05; a = R.rand()*6.3; c = np.array((r*math.cos(a), r*math.sin(a), z-r*(.05 if flat else .35))); b = len(V)
        V += [tuple(c+R.randn(3)*np.array((.26, .26, .10))*h/11) for _ in range(3)]; F.append((b, b+1, b+2)); M.append(1)
    o = mesh(name, V, F, [trunk, leaf]); o.data.polygons.foreach_set('material_index', M); o.location = (0, -9999, 0); return o
def water(name, col, sc_=(.35, 1.6, 1), scale=.5, bump=.07, rough=.04):
    w = bpy.data.materials.new(name); w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .8
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 5; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = sc_; ge = N.new('ShaderNodeNewGeometry'); L.new(ge.outputs['Position'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs[0]); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; L.new(n.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal']); return w
def snowrock(lo, hi, rock=(.16, .13, .15)):  # snow above a height, on the gentler slopes
    m = bpy.data.materials.new('snow'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .85
    ge = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); sn = N.new('ShaderNodeSeparateXYZ'); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .0035; nz.inputs['Detail'].default_value = 9; L.new(ge.outputs['Position'], sp.inputs[0]); L.new(ge.outputs['Normal'], sn.inputs[0]); L.new(ge.outputs['Position'], nz.inputs[0]); s = (hi-lo)
    a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; L.new(nz.outputs[0], a.inputs[0]); a.inputs[1].default_value = s*2.5; L.new(sp.outputs[2], a.inputs[2]); c = N.new('ShaderNodeMath'); c.operation = 'MULTIPLY_ADD'; L.new(sn.outputs[2], c.inputs[0]); c.inputs[1].default_value = s*2.5; L.new(a.outputs[0], c.inputs[2])
    r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = lo+s*2.9; r.inputs[2].default_value = hi+s*2.9; L.new(c.outputs[0], r.inputs[0]); x = N.new('ShaderNodeValToRGB'); x.color_ramp.elements[0].color = (*rock, 1); x.color_ramp.elements[1].color = (.88, .90, .96, 1); L.new(r.outputs[0], x.inputs[0]); L.new(x.outputs[0], b.inputs['Base Color']); return m
def town(b, R, T, n, xr, yr, size, fn, skip=lambda x, y: False):
    put = []; cell = {}
    for _ in range(n):
        y = yr[0]+(yr[1]-yr[0])*R.rand()**.85; x = R.uniform(-1, 1)*xr(y); w = size[0]+R.rand()*(size[1]-size[0]); d = size[0]*.8+R.rand()*(size[1]-size[0])*.7
        k = (int(x//14), int(y//14))
        if skip(x, y) or any(abs(x-p[0]) < (w+p[2])*.47 and abs(y-p[1]) < (d+p[3])*.5 for i in (-1, 0, 1) for j in (-1, 0, 1) for p in cell.get((k[0]+i, k[1]+j), ())): continue
        cell.setdefault(k, []).append((x, y, w, d)); fn(x, y, float(T(np.array([x]), np.array([y]))[0]), w, d)
SS = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
# life on and around a house: door, awning, laundry, rugs, rooftop plants. sl = material slots
ROOFS = []
def adorn(b, R, x, y, z, w, d, h, rz, sl, flat=True, door=True):
    L = (x, y, z); a, e = w/2, d/2; c, n = math.cos(rz), math.sin(rz); pick = lambda k: k[R.randint(len(k))]
    b.box(L, rz, -a-.10, a+.10, -e-.14, -e+.1, h-.35, h-.12, sl['trim'])
    if door:
        dx = (R.rand()-.5)*w*.45; b.front(L, rz, arch(dx, -.2, 2.0, 3.1, 10), -e-.20, .3, sl['trim']); b.front(L, rz, arch(dx, -.2, 1.45, 2.6, 10), -e-.28, .3, sl['door'])
        for s in (-1, 1):
            if R.rand() < .7: pot(b, R, L, rz, dx+s*1.5, -e-.6, 0, sl)
    if R.rand() < .34: # wooden lattice balcony
        cx = (R.rand()-.5)*w*.5; zz = h*.48; b.box(L, rz, cx-1.15, cx+1.15, -e-.85, -e+.1, zz, zz+1.9, sl['wood']); b.box(L, rz, cx-.85, cx+.85, -e-.92, -e-.8, zz+.75, zz+1.6, sl['lamp'] if R.rand() < .5 else sl['dark']); b.box(L, rz, cx-1.35, cx+1.35, -e-1.05, -e+.1, zz+1.9, zz+2.05, sl['wood'])
        for i in range(5): q = cx-.85+i*.425; b.box(L, rz, q-.05, q+.05, -e-.97, -e-.9, zz+.7, zz+1.65, sl['wood'])
    if not flat: return
    u = R.rand()
    if u < .38: # laundry between two poles
        x0, x1 = -a*.75, a*.75; yy = (R.rand()-.6)*d*.4
        for q in (x0, x1): b.box(L, rz, q-.05, q+.05, yy-.05, yy+.05, h, h+2.5, sl['wood'])
        b.box(L, rz, x0, x1, yy-.015, yy+.015, h+2.36, h+2.40, sl['dark']); q = x0+.3
        while q < x1-.9: ww = .55+.75*R.rand(); hh = .8+.75*R.rand(); b.box(L, rz, q, q+ww, yy-.03, yy+.03, h+2.38-hh, h+2.38, pick(sl['cloth'])); q += ww+.12+.2*R.rand()
    elif u < .58: # shaded corner
        sx = 1 if R.rand() < .5 else -1; x0 = -a+.5 if sx < 0 else a-3.6
        for q in (x0, x0+3.1):
            for v in (-e+.6, -e+3.0): b.box(L, rz, q-.07, q+.07, v-.07, v+.07, h, h+2.4, sl['wood'])
        for i in range(8): q = x0-.15+i*.47; b.box(L, rz, q, q+.24, -e+.3, -e+3.3, h+2.4, h+2.52, pick(sl['cloth'][:2]+[sl['wood']]*2))
    if R.rand() < .42: # a rug airing over the parapet
        cx = (R.rand()-.5)*w*.6; k = pick(sl['cloth']); b.box(L, rz, cx-.65, cx+.65, -e-.10, -e+.02, h-.85, h+.80, k); k2 = pick(sl['cloth'])
        for v in (-.55, .05, .55): b.box(L, rz, cx-.65, cx+.65, -e-.13, -e, h+v-.05, h+v+.07, k2)
    for _ in range(R.randint(4)): pot(b, R, L, rz, (R.rand()-.5)*w*.8, -e+.7+R.rand()*1.2, h, sl)
    if R.rand() < .34: q = (R.rand()-.5)*w*.6; v = (R.rand()-.3)*d*.4; ROOFS.append((x+q*c-v*n, y+q*n+v*c, z+h))
def pot(b, R, L, rz, px_, py, z, sl):
    c, n = math.cos(rz), math.sin(rz); P = (L[0]+px_*c-py*n, L[1]+px_*n+py*c, L[2]+z); O = [(.26*math.cos(t), .26*math.sin(t)) for t in np.linspace(0, 6.283, 8)[:-1]]
    b.prism(P, 0, [(u*.75, v*.75) for u, v in O], 0, .5, sl['pot'], 1.3); hh = .5+.9*R.rand()
    for _ in range(26):
        q = R.randn(3)*np.array((.26, .26, .22))*(.7+hh*.5)+np.array((0, 0, .55+hh*.55)); i = len(b.V)
        for _ in range(3): r = R.randn(3)*.16; b.V.append((P[0]+q[0]+r[0], P[1]+q[1]+r[1], P[2]+max(.35, q[2]+r[2])))
        b.F.append((i, i+1, i+2)); b.I.append(sl['flower'] if R.rand() < .22 else sl['leaf'])
def smoke(R, H, cam, pts):
    for x, y, s in pts: spot((x, y, H(x, y)+9), cam, s=s)
