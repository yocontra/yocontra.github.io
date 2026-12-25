"""Renders the small pictures for the menus. Run: Blender -b --factory-startup -P icons.py, then pack.py."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE] if HERE not in sys.path else []
from kit import *
import ghosts, props
OUT = ghosts.OUT
st = Stage('ICONS'); sc = st.sc; bpy.data.objects.remove(next(o for o in st.col.objects if o.name.startswith('floor')))
sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.world.color = (.42, .40, .52); sc.view_settings.view_transform = 'Standard'
for o in st.col.objects:
    if o.type == 'LIGHT': o.data.energy *= 1.25
for fn in [f for f in ghosts.COLORS if f is not ghosts.host] + [props.hourglass, props.arrow, props.eye]:
    ghost = fn in ghosts.COLORS; b = Build(1.0 if ghost else 1.45); fn(b)
    me = pack(b, os.path.join(OUT, '_icon.bin'), ghosts.COLORS[fn][0] if ghost else (1, 1, 1))[0]
    o = bpy.data.objects.new('i', me); me.materials.append(st.mat); st.col.objects.link(o)
    box = [max(v.co[k] for v in me.vertices) + min(v.co[k] for v in me.vertices) for k in range(3)]; tall = max(max(v.co[k] for v in me.vertices) - min(v.co[k] for v in me.vertices) for k in range(3))
    at = (box[0]/2, box[1]/2, box[2]/2)
    st.shoot(os.path.join(OUT, f'icon_{fn.__name__}.png'), (at[0], at[1] - 7, at[2] + 1.4), at, 36*7/tall*.86, 320, 320)
    bpy.data.objects.remove(o)
os.remove(os.path.join(OUT, '_icon.bin'))
