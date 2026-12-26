# The five ghosts of the line, and the host who leads it. Run: blender -b --factory-startup -P tools/ghosts.py
import sys, os, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] if HERE not in sys.path else []
import kit; importlib.reload(kit); from kit import *
WORK = os.environ.get('ART_WORK') or os.path.join(HERE, '..', '..', '..', '..', '.spectral-art-work')
OUT = os.path.join(WORK, 'out'); os.makedirs(OUT, exist_ok=True)

SKIRT = [(0.35, 0.125), (0.40, 0.115), (0.42, 0.165), (0.405, 0.25), (0.375, 0.36), (0.345, 0.50)]
NECK = lambda p: smooth(.50, .72, p.z)      # the body follows the head softly
RED = (1, (.42, .03, .05), VELVET); ROSE = (1, (.62, .05, .10), VELVET); LEAD = (2, (.30, .32, .38), METAL); IVORY = (1, (.86, .80, .66), PLASTER)
X = lambda a: Matrix.Rotation(a, 4, 'X')
Y = lambda a: Matrix.Rotation(a, 4, 'Y')
Z = lambda a: Matrix.Rotation(a, 4, 'Z')

def feet(b, part, w=.088, l=.125):
    for s, bone in ((-1, FOOT_L), (1, FOOT_R)): b.rig = (bone, 1.0); b.ball((s*.155, -.27, .058), 1, part, 12, 7, (w, l, .064))
    b.rig = (BODY, 1.0)

def arms(b, part, hand, r=.075, drop=.0):
    """Short sleeves with a cuff and a round hand. They hang a little forward."""
    for s, bone in ((-1, ARM_L), (1, ARM_R)):
        b.rig = (bone, lambda p, s=s: smooth(.27, .34, abs(p.x)*.6 + (.62 - p.z)*.7))
        P = [(s*.25, -.02, .62), (s*.335, -.06, .54), (s*.365, -.13, .44 - drop), (s*.345, -.20, .37 - drop)]
        b.tube(P, [r*.9, r*1.05, r*1.1, r*1.35], part, 12, (0, 1, 0), 3); b.tube([P[-1], (s*.343, -.195, .378 - drop)], [r*1.35, r*.7], part, 12)
        b.rig = (bone, 1.0); b.ball((s*.335, -.225, .35 - drop), 1, hand, 10, 6, (.055, .058, .055)); b.ball((s*.30, -.245, .37 - drop), 1, hand, 7, 4, (.022, .03, .022))
    b.rig = (BODY, 1.0)

def sheet(b):   # the classic: a plain sheet with a knotted peak, stitches and a patch
    feet(b, DARK); b.rig = (HEAD, NECK)
    b.lathe(SKIRT + [(0.335, 0.64), (0.328, 0.76), (0.285, 0.88), (0.20, 0.97), (0.115, 1.02)], 50, CLOTH, folds(8, 0.13, 0.05, 3), curve=2)
    b.rig = (TOP, lambda p: smooth(.98, 1.16, p.z)); b.lathe([(.135, 1.005), (.10, 1.035), (.062, 1.06), (.085, 1.09), (.075, 1.125), (.03, 1.17), (0, 1.20)], 18, CLOTH, lambda a, t: (1 + .10*math.cos(a*5 + t*4), 0), curve=2)
    b.rig = (HEAD, 1.0); b.torus((0, 0, 1.056), .066, .017, IVORY, 18, 6, Y(.15))
    eyes(b, 0.302, 0.745, 0.125, 0.068, 0.104); b.ball((0, -0.332, 0.575), 1, DARK, 12, 7, (0.052, 0.045, 0.062))
    b.ball((.205, -.215, .60), 1, IVORY, 8, 5, (.055, .02, .05), Z(.75)); b.rig = (BODY, 1.0)
    for k in range(4): z = .30 + k*.036; b.tube([(-.215, -.335 + k*.004, z), (-.165, -.362 + k*.004, z + .012)], [.008, .008], DARK, 5)
    arms(b, CLOTH, CLOTH, .078)

