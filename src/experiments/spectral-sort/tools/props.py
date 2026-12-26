# The lantern, the door and the furniture of the rooms.
import sys, os, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] if HERE not in sys.path else []
import kit; importlib.reload(kit); from kit import *; STONE_ = STONE
WORK = os.environ.get('ART_WORK') or os.path.join(HERE, '..', '..', '..', '..', '.spectral-art-work')
OUT = os.path.join(WORK, 'out'); os.makedirs(OUT, exist_ok=True)

WOOD = (4, (.23, .085, .035), WALNUT); WOOD2 = (4, (.36, .16, .06), WALNUT); PALE = (1, (.62, .55, .44), PLASTER); STONE = (1, (.30, .32, .36), STONE_); STONE2 = (1, (.19, .20, .25), STONE_)
BRASS = TRIM; IRON = (2, (.17, .18, .23), METAL); WAX = (1, (.88, .78, .58), PLASTER); RED = (1, (.40, .035, .05), VELVET); GREEN = (1, (.05, .20, .085), LEATHER); TEAL = (1, (.03, .20, .22), LEATHER)
SOOT = (1, (.02, .018, .03), LEATHER); LEAF = (1, (.10, .30, .08), VELVET); ORANGE = (4, (.85, .27, .03), PLASTER); BARK_ = (1, (.13, .085, .07), BARK); PAPER = (1, (.80, .72, .55), PLASTER); BLUEG = (3, (.25, .55, 1), PLASTER)
X = lambda a: Matrix.Rotation(a, 4, 'X')
Y = lambda a: Matrix.Rotation(a, 4, 'Y')
Z = lambda a: Matrix.Rotation(a, 4, 'Z')

PLANT, PENDULUM, FIRE_ = 4, 5, 6     # bones of furniture, see posed() in shaders/scene.wgsl
def lantern(b):     # the shooter; it points to Blender -Y. A ghost sits in the bowl.
    b.lathe([(.80, 0), (.83, .015), (.835, .05), (.78, .075), (.74, .105), (.62, .118), (.50, .135), (.42, .165), (.395, .21), (.42, .265), (.52, .295), (.645, .33), (.705, .39), (.712, .43), (.69, .455), (.655, .455), (.625, .42), (.55, .365), (.40, .335), (0, .33)], 40, BRASS)
    b.torus((0, 0, .052), .838, .018, BRASS, 48, 6, shape=lambda a: (1 + .010*math.cos(a*48), 0)); b.torus((0, 0, .452), .672, .020, BRASS, 44, 6); b.torus((0, 0, .21), .405, .030, IRON, 30, 6)
    for i in range(12): a = TAU*i/12; b.ball((math.cos(a)*.755, math.sin(a)*.755, .098), .042, GLOW if i % 3 == 0 else IRON, 9, 5)
    for i in range(20): a = TAU*(i + .5)/20; b.ball((math.cos(a)*.60, math.sin(a)*.60, .312), 1, BRASS, 7, 4, (.036, .075, .020), Z(a) @ Y(-.35))    # embossed petals under the rim
    for s in (-1, 1):   # two curled arms frame the aim
        b.tube([(s*.52, .28, .38), (s*.74, -.02, .44), (s*.71, -.42, .47), (s*.47, -.76, .47), (s*.25, -.98, .48), (s*.13, -1.16, .50)], [.055, .085, .082, .066, .046, 0], BRASS, 13, (0, 0, 1), 4)
        for t in ((.722, -.20), (.655, -.50), (.50, -.72)): b.torus((s*t[0], t[1], .465), .082 - .02*(t[1] < -.6), .016, IRON, 16, 6, Z(s*(-.1 - .75*(t[1] < -.4) - .1*(t[1] < -.6))) @ X(math.pi/2))
        b.tube([Vector((s*.66, .36, .46)) + Vector((0, math.cos(u)*(.15 - u*.012), math.sin(u)*(.15 - u*.012))) for u in [k*.62 for k in range(14)]], [.040 - k*.0018 for k in range(14)], BRASS, 9, (1, 0, 0), 2)
        b.ball((s*.50, -.70, .545), .056, GLOW, 12, 7); b.torus((s*.50, -.70, .520), .056, .014, IRON, 14, 5)
    b.tube([(0, .60, .34), (0, .86, .55), (0, .92, .92), (0, .80, 1.24), (0, .60, 1.34), (0, .50, 1.27)], [.075, .066, .056, .050, .042, .030], BRASS, 12, (1, 0, 0), 5)
    b.tube([Vector((0, .84, .62)) + Vector((0, .14*math.cos(u)*(1 - u/9), .14*math.sin(u)*(1 - u/9))) for u in [k*.6 for k in range(12)]], [.028 - k*.0015 for k in range(12)], BRASS, 8, (1, 0, 0), 2)
    for k in range(3): b.torus((0, .50, 1.245 - k*.032), .022, .007, IRON, 9, 5, Z(k*math.pi/2) @ X(math.pi/2))
    M = Matrix.Translation((0, .50, .86)); b.lathe([(.09, 0), (.125, .015), (.125, .04), (.10, .055), (0, .055)], 12, BRASS, mat=M); b.lathe([(.12, .235), (.132, .25), (.10, .285), (.045, .315), (.018, .335), (0, .34)], 12, BRASS, mat=M)
    for i in range(6): a = TAU*i/6; b.tube([(math.cos(a)*.108, .50 + math.sin(a)*.108, .91), (math.cos(a)*.118, .50 + math.sin(a)*.118, 1.00), (math.cos(a)*.108, .50 + math.sin(a)*.108, 1.10)], [.0095]*3, IRON, 6, curve=2)
    b.ball((0, .50, 1.005), 1, GLOW, 12, 8, (.075, .075, .088))

def leaf(b):        # one door leaf, the same on both sides; the hinge is at the origin and it reaches to +X
    b.box((.40, 0, .66), (.78, .070, 1.30), WOOD, .014)
    for d in (-1, 1):
        for i in range(4): b.box((.115 + i*.19, d*.038, .66), (.172, .022, 1.24), WOOD2, .010)
        for z in (.26, 1.06):
            b.box((.36, d*.056, z), (.66, .020, .085), IRON, .010); b.ball((.70, d*.058, z), 1, IRON, 9, 5, (.050, .016, .070))
            for i in range(4): b.ball((.10 + i*.17, d*.068, z), .018, BRASS, 7, 4)
        b.torus((.62, d*.085, .62), .062, .015, BRASS, 16, 7, X(math.pi/2 - d*.15)); b.ball((.62, d*.070, .69), .028, BRASS, 8, 5)
def door(b):        # the way out; ghosts walk in from the front
    arch = lambda r, h, n=13: [(math.cos(math.pi*i/(n-1))*r, h + math.sin(math.pi*i/(n-1))*r) for i in range(n)]
    for s in (-1, 1):
        b.box((s*.98, 0, .12), (.54, .64, .24), STONE, .035); b.box((s*.98, 0, .27), (.44, .54, .08), STONE2, .03)
        for k in range(4): b.box((s*.98 + .006*(-1)**k, 0, .455 + k*.302), (.37 + .012*(k % 2), .47, .288), STONE2 if k % 2 else STONE, .032)
        b.box((s*.98, 0, 1.62), (.52, .62, .12), STONE, .035); b.box((s*.98, 0, 1.535), (.44, .54, .06), STONE2, .02)
        b.lathe([(.10, 0), (.16, .04), (.12, .09), (.10, .12), (.20, .22), (.215, .28), (.15, .37), (.178, .39), (.172, .405), (.145, .395), (.125, .345), (0, .34)], 20, IRON, mat=Matrix.Translation((s*.98, 0, 1.68)), curve=2)
        for i in range(15): a = i*2.4; q = .118*(i/15)**.5; b.ball((s*.98 + math.cos(a)*q, math.sin(a)*q, 2.035 + .012*(i % 3)), 1, (3, (1, .34, .06), PLASTER) if i % 3 else SOOT, 7, 5, (.034, .028, .024), Z(a))
        for u, v, k in ((0, .01, 1.75), (.055, .03, 1.15), (-.06, -.01, 1.25)): flame(b, s*.98 + u, v, 2.035, k)
        for f in (-1, 1): b.ball((s*.98, f*.255, 1.06), 1, BRASS, 12, 7, (.085, .05, .11)); b.torus((s*.98, f*.32, 1.00), .060, .013, BRASS, 16, 6, X(math.pi/2 + f*.3))
    pts = arch(.86, 1.30)
    for p, q in zip(pts, pts[1:]):
        c = ((p[0]+q[0])/2, 0, (p[1]+q[1])/2); b.box(c, (.40, .50, .30), STONE, .035, Y(-math.atan2(c[2]-1.30, c[0])))
    b.box((0, 0, 2.24), (.36, .68, .42), STONE, .05)
    for f in (-1, 1):    # the same face and rings on both sides, because some paths show the back
        b.ball((0, f*.35, 2.27), 1, SKIN, 10, 7, (.13, .10, .15))
        for s in (-1, 1): b.ball((s*.05, f*.44, 2.29), .034, DARK, 6, 4)
    # The light fills the opening on both sides.
    ring = [(-.80, .02), (.80, .02)] + arch(.80, 1.28, 17); part = (12, (.25, .55, 1), PLASTER)
    for side in (-1, 1):
        for p, q in zip(ring, ring[1:] + ring[:1]):
            tri = [(0, 1.0), p, q] if side < 0 else [(0, 1.0), q, p]; b.quad([b.vert((x, .04*side, z)) for x, z in tri], part, [(-side*x + 1.6, z) for x, z in tri])

CREAM = (1, (.80, .74, .62), PLASTER); GREEN2 = (1, (.035, .11, .03), BARK); MOSS = (1, (.06, .13, .03), BARK); BLACK = (4, (.03, .026, .035), WALNUT); GOLDLEAF = (2, (.95, .62, .20), METAL); SOIL = (1, (.06, .035, .02), BARK); INK = (1, (.10, .06, .04), LEATHER)
T3 = lambda x, y, z: Matrix.Translation((x, y, z))
P2 = lambda a, r: (math.cos(a)*r, math.sin(a)*r)

