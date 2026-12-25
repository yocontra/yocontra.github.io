# The lantern, the door and the furniture of the rooms.
import sys, os, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] if HERE not in sys.path else []
import kit; importlib.reload(kit); from kit import *; STONE_ = STONE
WORK = os.environ.get('ART_WORK') or os.path.join(HERE, '..', '..', '..', '..', '.spectral-art-work')
OUT = os.path.join(WORK, 'out'); os.makedirs(OUT, exist_ok=True)

WOOD = (4, (.23, .085, .035), WALNUT); WOOD2 = (4, (.36, .16, .06), WALNUT); PALE = (1, (.62, .55, .44), PLASTER); STONE = (1, (.30, .32, .36), STONE_); STONE2 = (1, (.19, .20, .25), STONE_)
BRASS = TRIM; IRON = (2, (.17, .18, .23), METAL); WAX = (1, (.88, .78, .58), PLASTER); RED = (1, (.40, .035, .05), VELVET); GREEN = (1, (.05, .20, .085), LEATHER); TEAL = (1, (.03, .20, .22), LEATHER)
SOOT = (1, (.02, .018, .03), LEATHER); LEAF = (1, (.09, .27, .10), VELVET); ORANGE = (4, (.85, .27, .03), PLASTER); BARK_ = (1, (.13, .085, .07), BARK); PAPER = (1, (.80, .72, .55), PLASTER); BLUEG = (3, (.25, .55, 1), PLASTER)
X = lambda a: Matrix.Rotation(a, 4, 'X')
Y = lambda a: Matrix.Rotation(a, 4, 'Y')
Z = lambda a: Matrix.Rotation(a, 4, 'Z')

PLANT, PENDULUM, FIRE_ = 4, 5, 6     # bones of furniture, see posed() in shaders/scene.wgsl
def flame(b, x, y, z, k=1.0):
    b.rig = (FIRE_, lambda p: smooth(z, z + .27*k, p.z)); b.lathe([(0, 0), (.045*k, .05*k), (.05*k, .10*k), (.022*k, .19*k), (0, .27*k)], 8, GLOW, mat=Matrix.Translation((x, y, z))); b.rig = (BODY, 1.0)
def stick(b, x, y, z, h, r=.06):
    b.lathe([(r*1.25, 0), (r*1.05, .04), (r, h*.6), (r*1.08, h), (r*.5, h-.01), (0, h-.02)], 9, WAX, mat=Matrix.Translation((x, y, z))); flame(b, x, y, z+h, r/.06)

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
        b.lathe([(.10, 0), (.16, .04), (.12, .09), (.10, .12), (.20, .22), (.215, .28), (.15, .37), (.17, .39), (0, .40)], 14, IRON, mat=Matrix.Translation((s*.98, 0, 1.68)), curve=2); flame(b, s*.98, 0, 2.02, 1.7)
        b.ball((s*.98, -.255, 1.06), 1, BRASS, 12, 7, (.085, .05, .11)); b.torus((s*.98, -.32, 1.00), .060, .013, BRASS, 16, 6, X(math.pi/2 - .3))
    pts = arch(.86, 1.30)
    for p, q in zip(pts, pts[1:]):
        c = ((p[0]+q[0])/2, 0, (p[1]+q[1])/2); b.box(c, (.40, .50, .30), STONE, .035, Y(-math.atan2(c[2]-1.30, c[0])))
    b.box((0, -.05, 2.24), (.36, .60, .42), STONE, .05); b.ball((0, -.36, 2.27), 1, SKIN, 10, 7, (.13, .10, .15))
    for s in (-1, 1): b.ball((s*.05, -.45, 2.29), .034, DARK, 6, 4)
    b.slab([(-.80, .03), (.80, .03)] + arch(.80, 1.28), .34, .04, BLUEG)

