# Shared modeling kit: shapes with texture coordinates and bones, baked ambient occlusion, packing and preview.
import bpy, bmesh, math, os, struct, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

TAU = math.tau
# Surface layers in textures/surfaces.webp, and the size of one tile in world units.
LINEN, WALNUT, METAL, STONE, VELVET, BARK, PLASTER, LEATHER = range(8)
TILE = (.95, 1.5, 1.7, 1.3, 1.0, 1.2, 1.3, .9)
# A material is (kind, color, layer). The shader reads the kind: 0 takes the match color, 1 matte, 2 metal, 3 glow, 4 polish.
CLOTH = (0, (1, 1, 1), LINEN); WAX = (0, (1, 1, 1), PLASTER); PAINT = (0, (1, 1, 1), METAL)
DARK = (4, (.012, .010, .03), LEATHER); TRIM = (2, (.80, .43, .12), METAL); GLOW = (3, (1, .62, .22), PLASTER); SKIN = (1, (.86, .80, .70), PLASTER)
GLINT = (3, (.62, .62, .70), PLASTER)
# Bones. All ghosts share one skeleton, see BONES in shaders/scene.wgsl. TOP and EYES hang on the head.
BODY, HEAD, ARM_L, ARM_R, TOP, EYES, FOOT_L, FOOT_R = range(8)

def smooth(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t*t*(3 - 2*t)

def spline(pts, n):
    """Points on a smooth curve through pts, at n steps for each part."""
    P = [Vector(p) for p in pts]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i-1, 0)], P[i], P[i+1], P[min(i+2, len(P)-1)]
        for k in range(n):
            t = k / n; out.append(.5*((2*b) + (c - a)*t + (2*a - 5*b + 4*c - d)*t*t + (3*b - a - 3*c + d)*t**3))
    return out + [P[-1]]