def candle(b):  # melted wax on a brass holder, with a flame for hair
    b.lathe([(0, .02), (.40, .015), (.452, .045), (.46, .075), (.435, .07), (.36, .05), (0, .05)], 40, TRIM, curve=2); b.torus((.40, .17, .115), .062, .018, TRIM, 16, 7, X(math.pi/2) @ Y(-.4))
    b.rig = (HEAD, NECK); b.lathe([(0.41, 0.055), (0.415, 0.085), (0.36, 0.13), (0.325, 0.24), (0.305, 0.50), (0.30, 0.70), (0.308, 0.84), (0.298, 0.905), (0.25, 0.915), (0.20, 0.875), (0.10, 0.855), (0, 0.85)],
            44, WAX, lambda a, t: (1 + 0.09*max(0, 1 - t*3.2)*math.cos(a*7 + 1) + .012*math.cos(a*3 + t*6), 0.032*math.sin(a*3 + .6)*(smooth(.45, .7, t)*smooth(1, .8, t))), curve=2)
    r = random.Random(5)
    for i in range(11):    # wax drips that end in a drop
        a = TAU*i/11 + r.uniform(-.2, .2); l = r.uniform(.10, .38); w = r.uniform(.026, .046)
        if abs(((a + math.pi/2 + math.pi) % TAU) - math.pi) < .75: l *= .35
        x, y = math.cos(a)*.302, math.sin(a)*.302
        b.tube([(x*.86, y*.86, .905), (x*1.0, y*1.0, .875), (x*1.03, y*1.03, .86 - l*.5), (x*1.05, y*1.05, .85 - l), (x*1.02, y*1.02, .815 - l)], [w*.7, w, w*.85, w*1.3, 0], WAX, 9, (math.sin(a), -math.cos(a), 0), 2)
    b.rig = (HEAD, 1.0); b.ball((0, 0, .872), 1, GLOW, 18, 5, (.17, .17, .012)); b.tube([(0, 0, .84), (.012, 0, .93), (.004, 0, .99)], [.017, .015, .011], DARK, 7)
    b.rig = (TOP, lambda p: smooth(.90, 1.30, p.z)); b.lathe([(0, .925), (.075, .965), (.108, 1.04), (.092, 1.13), (.048, 1.23), (0, 1.36)], 18, GLOW, lambda a, t: (1 + .07*math.cos(a*3 + t*5), 0), curve=3)
    b.lathe([(0, .945), (.045, .98), (.058, 1.04), (.036, 1.12), (0, 1.20)], 10, (3, (1, .92, .66), PLASTER), curve=2, mat=Matrix.Translation((0, -.062, -.01)))
    eyes(b, .285, .655, .112, .058, .082, tilt=.30); b.rig = (HEAD, 1.0)
    for s in (-1, 1): b.tube([(s*.055, -.312, .765), (s*.115, -.300, .785), (s*.17, -.268, .765)], [.008, .02, .008], WAX, 8, (0, 0, 1), 2)
    b.ball((0, -.303, .50), 1, DARK, 14, 6, (.092, .035, .040)); b.ball((0, -.326, .485), 1, (1, (.55, .10, .08), VELVET), 9, 4, (.045, .018, .018)); arms(b, WAX, WAX, .062, .02)