def post(b): b.lathe([(.17, 0), (.19, .06), (.10, .12), (.085, .5), (.13, .62), (.085, .74), (.10, .92), (.16, 1.0)], 8, WOOD)
def candelabra(b):
    b.lathe([(.26, 0), (.28, .04), (.12, .10), (.055, .20), (.085, .34), (.05, .46), (.05, 1.02), (.09, 1.08), (.05, 1.14), (.08, 1.20)], 10, BRASS); stick(b, 0, 0, 1.18, .28)
    for i in range(4):
        a = TAU*i/4 + .4; c, s = math.cos(a), math.sin(a)
        b.tube([(0, 0, .74), (c*.18, s*.18, .66), (c*.36, s*.36, .74), (c*.38, s*.38, .94)], [.035, .035, .035, .05], BRASS, 6, (0, 0, 1)); b.lathe([(.04, 0), (.10, .03), (.085, .05)], 8, BRASS, mat=Matrix.Translation((c*.38, s*.38, .93))); stick(b, c*.38, s*.38, .95, .22, .052)
def candles(b):
    for x, y, h, r in ((0, 0, .52, .12), (.24, .06, .32, .10), (-.10, .24, .22, .11), (-.20, -.12, .36, .085), (.10, -.22, .16, .10)): stick(b, x, y, 0, h, r)
def books(b):
    z = 0
    for i, (w, d, h, m) in enumerate(((.80, .58, .15, RED), (.72, .54, .12, TEAL), (.66, .50, .17, WOOD2), (.58, .42, .11, GREEN))):
        r = Z((-.12, .22, -.30, .14)[i]); b.box((0, 0, z+h/2), (w, d, h), m, .015, r); b.box((.035, 0, z+h/2), (w-.02, d+.012, h*.68), PAPER, .004, r); z += h
    stick(b, .04, .02, z, .16, .075)
def chair(b):
    for sx in (-1, 1):
        for sy in (-1, 1): b.lathe([(.035, 0), (.06, .12), (.045, .22)], 7, WOOD, mat=Matrix.Translation((sx*.40, sy*.36, 0)))
        b.box((sx*.50, -.02, .54), (.16, .84, .40), RED, .06); b.tube([(sx*.50, -.46, .76), (sx*.50, -.1, .79), (sx*.50, .36, .82)], [.085, .10, .09], RED, 8, (0, 0, 1)); b.ball((sx*.50, -.46, .76), .10, WOOD2, 9, 5)
    b.box((0, 0, .32), (1.0, .88, .22), RED, .05); b.box((0, -.04, .48), (.82, .76, .16), RED, .07)
    b.slab([(-.50, .40), (.50, .40), (.56, 1.10), (.40, 1.42), (.18, 1.54), (0, 1.58), (-.18, 1.54), (-.40, 1.42), (-.56, 1.10)], .40, .18, RED)
    b.tube([(-.56, .37, 1.08), (-.40, .37, 1.44), (0, .37, 1.62), (.40, .37, 1.44), (.56, .37, 1.08)], [.04, .05, .06, .05, .04], WOOD2, 7)
def clock(b):
    b.box((0, 0, .16), (.86, .58, .32), WOOD, .04); b.box((0, 0, .95), (.60, .42, 1.30), WOOD, .03); b.box((0, -.20, .95), (.38, .05, .98), DARK, .01); b.box((0, 0, 1.90), (.82, .54, .64), WOOD, .04)
    b.slab([(-.46, 2.20), (.46, 2.20), (.30, 2.36), (.12, 2.42), (0, 2.58), (-.12, 2.42), (-.30, 2.36)], 0, .50, WOOD2)
    b.lathe([(.25, 0), (.25, .03), (0, .04)], 18, PAPER, mat=Matrix.Translation((0, -.27, 1.90)) @ X(math.pi/2)); b.torus((0, -.29, 1.90), .26, .03, BRASS, 18, 5, X(math.pi/2))
    b.box((.0, -.325, 1.97), (.03, .02, .17), SOOT, .004); b.box((.05, -.325, 1.90), (.13, .02, .03), SOOT, .004)
    b.rig = (PENDULUM, 1.0); b.tube([(0, -.235, 1.40), (.06, -.235, .72)], [.015, .015], BRASS, 5); b.ball((.065, -.24, .66), 1, BRASS, 12, 5, (.10, .03, .10)); b.rig = (BODY, 1.0)
