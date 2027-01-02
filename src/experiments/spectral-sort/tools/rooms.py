# The walls of the rooms. One bay is 3.2 wide and stands on the floor at y = 0. The room is on the side of -Y.
import sys, os, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] if HERE not in sys.path else []
import kit; importlib.reload(kit); from kit import *
import props; from props import PLANT, OUT, X, Y, Z, WOOD, WOOD2, STONE, STONE2, BRASS, IRON, RED, GREEN, TEAL, SOOT, LEAF, BARK_, PAPER, flame, stick, scroll, petals

W = 3.2; H = 5.8; RAIL = 1.5
PAPERED = (7, (1, 1, 1), PLASTER)     # the shader draws a damask pattern in the colors of the room
TILED = (8, (.66, .74, .72), PLASTER)  # glazed tiles
GLASS = (10, (.10, .22, .48), PLASTER)  # glass; the shader draws the night behind it
MOON = (10, (.55, .80, 1.0), PLASTER)
MIRROR = (11, (.36, .44, .56), PLASTER)  # the shader draws a dim room with candles in it
DEEP = (4, (.115, .040, .020), WALNUT); DARKW = (1, (.10, .055, .035), WALNUT); GILT = BRASS; PLASTER_ = (1, (.42, .38, .36), PLASTER)
COAL = (1, (.03, .022, .025), STONE_ if 'STONE_' in globals() else 3); EMBER = (3, (1, .34, .06), PLASTER); MARBLE = (4, (.46, .42, .40), PLASTER); BRICK = (1, (.24, .10, .07), 3); COPPER = (2, (.78, .30, .14), METAL)
GREENM = (2, (.10, .26, .20), METAL); WHITEI = (1, (.50, .56, .54), PLASTER)
rnd = random.Random(7)

def face(b, x0, x1, z0, z1, y, part, unit=False):
    """A flat piece of wall that looks into the room."""
    vs = [b.vert(p) for p in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))]
    b.quad(vs, part, [(x0 + W/2, z0), (x1 + W/2, z0), (x1 + W/2, z1), (x0 + W/2, z1)] if unit else None)

def disc(b, x, y, z, R, part, n=32):
    """A round pane that looks into the room."""
    at = lambda a, r: (x + math.cos(a)*r, z + math.sin(a)*r)
    for i in range(n):
        q = [(x, z), at(TAU*i/n, R), at(TAU*(i + 1)/n, R)]; b.quad([b.vert((u, y, v)) for u, v in q], part, [(u + W/2, v) for u, v in q])

def molding(b, z, steps, part, x0=-W/2, x1=W/2):
    """A long profile along the wall. steps: (distance from the wall, height) from the bottom up."""
    rows = [[b.vert((x, -d, z + h)) for x in (x0, x1)] for d, h in steps]; old = b.smooth; b.smooth = False
    for a, c in zip(rows, rows[1:]): b.quad([a[0], a[1], c[1], c[0]], part)
    b.smooth = old

def rails(b, x0, x1, z0, z1, y, t, d, part, bevel=.012):
    """Four rails with a slope to the inside."""
    for c, s in ((((x0 + x1)/2, y, z0 + t/2), (x1 - x0, d, t)), (((x0 + x1)/2, y, z1 - t/2), (x1 - x0, d, t)), ((x0 + t/2, y, (z0 + z1)/2), (t, d, z1 - z0 - 2*t)), ((x1 - t/2, y, (z0 + z1)/2), (t, d, z1 - z0 - 2*t))): b.box(c, s, part, bevel, n=1)

def raised(b, x0, x1, z0, z1, y, part, up=.04, slope=.09):
    """A field with a sloped edge, as carpenters make it."""
    a = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]; c = [(x0 + slope, z0 + slope), (x1 - slope, z0 + slope), (x1 - slope, z1 - slope), (x0 + slope, z1 - slope)]
    A = [b.vert((x, y, z)) for x, z in a]; C = [b.vert((x, y - up, z)) for x, z in c]; old = b.smooth; b.smooth = False
    for i in range(4): j = (i + 1) % 4; b.quad([A[i], A[j], C[j], C[i]], part)
    b.quad(C, part); b.smooth = old

def wainscot(b, wood=DEEP, x0=-W/2, x1=W/2, n=2):
    face(b, x0, x1, 0, RAIL, 0, wood); w = (x1 - x0)/n
    for i in range(n):
        a = x0 + i*w; rails(b, a, a + w, .28, RAIL - .02, -.03, .15, .07, wood); raised(b, a + .20, a + w - .20, .50, RAIL - .24, -.005, wood)
    molding(b, 0, [(.13, 0), (.13, .20), (.09, .25), (.07, .29), (.02, .30)], wood, x0, x1)
    molding(b, RAIL - .05, [(.02, -.03), (.06, 0), (.11, .03), (.13, .07), (.12, .11), (.05, .12), (.05, .15), (.01, .16)], wood, x0, x1)

def cornice(b, part=PLASTER_, gold=True):
    molding(b, H - .75, [(.0, 0), (.05, .02), (.06, .08), (.10, .11), (.10, .20), (.14, .22), (.14, .40), (.26, .46), (.34, .58), (.36, .64), (.36, .72), (.42, .75)], part)
    for i in range(12): b.box((-W/2 + W*(i + .5)/12, -.19, H - .46), (.13, .11, .13), part, .015, n=1)
    if gold: molding(b, H - 1.0, [(.0, 0), (.035, .015), (.035, .055), (0, .07)], GILT)

def pilaster(b, x=-W/2, wood=DEEP, half=.17):
    """It hides the joint between two bays."""
    b.box((x, -.09, .16), (half*2 + .16, .30, .32), wood, .02, n=1); b.box((x, -.06, 2.6), (half*2, .20, 4.6), wood, .02, n=1)
    for k in (-1, 0, 1): b.box((x + k*.095, -.165, 2.75), (.035, .03, 3.5), wood, .012, n=1)
    b.box((x, -.09, 4.72), (half*2 + .10, .28, .10), GILT, .02, n=1); b.box((x, -.11, 4.92), (half*2 + .16, .32, .30), wood, .03, n=1)
    for s in (-1, 1): b.torus((x + s*.15, -.27, 4.94), .055, .024, GILT, 10, 5, X(math.pi/2))

def papered(b, x0=-W/2, x1=W/2, z0=RAIL, z1=H - .7): face(b, x0, x1, z0, z1, 0, PAPERED, True)

def sconce_at(b, x, z):
    b.ball((x, -.05, z), 1, GILT, 12, 7, (.11, .05, .20)); 
    for s in (-1, 1):
        b.tube([(x, -.08, z - .06), (x + s*.12, -.20, z - .16), (x + s*.24, -.26, z - .08), (x + s*.25, -.27, z + .02)], [.02, .022, .02, .016], GILT, 7, curve=3)
        b.lathe([(0, 0), (.05, .01), (.085, .05), (.075, .06), (0, .05)], 10, GILT, mat=Matrix.Translation((x + s*.25, -.27, z + .01))); stick(b, x + s*.25, -.27, z + .06, .20, .036)

