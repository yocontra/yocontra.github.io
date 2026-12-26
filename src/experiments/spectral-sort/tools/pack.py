"""Packs meshes into one blob and floor textures into small WebP files for the game."""
import os,struct,sys,site
sys.path.append(site.getusersitepackages())
from PIL import Image, ImageChops, ImageFilter, ImageOps, ImageStat
here=os.path.dirname(os.path.abspath(__file__)); out=os.path.join(here,'..','assets'); work=os.environ.get('ART_WORK') or os.path.join(here,'../../../../.spectral-art-work')
ghosts='candle diver widow jester sheet host'.split()
order=ghosts+'lantern door leaf post chainring hourglass arrow eye bomb candelabra candles books chair clock urn globe grave pumpkin tree topiary crate barrel pillar chest organ fence stool gate vault crypt_end wall_panel wall_portrait wall_portraits wall_window wall_fire wall_books wall_stone wall_arch wall_stained wall_planks wall_round wall_tiles wall_range wall_glass wall_mirror wall_gears wall_dial hedge mausoleum bare_tree corner corner_stone'.split()+[g+'_far' for g in ghosts]   # the order of Model in data/models.as
WOODS={'parquet':'herringbone_parquet','diagonal':'diagonal_parquet','boards':'wood_floor_worn'}
def color(src):
    """The picture of a floor with the dark of its gaps, and the maps of the scan."""
    p=f'{work}/tex/{src}_'; s=(1024,1024)
    c=Image.open(p+'diff.jpg').convert('RGB').resize(s,Image.LANCZOS)
    a=Image.open(p+'arm.jpg').convert('RGB').resize(s,Image.LANCZOS).split() if os.path.exists(p+'arm.jpg') else None
    if a: c=Image.composite(c,Image.new('RGB',s),a[0].point(lambda x:80+x*175//255))
    return c,a
def grain(c,rough):
    """The normal and the roughness of a wooden floor from its picture. The scans are almost flat, and lossy WebP turns such maps into squares that the light shows."""
    import numpy as np
    from io import BytesIO
    l=np.asarray(c.convert('L').resize((512,512),Image.LANCZOS)).astype(float)
    blur=lambda m,r: np.asarray(Image.fromarray(np.tile(m,(3,3)).astype('uint8')).filter(ImageFilter.GaussianBlur(r)))[512:1024,512:1024].astype(float)
    fine=l-blur(l,24); fine/=max(1.0,fine.std())
    dx=np.roll(l,1,1)-np.roll(l,-1,1); dy=np.roll(l,1,0)-np.roll(l,-1,0)
    m=np.stack([128+dx*0.16,128+dy*0.16,rough-fine*9],2).clip(0,255).astype('uint8')
    b=BytesIO(); Image.fromarray(m).save(b,'WEBP',lossless=True,quality=100,method=6); return b.getvalue()
if 'woods' in sys.argv:   # python3 pack.py woods: only the wooden floors (needs numpy)
    for n in WOODS:
        t=f'{out}/textures/{n}'; color(WOODS[n])[0].save(t+'.webp',quality=94,method=6); old=ImageStat.Stat(Image.open(t+'_s.webp').convert('RGB')).mean[2]
        open(t+'_s.webp','wb').write(grain(Image.open(t+'.webp').convert('RGB'),old))
    sys.exit()
V=28; v=b'';ix=b'';rows=[];base=0;tri=0
for n in order:   # each model has its own indices from zero, and an even number of them: first index, index count, first vertex
    d=open(f'{work}/out/{n}.bin','rb').read();nv,ni=struct.unpack_from('<II',d);v+=d[8:8+nv*V]
    assert ni>=300,f'{n} has only {ni//3} triangles, a model needs 100'
    rows.append((len(ix)//2,ni,base));ix+=d[8+nv*V:8+nv*V+ni*2]+b'\0\0'*(ni%2);base+=nv;tri+=ni//3
open(f'{work}/meshes.bin','wb').write(struct.pack('<III',len(rows),base,len(ix)//2)+b''.join(struct.pack('<III',*r) for r in rows)+v+ix)
print(len(rows),'meshes',base,'vertices',tri,'triangles')
if 'meshes' in sys.argv: sys.exit()   # python3 pack.py meshes: only the models
os.makedirs(f'{out}/textures',exist_ok=True)
for name,src in {**WOODS,'tiles':'floor_tiles_06','marble':'marble_01','stone':'monastery_stone_floor','cobble':'cobblestone_floor_04','earth':'forrest_ground_01'}.items():
    p=f'{work}/tex/{src}_'; s=(1024,1024)
    c,a=color(src)
    n=Image.open(p+'nor.jpg').convert('RGB').resize(s,Image.LANCZOS).split()
    r=a[1] if a else Image.open(p+'rough.jpg').convert('L').resize(s,Image.LANCZOS)
    c.save(f'{out}/textures/{name}.webp',quality=94 if name in WOODS else 86,method=6); Image.merge('RGB',(n[0],n[1],r)).resize((512,512),Image.BOX).save(f'{out}/textures/{name}_s.webp',quality=92,method=6)
    if name in WOODS: open(f'{out}/textures/{name}_s.webp','wb').write(grain(c,ImageStat.Stat(r).mean[0]))
# Eight tiles in one picture, in the order of the layers in kit.py. Red is the tone around one half, green and blue are the normal.
S=512; sheet=Image.new('RGB',(S*4,S*2))
def half(m):   # one half of a cloth, so that its threads are large enough to see. The edges fade into each other.
    w=m.width//2; f=w//8; big=m.crop((0,0,w+f,w+f)); out=big.crop((0,0,w,w)); ramp=Image.linear_gradient('L').resize((w,f))
    out.paste(big.crop((0,w,w,w+f)),(0,0),ImageOps.flip(ramp)); right=big.crop((w,0,w+f,w)); right.paste(big.crop((w,w,w+f,w+f)),(0,0),ImageOps.flip(Image.linear_gradient('L').resize((f,f))))
    out.paste(right,(0,0),ImageOps.mirror(ramp.rotate(90,expand=True))) ; return out
for k,src in enumerate('rough_linen walnut_veneer metal_plate_02 worn_rock_natural_01 velour_velvet bark_willow plaster_grey_04 brown_leather'.split()):
    p=f'{work}/tex/{src}_'; cut=half if k==0 else (lambda m:m); end='png' if os.path.exists(p+'diff.png') else 'jpg'   # Matsynth writes PNG
    g=cut(Image.open(p+'diff.'+end).convert('L')).resize((S,S),Image.LANCZOS); mean=sum(i*c for i,c in enumerate(g.histogram()))/(S*S)
    # A blurred copy takes out large patches, so that a tile does not repeat in a visible way.
    wide=Image.new('L',(S*3,S*3)); [wide.paste(g,(x*S,y*S)) for x in range(3) for y in range(3)]
    low=wide.filter(ImageFilter.GaussianBlur(90)).crop((S,S,S*2,S*2)); keep=.35 if k!=1 else .8
    t=ImageChops.subtract(g,low.point(lambda x:int(x*(1-keep))),1,int(128-mean*keep))
    e=ImageStat.Stat(t).stddev[0]; want=(26,34,24,22,16,38,15,26)[k]; m=ImageStat.Stat(t).mean[0]; t=t.point(lambda x:max(0,min(255,int((x-m)*want/max(e,1)+128))))
    n=cut(Image.open(p+'nor.'+end).convert('RGB')).resize((S,S),Image.LANCZOS).split()
    if k==3: n=[c.point(lambda x:int(128+(x-128)*.62)) for c in n]   # cut stone is smoother than a cliff
    sheet.paste(Image.merge('RGB',(t,n[0],n[1])),(k%4*S,k//4*S))
sheet.save(f'{out}/textures/surfaces.webp',quality=84,method=6)
for f in sorted(os.listdir(f'{work}/out')):
    if f.startswith('icon_') and f.endswith('.png'): Image.open(f'{work}/out/{f}').resize((160,160),Image.LANCZOS).save(f'{out}/textures/{f[:-4]}.webp',quality=90,method=6)
print(sum(os.path.getsize(f'{out}/textures/{f}') for f in os.listdir(out+'/textures'))//1024,'KB of textures')
