"""Packs meshes into one blob and floor textures into small WebP files for the game."""
import os,struct,sys,site
sys.path.append(site.getusersitepackages())
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__)); out=os.path.join(here,'..','game'); work=os.environ.get('ART_WORK') or os.path.join(here,'../../../../.spectral-art-work')
order='candle diver widow jester sheet lantern door post chainring hourglass arrow eye bomb candelabra candles books chair clock urn globe grave pumpkin tree topiary crate barrel pillar chest organ fence'.split()
v=b'';ix=[];rows=[];base=0
for n in order:
    d=open(f'{work}/out/{n}.bin','rb').read();nv,ni=struct.unpack_from('<II',d);v+=d[8:8+nv*20]
    rows.append((len(ix),ni));ix+=[i+base for i in struct.unpack_from(f'<{ni}H',d,8+nv*20)];base+=nv
assert base<65536,base
if len(ix)%2: ix.append(0)
open(f'{out}/data/meshes.bin','wb').write(struct.pack('<III',len(rows),base,len(ix))+b''.join(struct.pack('<II',*r) for r in rows)+v+struct.pack(f'<{len(ix)}H',*ix))
print(len(rows),'meshes',base,'vertices',len(ix)//3,'triangles')
os.makedirs(f'{out}/textures',exist_ok=True)
for name,src in {'parquet':'herringbone_parquet','diagonal':'diagonal_parquet','boards':'wood_floor_worn','tiles':'floor_tiles_06','marble':'marble_01','stone':'monastery_stone_floor','cobble':'cobblestone_floor_04','earth':'forrest_ground_01'}.items():
    p=f'{work}/tex/{src}_'; s=(1024,1024)
    c=Image.open(p+'diff.jpg').convert('RGB').resize(s,Image.LANCZOS)
    n=Image.open(p+'nor.jpg').convert('RGB').resize(s,Image.LANCZOS).split()
    a=Image.open(p+'arm.jpg').convert('RGB').resize(s,Image.LANCZOS).split() if os.path.exists(p+'arm.jpg') else None
    r=a[1] if a else Image.open(p+'rough.jpg').convert('L').resize(s,Image.LANCZOS)
    if a: c=Image.composite(c,Image.new('RGB',s),a[0].point(lambda x:80+x*175//255))
    c.save(f'{out}/textures/{name}.webp',quality=80,method=6); Image.merge('RGB',(n[0],n[1],r)).resize((512,512),Image.BOX).save(f'{out}/textures/{name}_s.webp',quality=82,method=6)
print(sum(os.path.getsize(f'{out}/textures/{f}') for f in os.listdir(out+'/textures'))//1024,'KB of textures')