def diver(b):   # a drowned diver: a painted round helmet with brass fittings, a hose and heavy boots
    feet(b, LEAD, .10, .135)
    b.lathe(SKIRT + [(0.345, 0.56), (0.28, 0.63)], 44, CLOTH, folds(7, 0.11, 0.045, 6), curve=2)
    b.torus((0, 0, .345), .378, .026, (1, (.36, .22, .10), LEATHER), 30, 7); b.box((0, -.392, .345), (.085, .03, .075), TRIM, .012)
    for a in (-2.35, -.8): b.box((math.cos(a)*.40, math.sin(a)*.40, .30), (.075, .05, .10), LEAD, .015, Z(a + math.pi/2))
    b.rig = (HEAD, lambda p: smooth(.54, .66, p.z)); b.lathe([(.24, .56), (.345, .565), (.365, .60), (.345, .64), (.29, .665), (.25, .66)], 34, TRIM, curve=2)
    for i in range(10): a = TAU*(i + .5)/10; b.ball((math.cos(a)*.327, math.sin(a)*.327, .652), .024, TRIM, 7, 4)
    b.rig = (HEAD, 1.0); b.ball((0, 0, .855), .318, PAINT, 34, 17); face = X(-.22)
    for k in (-.9, .9): b.torus((0, 0, .855), .320, .010, TRIM, 30, 5, Z(k) @ X(math.pi/2))
    b.torus((0, -.262, .862), .190, .040, TRIM, 30, 9, face @ X(math.pi/2))
    for i in range(8): a = TAU*(i + .5)/8; b.ball(Vector((0, -.262, .862)) + face @ Vector((math.cos(a)*.190, -.036, math.sin(a)*.190)), .017, LEAD, 6, 4)
    b.ball((0, -.238, .862), 1, DARK, 22, 9, (.182, .085, .182), face)
    b.rig = (EYES, 1.0)
    for s in (-1, 1): b.ball((s*.074, -.322, .885), 1, (3, (.55, 1, 1), PLASTER), 10, 6, (.036, .020, .060), face)
    b.rig = (HEAD, 1.0)
    for x in (-.062, .062): b.tube([Vector((0, -.262, .862)) + face @ Vector((x, -.045 - .02*math.cos(k), .178*math.sin(k))) for k in (-1.35, -.6, .2, .9, 1.35)], [.0085]*5, TRIM, 6, (1, 0, 0), 2)
    for s in (-1, 1): b.torus((s*.305, .01, .855), .082, .024, TRIM, 18, 7, Y(math.pi/2)); b.ball((s*.300, .01, .855), 1, DARK, 12, 5, (.03, .075, .075))
    b.lathe([(.10, 0), (.115, .03), (.07, .05), (.055, .10), (.075, .115), (.05, .135), (0, .14)], 14, TRIM, mat=Matrix.Translation((0, .03, 1.145)))
    b.rig = (TOP, lambda p: smooth(1.0, 1.0001, p.z)*smooth(0, .2, p.y)*.6); b.tube([(0, .10, 1.21), (0, .20, 1.25), (0, .32, 1.17), (0, .385, .98), (0, .36, .74), (0, .30, .60)], [.040]*6, LEAD, 10, (1, 0, 0), 5)
    arms(b, CLOTH, (1, (.42, .24, .10), LEATHER), .080)