def wall_panel(b): wainscot(b); papered(b); pilaster(b); cornice(b); sconce_at(b, 0, 3.05)

CARVED = [(.115, -.0), (.115, .05), (.100, .068), (.085, .070), (.078, .090), (.050, .135), (.022, .150), (.004, .138), (-.006, .112), (-.022, .104), (-.034, .112), (-.046, .104), (-.054, .080), (-.075, .062), (-.080, .030)]
def carved(b, x, z, w, h, y=0, k=1.0, part=GILT):
    """A picture frame with one carved profile and mitred corners, a row of beads and a leaf on each corner. w and h: the opening and a bit more."""
    rows = [[b.vert((x + sx*(w/2 + o*k), y - d*k, z + sz*(h/2 + o*k))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for o, d in CARVED]; up = [0]
    for p, q in zip(CARVED, CARVED[1:]): up.append(up[-1] + math.dist(p, q)*k)
    for i in range(4):
        j = (i + 1) % 4; L = (w, h, w, h)[i]/1.7
        for a, c, u, v in zip(rows, rows[1:], up, up[1:]): b.quad([a[i], a[j], c[j], c[i]], part, [(0, u/1.7 + i*.3), (L, u/1.7 + i*.3), (L, v/1.7 + i*.3), (0, v/1.7 + i*.3)])
    for side in range(4):
        L = (w, h)[side % 2]; n = max(4, round(L/(.062*k))); e = (h, w)[side % 2]/2 - .014*k
        for i in range(n):
            t = ((i + .5)/n - .5)*L; s = 1 if side < 2 else -1; b.ball((x + (t if side % 2 == 0 else s*e), y - .104*k, z + (s*e if side % 2 == 0 else t)), .013*k, part, 6, 4)
    for sx in (-1, 1):
        for sz in (-1, 1):
            at = Vector((x + sx*(w/2 + .030*k), y - .125*k, z + sz*(h/2 + .030*k))); b.ball(at + Vector((0, -.02*k, 0)), 1, part, 10, 7, (.036*k, .034*k, .036*k))
            for a in (-1.15, -.45, .45, 1.15): d = Vector((-sx*math.cos(a + math.pi/4), 0, -sz*math.sin(a + math.pi/4))); m = Matrix.Rotation(math.atan2(-d.z, d.x), 4, 'Y'); b.ball(at + d*.080*k, 1, part, 10, 6, (.062*k, .026*k, .022*k), m)

def portrait(b, x, z, w, h, seed):
    r = random.Random(seed); y = -.10
    b.box((x, y + .05, z), (w, .10, h), DARKW, .01, n=1); carved(b, x, z, w - .10, h - .10, -.02, min(1.0, .55 + .35*w))
    # The shader paints the person. The coordinates give the number of the picture.
    x0, x1, z0, z1 = x - w/2 + .1, x + w/2 - .1, z - h/2 + .1, z + h/2 - .1; u = seed*2
    b.quad([b.vert((p, y - .015, q)) for p, q in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))], (13, (1, 1, 1), LEATHER), [(u, 0), (u + 1, 0), (u + 1, 1), (u, 1)])

def wall_portrait(b): wainscot(b); papered(b); pilaster(b); cornice(b); portrait(b, 0, 3.2, 1.35, 1.85, 3)
def wall_portraits(b):
    wainscot(b); papered(b); pilaster(b); cornice(b); portrait(b, -.72, 3.45, .95, 1.25, 4); portrait(b, .62, 3.0, 1.05, 1.45, 5); portrait(b, .62, 4.35, .6, .62, 6)

def curtain(b, x, s, z1, part=RED, w=.62):
    """A heavy curtain that is tied to the side. s is the side of the window where it hangs."""
    cols = 22; rows = []; hs = [k/16 for k in range(17)]
    for t in hs:
        z = .06 + (z1 - .06)*t; tie = .36; k = 1 - .62*math.exp(-((t - tie)/.13)**2) if t > tie else .38 + .30*(1 - math.exp(-((t - tie)/.16)**2)); row = []
        for i in range(cols):
            u = i/(cols - 1); fold = math.sin(u*TAU*4.5 + math.sin(t*5)*.35); row.append(b.vert((x + s*(w*(1 - u*k) - w*.05), -.24 - .055*fold*(.55 + .45*k) - .05*(1 - k), z)))
        rows.append(row)
    if s > 0: rows = [r[::-1] for r in rows]    # the front looks into the room
    b.grid(rows, part, 1.6, [t*z1 for t in hs], wrap=False)
    b.tube([(x + s*w*1.02, -.20, z1*.40), (x + s*w*.82, -.35, z1*.355), (x + s*w*.60, -.33, z1*.35), (x + s*w*.52, -.18, z1*.37)], [.028]*4, GILT, 7, curve=3); b.ball((x + s*w*.72, -.36, z1*.30), 1, GILT, 9, 6, (.045, .045, .10))

def panes(b, x0, x1, z0, z1, y, nx, nz, bar, part, arch=False, glass=GLASS):
    """Glass and bars."""
    for i in range(nx):
        for j in range(nz):
            a0, a1 = x0 + (x1 - x0)*i/nx, x0 + (x1 - x0)*(i + 1)/nx; c0, c1 = z0 + (z1 - z0)*j/nz, z0 + (z1 - z0)*(j + 1)/nz; face(b, a0, a1, c0, c1, y, glass, True)
    for i in range(1, nx): b.box((x0 + (x1 - x0)*i/nx, y - .03, (z0 + z1)/2), (bar, .06, z1 - z0), part, .01, n=1)
    for j in range(1, nz): b.box(((x0 + x1)/2, y - .025, z0 + (z1 - z0)*j/nz), (x1 - x0, .05, bar), part, .01, n=1)