def studs(b, pts, r, part=None, flat=.6, axis=None):
    for p in pts: b.ball(p, 1, part or BRASS, 7, 4, (r, r*flat, r) if axis is None else axis)
def frame(b, c, w, h, y, t, part, bevel=.01):    # four rails around a panel on the front
    x, z = c
    for s in (-1, 1): b.box((x + s*(w - t)/2, y, z), (t, .035, h), part, bevel); b.box((x, y, z + s*(h - t)/2), (w - t*1.9, .035, t), part, bevel)
def scroll(b, c, r, turns, w, part, plane='xz', flip=1, seg=7, start=0.0):    # a carved spiral that ends in a small ball
    n = round(turns*18); pts = []
    for k in range(n + 1):
        a = start + turns*TAU*k/n; q = r*(1 - .86*k/n); u, v = math.cos(a)*q*flip, math.sin(a)*q; pts.append((c[0] + u, c[1], c[2] + v) if plane == 'xz' else (c[0], c[1] + u, c[2] + v))
    b.tube(pts, [w*(1 - .45*k/n) for k in range(n + 1)], part, seg, (0, 1, 0) if plane == 'xz' else (1, 0, 0)); b.ball(pts[-1], w*1.15, part, 10, 7); b.ball(pts[0], w, part, 10, 7)
def petals(b, c, k, part, core, r):    # a rose or a round flower
    b.ball(c, .030*k, core, 8, 5)
    for ring, n, R, l in ((0, 4, .024, .5), (1, 6, .046, .15), (2, 7, .066, -.25)):
        for i in range(n):
            a = TAU*(i + ring*.5)/n + r.uniform(-.1, .1); b.ball(Vector(c) + Vector((math.cos(a)*R*k, math.sin(a)*R*k, (.022 - .018*ring)*k)), 1, part, 6, 3, (.014*k, .032*k, .034*k), Z(a) @ Y(.25 + .45*ring))

def post(b):    # a block of a bridge, 1 high: a plinth, two panels on each side and a brass line
    b.box((0, 0, .5), (1.06, .52, 1.0), WOOD, .008, n=1); b.box((0, 0, .06), (1.18, .52, .12), WOOD, .02); b.box((0, 0, .95), (1.16, .52, .10), WOOD, .02)
    for s in (-1, 1):
        for y in (-.255, 0, .255): b.box((s*.55, y, .5), (.06, .045 if y else .05, .80), WOOD, .012)
        for y in (-.128, .128): b.box((s*.535, y, .5), (.035, .15, .58), WOOD, .016)
        b.box((s*.585, 0, .875), (.016, .52, .024), BRASS, .004, n=1); b.box((s*.592, 0, .135), (.016, .52, .02), BRASS, .004, n=1)
def candelabra(b):
    b.lathe([(.27, 0), (.285, .02), (.27, .05), (.19, .075), (.13, .10), (.075, .15), (.05, .20), (.085, .27), (.095, .33), (.05, .40), (.036, .52), (.034, .64), (.070, .70), (.080, .75), (.045, .81), (.036, .92), (.05, 1.02), (.09, 1.07), (.045, 1.12), (.04, 1.15), (.11, 1.185), (.115, 1.205), (.05, 1.20)], 26, BRASS, lambda a, t: (1 + .035*math.cos(a*6)*(t < .18), 0), curve=2)
    for i in range(3): a = TAU*i/3 + .3; b.ball((*P2(a, .25), .025), 1, BRASS, 9, 5, (.055, .035, .035), Z(a))
    b.torus((0, 0, .40), .055, .012, BRASS, 14, 5); b.torus((0, 0, .86), .045, .012, BRASS, 14, 5); stick(b, 0, 0, 1.19, .27)
    for i in range(4):
        a = TAU*i/4 + .4; c, s = P2(a, 1); at = lambda r, z: (c*r, s*r, z)
        b.tube([at(.03, .74), at(.12, .62), at(.25, .60), at(.355, .70), at(.385, .84), at(.38, .95)], [.034, .030, .027, .026, .026, .034], BRASS, 9, (0, 0, 1), 4)
        b.tube([at(.10 + .07*math.cos(u)*(1 - u/11), .80 + .07*math.sin(u)*(1 - u/11)) for u in [k*.6 for k in range(12)]], [.017 - k*.0008 for k in range(12)], BRASS, 6, (-s, c, 0))
        b.lathe([(.022, -.05), (.05, -.02), (.10, .02), (.118, .045), (.10, .045), (.05, .03), (0, .03)], 14, BRASS, mat=T3(c*.38, s*.38, .93), curve=2); stick(b, c*.38, s*.38, .955, .22, .050)
        for k in range(5):    # glass drops under each pan
            t = TAU*k/5 + a; x, y = c*.38 + math.cos(t)*.098, s*.38 + math.sin(t)*.098; b.lathe([(0, -.075), (.016, -.048), (.006, -.012), (0, 0)], 6, (4, (.55, .72, .95), PLASTER), mat=T3(x, y, .955))
def stick(b, x, y, z, h, r=.06):    # a used candle: a melted rim, drops on the side and a wick
    g = random.Random(int(x*97 + y*41 + h*1000)); m = T3(x, y, z); p = g.uniform(0, TAU)
    b.lathe([(r*1.30, 0), (r*1.32, .012), (r*1.08, .035), (r*1.0, h*.35), (r*.97, h*.75), (r*1.05, h - .02), (r*1.0, h), (r*.72, h - .004), (r*.45, h - .028), (0, h - .034)], 12, WAX, lambda a, t: (1 + .05*math.cos(a*3 + p), .018*math.sin(a*2 + p)*(t > .55)), m, 2)
    for i in range(4):
        a = p + TAU*i/4 + g.uniform(-.4, .4); l = min(h*.8, g.uniform(.05, .17)); w = r*g.uniform(.16, .24); c, s = math.cos(a), math.sin(a); at = lambda k, q: (x + c*r*k, y + s*r*k, z + q)
        b.tube([at(.80, h - .004), at(1.03, h - .018), at(1.06, h - .02 - l*.6), at(1.09, h - .03 - l), at(1.05, h - .05 - l)], [w*.6, w, w*.8, w*1.35, 0], WAX, 7, (0, 0, 1), 2)
    b.tube([(x, y, z + h - .03), (x + .004, y, z + h + .03)], [.007, .005], SOOT, 5); flame(b, x, y, z + h, min(r/.06, .75 + .25*r/.06))
def flame(b, x, y, z, k=1.0):
    b.rig = (FIRE_, lambda p: smooth(z, z + .27*k, p.z)); b.lathe([(0, .004*k), (.026*k, .022*k), (.045*k, .06*k), (.047*k, .10*k), (.032*k, .16*k), (.012*k, .225*k), (0, .27*k)], 10, GLOW, mat=T3(x, y, z), curve=2); b.rig = (BODY, 1.0)
def candles(b):
    b.lathe([(0, .012), (.40, .010), (.45, .018), (.475, .042), (.465, .052), (.43, .034), (0, .028)], 32, BRASS, curve=2)
    b.lathe([(.36, .025), (.30, .045), (.18, .05), (0, .05)], 22, WAX, lambda a, t: (1 + .13*math.cos(a*5 + 1) + .07*math.cos(a*3), 0), curve=2)
    for x, y, h, r in ((0, 0, .52, .12), (.25, .06, .32, .10), (-.10, .25, .22, .11), (-.22, -.12, .36, .085), (.10, -.23, .16, .10)): stick(b, x, y, .03, h, r)
def book(b, z, w, d, h, cover, r, gold=True):
    c = .016; m = T3(0, 0, z) @ r; at = lambda x, y, q: m @ Vector((x, y, q)); rot = r
    for q in (c/2, h - c/2): b.box(at(.01, 0, q), (w, d, c), cover, .007, rot)
    b.box(at(.008, 0, h/2), (w - .05, d - .05, h - 2*c + .002), PAPER, .006, rot, 1)
    for k in range(3): b.box(at(.010, 0, c + (h - 2*c)*(k + .8)/3.6), (w - .044, d - .044, .004), INK if k == 1 else CREAM, .001, rot, 1)    # lines of the pages
    b.tube([at(-w/2 + .02, -d/2, h/2), at(-w/2 + .02, d/2, h/2)], [h*.53]*2, cover, 12, (0, 0, 1))
    for y in (-d/2, d/2): b.ball(at(-w/2 + .02, y, h/2), 1, cover, 12, 4, (h*.53, .006, h*.53), rot)
    if gold:
        for y in (-.32, -.12, .12, .32): b.torus(at(-w/2 + .02, y*d, h/2), h*.53, .007, BRASS, 14, 5, rot @ X(math.pi/2))
        for sx in (1,):
            for sy in (-1, 1): b.box(at(w/2 - .025, sy*(d/2 - .035), h/2), (.075, .080, h + .010), BRASS, .008, rot)
def books(b):
    z = 0
    for i, (w, d, h, m) in enumerate(((.82, .60, .15, RED), (.74, .55, .12, TEAL), (.68, .51, .16, (1, (.20, .10, .045), LEATHER)), (.58, .43, .11, GREEN))): book(b, z, w, d, h, m, Z((-.12, .22, -.30, .14)[i]), i != 1); z += h
    b.tube([(.10, -.25, .30), (.16, -.36, .28), (.17, -.375, .16), (.19, -.37, .10)], [.012, .012, .012, .016], RED, 6, (1, 0, 0), 3)
    b.lathe([(0, .006), (.12, .004), (.145, .012), (.14, .02), (.11, .012), (0, .012)], 16, BRASS, mat=T3(.04, .02, z - .003), curve=2); stick(b, .04, .02, z + .004, .15, .070)