class Build:
    def __init__(s, detail=1.0):
        s.bm = bmesh.new(); s.mats = []; s.smooth = True; s.detail = detail; s.rig = (BODY, 1.0)
        L = s.bm.faces.layers.int; s.part = L.new('part'); s.uv = s.bm.loops.layers.uv.new('uv')
        s.bone = s.bm.verts.layers.int.new('bone'); s.weight = s.bm.verts.layers.float.new('weight')
    def vert(s, co):
        """The rig is (bone, weight). The weight can be a function of the point."""
        v = s.bm.verts.new(co); b, w = s.rig; v[s.bone] = b; v[s.weight] = w(v.co) if callable(w) else w; return v
    def segs(s, n): return max(3, round(n * s.detail))
    def quad(s, vs, part, uv=None):
        keep = [i for i, v in enumerate(vs) if v not in vs[:i]]
        if len(keep) < 3: return
        try: f = s.bm.faces.new([vs[i] for i in keep])
        except ValueError: return
        if part not in s.mats: s.mats.append(part)
        f[s.part] = s.mats.index(part); f.smooth = s.smooth
        if uv is None:   # flat faces take their coordinates from the side that they look at
            f.normal_update(); n = [abs(c) for c in f.normal]; k = n.index(max(n)); t = TILE[part[2]]
            co = [v.co for v in f.verts]; size = [max(c[a] for c in co) - min(c[a] for c in co) for a in range(3)]
            a, b = [a for a in range(3) if a != k]
            if size[a] > size[b]: a, b = b, a     # the grain follows the long side
            uv = [(c[a]/t, c[b]/t + c[k]*.37) for c in co]
        else: uv = [uv[i] for i in keep]
        for l, q in zip(f.loops, uv): l[s.uv].uv = q
    def grid(s, rows, part, around, length, wrap=True):
        """Joins rows of vertices. around is the texture width of a row, length is the height of each row."""
        seg = len(rows[0]); n = max(1, round(around / TILE[part[2]])); t = TILE[part[2]]
        for k in range(len(rows) - 1):
            a, b = rows[k], rows[k+1]; va, vb = length[k]/t, length[k+1]/t
            for i in range(seg if wrap else seg - 1):
                j = (i + 1) % seg; ua, ub = n*i/seg, n*(i+1)/seg
                s.quad([a[i], a[j], b[j], b[i]], part, [(ua, va), (ub, va), (ub, vb), (ua, vb)])
    def lathe(s, rings, seg, part, shape=None, mat=None, curve=0):
        """rings: (radius, height) from bottom to top. shape(angle, t) -> (radius factor, height offset). curve rounds the outline."""
        if curve: rings = [(max(0, q[0]), q[1]) for q in spline([(r, z, 0) for r, z in rings], curve)]
        seg = s.segs(seg); rows = []; length = [0]
        for a, b in zip(rings, rings[1:]): length.append(length[-1] + math.dist(a, b))
        for k, (r, z) in enumerate(rings):
            t = k / (len(rings) - 1)
            if r < 1e-5:
                co = Vector((0, 0, z)); rows.append([s.vert(mat @ co if mat else co)] * seg); continue
            row = []
            for i in range(seg):
                a = TAU * i / seg; fr, dz = shape(a, t) if shape else (1, 0)
                co = Vector((math.cos(a) * r * fr, math.sin(a) * r * fr, z + dz)); row.append(s.vert(mat @ co if mat else co))
            rows.append(row)
        s.grid(rows, part, TAU * max(r for r, z in rings), length)
    def ball(s, c, r, part, seg=10, rings=6, scale=(1, 1, 1), rot=None):
        m = Matrix.Translation(Vector(c)) @ (rot or Matrix()) @ Matrix.Diagonal((*scale, 1)); rings = s.segs(rings)
        s.lathe([(math.cos(-math.pi/2 + math.pi*k/rings) * r if 0 < k < rings else 0, math.sin(-math.pi/2 + math.pi*k/rings) * r)
                 for k in range(rings + 1)], seg, part, mat=m)
    def tube(s, pts, radii, part, seg=8, up=(0, 1, 0), curve=0):
        if curve:
            q = spline([(*p, ) for p in pts], curve); r = spline([(k, 0, 0) for k in radii], curve); pts = q; radii = [max(0, k.x) for k in r]
        up = Vector(up); seg = s.segs(seg); rows = []; length = [0]
        for a, b in zip(pts, pts[1:]): length.append(length[-1] + (Vector(b) - Vector(a)).length)
        for k, p in enumerate(pts):
            p = Vector(p); q = Vector(pts[min(k + 1, len(pts) - 1)]); o = Vector(pts[max(k - 1, 0)])
            d = (q - o).normalized(); x = d.cross(up).normalized(); y = d.cross(x)
            if radii[k] < 1e-5: rows.append([s.vert(p)] * seg)
            else: rows.append([s.vert(p + (x * math.cos(TAU*i/seg) + y * math.sin(TAU*i/seg)) * radii[k]) for i in range(seg)])
        s.grid(rows, part, TAU * max(radii), length)
    def torus(s, c, R, r, part, seg=16, sub=6, rot=None, shape=None):
        m = Matrix.Translation(Vector(c)) @ (rot or Matrix()); seg = s.segs(seg); sub = s.segs(sub)
        rows = []
        for j in range(sub + 1):
            if j == sub: rows.append(rows[0]); break
            b = TAU*j/sub; row = []
            for i in range(seg):
                a = TAU*i/seg; k, dz = shape(a) if shape else (1, 0)
                row.append(s.vert(m @ Vector(((R*k + r*math.cos(b))*math.cos(a), (R*k + r*math.cos(b))*math.sin(a), r*math.sin(b) + dz))))
            rows.append(row)
        s.grid(rows, part, TAU*R, [TAU*r*j/sub for j in range(sub + 1)])
    def box(s, c, size, part, bevel=.03, rot=None, n=2):
        """A box with round edges and corners. n is the number of steps of each edge."""
        x, y, z = (k/2 for k in size); b = min(bevel, x*.95, y*.95, z*.95); m = Matrix.Translation(Vector(c)) @ (rot or Matrix()); rows = []
        for top in (-1, 1):
            for k in (range(n + 1) if top < 0 else range(n, -1, -1)):
                r = b*math.sin(math.pi/2*k/n); h = top*(z - b + b*math.cos(math.pi/2*k/n)); row = []
                for q in range(4):
                    cx, cy = ((1, 1), (-1, 1), (-1, -1), (1, -1))[q]; at = lambda a: s.vert(m @ Vector((cx*(x - b) + r*math.cos(a), cy*(y - b) + r*math.sin(a), h)))
                    row += [at(0)]*(n + 1) if r < 1e-7 else [at(math.pi/2*(q + i/n)) for i in range(n + 1)]
                rows.append(row)
        w = len(rows[0])
        for f, g in zip(rows, rows[1:]):
            for i in range(w): s.quad([f[i], f[(i+1) % w], g[(i+1) % w], g[i]], part)
        s.quad(rows[0][::-1], part); s.quad(rows[-1], part)
    def slab(s, outline, y, depth, part, bevel=.018, fillet=.02, n=2, mat=None):
        """An upright flat shape from x, z points, counterclockwise when seen from the front (-Y). Its corners and edges are round."""
        P = [Vector(p) for p in outline]; pts = []
        for i, p in enumerate(P):    # round corners; almost straight ones stay
            u, v = P[i-1] - p, P[(i+1) % len(P)] - p; k = u.angle(v); t = min(fillet/max(.05, math.tan(k/2)), u.length*.45, v.length*.45)
            if k > 2.75 or fillet <= 0: pts.append(p); continue
            a, b = p + u.normalized()*t, p + v.normalized()*t; pts += [a*(1-q)**2 + p*2*q*(1-q) + b*q*q for q in (j/(n + 1) for j in range(n + 2))]
        N = len(pts); out = []
        for i in range(N):    # the direction to the outside at each point
            d, e = (pts[i] - pts[i-1]).normalized(), (pts[(i+1) % N] - pts[i]).normalized(); q = Vector((d.y + e.y, -d.x - e.x)); q.normalize(); out.append(q / max(.5, q.dot(Vector((d.y, -d.x)))))
        b = min(bevel, depth*.48); m = mat or Matrix(); T = [math.pi/2*k/n for k in range(n + 1)]
        row = lambda h, e: [s.vert(m @ Vector((p.x - q.x*e, h, p.y - q.y*e))) for p, q in zip(pts, out)]
        rows = [row(y - depth/2 + b*(1 - math.sin(t)), b*(1 - math.cos(t))) for t in T[::-1]] + [row(y + depth/2 - b*(1 - math.sin(t)), b*(1 - math.cos(t))) for t in T]
        s.quad(rows[0], part); s.quad(rows[-1][::-1], part)
        for f, k in zip(rows, rows[1:]):
            for i in range(N): j = (i+1) % N; s.quad([f[i], k[i], k[j], f[j]], part)
    def tufts(s, c, R, count, size, part, r, squash=1.0, up=.35):
        """Folded leaves that stand out from a ball."""
        for i in range(count):
            z = 1 - 2*(i + .5)/count; a = i*2.39996; q = math.sqrt(1 - z*z); d = Vector((math.cos(a)*q, math.sin(a)*q, z*squash)).normalized(); o = Vector(c) + d*R*r.uniform(.94, 1.03)
            t = (Vector((0, 0, 1)).cross(d) + Vector((r.uniform(-.6, .6), r.uniform(-.6, .6), r.uniform(-.3, .3)))).normalized(); l = (d.cross(t)*r.choice((-1, 1)) + d*up + Vector((0, 0, r.uniform(-.2, .4)))).normalized(); t = l.cross(d).normalized(); k = size*r.uniform(.8, 1.2)
            A, B, C, D, E = (s.vert(p) for p in (o, o + l*k*.5 + t*k*.30 + d*k*.05, o + l*k + d*k*.16, o + l*k*.5 - t*k*.30 + d*k*.05, o + l*k*.5 + d*k*.17))
            for f in ((A, B, E), (B, C, E), (C, D, E), (D, A, E)):
                w = (f[1].co - f[0].co).cross(f[2].co - f[0].co); s.quad(list(f) if w.dot(d) > 0 else list(f)[::-1], part)