def wall_window(b):
    x = 1.02; z0 = .62; z1 = 4.75
    for s in (-1, 1): papered(b, *((-W/2, -x) if s < 0 else (x, W/2))); wainscot(b, x0=-W/2 if s < 0 else x, x1=-x if s < 0 else W/2, n=1)
    face(b, -x, x, 0, z0, 0, DEEP); raised(b, -x + .15, x - .15, .32, z0 - .04, -.005, DEEP, .03, .05); face(b, -x, x, z1, H - .7, 0, PAPERED, True)
    molding(b, 0, [(.13, 0), (.13, .20), (.07, .29), (.02, .30)], DEEP, -x, x)
    b.box((0, -.10, z0), (x*2 + .2, .34, .08), WOOD, .02, n=2); rails(b, -x, x, z0, z1, -.02, .13, .16, WOOD, .02); panes(b, -x + .12, x - .12, z0 + .1, z1 - .1, .10, 3, 6, .045, WOOD)
    b.box((0, .0, z0 + 2.6), (x*2 - .2, .10, .10), WOOD, .015, n=1)
    b.tube([(-1.5, -.26, z1 + .16), (1.5, -.26, z1 + .16)], [.045, .045], GILT, 10, (0, 0, 1))
    for s in (-1, 1): b.ball((s*1.55, -.26, z1 + .16), .10, GILT, 12, 8); curtain(b, s*.78, s, z1 + .12)
    # A short draped cloth covers the rod.
    for k in range(3):
        cx = -.94 + k*.94; rows = []
        for j in range(6): t = j/5; rows.append([b.vert((cx + (i/10 - .5)*1.02, -.30 - .06*math.sin(math.pi*i/10) - .03*math.cos(t*9), z1 + .22 - t*(.20 + .42*math.sin(math.pi*i/10)**.8))) for i in range(11)])
        b.grid(rows[::-1], RED, 1.0, [j*.12 for j in range(6)], wrap=False); b.tube([(cx + (i/10 - .5)*1.02, -.33 - .06*math.sin(math.pi*i/10), z1 + .02 - .42*math.sin(math.pi*i/10)**.8) for i in range(11)], [.018]*11, GILT, 5)
    pilaster(b); cornice(b)

def fire(b, x, y, z, w):
    # Logs on a bed of embers, one across the others. The ends show the pale cut.
    for p, q, r in (((-.44, .10, .06), (.40, .06, .07), .062), ((-.38, -.07, .06), (.45, -.04, .06), .058), ((-.30, .10, .17), (.24, -.08, .15), .052), ((.34, .10, .15), (-.10, -.02, .22), .042)):
        P, Q = (Vector((x + c[0]*w, y + c[1], z + c[2])) for c in (p, q)); M = (P + Q)/2 + Vector((0, .01, .012)); b.tube([P, P.lerp(M, .5), M, M.lerp(Q, .5), Q], [r*.92, r*1.06, r*.96, r*1.05, r*.9], BARK_, 12, (0, 1, 0), 2)
        for e, o in ((P, Q), (Q, P)): d = (e - o).normalized(); b.tube([e, e + d*.008, e + d*.010], [r*.9, r*.84, 0], PAPER, 12, (0, 1, 0))
    for i in range(26): a = i*2.4; k = (i/26)**.5; b.ball((x + math.cos(a)*w*.42*k, y + math.sin(a)*.13*k, z + .012), 1, EMBER if i % 3 else COAL, 7, 5, (.036, .030, .022), Z(a))
    for u, v, k in ((-.27, .05, 2.5), (-.03, .07, 3.7), (.24, .05, 2.8), (-.15, -.04, 2.0), (.12, -.05, 2.3), (.36, -.02, 1.5), (-.39, -.01, 1.4)): flame(b, x + u*w, y + v, z + .13, k)

def mantel_clock(b, x, y, z):
    """A small clock with a round face between two columns."""
    at = lambda u, v: (x + u, y - .118, z + v); INK = (1, (.02, .015, .02), LEATHER)
    b.box((x, y, z + .025), (.50, .24, .05), WOOD, .015); b.box((x, y, z + .20), (.32, .19, .32), WOOD, .02); b.box((x, y, z + .375), (.46, .24, .035), WOOD, .012)
    b.ball((x, y, z + .39), 1, WOOD, 20, 8, (.17, .10, .095)); b.lathe([(.03, 0), (.018, .02), (.032, .05), (.012, .085), (0, .11)], 12, GILT, mat=Matrix.Translation((x, y, z + .475)), curve=2)
    for s in (-1, 1): b.lathe([(.030, 0), (.030, .02), (.020, .035), (.019, .27), (.031, .285), (.031, .31)], 14, GILT, mat=Matrix.Translation((x + s*.195, y - .06, z + .05))); b.ball((x + s*.21, y - .02, z + .42), .026, GILT, 10, 7)
    b.lathe([(0, 0), (.112, 0), (.118, .004)], 32, (4, (.80, .74, .60), PLASTER), mat=Matrix.Translation(at(0, .21)) @ X(math.pi/2)); b.torus(at(0, .21), .122, .013, GILT, 36, 8, X(math.pi/2))
    for i in range(12): a = TAU*i/12; b.box(at(math.sin(a)*.092, .21 + math.cos(a)*.092), (.006 + .004*(i % 3 == 0), .012, .026), INK, .001, Y(a), 1)
    for a, l, t in ((-.95, .060, .011), (.62, .088, .007)): b.box((x + math.sin(a)*l*.42, y - .128, z + .21 + math.cos(a)*l*.42), (t, .006, l), INK, .001, Y(a), 1)
    b.ball(at(0, .21), 1, GILT, 10, 6, (.012, .014, .012))

def wall_fire(b):
    x = .72; z1 = 1.42
    for s in (-1, 1): wainscot(b, x0=-W/2 if s < 0 else 1.15, x1=-1.15 if s < 0 else W/2, n=1)
    papered(b); 
    # The hearth: a dark hole with bricks, a frame of marble and a carved shelf.
    for q in ((-x, .55, -x, 0), (x, 0, x, .55)): b.quad([b.vert(p) for p in ((q[0], q[1], .08), (q[2], q[3], .08), (q[2], q[3], z1), (q[0], q[1], z1))], COAL)
    face(b, -x, x, .08, z1, .50, COAL); b.quad([b.vert(p) for p in ((-x, 0, z1), (-x, .55, z1), (x, .55, z1), (x, 0, z1))], COAL)
    for j in range(5):
        for i in range(5): b.box((-x + .14 + i*.29 + (j % 2)*.10, .47, .2 + j*.24), (.26, .08, .20), BRICK, .015, n=1)
    for s in (-1, 1): b.box((s*.95, -.12, .75), (.44, .30, 1.5), MARBLE, .025); b.box((s*.95, -.28, .72), (.26, .06, 1.05), MARBLE, .02); b.box((s*.95, -.15, .10), (.52, .40, .20), MARBLE, .03); scroll(b, (s*.95, -.33, 1.40), .10, 1.6, .05, GILT)
    b.box((0, -.12, 1.60), (2.34, .32, .36), MARBLE, .025); raised(b, -.62, .62, 1.47, 1.73, -.285, MARBLE, .03, .04); petals(b, (0, -.34, 1.60), .10, GILT, GILT, rnd)
    b.box((0, -.20, 1.84), (2.66, .52, .12), MARBLE, .035, n=3); b.box((0, -.42, .05), (2.5, .86, .10), MARBLE, .03)
    fire(b, 0, .16, .10, .95)
    for s in (-1, 1): b.lathe([(.0, 0), (.09, 0), (.05, .06), (.03, .2), (.05, .30), (.03, .42), (.055, .50), (0, .56)], 10, BRASS, mat=Matrix.Translation((s*.48, -.10, .10)), curve=2)
    for i in range(9): b.tube([(-.44 + i*.11, -.12, .16), (-.44 + i*.11, -.12, .42)], [.012, .012], IRON, 5)
    b.tube([(-.5, -.12, .42), (.5, -.12, .42)], [.018, .018], BRASS, 6, (0, 0, 1))
    # On the shelf: a mirror, a clock and candles.
    face(b, -.86, .86, 2.18, 4.52, -.04, MIRROR, True); carved(b, 0, 3.35, 1.80, 2.42, -.02, 1.1); petals(b, (0, -.16, 4.60), .16, GILT, GILT, rnd)
    for s in (-1, 1): scroll(b, (s*.30, -.13, 4.66), .13, 1.7, .05, GILT, flip=s); stick(b, s*1.10, -.22, 1.90, .34, .05); stick(b, s*.92, -.25, 1.90, .22, .045)
    mantel_clock(b, 0, -.20, 1.90)
    pilaster(b); cornice(b)