def chair(b):
    leather = (1, (.40, .030, .045), LEATHER)
    for sx in (-1, 1):
        for sy in (-1, 1): b.tube([(sx*.44, sy*.40, 0), (sx*.45, sy*.41, .035), (sx*.40, sy*.36, .10), (sx*.43, sy*.385, .19), (sx*.42, sy*.37, .27)], [.045, .055, .034, .058, .066], WOOD, 10, (0, 1, 0), 3)
        b.box((sx*.50, -.02, .52), (.17, .84, .42), leather, .06, None, 3)
        b.tube([(sx*.505, -.45, .755), (sx*.505, -.40, .765), (sx*.505, -.1, .775), (sx*.505, .38, .80)], [.088, .100, .100, .092], leather, 14, (0, 0, 1), 3)
        b.ball((sx*.505, -.455, .755), 1, leather, 14, 6, (.088, .022, .088)); scroll(b, (sx*.505, -.478, .755), .066, 1.7, .012, WOOD2, 'xz', sx)
        b.tube([(sx*.505, -.462, .32), (sx*.505, -.47, .50), (sx*.505, -.47, .66)], [.030, .024, .020], WOOD2, 8, (1, 0, 0), 2); studs(b, [(sx*.583, -.36 + k*.105, .385) for k in range(7)], .013, None, 1)
    b.box((0, -.02, .31), (1.0, .86, .17), WOOD, .035); b.box((0, -.455, .31), (.80, .03, .10), WOOD2, .012); b.ball((0, -.475, .31), 1, BRASS, 10, 5, (.05, .015, .03))
    b.box((0, -.05, .475), (.83, .78, .20), leather, .085, None, 4); b.torus((0, -.05, .475), .395, .011, WOOD2, 40, 5, shape=lambda a: (min(1.30, 1/max(abs(math.cos(a)), abs(math.sin(a))*1.06)), 0))
    back = [(-.50, .40), (.50, .40)] + [(q.x, q.y) for q in spline([(.53, .75, 0), (.57, 1.08, 0), (.47, 1.33, 0), (.26, 1.45, 0), (0, 1.57, 0), (-.26, 1.45, 0), (-.47, 1.33, 0), (-.57, 1.08, 0), (-.53, .75, 0)], 4)]
    b.slab(back, .40, .20, leather, .07, .03, 4)
    edge = spline([(-.56, .355, .82), (-.595, .355, 1.08), (-.49, .355, 1.35), (-.27, .355, 1.475), (0, .355, 1.60), (.27, .355, 1.475), (.49, .355, 1.35), (.595, .355, 1.08), (.56, .355, .82)], 4); b.tube(edge, [.030 + .014*math.sin(math.pi*k/(len(edge) - 1)) for k in range(len(edge))], WOOD2, 8)
    b.ball((0, .34, 1.62), 1, WOOD2, 12, 7, (.12, .055, .075)); [scroll(b, (s*.15, .335, 1.575), .055, 1.4, .016, WOOD2, 'xz', -s) for s in (-1, 1)]; b.ball((0, .295, 1.62), .026, BRASS, 9, 5)
    for r_, zz in enumerate((.74, .92, 1.10, 1.28)):    # buttons that pull the leather in
        for k in range(4 - r_ % 2): b.ball(((k - (3 - r_ % 2)/2)*.22, .302, zz), 1, WOOD2, 8, 4, (.022, .014, .022))
    for r_, zz in enumerate((.74, .92, 1.10)):
        for k in range(4 - r_ % 2):
            x = (k - (3 - r_ % 2)/2)*.22
            for s in (-1, 1): b.tube([(x, .301, zz), (x + s*.055, .296, zz + .09), (x + s*.11, .301, zz + .18)], [.005, .008, .005], INK, 5, (0, 1, 0))
def clock(b):
    for z, w, d, h, m in ((.05, .90, .62, .10, WOOD), (.19, .80, .54, .20, WOOD), (.315, .86, .58, .06, WOOD2), (1.585, .74, .50, .06, WOOD2), (1.90, .74, .48, .58, WOOD), (2.205, .88, .58, .06, WOOD2)): b.box((0, 0, z), (w, d, h), m, .018)
    b.box((0, .03, .95), (.58, .36, 1.24), WOOD, .02); b.box((0, -.155, .95), (.40, .02, 1.02), BLACK, .005); frame(b, (0, .95), .50, 1.14, -.185, .055, WOOD2)
    b.box((0, -.272, .19), (.52, .02, .11), WOOD2, .01); b.ball((0, -.285, .19), 1, BRASS, 10, 5, (.05, .016, .035))
    for s in (-1, 1):
        for x, y, z0, z1, r in ((s*.315, -.205, .345, 1.555, .034), (s*.375, -.235, 1.615, 2.175, .030)):
            L = z1 - z0; b.lathe([(r*1.5, 0), (r*1.55, .03), (r, .06), (r*.92, L*.5), (r, L - .06), (r*1.55, L - .03), (r*1.5, L)], 10, WOOD2, lambda a, t: (1 + .10*math.cos(a*5 + t*16)*(.2 < t < .8), 0), T3(x, y, z0), 3)
        scroll(b, (s*.20, -.20, 2.40), .105, 1.5, .030, WOOD2, 'xz', -s, 9, -.6); b.tube([(s*.42, -.20, 2.25), (s*.36, -.20, 2.31), (s*.29, -.20, 2.345)], [.030, .034, .030], WOOD2, 9, (0, 1, 0), 2)
        b.lathe([(.045, 0), (.028, .02), (.050, .06), (.032, .11), (0, .17)], 10, BRASS, mat=T3(s*.38, 0, 2.235), curve=2)
    b.slab([(-.42, 2.235), (.42, 2.235)] + [(q.x, q.y) for q in spline([(.34, 2.31, 0), (.20, 2.36, 0), (.07, 2.35, 0), (0, 2.32, 0), (-.07, 2.35, 0), (-.20, 2.36, 0), (-.34, 2.31, 0)], 3)], .02, .40, WOOD, .015)
    b.lathe([(.05, 0), (.065, .02), (.030, .05), (.055, .11), (.040, .16), (.012, .20), (0, .26)], 12, BRASS, mat=T3(0, -.10, 2.33), curve=2)
    F = T3(0, -.242, 1.90) @ X(math.pi/2); b.lathe([(.265, 0), (.265, .012), (.22, .022), (0, .026)], 30, CREAM, mat=F); b.torus((0, -.255, 1.90), .268, .026, BRASS, 32, 8, X(math.pi/2)); b.torus((0, -.268, 1.90), .165, .005, INK, 26, 4, X(math.pi/2))
    for k in range(12): a = TAU*k/12; b.box((math.sin(a)*.205, -.270, 1.90 + math.cos(a)*.205), (.018 if k % 3 else .030, .008, .052), INK, .002, Y(a), 1)
    b.box((.030, -.278, 1.955), (.022, .008, .13), SOOT, .003, Y(.5), 1); b.box((-.055, -.284, 1.955), (.016, .008, .20), SOOT, .003, Y(-.78), 1); b.ball((0, -.285, 1.90), .020, BRASS, 9, 5)
    b.rig = (PENDULUM, 1.0); b.tube([(0, -.180, 1.40), (.06, -.180, .74)], [.011, .011], BRASS, 7); b.lathe([(0, -.022), (.07, -.018), (.105, 0), (.07, .018), (0, .022)], 22, GOLDLEAF, mat=T3(.065, -.182, .66) @ X(math.pi/2), curve=2); b.torus((.065, -.196, .66), .062, .008, BRASS, 18, 5, X(math.pi/2)); b.rig = (BODY, 1.0)
    for s in (-1, 1): b.tube([(s*.12, -.175, 1.42), (s*.12, -.175, 1.05 + s*.14)], [.004, .004], BRASS, 4); b.lathe([(.03, 0), (.034, .02), (.034, .14), (.03, .16), (0, .16)], 10, BRASS, mat=T3(s*.12, -.175, .90 + s*.14))
def urn(b):
    b.box((0, 0, .035), (.50, .50, .07), STONE, .02)
    b.lathe([(.23, .07), (.24, .09), (.20, .115), (.115, .15), (.090, .19), (.125, .225), (.115, .245), (.20, .30), (.31, .40), (.355, .52), (.35, .62), (.30, .73), (.215, .81), (.205, .845), (.30, .905), (.345, .945), (.335, .965), (.27, .945), (.22, .90), (0, .88)], 30, TEAL, curve=2)
    for i in range(16): a = TAU*(i + .5)/16; b.ball((*P2(a, .262), .365), 1, TEAL, 7, 5, (.034, .050, .105), Z(a) @ Y(.62))    # carved leaves around the foot
    for z, r, w in ((.235, .128, .014), (.575, .355, .013), (.665, .340, .013), (.955, .338, .016)): b.torus((0, 0, z), r, w, BRASS, 34, 6)
    for i in range(14): a = TAU*i/14; b.ball((*P2(a, .352), .62), 1, BRASS, 8, 5, (.012, .030, .026), Z(a))
    for s in (-1, 1):
        b.tube([(s*.33, 0, .56), (s*.45, 0, .60), (s*.50, 0, .72), (s*.45, 0, .84), (s*.36, 0, .85), (s*.33, 0, .79), (s*.37, 0, .76)], [.032, .030, .028, .026, .024, .020, .022], BRASS, 9, (0, 1, 0), 4)
    r = random.Random(3); b.rig = (PLANT, lambda p: smooth(.9, 1.4, p.z)*.6)
    for i in range(10):
        a = TAU*i/10*1.0 + r.uniform(-.2, .2); q = (.34, .16, .27, .08)[i % 4]; h = (1.26, 1.47, 1.36, 1.55)[i % 4] + r.uniform(-.04, .04); c, s = math.cos(a), math.sin(a); b.tube([(c*.05, s*.05, .90), (c*q*.55, s*q*.55, (h + .95)/2 + .06), (c*q, s*q, h - .03)], [.014, .011, .010], LEAF, 6, (0, 0, 1), 3)
        petals(b, (c*q, s*q, h), 1.25, RED if i % 3 else CREAM, (1, (.75, .45, .10), PLASTER) if i % 3 == 0 else (1, (.25, .01, .03), VELVET), r)
    b.tufts((0, 0, 1.02), .25, 46, .15, LEAF, r, .75, .8)
