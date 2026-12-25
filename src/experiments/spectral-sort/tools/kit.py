# Shared modeling kit: shapes, baked ambient occlusion, packing and preview.
import bpy, bmesh, math, os, struct, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

TAU = math.tau
# A material is (kind, color). The shader reads the kind: 0 takes the match color, 1 matte, 2 metal, 3 glow, 4 polish.
CLOTH = (0, (1, 1, 1)); DARK = (4, (.012, .010, .03)); TRIM = (2, (.95, .60, .22)); GLOW = (3, (1, .62, .22)); SKIN = (1, (.86, .80, .70))

class Build:
    smooth = True
    def __init__(s): s.bm = bmesh.new(); s.mats = []; s.part = s.bm.faces.layers.int.new('part')
    def quad(s, vs, part):
        vs = [v for i, v in enumerate(vs) if v not in vs[:i]]
        if len(vs) < 3: return
        try: f = s.bm.faces.new(vs)
        except ValueError: return
        if part not in s.mats: s.mats.append(part)
        f[s.part] = s.mats.index(part); f.smooth = s.smooth
    def lathe(s, rings, seg, part, shape=None, mat=None, close=True):
        """rings: (radius, height) from bottom to top. shape(angle, t) -> (radius factor, height offset)."""
        rows = []
        for k, (r, z) in enumerate(rings):
            t = k / (len(rings) - 1)
            if r < 1e-5:
                co = Vector((0, 0, z)); rows.append([s.bm.verts.new(mat @ co if mat else co)] * seg); continue
            row = []
            for i in range(seg):
                a = TAU * i / seg
                fr, dz = shape(a, t) if shape else (1, 0)
                co = Vector((math.cos(a) * r * fr, math.sin(a) * r * fr, z + dz))
                row.append(s.bm.verts.new(mat @ co if mat else co))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                s.quad([a[i], a[j], b[j], b[i]], part)
    def ball(s, c, r, part, seg=10, rings=6, scale=(1, 1, 1), rot=None):
        m = Matrix.Translation(Vector(c)) @ (rot or Matrix()) @ Matrix.Diagonal((*scale, 1))
        s.lathe([(math.cos(-math.pi/2 + math.pi*k/rings) * r if 0 < k < rings else 0, math.sin(-math.pi/2 + math.pi*k/rings) * r)
                 for k in range(rings + 1)], seg, part, mat=m)
    def tube(s, pts, radii, part, seg=8, up=(0, 1, 0)):
        prev = None; up = Vector(up)
        for k, p in enumerate(pts):
            p = Vector(p); q = Vector(pts[min(k + 1, len(pts) - 1)]); o = Vector(pts[max(k - 1, 0)])
            d = (q - o).normalized(); x = d.cross(up).normalized(); y = d.cross(x)
            if radii[k] < 1e-5: row = [s.bm.verts.new(p)] * seg
            else: row = [s.bm.verts.new(p + (x * math.cos(TAU*i/seg) + y * math.sin(TAU*i/seg)) * radii[k]) for i in range(seg)]
            if prev:
                for i in range(seg): s.quad([prev[i], prev[(i+1) % seg], row[(i+1) % seg], row[i]], part)
            prev = row
    def torus(s, c, R, r, part, seg=16, sub=6, rot=None):
        m = Matrix.Translation(Vector(c)) @ (rot or Matrix())
        g = [[s.bm.verts.new(m @ Vector(((R + r*math.cos(TAU*j/sub))*math.cos(TAU*i/seg), (R + r*math.cos(TAU*j/sub))*math.sin(TAU*i/seg), r*math.sin(TAU*j/sub))))
              for j in range(sub)] for i in range(seg)]
        for i in range(seg):
            for j in range(sub): s.quad([g[i][j], g[(i+1) % seg][j], g[(i+1) % seg][(j+1) % sub], g[i][(j+1) % sub]], part)

    def box(s, c, size, part, bevel=.03, rot=None):
        """A box with cut corners that catch the light."""
        x, y, z = (k/2 for k in size); b = min(bevel, x*.9, y*.9, z*.9); old = s.smooth; s.smooth = False
        m = Matrix.Translation(Vector(c)) @ (rot or Matrix())
        ring = lambda ex, ey, h: [s.bm.verts.new(m @ Vector(p)) for p in ((-ex, -ey, h), (ex, -ey, h), (ex, ey, h), (-ex, ey, h))]
        rows = [ring(x-b, y-b, -z), ring(x, y, -z+b), ring(x, y, z-b), ring(x-b, y-b, z)]
        for a, q in zip(rows, rows[1:]):
            for i in range(4): s.quad([a[i], a[(i+1) % 4], q[(i+1) % 4], q[i]], part)
        s.quad(rows[0][::-1], part); s.quad(rows[3], part); s.smooth = old
    def slab(s, outline, y, depth, part):
        """An upright flat shape from x, z points, counterclockwise when seen from the front (-Y)."""
        old = s.smooth; s.smooth = False
        f = [s.bm.verts.new((x, y - depth/2, z)) for x, z in outline]; k = [s.bm.verts.new((x, y + depth/2, z)) for x, z in outline]
        s.quad(f, part); s.quad(k[::-1], part)
        for i in range(len(f)): j = (i+1) % len(f); s.quad([f[i], k[i], k[j], f[j]], part)
        s.smooth = old