COVERS = [(1, c, LEATHER) for c in ((.22, .03, .035), (.03, .09, .07), (.03, .05, .15), (.16, .08, .03), (.10, .03, .09), (.20, .13, .05), (.05, .045, .05), (.11, .015, .02))]
def spine(b, w, d, h, m, at, bands):
    """One book: a round back, a top that shows its pages and two gold lines."""
    old = b.smooth; P = [(-w/2, -d*.5 + .02), (-w*.28, -d/2), (w*.28, -d/2), (w/2, -d*.5 + .02)]; row = lambda z, e=0: [b.vert(at @ Vector((x*(1 + e), y - e*.05, z))) for x, y in P]
    lo, hi = row(-h/2), row(h/2)
    for i in range(3): b.quad([lo[i], lo[i+1], hi[i+1], hi[i]], m)
    b.smooth = False; back = [b.vert(at @ Vector((x, d/2, h/2))) for x in (-w/2, w/2)]; b.quad([hi[0], hi[1], hi[2], hi[3], back[1], back[0]], PAPER)
    for s in (-1, 1): q = [b.vert(at @ Vector((s*w/2, y, z))) for y, z in ((-d*.5 + .02, -h/2), (d/2, -h/2), (d/2, h/2), (-d*.5 + .02, h/2))]; b.quad(q if s > 0 else q[::-1], m)
    for z in bands: a, c = row(h*z - .008, .03), row(h*z + .008, .03); [b.quad([a[i], a[i+1], c[i+1], c[i]], GILT) for i in range(3)]
    b.smooth = old
def shelf_books(b, x0, x1, z, y, r, top):
    x = x0
    while x < x1 - .05:
        if r.random() < .07: x += r.uniform(.05, .16); continue
        w = r.uniform(.045, .105); h = top*r.uniform(.68, .93); d = r.uniform(.17, .23); m = r.choice(COVERS); lean = r.choice((0,)*9 + (.16,))
        if x + w > x1: break
        at = Matrix.Translation((x + w/2 + h*lean*.5, y - d/2, z + h/2)); spine(b, w - .006, d, h, m, at @ Y(lean), (.34, .26) if w > .07 else (.30,))
        x += w + (h*lean if lean else 0)

def wall_books(b):
    r = random.Random(11); wood = DEEP; face(b, -W/2, W/2, 0, H, .30, DARKW)
    for x in (-W/2 + .08, 0, W/2 - .08): b.box((x, .03, 2.6), (.10 if x else .08, .52, 5.0), wood, .015, n=1); b.box((x, -.24, 2.75), (.15, .05, 4.6), wood, .015, n=1); b.box((x, -.27, 4.75), (.19, .06, .16), GILT, .02, n=1)
    b.box((0, -.02, .42), (W, .62, .84), wood, .02, n=1); molding(b, 0, [(.40, 0), (.40, .14), (.34, .18)], wood); b.box((0, -.05, .88), (W, .70, .07), wood, .02, n=1)
    for s in (-1, 1): rails(b, *((-W/2 + .12, -.03) if s < 0 else (.03, W/2 - .12)), .20, .80, -.34, .09, .05, wood); raised(b, *((-W/2 + .22, -.13) if s < 0 else (.13, W/2 - .22)), .30, .70, -.325, wood, .03, .05); b.ball((s*.12, -.38, .52), .035, GILT, 8, 5)
    zs = (.92, 1.62, 2.30, 2.94, 3.56, 4.14)
    for k, z in enumerate(zs):
        top = (zs[k + 1] if k < 5 else 4.68) - z - .06
        if k: b.box((0, .04, z - .025), (W - .2, .50, .05), wood, .01, n=1); b.box((0, -.215, z - .02), (W - .2, .02, .055), GILT, .006, n=1)
        for a, c in ((-W/2 + .15, -.07), (.07, W/2 - .15)): shelf_books(b, a, c, z, .10, r, top)
    b.box((0, -.05, 4.80), (W, .60, .22), wood, .02, n=1); cornice(b, wood)
    for s in (-1, 1): scroll(b, (s*.40, -.36, 4.84), .09, 1.6, .04, GILT, flip=s)

def ashlar(b, z0, z1, x0=-W/2, x1=W/2, y=0.0, hole=None, part=STONE, row=.46, deep=.12, seed=3):
    """Courses of stone blocks, each with its own size, tone and place."""
    r = random.Random(seed); z = z0; k = 0
    while z < z1 - .05:
        h = min(row*r.uniform(.88, 1.1), z1 - z); h = z1 - z if z1 - z - h < .15 else h; x = x0
        while x < x1 - .02:
            w = r.uniform(.55, .95) if x > x0 or k % 2 else r.uniform(.3, .5); w = x1 - x if x1 - x - w < .28 else w; cx, cz = x + w/2, z + h/2
            if not (hole and hole(cx, cz, w, h)):
                t = r.uniform(.72, 1.12); m = (part[0], tuple(c*t for c in part[1]), part[2]); b.box((cx, y + r.uniform(-.018, .018), cz), (w - .022, deep, h - .022), m, .035, n=1)
            x += w
        z += h; k += 1
    face(b, x0, x1, z0, z1, y + deep*.35, (1, (.05, .05, .06), 3))

def column(b, x, r, h, part=STONE, gold=False, y=-.10):
    at = Matrix.Translation((x, y, 0)); b.box((x, y, .12), (r*3, r*3, .24), part, .03, n=1); shaft = lambda a, t: (1 - .05*max(0, math.cos(a*12)), 0) if .16 < t < .82 else (1, 0)
    b.lathe([(r*1.4, .24), (r*1.45, .32), (r*1.1, .40), (r*1.2, .46), (r, .52), (r*.97, h*.5), (r*.9, h - .62), (r*1.05, h - .58), (r*1.05, h - .52), (r*.95, h - .48), (r*1.5, h - .22), (r*1.6, h - .16)], 24, part, shape=shaft, mat=at)
    if gold: b.torus((x, y, h - .55), r*1.05, .03, GILT, 20, 6)
    b.box((x, y, h - .08), (r*3.3, r*3.3, .16), part, .025, n=1)