def globe(b):
    b.lathe([(.30, .03), (.33, .045), (.335, .075), (.27, .10), (.13, .13), (.065, .18), (.05, .22), (.085, .27), (.090, .31), (.045, .35), (.040, .38), (.065, .41)], 22, WOOD, curve=2); b.torus((0, 0, .115), .175, .011, BRASS, 22, 5); b.torus((0, 0, .29), .092, .010, BRASS, 16, 5)
    for i in range(3): a = TAU*i/3 + .5; b.ball((*P2(a, .30), .03), 1, WOOD, 10, 6, (.075, .05, .034), Z(a))
    # The shader draws the map. The coordinates are the length and the width of the earth.
    tilt = Y(.40); C = Vector((0, 0, .82)); S, R = 48, 28; rows = []; MAP = (14, (1, 1, 1), LEATHER)
    for k in range(R + 1):
        t = -math.pi/2 + math.pi*k/R; rows.append([b.vert(C + tilt @ Vector((math.cos(a)*math.cos(t), math.sin(a)*math.cos(t), math.sin(t)))*.352) for a in (TAU*i/S for i in range(S))])
    for k in range(R):
        for i in range(S): n = (i + 1) % S; b.quad([rows[k][i], rows[k][n], rows[k+1][n], rows[k+1][i]], MAP, [(i/S, k/R), ((i+1)/S, k/R), ((i+1)/S, (k+1)/R), (i/S, (k+1)/R)])
    b.torus(C, .366, .005, BRASS, 44, 4, tilt); b.torus(C, .425, .021, BRASS, 44, 7, X(math.pi/2) @ Matrix.Diagonal((1, 1, .75, 1)))
    for k in range(24): a = TAU*k/24; b.ball(C + Vector((math.cos(a)*.425, -.017, math.sin(a)*.425)), .007, SOOT, 5, 3)
    for s in (-1, 1): p = C + tilt @ Vector((0, 0, s*.385)); b.lathe([(.022, -.05), (.03, 0), (.016, .035), (.026, .06), (0, .09)], 10, BRASS, mat=Matrix.Translation(p) @ tilt @ (Matrix() if s > 0 else X(math.pi)), curve=2)
def grave(b):
    b.box((0, .02, .045), (1.0, .52, .09), STONE2, .03); b.box((0, .02, .125), (.86, .40, .09), STONE, .025)
    shape = lambda k, z0: [(-.36*k, z0), (.36*k, z0)] + [(q.x, q.y) for q in spline([(.37*k, .55, 0), (.375*k, .72, 0), (.30*k, .72 + .16*k, 0), (.20*k, .72 + .22*k, 0), (.17*k, .72 + .29*k, 0), (0, .72 + .39*k, 0), (-.17*k, .72 + .29*k, 0), (-.20*k, .72 + .22*k, 0), (-.30*k, .72 + .16*k, 0), (-.375*k, .72, 0), (-.37*k, .55, 0)], 3)]
    b.slab(shape(1, .16), .02, .20, STONE, .028, .02, 3); b.slab(shape(.80, .23), -.085, .03, STONE2, .012, .02)
    b.slab([(-.032, .52), (.032, .52), (.032, .76), (.11, .76), (.11, .82), (.032, .82), (.032, .93), (-.032, .93), (-.032, .82), (-.11, .82), (-.11, .76), (-.032, .76)], -.108, .035, STONE, .010, .008); b.torus((0, -.108, .79), .078, .012, STONE, 22, 6, X(math.pi/2))
    for k, w in enumerate((.36, .26, .31)): b.box((0, -.100, .43 - k*.062), (w, .012, .016), INK, .003, None, 1)
    b.tube([(.30, -.082, .98), (.24, -.084, .90), (.27, -.084, .83), (.21, -.084, .75), (.225, -.084, .69)], [.004, .008, .006, .006, .002], INK, 5, (0, 1, 0))
    r = random.Random(6)
    for c, R, n in (((-.42, -.22, .05), .12, 30), ((.38, -.24, .04), .13, 32), ((.50, -.05, .03), .09, 20), ((-.36, .02, 1.0), .055, 14)): b.ball(c, 1, MOSS, 10, 6, (R, R*.85, R*.6)); b.tufts(c, R*.85, n, .075, LEAF, r, .6, .5)
    vine = spline([(-.40, -.16, .10), (-.35, -.11, .28), (-.38, -.09, .46), (-.30, -.10, .62), (-.34, -.09, .80), (-.25, -.10, .93)], 5); b.tube(vine, [.013]*len(vine), BARK_, 6)
    for i, p in enumerate(vine[1:]): b.tufts(p, .015, 3, .085, LEAF, r, 1, .3)
    stick(b, .24, -.19, .165, .13, .045); stick(b, .33, -.10, .165, .08, .040)
def pumpkin(b):
    rib = lambda a: 1 - .15*(1 - abs(math.sin(a*4.5)))**2.2
    b.lathe([(0, .03), (.14, .012), (.28, .04), (.41, .15), (.455, .30), (.42, .44), (.30, .555), (.16, .585), (.06, .555), (0, .54)], 58, ORANGE, lambda a, t: (rib(a), .012*math.cos(a*9)*smooth(.6, .9, t)), curve=2)
    b.tube([(0, 0, .53), (.0, 0, .60), (.03, .01, .67), (.10, .03, .73), (.15, .04, .73)], [.085, .052, .042, .046, .055], (1, (.16, .20, .06), BARK), 10, (0, 1, 0), 3)
    def carve(pts, part, d, k):    # a shape that follows the round front
        q = [Vector((x, z)) for x, z in pts]; m = sum(q, Vector((0, 0)))/len(q); q = [m + (p - m)*k for p in q]
        on = lambda x, z: -math.sqrt(max(.01, (.452*(1 - 1.15*(abs(z - .30)/.30)**2.6*.55))**2 - x*x)) - d
        V = [b.vert((p.x, on(p.x, p.y), p.y)) for p in q]; W_ = [b.vert((p.x, on(p.x, p.y) + .07, p.y)) for p in q]; c = b.vert((m.x, on(m.x, m.y), m.y))
        for i in range(len(V)): j = (i+1) % len(V); b.quad([V[i], V[j], c], part); b.quad([V[i], W_[i], W_[j], V[j]], part)
    fine = lambda pts, n=4: [tuple(Vector(pts[i]).lerp(Vector(pts[(i+1) % len(pts)]), k/n)) for i in range(len(pts)) for k in range(n)]
    mouth = [(-.26, .275), (-.17, .185), (-.06, .145), (.06, .145), (.17, .185), (.26, .275), (.16, .255), (.125, .205), (.085, .24), (.02, .23), (-.015, .18), (-.05, .23), (-.115, .245), (-.15, .21), (-.18, .255)]
    for pts in ([(-.225, .345), (-.070, .355), (-.125, .485)], [(.070, .355), (.225, .345), (.125, .485)], [(-.032, .285), (.032, .285), (0, .34)]): b.smooth = False; carve(fine(pts), SOOT, .004, 1.22); carve(fine(pts), GLOW, .012, .92); b.smooth = True
    b.smooth = False; carve(fine(mouth, 2), SOOT, .004, 1.12); carve(fine(mouth, 2), GLOW, .012, .97); b.smooth = True
    b.tube([(.04, .03, .60), (.16, .10, .63), (.25, .05, .60), (.29, .12, .56), (.36, .10, .56), (.38, .17, .50)], [.012, .010, .009, .008, .007, .003], LEAF, 6, (0, 0, 1), 4)
    b.tufts((-.06, .08, .575), .07, 9, .24, LEAF, random.Random(8), .5, .25)
def tree(b):
    b.rig = (PLANT, lambda p: smooth(.5, 2.4, p.z)); r = random.Random(12)
    b.lathe([(.33, -.02), (.25, .06), (.185, .20), (.155, .40)], 22, BARK_, lambda a, t: (1 + .16*(1 - t)*math.cos(a*6 + .5) + .05*math.cos(a*11), 0), curve=3)
    b.tube([(0, 0, .30), (.04, .02, .60), (-.03, .05, .90), (-.08, .05, 1.15), (.0, .02, 1.45), (.06, 0, 1.75), (.03, .06, 2.05), (.0, .1, 2.35)], [.170, .158, .150, .140, .112, .088, .050, .004], BARK_, 14, (0, 1, 0), 4)
    for i in range(6): a = TAU*i/6 + .3; c, s = P2(a, 1); b.tube([(c*.10, s*.10, .20), (c*.24, s*.24, .10), (c*.38 - s*.05, s*.38 + c*.05, .04), (c*.54, s*.54, -.03)], [.085, .070, .045, .008], BARK_, 9, (0, 0, 1), 3)
    def branch(p, d, l, w, depth):
        d = d.normalized(); side = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.2, .7))); pts = [p, p + d*l*.35 + side*l*.05, p + d*l*.68 + side*l*.12 + Vector((0, 0, l*.10)), p + d*l + side*l*.06 + Vector((0, 0, l*.26))]
        b.tube(pts, [w, w*.72, w*.45, w*.10], BARK_, 9 if depth else 6, (.3, .2, 1), 3 if depth else 2)
        if depth:
            for k in range(3): q = pts[1].lerp(pts[3], .15 + .32*k); branch(q, d + Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(.1, .9)))*.9, l*(.52 - .08*k), w*.45, depth - 1)
    for a, z, l in ((.2, 1.0, .82), (2.5, 1.2, .92), (4.4, 1.35, .72), (1.4, 1.6, .66), (3.5, 1.75, .60), (5.4, 1.55, .76)): c, s = P2(a, 1); branch(Vector((c*.04, s*.04 + .03, z)), Vector((c, s, .38)), l, .072, 2 if l > .7 else 1)
    b.torus((-.02, -.115, .80), .058, .020, BARK_, 14, 6, X(math.pi/2 - .1)); b.ball((-.02, -.105, .80), 1, SOOT, 10, 5, (.052, .02, .055))
    for z, a in ((1.02, 0),):    # an owl sits on a branch
        x, y, z = .40, .11, 1.27; F = (1, (.30, .19, .10), VELVET); b.ball((x, y, z), 1, F, 12, 8, (.085, .080, .115)); b.ball((x, y - .01, z + .125), 1, F, 12, 7, (.080, .072, .065))
        for s in (-1, 1): b.ball((x + s*.033, y - .070, z + .135), 1, CREAM, 9, 4, (.030, .012, .030)); b.ball((x + s*.033, y - .082, z + .135), 1, SOOT, 7, 4, (.014, .008, .016)); b.lathe([(.020, 0), (0, .05)], 6, F, mat=T3(x + s*.05, y, z + .165) @ Y(s*.35)); b.ball((x + s*.075, y + .01, z), 1, BARK_, 9, 5, (.025, .06, .095))
        b.lathe([(.012, 0), (0, .03)], 6, BRASS, mat=T3(x, y - .074, z + .122) @ X(math.pi/2 + .7))
