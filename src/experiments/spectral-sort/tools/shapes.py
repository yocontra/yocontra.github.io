"""Draws every track shape and checks clearances."""
import re,math,os,site,sys
sys.path.append(site.getusersitepackages())
from PIL import Image,ImageDraw
here=os.path.dirname(os.path.abspath(__file__)); s=open(here+'/../game/data/shapes.as').read()
sh=[]
for m in re.finditer(r'new Shape\(([-\d.]+), ([-\d.]+), (\[\[.*\]\])\)',s): sh.append((float(m[1]),float(m[2]),eval(m[3])))
def curve(p):
    P=[p[i:i+3] for i in range(0,len(p),3)]; out=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for k in range(30):
            t=k/30; f=lambda j,s=(lambda v:v):.5*(2*s(b[j])+(s(c[j])-s(a[j]))*t+(2*s(a[j])-5*s(b[j])+4*s(c[j])-s(d[j]))*t*t+(3*s(b[j])-s(a[j])-3*s(c[j])+s(d[j]))*t**3)
            out.append((f(0),f(1),f(2,lambda v:1.25*(v==1)),b[2]==2 if t<.5 else c[2]==2))
    return out
W=330;img=Image.new('RGB',(W*6,220*4),(20,16,28))
for n,(lx,lz,L) in enumerate(sh):
    d=ImageDraw.Draw(img);ox,oy=(n%6)*W+W/2,(n//6)*220+110;q=lambda x,z:(ox+x*14.5,oy+z*14.5)
    d.rectangle([*q(-8.6,-5.4),*q(8.6,5.4)],outline=(60,50,80)); C=[curve(p) for p in L]; tot=[]; msgs=[]
    for c in C:
        for a,b in zip(c,c[1:]): d.line([q(a[0],a[1]),q(b[0],b[1])],fill=(110,110,120) if a[3] else (250,190,80) if a[2]>.4 else (200,40,60),width=9)
        tot.append(sum(math.dist(a[:2],b[:2]) for a,b in zip(c,c[1:]))); d.ellipse([q(*c[-1][:2])[0]-6,q(*c[-1][:2])[1]-6,q(*c[-1][:2])[0]+6,q(*c[-1][:2])[1]+6],fill=(80,170,255))
        m=min(math.dist(a[:2],(lx,lz)) for a in c)
        if m<1.95: msgs.append(f'lantern {m:.2f}')
    pts=[(a,i,sum(1 for _ in range(0)),ci) for ci,c in enumerate(C) for i,a in enumerate(c)]
    cum=[[0] for _ in C]
    for ci,c in enumerate(C):
        for a,b in zip(c,c[1:]): cum[ci].append(cum[ci][-1]+math.dist(a[:2],b[:2]))
    worst=9
    for x in range(0,len(pts),2):
        for y in range(x+2,len(pts),2):
            a,i,_,ci=pts[x];b,j,_,cj=pts[y]
            if ci==cj and abs(cum[ci][i]-cum[cj][j])<4: continue
            if abs(a[2]-b[2])>.75: continue
            worst=min(worst,math.dist(a[:2],b[:2]))
    if worst<1.5: msgs.append(f'gap {worst:.2f}')
    out=max(max(abs(a[1]) for a in c[30:]) for c in C)
    if out>5.15: msgs.append(f'edge {out:.2f}')
    d.ellipse([q(lx,lz)[0]-10,q(lx,lz)[1]-10,q(lx,lz)[0]+10,q(lx,lz)[1]+10],outline=(255,220,120),width=3); d.text((ox-155,oy-100),f'{n}  {" + ".join("%.0f"%t for t in tot)}  {" ".join(msgs)}',fill=(230,230,230))
    print(n,['%.0f'%t for t in tot],msgs)
img.save(sys.argv[1])