def folds(n, depth, scallop, seed=1):
    """Cloth folds with sharp valleys. They are deep at the hem and vanish at the shoulders."""
    r = random.Random(seed); p = [r.uniform(0, TAU) for _ in range(4)]
    def f(a, t):
        k = max(0.0, 1 - t * 1.45) ** 1.25
        w = 1 - 1.75*abs(math.sin(a*n/2 + p[0] + .35*math.sin(a*2 + p[1])))**1.5
        w = w*.7 + .3*math.cos(a*(n - 3) + p[2] + t*2.5)
        fine = math.cos(a*n*2 + p[3] + t*7) * .012 * smooth(.05, .3, t) * smooth(.9, .5, t)
        return 1 + depth * k * w + fine, -scallop * k * w
    return f

def eyes(b, y, z, dx, w, h, part=DARK, tilt=0.0, glint=True):
    """Dark eyes on the front, which is Blender -Y, with a small light in each. y is the distance of the face from the axis."""
    old = b.rig; b.rig = (EYES, 1.0)
    for s in (-1, 1):
        rot = Matrix.Rotation(s * -0.38, 4, 'Z') @ Matrix.Rotation(s * tilt, 4, 'Y'); at = Vector((s * dx, -y, z))
        b.ball(at, 1, part, 12, 7, (w, 0.055, h), rot)
        if glint:
            b.ball(at + rot @ Vector((-.28*w, -.0445, .34*h)), 1, GLINT, 12, 6, (w*.25, .008, w*.28), rot)
            b.ball(at + rot @ Vector((.26*w, -.0450, -.34*h)), 1, GLINT, 8, 4, (w*.12, .007, w*.13), rot)
    b.rig = old