def widow(b):   # a wide mourning hat with roses and a veil, pearls, lace and folded hands
    feet(b, DARK, .07); b.lathe(SKIRT + [(0.30, 0.60), (0.225, 0.665)], 52, CLOTH, folds(11, 0.10, 0.04, 9), curve=2)
    b.torus((0, 0, .140), .408, .024, SKIN, 60, 5, shape=lambda a: (1 + .035*math.cos(a*22), .014*math.cos(a*22)))
    b.rig = (HEAD, NECK); b.lathe([(.20, .63), (.225, .69), (.252, .78), (.258, .90), (.20, 1.03), (.10, 1.08)], 32, CLOTH, curve=2); b.rig = (BODY, 1.0)
    b.torus((0, 0, .655), .262, .055, SKIN, 48, 6, shape=lambda a: (1 + .05*math.cos(a*13), .018*math.cos(a*13)))
    for i in range(13): a = -math.pi*(i + .5)/13; b.ball((math.cos(a)*.285, math.sin(a)*.300 - .02, .615 - .075*math.sin(-a)), .0235, IVORY, 8, 5)
    tip = X(-.52) @ Y(.12); hat = Matrix.Translation((0, .065, .985)) @ tip; b.rig = (HEAD, 1.0)
    b.lathe([(.19, -.012), (.32, -.028), (.408, -.022), (.428, -.004), (.408, .012), (.30, .010), (.212, .030)], 46, CLOTH, lambda a, t: (1, .032*math.cos(a*2 + .4)*smooth(0, .35, t)*smooth(1, .7, t)), hat, 2)
    b.rig = (TOP, lambda p: smooth(1.02, 1.25, p.z)*.6); b.lathe([(.212, .02), (.205, .10), (.222, .185), (.205, .225), (.13, .240), (0, .222)], 32, CLOTH, mat=hat, curve=2); b.torus(hat @ Vector((0, 0, .062)), .213, .032, TRIM, 34, 7, tip)
    r = random.Random(4)
    for cx, cz, k in ((.155, .085, 1.0), (.060, .072, .74), (.215, .055, .62)):   # roses with layers of petals
        c = Vector((cx, -math.sqrt(max(0, .23**2 - cx*cx)) - .015, cz)); b.ball(hat @ c, .026*k, ROSE, 8, 5)
        for ring, n, R in ((0, 4, .026), (1, 6, .048)):
            for i in range(n): a = TAU*(i + ring*.5)/n; b.ball(hat @ (c + Vector((math.cos(a)*R*k, .010*ring - .006, math.sin(a)*R*k))), 1, ROSE, 8, 4, (.030*k, .013, .030*k), tip @ Y(-a) @ Z(.55))
    for a in (.3, 2.6): b.ball(hat @ Vector((.12 + math.cos(a)*.10, -.215, .075 + math.sin(a)*.05)), 1, (1, (.05, .20, .08), VELVET), 8, 4, (.045, .010, .020), tip @ Y(-a))
    eyes(b, .226, .800, .100, .060, .088, tilt=-.45); b.rig = (HEAD, 1.0); b.ball((0, -.248, .690), 1, (1, (.50, .02, .06), VELVET), 10, 6, (.036, .024, .020)); b.rig = (BODY, 1.0)
    for s, bone in ((-1, ARM_L), (1, ARM_R)):
        b.rig = (bone, lambda p: .5*smooth(.24, .33, abs(p.x))); b.tube([(s*.23, -.02, .60), (s*.325, -.10, .50), (s*.27, -.25, .425), (s*.10, -.365, .425)], [.066, .076, .074, .062], CLOTH, 12, (0, 0, 1), 3)
        b.rig = (bone, .25); b.torus((s*.085, -.372, .425), .052, .017, SKIN, 14, 5, Z(s*.35) @ Y(math.pi/2)); b.ball((s*.035, -.385, .43), 1, SKIN, 10, 6, (.055, .042, .045))