def topiary(b):
    b.lathe([(.24, 0), (.255, .02), (.25, .05), (.27, .16), (.315, .30), (.32, .335), (.375, .35), (.39, .385), (.375, .425), (.33, .43), (.31, .40), (0, .395)], 28, ORANGE, curve=2); b.torus((0, 0, .075), .262, .012, ORANGE, 26, 5); b.lathe([(.32, .39), (.20, .42), (0, .43)], 16, SOIL, lambda a, t: (1, .02*math.cos(a*5)))
    for i in range(10): a = TAU*i/10; b.ball((*P2(a, .297), .23), 1, ORANGE, 8, 5, (.016, .045, .045), Z(a))
    b.rig = (PLANT, lambda p: smooth(.6, 1.7, p.z)*.6); b.tube([(0, 0, .40), (.015, .01, .55), (-.01, 0, .70), (0, 0, .90)], [.042, .034, .034, .034], BARK_, 9, curve=3); b.tube([(math.cos(k*.8)*.045, math.sin(k*.8)*.045, .42 + k*.020) for k in range(15)], [.012]*15, BARK_, 6, (0, 0, 1))
    r = random.Random(2)
    for z, R, n in ((.88, .325, 190), (1.33, .225, 120), (1.62, .13, 50)): b.ball((0, 0, z), R*.86, GREEN2, 14, 8); b.tufts((0, 0, z), R*.86, n, R*.24 + .075, LEAF, r, 1, .55)
    for i in range(8): a = i*2.4; z = .74 + .085*i; R = .30 if z < 1.05 else .21; c = .88 if z < 1.05 else 1.33; q = math.sqrt(max(.01, R*R - (z - c)**2)); petals(b, (*P2(a, q + .03), z + .02), .72, CREAM, (1, (.75, .45, .10), PLASTER), r)
def crate(b):
    r = random.Random(4); b.box((0, 0, .36), (.64, .64, .64), SOOT, .01, None, 1); j = lambda e=.006: r.uniform(-e, e)
    for s in (-1, 1):
        for k in range(4):
            z = .115 + k*.164; m = WOOD2 if (k + (s > 0)) % 2 else (4, (.30, .125, .045), WALNUT); b.box((j(), s*.325, z), (.66, .040, .154), m, .012, Y(j(.012))); b.box((s*.325, j(), z), (.040, .66, .154), m, .012, X(j(.012)))
        for z in (.055, .665): b.box((0, s*.360, z), (.79, .045, .11), WOOD, .014); b.box((s*.360, 0, z), (.045, .70, .11), WOOD, .014)
        for x in (-1, 1): b.box((x*.335, s*.360, .36), (.11, .045, .51), WOOD, .014); b.box((s*.360, x*.300, .36), (.045, .10, .51), WOOD, .014)
        b.box((0, s*.352, .36), (.70, .030, .085), WOOD, .010, Y(.70*s)); b.box((s*.352, 0, .36), (.030, .68, .085), WOOD, .010, X(.70*s))
        for x in (-.335, .335):
            for z in (.040, .072, .650, .682): b.ball((x + .02*(z*100 % 2 - 1), s*.383, z), 1, IRON, 6, 3, (.012, .006, .012)); b.ball((s*.383, x*.92, z), 1, IRON, 6, 3, (.006, .012, .012))
    for k in range(5): b.box((j(), -.292 + k*.146, .703 + j(.004)), (.70, .136, .034), WOOD2 if k % 2 else (4, (.30, .125, .045), WALNUT), .010, Z(j(.012)))
    for x in (-.24, .24): b.box((x, 0, .728), (.09, .70, .030), WOOD, .010); studs(b, [(x, -.292 + k*.146, .744) for k in range(5)], .012, IRON, 1, (.013, .013, .006))
def barrel(b):
    stave = lambda a, t: (1 - .030*max(0, math.cos(a*16))**14, 0); R = [(.290, .0), (.298, .015), (.335, .13), (.372, .30), (.383, .42), (.372, .54), (.335, .71), (.298, .83), (.290, .85), (.268, .85), (.262, .80)]
    b.lathe(R, 66, WOOD2, stave, curve=2); b.lathe([(.265, .795), (0, .800)], 26, WOOD)
    for k in range(5): x = -.20 + k*.10; b.box((x, 0, .802), (.092, 2*math.sqrt(.255**2 - x*x) - .02, .022), WOOD2 if k % 2 else (4, (.30, .125, .045), WALNUT), .008)
    for z, h in ((.075, .06), (.255, .05), (.585, .05), (.775, .06)):
        rad = lambda q: float(np_interp(q, R)); b.lathe([(rad(z - h/2) + .004, z - h/2), (rad(z - h/2) + .014, z - h/2 + .008), (rad(z + h/2) + .014, z + h/2 - .008), (rad(z + h/2) + .004, z + h/2)], 34, IRON); a = -1.1; studs(b, [(*P2(a + d, rad(z) + .014), z) for d in (0, .10)], .013, BRASS, 1)
    b.lathe([(.045, 0), (.045, .03), (.03, .04), (.028, .11), (.036, .12), (.034, .15), (0, .155)], 12, BRASS, mat=T3(0, -.375, .30) @ X(math.pi/2), curve=2); b.tube([(0, -.50, .30), (0, -.505, .24), (0, -.505, .225)], [.024, .022, .026], BRASS, 9, (1, 0, 0)); b.tube([(-.05, -.47, .365), (0, -.47, .355), (.05, -.47, .365)], [.014, .010, .014], BRASS, 7, (0, 1, 0)); b.tube([(0, -.47, .32), (0, -.47, .36)], [.012, .010], BRASS, 7)
def np_interp(z, R):
    for (a, p), (c, q) in zip(R, R[1:]):
        if p <= z <= q and q > p: return a + (c - a)*(z - p)/(q - p)
    return R[0][0]
def pillar(b):
    b.box((0, 0, .06), (.88, .88, .12), STONE, .025); b.box((0, 0, .155), (.78, .78, .08), STONE2, .02)
    b.lathe([(.37, .195), (.395, .23), (.37, .27), (.325, .285), (.315, .305), (.345, .335), (.325, .365), (.285, .375)], 36, STONE, curve=2)
    b.lathe([(.285, .375), (.278, .42), (.272, .90), (.262, 1.40), (.250, 1.72), (.256, 1.77)], 96, STONE, lambda a, t: (1 - .075*abs(math.sin(a*8))**.8*smooth(0, .06, t)*smooth(1, .94, t), 0), curve=2)
    b.torus((0, 0, 1.78), .262, .022, STONE2, 34, 6); b.lathe([(.26, 1.79), (.27, 1.84), (.31, 1.93), (.36, 2.01), (.37, 2.03)], 32, STONE, curve=2)
    for row, n, z, k in ((0, 10, 1.86, 1.0), (1, 10, 1.94, 1.1)):    # carved leaves
        for i in range(n): a = TAU*(i + row*.5)/n; b.ball((*P2(a, .287 + row*.035), z), 1, STONE, 8, 6, (.022, .060*k, .080*k), Z(a) @ Y(.38)); b.ball((*P2(a, .325 + row*.045), z + .062), 1, STONE, 7, 4, (.026, .032, .018), Z(a))
    for sx in (-1, 1):
        for y in (-.385, .385): scroll(b, (sx*.30, y, 1.985), .092, 1.8, .026, STONE, 'xz', sx, 7, 1.57)
    b.box((0, 0, 2.105), (.80, .80, .07), STONE2, .02); b.box((0, 0, 2.20), (.90, .90, .12), STONE, .03)
    b.lathe([(.15, 2.26), (.16, 2.29), (.08, 2.33), (.07, 2.37), (.16, 2.43), (.27, 2.52), (.30, 2.60), (.33, 2.63), (.30, 2.65), (.24, 2.61), (0, 2.58)], 32, IRON, curve=2); b.torus((0, 0, 2.60), .305, .016, BRASS, 32, 6)
    for x, y, k in ((0, 0, 2.6), (.11, .03, 1.7), (-.10, .05, 1.9), (.02, -.11, 1.6)): flame(b, x, y, 2.56, k)
def chest(b):
    D = .30; W2 = (4, (.30, .125, .045), WALNUT)
    b.box((0, 0, .245), (.97, .56, .42), SOOT, .02)
    for k in range(3):
        z = .115 + k*.140; m = WOOD2 if k % 2 else W2
        for s in (-1, 1): b.box((0, s*.290, z), (1.0, .035, .132), m, .010); b.box((s*.492, 0, z), (.035, .56, .132), m, .010)
    b.box((0, 0, .032), (1.06, .66, .055), WOOD, .016); b.box((0, 0, .465), (1.05, .65, .035), WOOD, .012)
    for sx in (-1, 1):
        for sy in (-1, 1): b.ball((sx*.47, sy*.27, .012), 1, BRASS, 10, 5, (.055, .055, .03))
    N = 7
    for k in range(N):    # the lid is made of planks on a curve
        a = math.pi*(k + .5)/N; b.box((0, math.cos(a)*.285, .478 + math.sin(a)*.215), (1.0, .145, .040), WOOD2 if k % 2 else W2, .012, X(a - math.pi/2 + .14*math.cos(a)))
    for s in (-1, 1): b.slab([(math.cos(math.pi*i/12)*.285, .478 + math.sin(math.pi*i/12)*.205) for i in range(13)], 0, .03, WOOD, .008, 0, 2, T3(s*.485, 0, 0) @ Z(math.pi/2))
    for x in (-.36, .36):
        q = [(x, math.cos(math.pi*i/14)*.322, .478 + math.sin(math.pi*i/14)*.250) for i in range(15)]
        for (x0, y0, z0), (x1, y1, z1) in zip(q, q[1:]): a = math.atan2(z1 - z0, y1 - y0); b.box((x, (y0 + y1)/2, (z0 + z1)/2), (.085, math.dist(q[0], q[1])*1.10, .018), BRASS, .006, X(a), 1)
        for s in (-1, 1): b.box((x, s*.314, .25), (.085, .018, .42), BRASS, .006); studs(b, [(x + e*.025, s*.326, z) for z in (.09, .20, .31, .41) for e in (-1, 1)], .010, IRON)
        studs(b, [(x, math.cos(a)*.336, .478 + math.sin(a)*.262) for a in [math.pi*(i + .5)/7 for i in range(7)]], .012, IRON, 1)
    b.slab([(-.085, .36), (.085, .36), (.095, .50), (.05, .56), (-.05, .56), (-.095, .50)], -.330, .030, BRASS, .008, .02); b.ball((0, -.348, .46), 1, SOOT, 9, 5, (.020, .008, .020)); b.slab([(-.010, .455), (-.018, .395), (.018, .395), (.010, .455)], -.348, .012, SOOT, .003, 0); studs(b, [(s*.066, -.346, z) for s in (-1, 1) for z in (.385, .50)], .009, IRON)
    for s in (-1, 1): b.torus((s*.530, 0, .28), .075, .015, IRON, 18, 6, Y(math.pi/2) @ Matrix.Diagonal((.75, 1.2, 1, 1))); [b.ball((s*.515, y, .33), 1, BRASS, 8, 5, (.018, .028, .028)) for y in (-.075, .075)]
    r = random.Random(5)
    for i in range(11): a = r.uniform(-2.6, -.5); q = r.uniform(.40, .54); b.lathe([(.042, 0), (.046, .006), (.042, .013), (.034, .010), (0, .010)], 14, GOLDLEAF, mat=T3(math.cos(a)*q*1.1, math.sin(a)*q, .002 + .012*(i % 2)) @ X(r.uniform(-.25, .25)) @ Y(r.uniform(-.25, .25)))
