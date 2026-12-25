import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] if HERE not in sys.path else []
import kit; from kit import *
WORK = os.environ.get('ART_WORK') or os.path.join(HERE, '..', '..', '..', '..', '.spectral-art-work')
src = open(HERE + '/ghosts.py').read(); exec(src[src.index('SKIRT ='):src.index('st = Stage(')], globals())
src = open(HERE + '/props.py').read(); exec(src[src.index('WOOD ='):src.index('PROPS = [')], globals())
st = Stage('ICONS'); sc = st.sc; bpy.data.objects.remove(next(o for o in st.col.objects if o.name.startswith('floor')))
sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.world.color = (.16, .16, .24); sc.view_settings.view_transform = 'Standard'
for o in st.col.objects:
    if o.type == 'LIGHT': o.data.energy *= .42
mats = st.mat.node_tree.nodes
C = {candle: (1, .40, .06), diver: (.03, .50, .95), widow: (.42, .12, .92), jester: (.92, .06, .14), sheet: (.28, .80, .22)}
for fn in list(C) + [hourglass, arrow, eye, bomb]:
    b = Build(); fn(b); me, n = pack(b, os.path.join(WORK, 'out', '_icon.bin'), C.get(fn, (1, 1, 1))); ghost = fn in C
    o = bpy.data.objects.new('i', me); o.rotation_euler.x = -.12 if ghost else 0; me.materials.append(st.mat); st.col.objects.link(o)
    st.shoot(os.path.join(WORK, 'out', f'icon_{fn.__name__}.png'), (0, -7, 2.4) if ghost else (0, -7, 1.4), (0, 0, .62 if ghost else .24), 150 if ghost else 330, 192, 192)
    bpy.data.objects.remove(o)
print('ok')