def arch_pts(x, z, w, h, n=14, gothic=False):
    """The line of an arch from the left foot over the top to the right foot."""
    out = [(x - w, z)]
    for i in range(n + 1):
        t = i/n; q = (t*2 - 1)
        out.append((x + q*w, z + h*(math.sqrt(max(0, 1 - q*q)) if not gothic else (1 - abs(q)**1.7)**.85)))
    return out + [(x + w, z)]

def voussoirs(b, x, z, w, h, t, y, part, n=11, gothic=False, deep=.22):
    p = arch_pts(x, z, w, h, n, gothic)[1:-1]
    for i in range(len(p) - 1):
        a, c = Vector(p[i]), Vector(p[i + 1]); d = c - a; m = (a + c)/2; o = Vector((-d.y, d.x)).normalized(); o = o if o.dot(m - Vector((x, z))) > 0 else -o; q = m + o*t/2; k = .85 + .3*((i*7) % 5)/5
        b.box((0, 0, 0), (d.length*1.10 + t*.10, deep, t), (part[0], tuple(v*k for v in part[1]), part[2]), .03, Matrix.Translation((q.x, y, q.y)) @ Y(-math.atan2(d.y, d.x)), n=1)

def wall_stone(b): ashlar(b, 0, H); column(b, -W/2, .22, H - .35); molding(b, H - .4, [(.05, 0), (.22, .08), (.22, .18), (.34, .26), (.34, .40)], STONE2); torch(b, 0, 2.7)
def torch(b, x, z):
    b.box((x, -.12, z - .05), (.10, .10, .34), IRON, .02, n=1); b.tube([(x, -.14, z - .12), (x, -.32, z - .06), (x, -.36, z + .08)], [.022, .022, .022], IRON, 6, curve=2)
    b.lathe([(.02, -.10), (.05, 0), (.10, .16), (.115, .24), (.09, .24), (0, .2)], 12, IRON, mat=Matrix.Translation((x, -.36, z + .08))); 
    for i in range(4): flame(b, x + .045*math.cos(i*1.6), -.36 + .045*math.sin(i*1.6), z + .28, 1.9 + .5*(i % 2))

def wall_arch(b):
    w = 1.02; z = 2.0; inside = lambda cx, cz, bw, bh: abs(cx) < w + .22 and cz < z + math.sqrt(max(0, 1 - min(1, abs(cx)/(w + .30))**2))*(w + .30)
    ashlar(b, 0, H, hole=inside); column(b, -W/2, .22, H - .35); voussoirs(b, 0, z, w, w, .32, -.06, STONE, 9)
    for s in (-1, 1):
        for k in range(4): b.box((s*(w + .16), -.06, .25 + k*.5), (.34, .22, .48), (STONE[0], tuple(c*(.85 + .1*k) for c in STONE[1]), STONE[2]), .03, n=1)
    # A dark room behind the arch, with a barrel on a rack.
    face(b, -w - .1, w + .1, 0, z + w + .1, .62, (1, (.035, .035, .045), 3)); b.quad([b.vert(p) for p in ((-w - .05, 0, .01), (w + .05, 0, .01), (w + .05, .6, .01), (-w - .05, .6, .01))], STONE2)
    for bx, bz in ((-.5, .50), (.5, .50), (0, 1.36)):
        m = Matrix.Translation((bx, .28, bz)) @ X(math.pi/2); b.lathe([(0, -.22), (.38, -.22), (.42, 0), (.43, .24), (.40, .29), (.37, .29), (.36, .25), (0, .25)], 22, WOOD2, mat=m)
        for q in (.20, .02): b.torus((bx, .28 - q, bz), .435, .022, IRON, 24, 5, X(math.pi/2))
        b.lathe([(0, 0), (.035, 0), (.045, .10), (0, .12)], 8, BRASS, mat=Matrix.Translation((bx, .02, bz - .2)) @ X(math.pi/2))
    molding(b, H - .4, [(.05, 0), (.22, .08), (.22, .18), (.34, .26), (.34, .40)], STONE2)

STAIN = [(9, c, PLASTER) for c in ((.75, .06, .05), (.05, .16, .75), (.85, .50, .06), (.05, .45, .20), (.42, .08, .55), (.10, .50, .70))]
def wall_stained(b):
    w = .92; z = 2.7; h = 2.0; inside = lambda cx, cz, bw, bh: abs(cx) < w + .14 and 1.0 < cz < z + h*(1 - min(1, abs(cx)/(w + .22))**1.7)**.85 + .1
    ashlar(b, 0, H, hole=inside); column(b, -W/2, .20, H - .35); voussoirs(b, 0, z, w, h, .24, -.07, STONE, 12, True); b.box((0, -.12, 1.0), (2.3, .40, .16), STONE, .03)
    for s in (-1, 1):
        for k in range(4): b.box((s*(w + .11), -.06, 1.28 + k*.42), (.26, .22, .40), STONE, .03, n=1)
    # Lead lines and colored glass: diamonds below, petals in the round window above.
    r = random.Random(5); top = lambda x: z + h*(max(0, 1 - (abs(x)/w)**1.7))**.85
    nx = 8; nz = 14; pt = lambda i, j: (-w + 2*w*i/nx, 1.08 + (z + h - 1.08)*j/nz)
    for i in range(nx):
        for j in range(nz):
            c = pt(i + .5, j + .5)
            if c[1] > top(c[0]) - .02: continue
            u = abs(2*i - nx + 1)/nx; v = (j + .5)/nz; ring = abs(u*1.15) + abs(v - .36)*2.3
            q = (.035, .070, .40) if u > .8 or j == 0 else (.62, .30, .035) if ring < .30 else (.44, .030, .035) if ring < .62 else (.05, .24, .16) if ring < .88 else (.055, .11, .42) if (i + j) % 2 else (.10, .17, .50)
            k = .8 + .35*r.random(); a, d = pt(i, j), pt(i + 1, j + 1); face(b, a[0] + .012, d[0] - .012, a[1] + .012, min(d[1] - .012, top(c[0])), .04, (9, tuple(v_*k for v_ in q), PLASTER), True)
    face(b, -w, w, 1.05, z + h*.96, .07, SOOT); R = .44; m = (0, z + .62)
    b.torus((m[0], -.0, m[1]), R, .05, STONE, 26, 6, X(math.pi/2)); disc(b, m[0], .01, m[1], R, (9, (.05, .10, .50), PLASTER), 24)
    for i in range(8): a = TAU*i/8; b.ball((m[0] + math.cos(a)*.25, -.005, m[1] + math.sin(a)*.25), 1, STAIN[i % 2*2], 10, 5, (.12, .02, .12))
    b.ball((m[0], -.02, m[1]), 1, STAIN[2], 12, 6, (.10, .03, .10))
    for s in (-1, 0, 1): b.box((s*w*.5, .0, (1.05 + z + .2)/2), (.05, .10, z - .85), STONE, .015, n=1)
    b.box((0, .0, z + .08), (w*2, .10, .07), STONE, .015, n=1); molding(b, H - .4, [(.05, 0), (.22, .08), (.22, .18), (.34, .26), (.34, .40)], STONE2)