def organ(b):
    b.box((0, .10, .045), (1.80, .80, .09), WOOD, .025); b.box((0, .12, .52), (1.66, .66, .88), WOOD, .02); b.box((0, .10, .985), (1.78, .78, .06), WOOD2, .02)
    for s in (-1, 0, 1): frame(b, (s*.52, .33), .46, .38, -.225, .05, WOOD2); b.box((s*.52, -.212, .33), (.34, .015, .26), BLACK, .005); b.ball((s*.52, -.228, .33), 1, BRASS, 10, 5, (.06, .014, .04))
    for s in (-1, 1):
        b.lathe([(.055, 0), (.06, .03), (.035, .06), (.05, .16), (.032, .30), (.045, .42), (.058, .47), (.058, .50)], 14, WOOD2, mat=T3(s*.72, -.54, .09), curve=3); scroll(b, (s*.80, -.50, .70), .075, 1.5, .024, WOOD2, 'yz', 1, 8)
        b.box((s*.80, -.42, .665), (.05, .44, .16), WOOD, .02)
    b.box((0, -.42, .605), (1.60, .46, .06), WOOD2, .016)
    for bank, (y, z) in enumerate(((-.53, .655), (-.36, .715))):
        b.box((0, y + .02, z - .025), (1.48, .20, .05), BLACK, .008)
        for i in range(21): b.box((-.70 + i*.07, y, z + .008), (.064, .165, .024), CREAM, .006, None, 1)
        for i in range(20):
            if i % 7 not in (2, 6): b.box((-.665 + i*.07, y + .035, z + .030), (.034, .095, .026), SOOT, .006, None, 1)
    b.box((0, -.215, .86), (1.50, .03, .20), WOOD2, .01)
    for i in range(12): b.lathe([(.018, 0), (.018, .02), (.030, .028), (.028, .04), (0, .044)], 9, CREAM if i % 3 else RED, mat=T3(-.60 + i*.109, -.228, .86) @ X(math.pi/2))
    for s in (-1, 1): stick(b, s*.80, -.12, 1.015, .15, .042)
    b.slab([(-.26, 1.00), (.26, 1.00), (.30, 1.24), (-.30, 1.24)], -.20, .025, WOOD2, .008, .03, 2, X(-.10)); b.slab([(-.20, 1.06), (.0, 1.05), (.20, 1.06), (.20, 1.25), (0, 1.24), (-.20, 1.25)], -.225, .012, CREAM, .003, .005, 1, X(-.10))
    for k in range(4): [b.box((x, -.352 + .03*0, 1.09 + k*.036), (.15, .004, .005), INK, .001, None, 1) for x in (-.10, .10)]
    b.box((0, .16, 1.06), (1.70, .46, .10), WOOD, .02)
    for i in range(13):    # the pipes, tallest in the middle
        k = abs(i - 6); x = (i - 6)*.128; h = 1.32 - .085*k + .06*(i % 2); r = .056; y = .10 + .06*(i % 2)
        b.lathe([(.022, 0), (r, .16), (r, .185), (r*1.02, .20), (r, h), (r*1.10, h + .012), (r*1.08, h + .03), (r*.84, h + .025), (r*.80, h - .06), (0, h - .07)], 14, BRASS, mat=T3(x, y, 1.10)); b.box((x, y - r*.92, 1.10 + .245), (r*1.0, .018, .045), SOOT, .008); b.slab([(x - .026, 1.375), (x + .026, 1.375), (x, 1.44)], y - r*.98, .014, BRASS, .004, .004)
    b.box((0, .06, 1.62), (1.74, .035, .07), WOOD2, .014); studs(b, [(-.77 + i*.128, .036, 1.62) for i in range(13)], .017)
    for s in (-1, 1): b.lathe([(.055, 0), (.065, .03), (.04, .07), (.036, .50), (.045, .56), (.065, .60), (.03, .64), (.055, .71), (.03, .77), (0, .83)], 14, WOOD2, lambda a, t: (1 + .08*math.cos(a*6 + t*20)*(.25 < t < .6), 0), T3(s*.90, .14, 1.02), 3)
def fence(b):
    for s in (-1, 1):
        b.box((s*.95, 0, .05), (.24, .24, .10), STONE, .02); b.box((s*.95, 0, .52), (.115, .115, .90), IRON, .02); b.box((s*.95, 0, .985), (.17, .17, .045), IRON, .012); b.box((s*.95, 0, .125), (.16, .16, .05), IRON, .012)
        b.lathe([(.04, 0), (.055, .02), (.028, .05), (.065, .11), (.060, .15), (.030, .19), (.012, .22), (0, .27)], 14, IRON, mat=T3(s*.95, 0, 1.0), curve=2)
    for z in (.19, .66, .82): b.box((0, 0, z), (1.84, .040, .040), IRON, .010)
    for i in range(7):
        x = -.72 + i*.24; h = .92 + .05*math.cos((i - 3)*.9); b.tube([(x, 0, .07), (x, 0, h)], [.018, .018], IRON, 8); b.lathe([(.018, -.02), (.034, 0), (.020, .02), (.024, .035), (.052, .085), (.030, .14), (0, .205)], 8, IRON, mat=T3(x, 0, h) @ Matrix.Diagonal((1, .6, 1, 1)), curve=2)
        for s in (-1, 1): b.tube([(x, 0, h + .02), (x + s*.035, 0, h + .025), (x + s*.055, 0, h + .055), (x + s*.045, 0, h + .08)], [.012, .012, .010, .004], IRON, 6, (0, 1, 0), 2)
        b.ball((x, 0, .43), 1, IRON, 9, 6, (.032, .032, .045)); b.torus((x + .12, 0, .74), .058, .011, IRON, 16, 5, X(math.pi/2)) if i < 6 else None
        if i < 6: [scroll(b, (x + .12 - .045*s, 0, .425 + .115*s), .058, 1.3, .011, IRON, 'xz', s, 5, 1.57*s) for s in (-1, 1)]
    r = random.Random(7); vine = spline([(-.93, -.08, .05), (-.80, -.05, .30), (-.90, -.07, .55), (-.70, -.05, .72), (-.50, -.05, .84), (-.30, -.05, .80)], 5); b.tube(vine, [.012]*len(vine), BARK_, 6); [b.tufts(p, .015, 3, .09, LEAF, r, 1, .3) for p in vine[1:]]

def chainring(b):  # iron links around a bound ghost, and a brass lock
    for i in range(12):
        a = TAU*i/12; b.torus((math.cos(a)*.405, math.sin(a)*.405, .40 + .03*math.sin(a*2)), .066, .021, IRON, 12, 5, Z(a + math.pi/2) @ X(math.pi/2 if i % 2 else .45) @ Matrix.Diagonal((1.45, .82, 1, 1)))
    b.slab([(-.085, .27), (.085, .27), (.098, .36), (.085, .45), (-.085, .45), (-.098, .36)], -.455, .075, BRASS, .018, .03, 3); b.torus((0, -.455, .45), .052, .017, IRON, 16, 6, X(math.pi/2)); b.torus((0, -.494, .372), .028, .007, IRON, 14, 5, X(math.pi/2)); b.ball((0, -.492, .375), 1, SOOT, 8, 4, (.018, .008, .018)); b.slab([(-.008, .37), (-.015, .315), (.015, .315), (.008, .37)], -.493, .012, SOOT, .003, 0); studs(b, [(s*.068, -.494, z) for s in (-1, 1) for z in (.295, .425)], .010, IRON)
GOLD = (2, (1, .74, .30), METAL); ICE = (3, (.35, .75, 1), PLASTER); VIOLET = (3, (.75, .35, 1), PLASTER); FIRE = (3, (1, .35, .10), PLASTER); LIME = (3, (.45, 1, .45), PLASTER)
def hourglass(b):
    for z, s in ((0, 1), (.48, -1)): b.lathe([(0, z), (.165, z), (.185, z + s*.012), (.185, z + s*.030), (.160, z + s*.045), (.150, z + s*.060), (.0, z + s*.062)][::s], 24, GOLD, curve=2)
    b.lathe([(.115, .055), (.132, .085), (.130, .135), (.085, .195), (.030, .232), (.024, .24), (.030, .248), (.085, .285), (.130, .345), (.132, .395), (.115, .425)], 22, ICE, curve=2); b.torus((0, 0, .24), .034, .012, GOLD, 16, 6)
    for i in range(4): a = TAU*(i + .5)/4; b.lathe([(.020, 0), (.022, .02), (.012, .05), (.014, .12), (.024, .19), (.014, .26), (.012, .33), (.022, .36), (.020, .38)], 9, GOLD, mat=T3(*P2(a, .150), .05), curve=2)
