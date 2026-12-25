# The five ghosts of the line.
import sys, os, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] if HERE not in sys.path else []
import kit; importlib.reload(kit); from kit import *
WORK = os.environ.get('ART_WORK') or os.path.join(HERE, '..', '..', '..', '..', '.spectral-art-work')
OUT = os.path.join(WORK, 'out'); os.makedirs(OUT, exist_ok=True)

SKIRT = [(0.40, 0.02), (0.435, 0.10), (0.42, 0.22), (0.385, 0.36), (0.35, 0.50)]

def sheet(b):   # the classic: a plain sheet with a knotted peak
    b.lathe(SKIRT + [(0.345, 0.64), (0.335, 0.76), (0.29, 0.88), (0.20, 0.97), (0.09, 1.03), (0.045, 1.10), (0, 1.19)], 28, CLOTH, folds(7, 0.13, 0.05))
    eyes(b, 0.315, 0.74, 0.125, 0.062, 0.098)
    b.ball((0, -0.335, 0.57), 1, DARK, 10, 6, (0.05, 0.05, 0.066))
    for s in (-1, 1): b.ball((s*0.36, -0.10, 0.50), 1, CLOTH, 8, 6, (0.085, 0.13, 0.075), Matrix.Rotation(s*0.5, 4, 'Y'))

def candle(b):  # melted wax with a flame for hair
    b.lathe([(0.43, 0.02), (0.44, 0.07), (0.385, 0.15), (0.335, 0.30), (0.315, 0.50), (0.31, 0.70), (0.315, 0.84), (0.30, 0.90), (0.24, 0.90), (0.19, 0.86), (0, 0.85)],
            24, CLOTH, lambda a, t: (1 + 0.10*max(0, 1 - t*3)*math.cos(a*6), 0.035*math.sin(a*3 + .6)*(t > .5)))
    for i, (a, l) in enumerate([(0.3, .30), (1.35, .20), (2.2, .34), (3.3, .22), (4.1, .16), (5.5, .27)]):  # wax drips
        x, y = math.cos(a)*0.318, math.sin(a)*0.318
        b.tube([(x*.92, y*.92, 0.91), (x*1.02, y*1.02, 0.84), (x*1.04, y*1.04, 0.88-l), (x*1.0, y*1.0, 0.82-l)], [0.04, 0.05, 0.055, 0], CLOTH, 7)
    b.tube([(0, 0, 0.84), (0.01, 0, 0.98)], [0.02, 0.016], DARK, 6)
    b.lathe([(0, 0.92), (0.075, 0.97), (0.105, 1.04), (0.085, 1.13), (0.04, 1.23), (0, 1.34)], 12, GLOW, lambda a, t: (1 + .08*math.cos(a*3 + t*4), 0))
    eyes(b, 0.295, 0.64, 0.115, 0.055, 0.075, tilt=0.35)
    b.ball((0, -0.315, 0.47), 1, DARK, 10, 5, (0.09, 0.04, 0.035))

def diver(b):   # a drowned diver: a painted round helmet with brass fittings
    b.lathe(SKIRT + [(0.36, 0.56), (0.30, 0.62)], 24, CLOTH, folds(6, 0.12, 0.05))
    b.torus((0, 0, 0.58), 0.30, 0.062, TRIM, 18, 5)
    b.ball((0, 0, 0.83), 0.335, CLOTH, 18, 9)
    b.torus((0, -0.275, 0.85), 0.195, 0.045, TRIM, 16, 5, Matrix.Rotation(math.pi/2 - .25, 4, 'X'))
    b.ball((0, -0.255, 0.85), 1, DARK, 14, 6, (0.19, 0.09, 0.19), Matrix.Rotation(-.25, 4, 'X'))
    for s in (-1, 1):
        b.ball((s*0.075, -0.342, 0.875), 1, GLOW, 8, 4, (0.036, 0.022, 0.058), Matrix.Rotation(-.25, 4, 'X'))
        b.ball((s*0.325, 0, 0.83), 1, TRIM, 10, 4, (0.04, 0.10, 0.10))
    b.tube([(0, 0.05, 1.12), (0, 0.05, 1.23), (0, 0.13, 1.28), (0, 0.27, 1.22), (0, 0.38, 1.02)], [0.085, 0.062, 0.055, 0.048, 0.03], TRIM, 7, (1, 0, 0))
    for i in range(6): a = TAU*(i+.5)/6; b.ball((math.cos(a)*.345, math.sin(a)*.345, .60), .032, TRIM, 5, 3)