def planks(b, z0, z1, part=BARK_, n=9, y=0, seed=2):
    r = random.Random(seed)
    for i in range(n): k = r.uniform(.7, 1.2); b.box((-W/2 + W*(i + .5)/n, y + r.uniform(-.012, .012), (z0 + z1)/2), (W/n - .012, .06, z1 - z0), (1, tuple(c*k for c in (.24, .15, .09)), WALNUT), .015, n=1)
def beam(b, a, c, w, d, part=(1, (.17, .10, .06), WALNUT)):
    a, c = Vector(a), Vector(c); q = c - a; b.box((0, 0, 0), (w, d, q.length), part, .03, Matrix.Translation((a + c)/2) @ q.to_track_quat('Z', 'Y').to_matrix().to_4x4(), n=1)
def wall_planks(b):
    planks(b, 0, H); beam(b, (-W/2, -.14, 0), (-W/2, -.14, H), .26, .26); beam(b, (-W/2, -.12, 1.4), (W/2, -.12, 1.4), .18, .16); beam(b, (-W/2, -.12, 4.4), (W/2, -.12, 4.4), .24, .22); beam(b, (-W/2, -.12, 3.5), (-.7, -.12, 4.4), .16, .15); beam(b, (W/2, -.12, 3.5), (.7, -.12, 4.4), .16, .15)
    # Things that hang on nails: a lamp, a rope and an old hat.
    b.torus((-.55, -.12, 2.55), .24, .03, (1, (.45, .33, .18), BARK), 22, 6, X(math.pi/2)); b.torus((-.55, -.15, 2.52), .20, .03, (1, (.40, .29, .15), BARK), 20, 6, X(math.pi/2)); b.box((-.55, -.10, 2.80), (.03, .12, .03), IRON, .008, n=1)
    b.lathe([(.12, 0), (.13, .03), (.10, .05), (.10, .30), (.12, .33), (.05, .42), (.0, .44)], 12, IRON, mat=Matrix.Translation((.6, -.24, 2.35))); flame(b, .6, -.24, 2.44, 1.5)
def wall_round(b):
    planks(b, 0, H, seed=6); R = .85; c = (0, 3.05); beam(b, (-W/2, -.14, 0), (-W/2, -.14, H), .26, .26); beam(b, (-W/2, -.12, 1.4), (W/2, -.12, 1.4), .18, .16); beam(b, (-W/2, -.12, 4.4), (W/2, -.12, 4.4), .24, .22)
    disc(b, c[0], -.05, c[1], R, MOON); b.torus((c[0], -.09, c[1]), R, .11, WOOD, 36, 8, X(math.pi/2)); b.torus((c[0], -.07, c[1]), R*.42, .035, WOOD, 24, 6, X(math.pi/2))
    for i in range(8): a = TAU*i/8; beam(b, (c[0] + math.cos(a)*R*.42, -.07, c[1] + math.sin(a)*R*.42), (c[0] + math.cos(a)*R, -.07, c[1] + math.sin(a)*R), .05, .06, WOOD)

def wall_tiles(b):
    face(b, -W/2, W/2, 0, 2.5, 0, TILED, True); face(b, -W/2, W/2, 2.5, H, 0, PLASTER_); molding(b, 2.46, [(.0, 0), (.05, .02), (.05, .10), (0, .12)], TEAL); molding(b, 0, [(.08, 0), (.08, .22), (0, .26)], TEAL)
    # Shelves with pots, plates and jars. Pans hang below.
    for z in (2.95, 3.85):
        b.box((0, -.20, z), (2.7, .40, .07), WOOD2, .02, n=1)
        for s in (-1, 1): scroll(b, (s*1.1, -.12, z - .14), .10, 1.4, .05, IRON, plane='yz') if False else b.box((s*1.1, -.12, z - .14), (.06, .22, .22), WOOD2, .03, n=1)
    for i in range(5): m = (COPPER, BRASS, IRON)[i % 3]; R = .15 + .03*(i % 3); x = -1.08 + i*.54; b.tube([(x, -.30, 2.90), (x, -.30, 2.62)], [.012, .016], m, 6); b.lathe([(0, 0), (R, .0), (R*1.08, .09), (R*1.02, .09), (R*.95, .02), (0, .02)], 18, m, mat=Matrix.Translation((x, -.28, 2.50)) @ X(math.pi/2 - .12))
    for i in range(6):
        x = -1.12 + i*.45; h = .26 + .10*((i*3) % 4)/3; b.lathe([(0, 0), (.11, 0), (.14, h*.3), (.13, h*.7), (.08, h*.85), (.10, h), (.07, h*1.02), (.0, h*1.12)], 14, (4, ((.55, .16, .05), (.08, .26, .30), (.70, .62, .46), (.35, .05, .06))[i % 4], PLASTER), mat=Matrix.Translation((x, -.20, 2.99)), curve=2)
    for i in range(5): b.lathe([(0, 0), (.20, .02), (.26, .06), (.24, .06), (0, .03)], 20, (4, (.62, .68, .74), PLASTER), mat=Matrix.Translation((-1.05 + i*.53, -.12, 4.16)) @ X(math.pi/2 - .18))
    b.box((-W/2, -.05, H/2), (.26, .24, H), WOOD2, .03, n=1); molding(b, H - .5, [(.0, 0), (.1, .1), (.1, .2), (.3, .4), (.3, .5)], PLASTER_)