VERTEX = 28
def pack(b, path, tint=(1, 1, 1), reach=.55, rays=48, eye=0.0):
    """Bakes occlusion, writes the game file (y up, 28 bytes for each vertex) and returns a preview mesh. eye is the height of the eyes."""
    bm = b.bm
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.normal_update()
    # Weighted normals: large faces decide the direction, so flat sides stay flat and round edges catch the light.
    bm.verts.index_update(); soft = [Vector() for _ in bm.verts]
    for f in bm.faces:
        if f.smooth:
            area = f.calc_area()
            for l in f.loops: soft[l.vert.index] += f.normal*area*l.calc_angle()
    for n in soft: n.normalize()
    shown = []
    tree = BVHTree.FromBMesh(bm); rnd = random.Random(4); dirs = []
    while len(dirs) < rays:
        d = Vector([rnd.uniform(-1, 1) for _ in range(3)])
        if .05 < d.length < 1: dirs.append(d.normalized())
    cache = {}
    def bake(p, n):
        key = (round(p.x, 3), round(p.y, 3), round(p.z, 3), round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key in cache: return cache[key]
        hit = tot = 0; o = p + n*.012
        for d in dirs:
            c = d.dot(n)
            if c <= .05: continue
            tot += c
            if (d.z < 0 and o.z / -d.z < reach) or tree.ray_cast(o, d, reach)[0] is not None: hit += c
        cache[key] = 1 - hit/max(tot, 1e-6); return cache[key]
    seen, idx, out = {}, [], []; lay = bm.loops.layers.color.new('Col'); q = lambda t: max(-127, min(127, round(t*127)))
    # Coordinates start at zero for each connected group, because the file keeps 0 to 16.
    low = {}
    for f in bm.faces:
        for l in f.loops:
            u = l[b.uv].uv; k = f[b.part]; m = low.get(k, (0, 0)); low[k] = (min(m[0], u.x), min(m[1], u.y))
    for f in bm.faces:
        kind, rgb, layer = b.mats[f[b.part]]; m = low[f[b.part]]
        for l in f.loops:
            v = l.vert; n = soft[v.index] if f.smooth else f.normal; shown.append(n.copy()); u = l[b.uv].uv; uv = (u.x - math.floor(m[0]), u.y - math.floor(m[1]))
            k = (v.index, f[b.part], round(uv[0], 3), round(uv[1], 3), None if f.smooth else tuple(round(c, 2) for c in n))
            if k not in seen:
                seen[k] = len(out); out.append((v.co.copy(), n.copy(), kind, rgb, bake(v.co, n), uv, layer, v[b.bone], v[b.weight]))
            idx.append(seen[k]); a = out[seen[k]][4]; c = tint if kind == 0 else rgb
            l[lay] = tuple(min(1, x*(.25 + .75*a)) for x in c) + (1,)
    assert len(out) < 65536
    with open(path, 'wb') as h:
        h.write(struct.pack('<II', len(out), len(idx)))
        for c, n, kind, rgb, a, uv, layer, bone, w in out:   # colors are stored as square roots, to keep dark tones
            h.write(struct.pack('<3f4b4B2H4B', c.x, c.z, -c.y, q(n.x), q(n.z), q(-n.y), kind, *(round(255*min(1, x)**.5) for x in rgb), round(a*255),
                                *(min(65535, max(0, round(t/16*65535))) for t in uv), layer, bone, round(255*max(0, min(1, w))), round(eye/2*255)))
        h.write(struct.pack('<%dH' % len(idx), *idx))
    me = bpy.data.meshes.new(os.path.basename(path)); bm.to_mesh(me); me.normals_split_custom_set(shown); wide = max(math.hypot(v.co.x, v.co.y) for v in bm.verts); bm.free()
    return me, len(me.polygons), len(out), round(wide, 3)

class Stage:
    """A separate scene for pictures."""
    def __init__(s, name):
        if name in bpy.data.scenes: bpy.data.scenes.remove(bpy.data.scenes[name])
        s.sc = bpy.data.scenes.new(name); s.col = s.sc.collection
        s.mat = bpy.data.materials.new(name); s.mat.use_nodes = True; nt = s.mat.node_tree
        vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        nt.links.new(vc.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .5
        fl = bpy.data.meshes.new('floor'); fl.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
        s.col.objects.link(bpy.data.objects.new('floor', fl))
        for loc, e, size, c in (((-5, -8, 9), 1500, 2, (1, .8, .6)), ((7, 4, 8), 900, 4, (.5, .65, 1))):
            l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = c; o = bpy.data.objects.new('l', l); o.location = loc
            o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.col.objects.link(o)
        s.sc.world = bpy.data.worlds.new(name); s.sc.world.color = (.02, .025, .05)
        s.cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.col.objects.link(s.cam); s.sc.camera = s.cam
        s.sc.render.engine = 'BLENDER_EEVEE'; s.sc.render.image_settings.file_format = 'JPEG'; s.sc.eevee.taa_render_samples = 16
    def add(s, me, loc, lean=0):
        o = bpy.data.objects.new(me.name, me); o.location = loc; o.rotation_euler.x = lean; me.materials.append(s.mat); s.col.objects.link(o)
    def shoot(s, path, eye, at, lens, w, h):
        s.cam.location = eye; s.cam.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.cam.data.lens = lens
        r = s.sc.render; r.resolution_x, r.resolution_y, r.filepath = w, h, path; bpy.ops.render.render(write_still=True, scene=s.sc.name)