def urn(b):
    b.lathe([(.24, 0), (.26, .05), (.13, .12), (.10, .19), (.30, .36), (.36, .56), (.30, .74), (.20, .82), (.31, .92), (.33, .97), (.24, .95), (0, .88)], 18, TEAL); b.torus((0, 0, .60), .355, .025, BRASS, 18, 5)
    b.rig = (PLANT, lambda p: smooth(.9, 1.4, p.z)*.6)
    for i in range(7): a = TAU*i/7; r = .16 + .20*(i % 2); b.tube([(0, 0, .9), (math.cos(a)*r*.6, math.sin(a)*r*.6, 1.22), (math.cos(a)*r*1.3, math.sin(a)*r*1.3, 1.36)], [.025, .02, .012], LEAF, 5); b.ball((math.cos(a)*r*1.3, math.sin(a)*r*1.3, 1.37), .085, RED if i % 3 else SKIN, 7, 4)
def globe(b):
    b.lathe([(.32, 0), (.34, .05), (.14, .12), (.06, .20), (.09, .30), (.05, .44)], 12, WOOD); b.ball((0, 0, .82), .36, TEAL, 18, 10)
    for d, r in (((-.2, -.27, .92), .17), ((.18, -.25, .74), .14), ((.1, .28, .98), .19), ((-.28, .16, .70), .15)): b.ball(d, r, WOOD2, 9, 6)
    b.torus((0, 0, .82), .43, .028, BRASS, 24, 6, X(math.pi/2) @ Y(.4))
def grave(b):
    b.box((0, .02, .07), (.96, .46, .14), STONE2, .04); b.slab([(-.37, .12), (.37, .12), (.38, .74)] + [(math.cos(math.pi*i/8)*.38, .74 + math.sin(math.pi*i/8)*.34) for i in range(1, 8)] + [(-.38, .74)], 0, .20, STONE)
    b.box((0, -.11, .74), (.07, .03, .42), STONE2, .008); b.box((0, -.11, .81), (.28, .03, .07), STONE2, .008)
    for x, y in ((-.42, -.24), (.36, -.27), (.46, -.12)): b.ball((x, y, .05), 1, LEAF, 7, 4, (.13, .10, .09))
def pumpkin(b):
    b.lathe([(0, .02), (.22, .03), (.40, .16), (.45, .32), (.38, .50), (.20, .59), (0, .54)], 32, ORANGE, lambda a, t: (1 - .10*abs(math.sin(a*4))**.6*0 - .11*(1-abs(math.sin(a*4)))**2, 0))
    b.tube([(0, 0, .53), (.02, 0, .66), (.10, .02, .74)], [.065, .045, .05], LEAF, 7)
    for s in (-1, 1): b.ball((s*.15, -.385, .36), 1, GLOW, 3, 4, (.085, .06, .085), Z(s*.36) @ Y(math.pi*.5))
    b.ball((0, -.405, .20), 1, GLOW, 10, 4, (.17, .05, .045))
def tree(b):
    b.rig = (PLANT, lambda p: smooth(.5, 2.4, p.z))
    b.tube([(0, 0, 0), (.04, .02, .55), (-.08, .05, 1.15), (.06, 0, 1.75), (.0, .1, 2.3)], [.26, .17, .15, .10, 0], BARK_, 9)
    for i in range(6): a = TAU*i/6; b.tube([(0, 0, .16), (math.cos(a)*.26, math.sin(a)*.26, .06), (math.cos(a)*.5, math.sin(a)*.5, -.03)], [.12, .08, 0], BARK_, 6, (0, 0, 1))
    for a, z, l in ((.2, 1.0, .9), (2.5, 1.2, 1.0), (4.4, 1.35, .75), (1.4, 1.6, .7), (3.5, 1.75, .65), (5.4, 1.55, .85)):
        c, s = math.cos(a), math.sin(a); b.tube([(0, .03, z), (c*l*.45, s*l*.45, z+.16), (c*l*.72, s*l*.72, z+.46), (c*l, s*l, z+.58)], [.085, .06, .04, 0], BARK_, 6, (0, 0, 1)); b.tube([(c*l*.55, s*l*.55, z+.26), (c*l*.8 - s*.2, s*l*.8 + c*.2, z+.34)], [.035, 0], BARK_, 5, (0, 0, 1))