def arrow(b):    # two carved crystals in gold: "turn back"
    for x in (-.125, .145):
        p = lambda k: [(x - .135*k, .24), (x + .055*k, .24 - .215*k), (x + .105*k, .24 - .165*k), (x + .010*k, .24), (x + .105*k, .24 + .165*k), (x + .055*k, .24 + .215*k)]
        b.slab(p(1.12), 0, .080, GOLD, .014, .020, 3); b.slab(p(.86), 0, .125, VIOLET, .020, .014, 3)
def eye(b):
    b.ball((0, 0, .24), 1, CREAM, 30, 16, (.262, .115, .175)); n = 44; almond = [(math.cos(TAU*k/n)*.285, -.02 - .02*abs(math.sin(TAU*k/n)), .24 + math.sin(TAU*k/n)*.205*abs(math.sin(TAU*k/n))**.25) for k in range(n + 1)]; b.tube(almond, [.030]*(n + 1), GOLD, 9)
    b.lathe([(.118, 0), (.122, .010), (.105, .022), (.0, .032)], 26, LIME, mat=T3(0, -.092, .24) @ X(math.pi/2)); b.torus((0, -.100, .24), .118, .010, GOLD, 28, 6, X(math.pi/2)); b.ball((0, -.122, .24), 1, DARK, 16, 7, (.036, .016, .082)); b.ball((-.045, -.132, .295), 1, GLINT, 9, 5, (.022, .007, .024))
    for k in range(7): a = math.pi*(k + 1)/8; b.tube([(math.cos(a)*.27, -.03, .24 + math.sin(a)*.20), (math.cos(a)*.325, -.045, .24 + math.sin(a)*.265), (math.cos(a)*.350, -.03, .24 + math.sin(a)*.315)], [.014, .011, 0], GOLD, 7, (0, 1, 0), 2)
def bomb(b):
    b.ball((0, 0, .20), .20, DARK, 32, 18); b.lathe([(.085, .372), (.092, .385), (.088, .43), (.070, .438), (.045, .428), (0, .428)], 18, GOLD, curve=2); b.torus((0, 0, .20), .203, .013, GOLD, 34, 7); studs(b, [(*P2(TAU*i/10, .213), .20) for i in range(10)], .017, FIRE, 1)
    b.tube([(0, 0, .42), (.012, 0, .475), (.055, 0, .515), (.10, 0, .505), (.135, 0, .53)], [.020, .018, .017, .016, .014], (1, (.62, .50, .34), LINEN), 9, (0, 1, 0), 4)
    for k in range(7):    # sparks at the end of the fuse
        a = TAU*k/7; d = Vector((math.cos(a), .35*math.sin(a*2), math.sin(a))); c = Vector((.14, 0, .535)); b.tube([c, c + d*.05, c + d*(.105 if k % 2 else .08)], [.018, .012, 0], FIRE, 6, (0, 1, .01))
    b.ball((.14, 0, .535), .036, GLOW, 12, 7)

def stool(b):    # a round cushion for the ghost that waits
    WINE = (1, (.20, .018, .05), VELVET)
    b.lathe([(0, 0), (.33, 0), (.36, .015), (.36, .045), (.33, .06)], 40, WOOD, curve=2); b.torus((0, 0, .052), .345, .014, BRASS, 40, 6)
    b.lathe([(.32, .055), (.375, .085), (.385, .115), (.35, .15), (.24, .168), (.10, .158), (0, .148)], 48, WINE, lambda a, t: (1 - .035*abs(math.sin(a*8))*smooth(0, .3, t)*smooth(1, .5, t), 0), curve=3)
    b.torus((0, 0, .100), .384, .012, BRASS, 48, 5); b.ball((0, 0, .150), .030, BRASS, 12, 6)
    for i in range(4): a = TAU*(i + .5)/4; b.ball((*P2(a, .395), .095), .030, BRASS, 10, 6); b.lathe([(.012, 0), (.034, -.012), (.030, -.07), (.036, -.085), (0, -.085)], 12, TRIM, mat=T3(*P2(a, .405), .085))

# The crypt where the ghosts come in: a gate, roof bays that repeat behind it, and a closed end. All point to -Y.
HEWN = (0, (1, 1, 1), STONE_)    # takes the color of the room
DUSK = (1, (.16, .17, .21), STONE_); SLATE = [(1, (.075, .085, .125), STONE_), (1, (.095, .10, .14), STONE_), (1, (.06, .075, .105), STONE_)]
BONE = (1, (.78, .72, .60), PLASTER); SPOOK = (3, (.12, .95, .62), PLASTER); BAY_ = 1.2
def lancet(w, h, R, n=14):
    """A pointed arch from the right foot over the top to the left foot, half width w, spring height h."""
    k = R - w; end = math.acos(k/R); r = [(R*math.cos(end*i/n) - k, h + R*math.sin(end*i/n)) for i in range(n + 1)]
    return r + [(-x, z) for x, z in r[-2::-1]]
def spook(b, x, y, z, k):
    b.rig = (FIRE_, lambda p: smooth(z, z + .27*k, p.z)); b.lathe([(0, .004*k), (.026*k, .022*k), (.045*k, .06*k), (.047*k, .10*k), (.032*k, .16*k), (.012*k, .225*k), (0, .27*k)], 12, SPOOK, mat=T3(x, y, z), curve=2); b.rig = (BODY, 1.0)
def pinnacle(b, x, y, z, h, r):
    b.box((x, y, z + .06), (r*2.5, r*2.5, .10), HEWN, .025); b.box((x, y, z + .22), (r*1.8, r*1.8, .26), DUSK, .02); b.box((x, y, z + .37), (r*2.4, r*2.4, .06), HEWN, .02)
    b.lathe([(r*1.25, 0), (r*.95, h*.12), (r*.50, h*.55), (r*.16, h*.93), (0, h*.96)], 8, HEWN, mat=T3(x, y, z + .39) @ Z(TAU/16))
    for k in range(4):    # small leaves climb the edges
        for q in (.22, .48, .72): a = TAU*(k + .5)/4; rr = r*(1.02 - q*1.05); g = 1.15 - q*.5; at = lambda o, up: (x + math.cos(a)*(rr + o*g), y + math.sin(a)*(rr + o*g), z + .39 + h*q + up*g); b.tube([at(-.01, -.03), at(.030, -.012), at(.058, .018), at(.058, .044), at(.038, .046)], [.020*g, .024*g, .021*g, .015*g, .007*g], HEWN, 8, (math.sin(a), -math.cos(a), 0), 2)
    b.ball((x, y, z + .39 + h), 1, BRASS, 12, 8, (.050, .050, .060))