def jester(b):  # three curled horns with bells, a double ruff and a wide grin
    feet(b, (1, (.86, .62, .10), VELVET), .075, .13)
    for s, bone in ((-1, FOOT_L), (1, FOOT_R)): b.rig = (bone, 1.0); b.tube([(s*.155, -.36, .06), (s*.16, -.43, .085), (s*.16, -.435, .13)], [.045, .025, .012], (1, (.86, .62, .10), VELVET), 9, (1, 0, 0), 2); b.ball((s*.16, -.435, .145), .021, TRIM, 7, 5)
    b.rig = (BODY, 1.0); b.lathe(SKIRT + [(0.32, 0.575), (0.20, 0.64)], 44, CLOTH, folds(7, 0.12, 0.055, 12), curve=2)
    for i in range(3): b.ball((0, -.392 + i*.018, .20 + i*.115), 1, TRIM, 12, 7, (.032, .022, .032))
    for k, R, z, n in ((0, .405, .575, 12), (1, .335, .635, 10)):
        b.lathe([(.15, z), (R*.8, z - .022), (R, z - .006), (R, z + .008), (R*.8, z + .010), (.15, z + .035)], 60, IVORY if k == 0 else CLOTH, lambda a, t, n=n: (1 + .05*math.cos(a*n), .034*math.cos(a*n)*smooth(0, .5, t)*smooth(1, .5, t)*2))
    b.rig = (HEAD, 1.0); b.ball((0, 0, .86), 1, IVORY, 28, 15, (.288, .270, .262))
    lean = Matrix.Translation((0, 0, .93)) @ X(-.40) @ Matrix.Translation((0, 0, -.93))
    b.lathe([(.302, .965), (.292, 1.03), (.222, 1.115), (.10, 1.16), (0, 1.165)], 28, CLOTH, mat=lean, curve=2); b.torus(lean @ Vector((0, 0, .965)), .290, .032, TRIM, 34, 8, X(-.40))
    for i, a in enumerate((math.radians(5), math.radians(175), math.radians(90))):
        d = Vector((math.cos(a), math.sin(a), 0)); z = Vector((0, 0, 1)); b.rig = (TOP, lambda p: smooth(1.0, 1.32, p.z + abs(p.x)*.4))
        P = [lean @ (d*k + z*h) for k, h in ((.08, 1.03), (.19, 1.19), (.29, 1.265), (.375, 1.215), (.395, 1.10))]
        b.tube(P, [.165, .130, .098, .064, .026], (CLOTH, CLOTH, (1, (.86, .62, .10), VELVET))[i], 13, curve=4); b.rig = (TOP, .9)
        c = P[-1] - z*.035; b.ball(c, .050, TRIM, 13, 8); b.torus(c, .050, .008, TRIM, 14, 5); b.ball(c - z*.045, .012, DARK, 5, 3)
    eyes(b, .246, .885, .112, .054, .082); b.rig = (HEAD, 1.0)
    for s in (-1, 1): b.ball((s*.185, -.196, .800), 1, RED, 10, 5, (.042, .016, .034), Z(s*.75)); b.lathe([(.020, 0), (.012, .05), (0, .085)], 6, RED, mat=Matrix.Translation((s*.118, -.262, .965)) @ X(.25))
    n = 11; U = [(-.66 + 1.32*i/(n-1)) for i in range(n)]; pts = [(math.sin(u)*.285, -math.cos(u)*.262, .728 + .085*(abs(u)/.62)**2) for u in U]
    b.tube(pts, [0] + [.018 + .016*math.cos(u*2.2) for u in U[1:-1]] + [0], DARK, 9, curve=2)
    for u in (-.38, -.23, -.08, .08, .23, .38): b.box((math.sin(u)*.300, -math.cos(u)*.283, .737 + .085*(abs(u)/.62)**2), (.030, .012, .024), IVORY, .005, Z(u))
    arms(b, CLOTH, IVORY, .074)