def wall_range(b):
    face(b, -W/2, W/2, 0, H, .1, TILED, True); b.box((-W/2, -.05, H/2), (.26, .24, H), WOOD2, .03, n=1)
    b.box((0, -.30, .80), (2.5, .80, 1.45), IRON, .05); b.box((0, -.32, 1.56), (2.66, .92, .10), IRON, .03); molding(b, 0, [(.75, 0), (.75, .10)], IRON, -1.25, 1.25)
    for s in (-1, 1): rails(b, s*.62 - .48, s*.62 + .48, .30, 1.26, -.72, .07, .05, BRASS); raised(b, s*.62 - .40, s*.62 + .40, .38, 1.18, -.70, IRON, .03, .06); b.tube([(s*.62 - .30, -.78, 1.36), (s*.62 + .30, -.78, 1.36)], [.022, .022], BRASS, 8, (0, 0, 1))
    face(b, .32, .92, .55, .95, -.745, EMBER)
    for i in range(6): b.box((.36 + i*.10, -.75, .75), (.025, .03, .42), IRON, .006, n=1)
    b.lathe([(0, 0), (.36, 0), (.40, .10), (.40, .42), (.44, .45), (.40, .46), (.35, .44), (0, .42)], 26, COPPER, mat=Matrix.Translation((-.55, -.30, 1.61))); b.lathe([(0, .40), (.36, .405)], 20, (3, (.10, .55, .12), PLASTER), mat=Matrix.Translation((-.55, -.30, 1.61)))
    for s in (-1, 1): b.torus((-.55 + s*.45, -.30, 1.92), .08, .02, BRASS, 12, 6, X(math.pi/2))
    b.lathe([(0, 0), (.22, 0), (.27, .10), (.24, .26), (.12, .34), (.05, .36), (.05, .40), (0, .42)], 20, IRON, mat=Matrix.Translation((.62, -.30, 1.61)), curve=2); b.tube([(.84, -.30, 1.74), (1.02, -.30, 1.84), (1.06, -.30, 1.98)], [.05, .035, .025], IRON, 8)
    b.slab([(-1.35, 2.9), (1.35, 2.9), (.62, 4.1), (.55, H), (-.55, H), (-.62, 4.1)], -.05, .70, (1, (.16, .15, .17), PLASTER), .04); molding(b, 2.82, [(.55, 0), (.62, .05), (.62, .16), (.5, .2)], BRASS, -1.4, 1.4)

IRONW = (4, (.20, .30, .27), METAL)
def leaf_fan(b, c, r, n, size, part, up=.8):
    for i in range(n):
        a = r.uniform(0, TAU); l = size*r.uniform(.7, 1.2); d = Vector((math.cos(a), math.sin(a)*.45 - .15, up*r.uniform(.5, 1.4))).normalized(); s = Vector((0, 1, 0)).cross(d).normalized(); o = Vector(c); k = r.uniform(.6, 1.3); m = (part[0], tuple(v*k for v in part[1]), part[2])
        rows = []; b.rig = (4, lambda v: min(1, max(0, v.z/4)))
        for j in range(6): t = j/5; q = o + d*l*t + Vector((d.x*.3, d.y*.3, -.55))*l*t*t*.7; w = l*.13*math.sin(math.pi*min(1, t*.93 + .07))**.7; rows.append([b.vert(q - s*w), b.vert(q + Vector((0, -.02, -w*.35))), b.vert(q + s*w)])
        b.grid(rows, m, .3, [l*j/5 for j in range(6)], wrap=False); b.rig = (BODY, 1)
def wall_glass(b):
    """A bay of an iron glasshouse. Plants grow on a stone bench, and the night garden shows behind the glass."""
    r = random.Random(4); ashlar(b, 0, .85, part=(1, (.34, .30, .26), 3), row=.40, deep=.24); b.box((0, -.10, .90), (W, .50, .12), (1, (.40, .37, .33), 3), .03)
    panes(b, -W/2 + .08, W/2 - .08, .98, 4.35, .10, 4, 5, .05, IRONW, glass=(10, (.05, .24, .28), PLASTER)); panes(b, -W/2 + .08, W/2 - .08, 4.45, H, .10, 4, 1, .05, IRONW, glass=(10, (.05, .24, .28), PLASTER))
    b.box((0, .02, 4.40), (W, .20, .12), IRONW, .02, n=1); b.box((-W/2, .0, 3.4), (.16, .26, 4.9), IRONW, .03, n=1); b.ball((-W/2, -.14, 4.40), .10, GILT, 10, 6)
    for i in range(4):
        p = arch_pts(-W/2 + .08 + (W - .16)*(i + .5)/4, 4.02, (W - .16)/8 - .01, .33, 10); b.tube([(q[0], .05, q[1]) for q in p], [.022]*len(p), IRONW, 5)
    for i, x in enumerate((-1.05, -.2, .75)):
        R = (.22, .17, .25)[i]; b.lathe([(0, 0), (R*.7, 0), (R, .32), (R*1.12, .34), (R*1.12, .42), (R*.95, .42), (0, .38)], 16, (1, ((.42, .16, .08), (.10, .24, .28), (.42, .16, .08))[i], PLASTER), mat=Matrix.Translation((x, -.12, .96))); leaf_fan(b, (x, -.12, 1.32), r, (16, 12, 18)[i], (.75, .5, .95)[i], (1, ((.07, .24, .06), (.12, .32, .08), (.05, .20, .10))[i], LEATHER))
def wall_mirror(b):
    face(b, -W/2, W/2, 0, H, 0, PLASTER_); w = .95; z = 3.3
    face(b, -w, w, .55, z, -.02, MIRROR, True); p = arch_pts(0, z, w, w, 16)[1:-1]
    for a, c in zip(p, p[1:]): b.quad([b.vert((0, -.02, z)), b.vert((c[0], -.02, c[1])), b.vert((a[0], -.02, a[1]))][::-1], MIRROR)
    b.tube([(-w, -.06, .55)] + [(q[0], -.06, q[1]) for q in p] + [(w, -.06, .55)], [.075]*(len(p) + 2), GILT, 8); b.box((0, -.10, .50), (w*2 + .3, .26, .12), GILT, .03); petals(b, (0, -.14, z + w + .02), .17, GILT, GILT, rnd)
    for s in (-1, 1): scroll(b, (s*.32, -.12, z + w + .05), .13, 1.7, .05, GILT, flip=s); sconce_at(b, s*1.27, 3.0)
    for i in (1, 2): b.box((-w + 2*w*i/3, -.04, 2.1), (.03, .04, 3.1), GILT, .008, n=1)
    for j in range(1, 5): b.box((0, -.04, .55 + j*.62), (w*2, .04, .03), GILT, .008, n=1)
    molding(b, 0, [(.13, 0), (.13, .20), (.07, .29), (.02, .30)], MARBLE); column(b, -W/2, .20, H - .7, MARBLE, True); cornice(b)
def gear(b, c, R, n, t, part, spokes=6, y=-.16):
    m = Matrix.Translation((c[0], y, c[1])) @ X(math.pi/2); b.lathe([(R*.80, -t/2), (R*.96, -t/2), (R*.97, 0), (R*.96, t/2), (R*.80, t/2), (R*.78, 0), (R*.80, -t/2)], n*2, part, mat=m)
    for i in range(n): a = TAU*i/n; b.box((0, 0, 0), (R*.14, TAU*R/n*.5, t*.9), part, .015, m @ Z(a) @ Matrix.Translation((R*1.01, 0, 0)), n=1)
    for i in range(spokes): b.box((0, 0, 0), (R*.68, R*.09, t*.55), part, .01, m @ Z(TAU*i/spokes) @ Matrix.Translation((R*.47, 0, 0)), n=1)
    b.lathe([(0, -t*.8), (R*.16, -t*.8), (R*.2, 0), (R*.16, t*.8), (0, t*.9)], 14, part, mat=m)