def gate(b):
    W, H, R = .84, .72, 1.06; inner = lancet(W, H, R); face = -.30
    # The front wall: a steep gable with the arch cut out.
    b.slab([(1.20, 0), (1.20, 1.22), (0, 2.34), (-1.20, 1.22), (-1.20, 0), (-W, 0)] + inner[::-1] + [(W, 0)], 0, .50, HEWN, .025, 0, 2)
    # Wedge stones around the arch, each a little different.
    for s in (-1, 1):
        end = math.acos((R - W)/R)
        for i in range(7):
            a = end*(i + .5)/7.6; r = R + .15; c = (s*(r*math.cos(a) - (R - W)), face - .01 - .012*(i % 2), H + r*math.sin(a)); b.box(c, (.27, .12, end*r/7.6*.93), DUSK if i % 2 else HEWN, .022, Y(-s*a))
        # Three round moldings, one behind the other, stand on slim columns.
        for r, y, t, part in ((.015, face + .06, .040, BRASS), (.075, face - .055, .034, HEWN), (.315, face - .05, .038, HEWN)):
            half = [(s*((R + r)*math.cos(end*k/12) - (R - W)), y, H + (R + r)*math.sin(end*k/12)) for k in range(13)]; half[-1] = (0, y, half[-1][2] + .01); b.tube(half, [t]*13, part, 10, (0, 1, 0))
        for x, y, r in ((.90, -.37, .055), (1.13, -.38, .062)):
            b.lathe([(r*1.9, 0), (r*1.9, .05), (r*1.5, .075), (r*1.65, .10), (r*1.05, .13), (r, .17), (r*.93, .52), (r*1.2, .54), (r*1.0, .56), (r*1.35, .62), (r*1.85, .67), (r*1.9, .71), (0, .71)], 18, HEWN, mat=T3(s*x, y, .10), curve=2); b.torus((s*x, y, .40), r*1.05, .012, BRASS, 18, 6)
        b.box((s*1.03, -.30, .05), (.50, .42, .12), DUSK, .03); b.box((s*1.03, -.33, .845), (.46, .28, .07), DUSK, .02)
        # A stepped buttress and a spire on each side.
        b.box((s*1.27, -.02, .30), (.30, .66, .62), HEWN, .035); b.box((s*1.26, .0, .80), (.25, .54, .44), DUSK, .03); b.box((s*1.27, -.02, .63), (.34, .70, .06), DUSK, .02); b.box((s*1.25, .0, 1.06), (.32, .60, .08), HEWN, .025)
        pinnacle(b, s*1.25, 0, 1.08, .72, .115)
        # Slabs on the slopes of the gable with curled leaves.
        d = Vector((-s*1.20, 0, 1.12)).normalized(); tilt = Y(s*math.atan2(1.12, 1.20))
        b.box((s*.60, -.02, 1.84), (1.60, .62, .085), DUSK, .025, tilt); b.box((s*.60, -.02, 1.775), (1.56, .56, .05), HEWN, .018, tilt)
        for k in range(5):
            c = Vector((s*1.0, 0, 1.52)) + d*(k*.27); up = Vector((s*.68, 0, .73)); b.tube([c, c + up*.09, c + up*.14 - d*.045, c + up*.115 - d*.09], [.040, .036, .030, .012], HEWN, 9, (0, 1, 0), 3)
            for f in (-1, 1): b.tube([c + up*.02, c + up*.075 + Vector((0, f*.050, 0)), c + up*.105 + Vector((0, f*.095, 0)) - d*.03, c + up*.085 + Vector((0, f*.115, 0)) - d*.05], [.026, .028, .020, .006], HEWN, 8, (0, 0, 1), 2)
        # Lanterns with ghost fire on curled iron arms.
        b.tube([(s*1.22, -.34, 1.02), (s*1.22, -.50, 1.10), (s*1.22, -.62, 1.06), (s*1.22, -.62, .98)], [.022, .020, .018, .016], IRON, 9, (1, 0, 0), 4)
        b.lathe([(0, 0), (.055, .01), (.085, .05), (.090, .07), (.075, .08), (.03, .08)], 12, IRON, mat=T3(s*1.22, -.62, .62), curve=2); b.lathe([(.10, 0), (.085, .03), (.04, .08), (.018, .10), (0, .11)], 12, IRON, mat=T3(s*1.22, -.62, .90)); b.torus((s*1.22, -.62, .90), .095, .012, BRASS, 16, 6)
        for k in range(4): a = TAU*(k + .5)/4; b.tube([(s*1.22 + math.cos(a)*.082, -.62 + math.sin(a)*.082, .69), (s*1.22 + math.cos(a)*.088, -.62 + math.sin(a)*.088, .91)], [.009, .009], IRON, 6, (1, 0, 0))
        spook(b, s*1.22, -.62, .69, .85)
        # Stone wings hold the skull.
        wing = [(.13, 1.72), (.24, 1.90), (.40, 1.88), (.60, 1.70), (.52, 1.66), (.50, 1.56), (.41, 1.61), (.35, 1.52), (.28, 1.61), (.20, 1.56)]
        w = [(s*x, z) for x, z in wing]; b.slab(w if s < 0 else w[::-1], face - .075, .09, BONE, .02, .012, 2)
        for q in ((.60, 1.70), (.50, 1.56), (.35, 1.52)): b.tube([(s*.17, face - .13, 1.76), (s*(.17 + q[0])/2, face - .14, (1.80 + q[1])/2 + .02), (s*q[0], face - .12, q[1])], [.020, .016, .008], BONE, 7, (0, 1, 0), 3)
    # The skull at the top of the arch.
    y = face - .17; b.ball((0, y, 1.82), 1, BONE, 24, 16, (.165, .15, .155)); b.ball((0, y - .035, 1.71), 1, BONE, 18, 10, (.105, .115, .085))
    for s in (-1, 1): b.ball((s*.062, y - .115, 1.80), 1, DARK, 14, 8, (.046, .045, .050)); b.ball((s*.062, y - .150, 1.798), 1, SPOOK, 10, 6, (.020, .014, .022)); b.ball((s*.105, y - .075, 1.745), 1, BONE, 10, 6, (.040, .050, .030))
    b.slab([(-.020, 1.735), (.020, 1.735), (0, 1.775)], y - .148, .03, DARK, .004, .004, 1)
    for k in range(6): b.box(((k - 2.5)*.029, y - .135 + .006*abs(k - 2.5), 1.665), (.024, .035, .050), (1, (.86, .82, .70), PLASTER), .008)
    # A moon on the top.
    b.lathe([(.07, 0), (.085, .03), (.045, .07), (.03, .12), (.05, .15), (0, .17)], 14, HEWN, mat=T3(0, -.02, 2.35), curve=2)
    arc = [(math.sin(a)*.115, -.02, 2.635 - math.cos(a)*.115) for a in [-2.35 + 4.7*k/16 for k in range(17)]]; b.tube(arc, [.034*math.sin(math.pi*k/16)**.7 for k in range(17)], BRASS, 10, (0, 1, 0))
    # Mist fills the opening. The ghosts walk out of it.
    ring = [(-W - .02, .02), (W + .02, .02)] + lancet(W + .02, H, R + .02, 8)
    for side in (-1, 1):
        for p, q in zip(ring, ring[1:] + ring[:1]):
            tri = [(0, .8), p, q] if side < 0 else [(0, .8), q, p]; b.quad([b.vert((x, .13 + .03*side, z)) for x, z in tri], (12, (.10, 1, .55), PLASTER), [(-side*x + 1.6, z) for x, z in tri])
def roof(b, ends=(0, BAY_)):
    y0, y1 = ends; L = y1 - y0; m = (y0 + y1)/2; slope = math.atan2(.98, 1.20)
    for s in (-1, 1):
        b.box((s*.96, m, .52), (.20, L, 1.04), HEWN, 0); b.box((s*1.0, m, .10), (.28, L, .20), DUSK, 0); b.box((s*1.0, m, 1.02), (.30, L, .08), DUSK, 0)
        b.box((s*.57, m, 1.42), (1.42, L, .05), DUSK, 0, Y(s*slope))
def vault(b):
    roof(b); slope = math.atan2(.98, 1.20)
    for s in (-1, 1):
        b.box((s*1.12, .60, .30), (.24, .26, .60), HEWN, .03); b.box((s*1.09, .60, .74), (.18, .22, .32), DUSK, .025); b.box((s*1.11, .60, .61), (.27, .29, .05), DUSK, .018)
        for y in (.21, .99):    # a small window with ghost light
            o = lancet(.085, .55, .16, 6); m = Z(s*math.pi/2); b.slab([(-.085, .36), (.085, .36)] + o, -1.065, .02, (3, (.05, .34, .24), PLASTER), .004, 0, 1, T3(0, y, 0) @ m)
            for k in range(-3, 6):    # lead bars cross in diamonds
                for f in (-1, 1):
                    P = [(f*u, .36 + k*.085 + (u + .085)*1.0) for u in (-.085, -.028, .028, .085)]; P = [(u, v) for u, v in P if .36 < v < .55 + math.sqrt(max(0, .16**2 - (abs(u) + .075)**2))]
                    if len(P) > 1: b.tube([T3(0, y, 0) @ m @ Vector((u, -1.079, v)) for u, v in P], [.0045]*len(P), IRON, 4, (s, 0, 0))
            b.tube([T3(0, y, 0) @ m @ Vector((x, -1.075, z)) for x, z in [(.10, .34)] + lancet(.10, .55, .18, 6) + [(-.10, .34)]], [.018]*15, HEWN, 7, (s, 0, 0))
        for row in range(7):    # rows of slate; the odd rows stand half a slate further
            for k in range(5):
                q = row*.198; tone = SLATE[(row*7 + k*5 + (s > 0)) % 3]; y = (k + .5 + .5*(row % 2))*.24; lift = .038 + .006*((row*3 + k*7) % 3)
                shape = [(-.113, .25), (-.113, .04), (-.082, -.018), (0, -.045), (.082, -.018), (.113, .04), (.113, .25)]
                at = T3(s*(1.24 - q*math.cos(slope)), y, 1.00 + q*math.sin(slope)) @ Z(s*math.pi/2) @ X(-(math.pi/2 - slope) + .09) @ Y(.02*((row + k*3) % 3 - 1)); b.slab(shape, -lift, .034, tone, .010, 0, 1, at)
    # An iron comb runs along the ridge.
    b.tube([(0, 0, 1.985), (0, BAY_, 1.985)], [.055, .055], DUSK, 10, (1, 0, 0)); b.tube([(0, 0, 2.065), (0, BAY_, 2.065)], [.012, .012], IRON, 7, (1, 0, 0))
    for k in range(6):
        y = (k + .5)*.2; b.tube([(0, y, 2.02), (0, y, 2.17)], [.012, .009], IRON, 7, (1, 0, 0)); b.ball((0, y, 2.18), 1, BRASS if k % 2 else IRON, 9, 6, (.022, .022, .034)); b.torus((0, y + .1, 2.065), .045, .009, IRON, 14, 5, Y(math.pi/2))
def crypt_end(b):    # the closed end, or the joint in the middle of a long crypt
    b.slab([(1.16, 0), (1.16, 1.10), (0, 2.12), (-1.16, 1.10), (-1.16, 0)], 0, .20, HEWN, .025, .01, 2)
    for s in (-1, 1): b.box((s*.60, 0, 1.66), (1.62, .34, .09), DUSK, .025, Y(s*math.atan2(1.02, 1.16))); b.box((s*1.16, 0, .52), (.26, .40, 1.04), HEWN, .03); b.box((s*1.16, 0, 1.06), (.32, .46, .08), DUSK, .025); b.ball((s*1.16, 0, 1.16), .085, HEWN, 14, 9)
    b.ball((0, 0, 2.28), .075, BRASS, 14, 9); b.lathe([(.09, 0), (.05, .05), (.03, .10)], 12, HEWN, mat=T3(0, 0, 2.12))
    for f in (-1, 1):
        b.torus((0, f*.10, 1.22), .26, .035, DUSK, 30, 8, X(math.pi/2)); b.ball((0, f*.09, 1.22), 1, (3, (.05, .34, .24), PLASTER), 24, 6, (.25, .02, .25))
        for k in range(6): a = TAU*k/6; b.tube([(0, f*.115, 1.22), (math.cos(a)*.25, f*.115, 1.22 + math.sin(a)*.25)], [.016, .016], HEWN, 7, (0, 1, 0))

PROPS = [chainring, hourglass, arrow, eye, bomb, lantern, door, leaf, post, candelabra, candles, books, chair, clock, urn, globe, grave, pumpkin, tree, topiary, crate, barrel, pillar, chest, organ, fence, stool, gate, vault, crypt_end]
if __name__ == '__main__':
    st = Stage('PROPS'); RESULT = []
    only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
    for i, fn in enumerate(PROPS):
        if only and fn.__name__ not in only: continue
        b = Build(1.0 if fn in (lantern, door, leaf, gate, vault) else .95); fn(b); me, n, v, wide = pack(b, os.path.join(OUT, fn.__name__ + '.bin'), reach=.9, rays=40, eye=1.40 if fn is clock else 0); print('MESH', fn.__name__, n, 'triangles', v, 'vertices, radius', wide); st.add(me, ((i % 7 - 3)*2.5, (1.5 - i//7)*3.0, 0)); RESULT.append((fn.__name__, n))
    st.shoot(os.path.join(OUT, 'sheet_props.jpg'), (0, -17, 17), (0, -.4, .6), 46, 1700, 1000)
    print(RESULT)