def topiary(b):
    b.rig = (PLANT, lambda p: smooth(.6, 1.7, p.z)*.6)
    b.lathe([(.26, 0), (.34, .36), (.38, .38), (.38, .44), (.30, .42), (0, .40)], 14, ORANGE); b.tube([(0, 0, .4), (0, 0, .9)], [.05, .05], BARK_, 6)
    r = random.Random(2)
    for z, R in ((.86, .36), (1.34, .25)): b.lathe([(math.cos(-math.pi/2 + math.pi*k/8)*R if 0 < k < 8 else 0, z + math.sin(-math.pi/2 + math.pi*k/8)*R) for k in range(9)], 14, LEAF, lambda a, t: (1 + r.uniform(-.09, .09), r.uniform(-.02, .02)))
def crate(b):
    b.box((0, 0, .36), (.70, .70, .70), WOOD2, .02)
    for s in (-1, 1):
        for z in (.07, .65): b.box((0, s*.35, z), (.76, .07, .12), WOOD, .015); b.box((s*.35, 0, z), (.07, .76, .12), WOOD, .015)
        for x in (-1, 1): b.box((x*.33, s*.35, .36), (.10, .07, .50), WOOD, .015)
def barrel(b):
    R = [(.30, 0), (.36, .20), (.385, .42), (.36, .64), (.30, .84), (.27, .82), (0, .80)]; b.lathe(R, 18, WOOD2, lambda a, t: (1 - .018*(math.sin(a*9) > 0), 0))
    for z, r in ((.13, .345), (.30, .383), (.54, .383), (.71, .345)): b.torus((0, 0, z), r, .022, IRON, 18, 4)
def pillar(b):
    b.box((0, 0, .11), (.86, .86, .22), STONE, .04); b.lathe([(.37, .22), (.39, .28), (.33, .34), (.29, .40), (.26, 1.9), (.33, 1.98), (.38, 2.06)], 24, STONE, lambda a, t: (1 - .055*(math.cos(a*12) > .3)*(.3 < t < .8), 0)); b.box((0, 0, 2.16), (.84, .84, .20), STONE, .04)
def chest(b):
    b.box((0, 0, .24), (1.0, .60, .46), WOOD2, .02); c = [(math.cos(math.pi*i/8)*.30, .46 + math.sin(math.pi*i/8)*.22) for i in range(9)]
    for x0, x1, k, m in ((-.5, .5, 1, WOOD2), (-.40, -.30, 1.05, BRASS), (.30, .40, 1.05, BRASS)):
        A = [b.vert((x0, y*k, z)) for y, z in c]; B = [b.vert((x1, y*k, z + (k-1)*.4)) for y, z in c]; b.quad(A[::-1], m); b.quad(B, m)
        for i in range(8): b.quad([A[i], A[i+1], B[i+1], B[i]], m)
        if m is BRASS: b.box(((x0+x1)/2, 0, .24), (.10, .635, .48), m, .01)
    b.box((0, -.315, .44), (.17, .06, .20), BRASS, .02); b.ball((0, -.35, .42), .03, DARK, 6, 4)
def organ(b):
    b.box((0, .10, .50), (1.7, .72, 1.0), WOOD, .04); b.box((0, -.42, .62), (1.5, .44, .10), WOOD2, .02); b.box((0, -.46, .69), (1.36, .28, .05), PAPER, .008)
    for i in range(17):
        if i % 7 not in (2, 6): b.box((-.64 + i*.08, -.40, .725), (.04, .16, .05), SOOT, .008)
    for i in range(9): x = (i-4)*.19; h = 1.0 + .13*(4-abs(i-4)) + .1*(i % 2); b.lathe([(.03, 0), (.075, .12), (.075, h), (.06, h), (0, h-.03)], 9, BRASS, mat=Matrix.Translation((x, .14, .98))); b.box((x, .06, 1.20), (.07, .03, .05), SOOT, .008)
    b.box((0, .14, 1.36), (1.76, .30, .10), WOOD2, .03)