def wall_gears(b):
    ashlar(b, 0, H, part=(1, (.30, .24, .20), 3)); beam(b, (-W/2, -.14, 0), (-W/2, -.14, H), .26, .26); beam(b, (-W/2, -.12, 1.0), (W/2, -.12, 1.0), .2, .18); beam(b, (-W/2, -.12, 4.9), (W/2, -.12, 4.9), .24, .22)
    gear(b, (-.45, 2.35), .82, 20, .14, BRASS); gear(b, (.72, 3.25), .58, 14, .14, COPPER, 5, -.20); gear(b, (.62, 1.72), .42, 11, .12, IRON, 4, -.24); gear(b, (-.62, 3.92), .50, 12, .12, BRASS, 5, -.22)
def wall_dial(b):
    """The back of the large clock: moonlight comes through the glass and the numbers stand dark before it."""
    ashlar(b, 0, H, part=(1, (.30, .24, .20), 3), hole=lambda cx, cz, bw, bh: (cx**2 + (cz - 3.1)**2) < 1.55**2); beam(b, (-W/2, -.14, 0), (-W/2, -.14, H), .26, .26); c = (0, 3.1); R = 1.42; m = Matrix.Translation((c[0], -.04, c[1])) @ X(math.pi/2)
    disc(b, c[0], -.05, c[1], R, (9, (.86, .66, .34), PLASTER), 48); b.torus((c[0], -.08, c[1]), R, .11, IRON, 48, 8, X(math.pi/2)); b.torus((c[0], -.07, c[1]), R*.70, .025, IRON, 40, 6, X(math.pi/2)); gear(b, c, .34, 12, .10, BRASS, 5, -.16)
    for i in range(12): a = TAU*i/12; b.box((0, 0, 0), (R*.20, .055 if i % 3 else .12, .04), IRON, .01, m @ Z(a) @ Matrix.Translation((R*.84, 0, .02)), n=1)
    for a, l, w in ((2.2, .78, .07), (.75, .55, .10)): b.box((0, 0, 0), (R*l, w, .04), IRON, .02, m @ Z(a) @ Matrix.Translation((R*l*.42, 0, .10)), n=1)

def hedge(b):    # a clipped yew hedge: many small leaves with little change of color, lighter at the top
    b.rig = (PLANT, lambda p: smooth(1, 2.2, p.z)*.4); r = random.Random(9); b.box((0, .25, 1.0), (W, .7, 2.0), (1, (.022, .060, .026), VELVET), .2, n=3)
    for i in range(8):
        for j in range(5):
            k = .75 + .16*j; b.tufts((-W/2 + .2 + i*.4, .06, .22 + j*.42), .30, 24, .13, (1, tuple(c*k*r.uniform(.88, 1.12) for c in (.040, .110, .045)), VELVET), r, .8)
def mausoleum(b):
    ashlar(b, 0, 3.4, y=.0, deep=.3, hole=lambda x, z, w, h: abs(x) - w/2 < .62 and z < 2.6); b.slab([(-1.95, 3.45), (1.95, 3.45), (0, 4.55)], -.10, .7, STONE, .05); b.box((0, -.12, 3.42), (3.9, .8, .18), STONE2, .03); b.box((0, -.30, .10), (3.7, 1.3, .20), STONE2, .04)
    for s in (-1, 1): column(b, s*1.45, .17, 3.4, STONE, y=-.45); column(b, s*.85, .17, 3.4, STONE, y=-.45)
    face(b, -1.6, 1.6, .2, 2.9, .10, SOOT)
    for s in (-1, 1): b.box((s*.86, -.10, 1.4), (.52, .40, 2.5), STONE, .04, n=1); b.box((s*.86, -.32, 1.4), (.20, .08, 2.1), STONE2, .03, n=1)
    b.box((0, -.12, 2.82), (2.3, .50, .42), STONE, .04, n=1); b.box((0, -.40, 2.82), (1.2, .06, .20), STONE2, .02, n=1)
    for i in range(6): b.tube([(-.5 + i*.2, -.02, .2), (-.5 + i*.2, -.02, 2.4)], [.02, .02], IRON, 6)
    b.torus((0, -.48, 3.86), .20, .05, STONE2, 20, 6, X(math.pi/2)); b.ball((0, -.45, 4.7), .14, STONE, 10, 7)
def bare_tree(b):
    """A tall dead tree for the back row."""
    b.rig = (PLANT, lambda p: smooth(.9, 4.6, p.z)); r = random.Random(12); bark = (1, (.055, .045, .06), BARK)
    def grow(p, d, l, w, k):
        q = [Vector(p)]
        for i in range(4): d = (d + Vector((r.uniform(-.28, .28), r.uniform(-.16, .16), r.uniform(-.05, .22)))).normalized(); q.append(q[-1] + d*l/4)
        b.tube(q, [w*(1 - .14*i) for i in range(5)], bark, max(4, 9 - k*2), curve=2 if k < 2 else 0)
        if k < 4:
            for i in range(3 if k < 3 else 2): grow(q[2 + i % 3], (d + Vector((r.uniform(-1, 1), r.uniform(-.5, .5), r.uniform(-.1, .5)))).normalized(), l*.62, w*.52, k + 1)
    grow((0, 0, -.1), Vector((.08, 0, 1)), 2.6, .24, 0)
def corner(b): b.box((0, 0, H/2), (.62, .62, H), DEEP, .03, n=1); b.box((0, 0, .16), (.80, .80, .32), DEEP, .03, n=1); b.box((0, 0, H - .4), (.9, .9, .8), DEEP, .05, n=1); b.box((0, 0, 4.72), (.74, .74, .10), GILT, .02, n=1)
def corner_stone(b): column(b, 0, .42, H, STONE, y=0)

ROOMS = [wall_panel, wall_portrait, wall_portraits, wall_window, wall_fire, wall_books, wall_stone, wall_arch, wall_stained, wall_planks, wall_round, wall_tiles, wall_range, wall_glass, wall_mirror, wall_gears, wall_dial, hedge, mausoleum, bare_tree, corner, corner_stone]
if __name__ == '__main__':
    only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
    st = Stage('ROOMS'); i = 0; tot = 0
    for fn in ROOMS:
        if only and fn.__name__ not in only: continue
        rnd.seed(7); b = Build(.8); fn(b); me, n, v, wide = pack(b, os.path.join(OUT, fn.__name__ + '.bin'), reach=.9, rays=24); tot += n; print('MESH', fn.__name__, n, v, wide); st.add(me, ((i % 6 - 2.5)*3.8, 0 - (i // 6)*.1, 4 + (1.5 - i // 6)*6.6)); i += 1
    print('TOTAL', tot); st.shoot(os.path.join(OUT, 'sheet_rooms.jpg'), (0, -34, 6), (0, 0, 6), 38, 2000, 1900)