def folds(n, depth, scallop):
    """Cloth folds that are deep at the hem and vanish at the shoulders."""
    def f(a, t):
        k = max(0.0, 1 - t * 1.55) ** 1.4
        w = math.cos(a * n) * 0.75 + math.cos(a * (n - 2) + 1.3) * 0.25
        return 1 + depth * k * w, -scallop * k * w
    return f

def eyes(b, y, z, dx, w, h, part=DARK, tilt=0.0):
    """Sunken eyes on the front, which is Blender -Y. y is the distance of the face from the axis."""
    for s in (-1, 1):
        rot = Matrix.Rotation(s * -0.38, 4, 'Z') @ Matrix.Rotation(s * tilt, 4, 'Y')
        b.ball((s * dx, -y, z), 1, part, 9, 5, (w, 0.055, h), rot)


def pack(b, path, tint=(1, 1, 1), reach=.55, rays=64):
    """Bakes occlusion, writes the game file (y up, 20 bytes for each vertex) and returns a preview mesh."""
    bm = b.bm
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.normal_update()
    tree = BVHTree.FromBMesh(bm); rnd = random.Random(4); dirs = []
    while len(dirs) < rays:
        d = Vector([rnd.uniform(-1, 1) for _ in range(3)])
        if .05 < d.length < 1: dirs.append(d.normalized())
    def bake(p, n):
        hit = tot = 0; o = p + n*.012
        for d in dirs:
            c = d.dot(n)
            if c <= .05: continue
            tot += c
            if (d.z < 0 and o.z / -d.z < reach) or tree.ray_cast(o, d, reach)[0] is not None: hit += c
        return 1 - hit/max(tot, 1e-6)
    seen, idx, out = {}, [], []; lay = bm.loops.layers.color.new('Col'); q = lambda t: max(-127, min(127, round(t*127)))
    for f in bm.faces:
        kind, rgb = b.mats[f[b.part]]
        for l in f.loops:
            v = l.vert; n = v.normal if f.smooth else f.normal
            k = (v.index, f[b.part], None if f.smooth else tuple(round(c, 2) for c in n))
            if k not in seen:
                seen[k] = len(out); out.append((v.co.copy(), n.copy(), kind, rgb, bake(v.co, n)))
            idx.append(seen[k]); a = out[seen[k]][4]; c = tint if kind == 0 else rgb
            l[lay] = tuple(min(1, x*(.25 + .75*a)) for x in c) + (1,)
    assert len(out) < 65536
    with open(path, 'wb') as h:
        h.write(struct.pack('<II', len(out), len(idx)))
        for c, n, kind, rgb, a in out:   # colors are stored as square roots, to keep dark tones
            h.write(struct.pack('<3f4b4B', c.x, c.z, -c.y, q(n.x), q(n.z), q(-n.y), kind, *(round(255*min(1, x)**.5) for x in rgb), round(a*255)))
        h.write(struct.pack('<%dH' % len(idx), *idx))
    me = bpy.data.meshes.new(os.path.basename(path)); bm.to_mesh(me); bm.free()
    return me, len(me.polygons)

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
        s.sc.render.engine = 'BLENDER_EEVEE_NEXT'; s.sc.render.image_settings.file_format = 'JPEG'; s.sc.eevee.taa_render_samples = 16
    def add(s, me, loc, lean=0):
        o = bpy.data.objects.new(me.name, me); o.location = loc; o.rotation_euler.x = lean; me.materials.append(s.mat); s.col.objects.link(o)
    def shoot(s, path, eye, at, lens, w, h):
        s.cam.location = eye; s.cam.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.cam.data.lens = lens
        r = s.sc.render; r.resolution_x, r.resolution_y, r.filepath = w, h, path; bpy.ops.render.render(write_still=True, scene=s.sc.name)