def widow(b):   # a wide mourning hat, folded hands and long narrow eyes
    b.lathe(SKIRT + [(0.30, 0.61), (0.24, 0.68), (0.262, 0.78), (0.268, 0.90), (0.21, 1.03)], 26, CLOTH, folds(9, 0.12, 0.045))
    tip = Matrix.Rotation(-0.62, 4, 'X') @ Matrix.Rotation(0.10, 4, 'Y')
    hat = Matrix.Translation((0, 0.085, 0.985)) @ tip
    b.lathe([(0.20, -0.01), (0.43, -0.03), (0.455, -0.005), (0.42, 0.018), (0.225, 0.03), (0.21, 0.11), (0.225, 0.20), (0.16, 0.24), (0, 0.23)],
            22, CLOTH, lambda a, t: (1, 0.03*math.cos(a*2)*(0.1 < t < 0.5)), hat)
    b.torus(hat @ Vector((0, 0, 0.062)), 0.226, 0.034, TRIM, 16, 5, tip)
    for i in range(5):  # a rose on the band
        a = TAU*i/5; b.ball(hat @ Vector((0.20 + .055*math.cos(a), -0.12 + .035*math.sin(a), 0.09 + .05*math.sin(a))), 0.05, SKIN, 6, 3)
    eyes(b, 0.232, 0.79, 0.10, 0.055, 0.082, tilt=-0.5)
    b.ball((0, -0.262, 0.665), 1, DARK, 8, 4, (0.034, 0.04, 0.028))
    for s in (-1, 1): b.tube([(s*.27, -.02, .60), (s*.34, -.14, .50), (s*.17, -.30, .46), (0, -.36, .47)], [.06, .075, .06, .035], CLOTH, 7)

def jester(b):  # three curled horns with bells, a ruff and a wide grin
    b.lathe(SKIRT + [(0.33, 0.58), (0.20, 0.64)], 22, CLOTH, folds(6, 0.14, 0.06))
    b.lathe([(0.16, 0.60), (0.44, 0.565), (0.45, 0.60), (0.16, 0.66)], 30, SKIN, lambda a, t: (1 + .07*math.cos(a*10), .035*math.cos(a*10)*(0 < t < 1)))
    b.ball((0, 0, 0.86), 1, SKIN, 14, 8, (0.30, 0.285, 0.27))
    lean = Matrix.Translation((0, 0, .93)) @ Matrix.Rotation(-.42, 4, 'X') @ Matrix.Translation((0, 0, -.93))
    b.lathe([(0.312, 0.97), (0.30, 1.03), (0.22, 1.12), (0, 1.17)], 18, CLOTH, mat=lean)
    b.torus(lean @ Vector((0, 0, 0.965)), 0.298, 0.034, TRIM, 18, 5, Matrix.Rotation(-.42, 4, 'X'))
    for a in (math.radians(8), math.radians(172), math.radians(90)):
        d = Vector((math.cos(a), math.sin(a), 0)); z = Vector((0, 0, 1))
        P = [lean @ (d*k + z*h) for k, h in ((.10, 1.02), (.23, 1.20), (.36, 1.28), (.48, 1.21), (.53, 1.07))]
        b.tube(P, [.18, .145, .11, .07, .03], CLOTH, 8)
        b.ball(P[-1] - z*.03, .062, TRIM, 8, 5)
    eyes(b, 0.262, 0.875, 0.115, 0.046, 0.075)
    n = 9
    pts = [(math.sin(u)*.30, -math.cos(u)*.262, .725 + .07*(abs(u)/.62)**2) for u in [(-.62 + 1.24*i/(n-1)) for i in range(n)]]
    b.tube(pts, [0] + [.026]*(n-2) + [0], DARK, 5)

COLORS = {candle: (1, .43, .09), diver: (.05, .55, .85), widow: (.50, .16, .85), jester: (.90, .10, .24), sheet: (.30, .80, .32)}
st = Stage('GHOSTS'); RESULT = []
for i, (fn, col) in enumerate(COLORS.items()):
    b = Build(); fn(b); me, n = pack(b, os.path.join(OUT, fn.__name__ + '.bin'), col); st.add(me, ((i-2)*1.25, 0, 0), -.36); RESULT.append((fn.__name__, n))
st.shoot(os.path.join(OUT, 'sheet_ghosts.jpg'), (0, -5.6, 9.2), (0, 0, .55), 62, 1500, 520)
print(RESULT)