def host(b):    # the boss: a tall hat, a cape with a high collar, a white shirt, one eyeglass and a cane
    VEL = (1, (.075, .018, .11), VELVET); LINING = (1, (.62, .03, .06), VELVET); feet(b, DARK, .085, .15)
    b.lathe(SKIRT + [(0.325, 0.62), (0.25, 0.70)], 54, VEL, folds(9, 0.13, 0.05, 21), curve=2)
    b.lathe([(.12, .20), (.20, .36), (.19, .55), (.13, .70)], 20, IVORY, mat=Matrix.Translation((0, -.225, 0)) @ Matrix.Diagonal((1, .85, 1, 1)), curve=3)
    for i in range(3): b.ball((0, -.402 + i*.014, .33 + i*.095), .020, TRIM, 9, 6)
    for s in (-1, 1): b.ball((s*.058, -.375, .665), 1, LINING, 12, 6, (.062, .030, .042), Y(s*.25))
    b.ball((0, -.392, .665), .026, TRIM, 9, 6)
    n = 26; inner, outer, low, back = [], [], [], []       # the collar stands open at the front
    for i in range(n):
        a = -math.pi/2 + .62 + (TAU - 1.24)*i/(n-1); h = 1.0 - .17*abs(math.sin((a - math.pi/2)/2))**2 + .05*math.cos(a*4); c, q = math.cos(a), math.sin(a)
        low.append(b.vert((c*.235, q*.235, .64))); inner.append(b.vert((c*.395, q*.395, h - .02))); outer.append(b.vert((c*.425, q*.425, h))); back.append(b.vert((c*.262, q*.262, .635)))
    b.grid([low, inner], LINING, 2.2, [0, .4], False); b.grid([inner, outer], TRIM, 2.2, [0, .03], False); b.grid([outer, back], VEL, 2.2, [0, .4], False)
    b.rig = (HEAD, 1.0); b.ball((0, 0, .885), 1, SKIN, 30, 16, (.262, .250, .262)); b.ball((0, -.262, .868), 1, SKIN, 10, 7, (.036, .058, .038))
    eyes(b, .222, .925, .098, .056, .076, tilt=.25); b.rig = (HEAD, 1.0)
    b.torus((.098, -.262, .925), .080, .0115, TRIM, 26, 7, Z(-.36) @ X(math.pi/2)); b.tube([(.175, -.235, .90), (.215, -.215, .80), (.20, -.25, .70)], [.005]*3, TRIM, 5, curve=3)
    for s in (-1, 1):
        b.tube([(0, -.285, .812), (s*.075, -.285, .795), (s*.155, -.250, .815), (s*.200, -.215, .872), (s*.165, -.232, .895)], [.022, .036, .026, .013, 0], DARK, 10, (0, 0, 1), 4)
        b.tube([(s*.05, -.250, 1.015), (s*.11, -.245, 1.030), (s*.16, -.205, 1.000)], [.010, .018, .006], DARK, 8, (0, 0, 1), 2)
    b.tube([(0, -.225, .765), (0, -.262, .735), (0, -.270, .690)], [.022, .020, 0], DARK, 9, (1, 0, 0), 2)
    tip = X(-.16) @ Y(-.10); hat = Matrix.Translation((0, .02, 1.055)) @ tip
    b.lathe([(.22, -.015), (.34, .000), (.392, .035), (.385, .048), (.32, .020), (.232, .018)], 40, VEL, mat=hat, curve=2); b.rig = (TOP, .5)
    b.lathe([(.232, .012), (.222, .12), (.228, .27), (.262, .385), (.25, .405), (.12, .400), (0, .398)], 36, VEL, mat=hat, curve=2); b.torus(hat @ Vector((0, 0, .060)), .231, .036, LINING, 34, 8, tip); b.box(hat @ Vector((0, -.262, .062)), (.090, .022, .075), TRIM, .012, tip)
    arms(b, VEL, IVORY, .080); b.rig = (ARM_R, 1.0); b.tube([(.355, -.26, .02), (.355, -.255, .58)], [.0165, .0165], DARK, 9); b.ball((.355, -.255, .60), .042, TRIM, 14, 9)

COLORS = {candle: ((1, .43, .09), .655), diver: ((.05, .55, .85), .885), widow: ((.50, .16, .85), .80), jester: ((.90, .10, .24), .885), sheet: ((.30, .80, .32), .745), host: ((.5, .1, .6), .925)}
if __name__ in ('__main__', 'art'):
    st = Stage('GHOSTS')
    for i, (fn, (col, eye)) in enumerate(COLORS.items()):
        b = Build(.42); fn(b); print('MESH far', fn.__name__, *pack(b, os.path.join(OUT, fn.__name__ + '_far.bin'), col, eye=eye, rays=8)[1:])
        b = Build(1.0); fn(b); me, n, v, wide = pack(b, os.path.join(OUT, fn.__name__ + '.bin'), col, eye=eye); st.add(me, ((i - 2.5)*1.2, 0, 0), -.30); print('MESH', fn.__name__, n, 'triangles', v, 'vertices, radius', wide)
    st.shoot(os.path.join(OUT, 'sheet_ghosts.jpg'), (0, -5.6, 5.2), (0, 0, .60), 46, 1800, 640)