def fence(b):
    for s in (-1, 1): b.lathe([(.075, 0), (.075, 1.0), (.11, 1.04), (.05, 1.10), (0, 1.24)], 7, IRON, mat=Matrix.Translation((s*.95, 0, 0)))
    for z in (.20, .84): b.box((0, 0, z), (1.9, .05, .06), IRON, .01)
    for i in range(7): x = -.72 + i*.24; b.tube([(x, 0, .08), (x, 0, .96)], [.022, .022], IRON, 5); b.lathe([(.022, 0), (.055, .05), (0, .18)], 5, IRON, mat=Matrix.Translation((x, 0, .94)))

def chainring(b):  # iron links around a bound ghost
    for i in range(10):
        a = TAU*i/10; b.torus((math.cos(a)*.405, math.sin(a)*.405, .40 + .03*math.sin(a*2)), .082, .026, IRON, 8, 4, Z(a + math.pi/2) @ X(math.pi/2 if i % 2 else .5) @ Matrix.Diagonal((1.35, .8, 1, 1)))
    b.box((0, -.44, .38), (.18, .08, .18), BRASS, .03); b.ball((0, -.485, .37), .030, DARK, 6, 4)
GOLD = (2, (1, .74, .30), METAL); ICE = (3, (.35, .75, 1), PLASTER); VIOLET = (3, (.75, .35, 1), PLASTER); FIRE = (3, (1, .35, .10), PLASTER); LIME = (3, (.45, 1, .45), PLASTER)
def hourglass(b):
    for z in (0, .42): b.lathe([(0, z), (.17, z), (.18, z+.03), (.17, z+.06), (0, z+.06)], 12, GOLD)
    b.lathe([(.12, .06), (.13, .13), (.03, .24), (.13, .35), (.12, .42)], 12, ICE)
def arrow(b):
    for x in (-.11, .15): b.slab([(x-.13, .24), (x+.09, .02), (x+.09, .16), (x, .24), (x+.09, .32), (x+.09, .46)], 0, .12, VIOLET)
def eye(b):
    b.ball((0, 0, .24), 1, SKIN, 14, 8, (.27, .12, .19)); b.ball((0, -.075, .24), 1, LIME, 12, 6, (.12, .07, .12)); b.ball((0, -.13, .24), 1, DARK, 8, 5, (.05, .03, .065)); b.torus((0, 0, .24), .245, .035, GOLD, 18, 5, X(math.pi/2) @ Matrix.Diagonal((1.08, .82, 1, 1)))
def bomb(b):
    b.ball((0, 0, .20), .20, DARK, 14, 8); b.lathe([(.07, .37), (.075, .43), (0, .43)], 8, GOLD); b.tube([(0, 0, .42), (.05, 0, .50), (.12, 0, .52)], [.02, .018, .015], BARK_, 5); b.ball((.14, 0, .53), .065, FIRE, 7, 5); b.torus((0, 0, .20), .205, .018, FIRE, 16, 4)

PROPS = [chainring, hourglass, arrow, eye, bomb, lantern, door, leaf, post, candelabra, candles, books, chair, clock, urn, globe, grave, pumpkin, tree, topiary, crate, barrel, pillar, chest, organ, fence]
if __name__ == '__main__':
    st = Stage('PROPS'); RESULT = []
    for i, fn in enumerate(PROPS):
        b = Build(1.0 if fn in (lantern, door, leaf) else 1.45); fn(b); me, n, v, wide = pack(b, os.path.join(OUT, fn.__name__ + '.bin'), reach=.9, rays=40, eye=1.40 if fn is clock else 0); print('MESH', fn.__name__, n, 'triangles', v, 'vertices, radius', wide); st.add(me, ((i % 7 - 3)*2.5, (1.5 - i//7)*3.0, 0)); RESULT.append((fn.__name__, n))
    st.shoot(os.path.join(OUT, 'sheet_props.jpg'), (0, -17, 17), (0, -.4, .6), 46, 1700, 1000)
    print(RESULT)
