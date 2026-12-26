"""Gets the free scans from Poly Haven, and grows rock and bark with Matsynth (https://github.com/xirtus/Matsynth at 43de6b6, MPL-2.0; MATSYNTH is its program)."""
import json,sys,os,shutil,hashlib,subprocess,urllib.request
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'asset-fetch/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read()
root=os.path.join(os.environ.get('ART_WORK') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../.spectral-art-work'),'tex')
def one(s):
    try: f=json.loads(get('https://api.polyhaven.com/files/'+s))
    except Exception as e: return f'{s}: {e}'
    out=[]
    for m,keys in {'diff':('Diffuse','diff','diffuse','col_1','coll1'),'nor':('nor_gl',),'arm':('arm',),'rough':('Rough',),'ao':('AO',)}.items():
        k=next((k for k in keys if k in f),None)
        if not k or (m in('rough','ao') and 'arm' in f): continue
        e=f[k]['2k']['jpg']; p=f'{root}/{s}_{m}.jpg'
        if not os.path.exists(p):
            b=get(e['url'])
            if hashlib.md5(b).hexdigest()!=e['md5']: return f'{s}: bad checksum {m}'
            open(p,'wb').write(b)
        out.append(f'{m} {os.path.getsize(p)//1024}K')
    return f'{s}: '+', '.join(out)
SCANS='herringbone_parquet diagonal_parquet wood_floor_worn floor_tiles_06 marble_01 monastery_stone_floor cobblestone_floor_04 forrest_ground_01 hessian_230 walnut_veneer metal_plate_02 velour_velvet plaster_grey_04 brown_leather'.split()
GROWN='worn_rock_natural_01 bark_willow'.split()
os.makedirs(root,exist_ok=True)
with ThreadPoolExecutor(5) as ex:
    for r in ex.map(one,sys.argv[1:] or SCANS): print(r)
if not sys.argv[1:]:
    tool=os.environ.get('MATSYNTH') or shutil.which('matsynth') or sys.exit('Matsynth is missing: cargo install --git https://github.com/xirtus/Matsynth --rev 43de6b6')
    for g in GROWN:
        subprocess.run([tool,'preset',g,'--size','1024','--out',root],check=True)
        for a,b in (('diff','diff'),('nor_gl','nor')): os.replace(f'{root}/{g}_{a}_1k.png',f'{root}/{g}_{b}.png')
