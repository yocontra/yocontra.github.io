"""Synthesizes every sound effect. Mono, 44.1 kHz, 16 bit."""
import os,sys,site,wave
sys.path.append(site.getusersitepackages())
import numpy as np
SR=44100;here=os.path.dirname(os.path.abspath(__file__));OUT=here+'/../game/audio';os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(5)
T=lambda d:np.arange(int(SR*d))/SR
def env(t,a,d,p=1.0):return np.clip(t/a,0,1)*np.exp(-np.maximum(t-a,0)/d)**p
def noise(n):return rng.standard_normal(n)
def band(x,lo,hi):
    f=np.fft.rfft(x);k=np.fft.rfftfreq(len(x),1/SR);g=1/(1+(k/hi)**4)*(1-1/(1+(k/max(lo,1))**4));return np.fft.irfft(f*g,len(x))
def sweep(f0,f1,d,curve=1.0):
    t=T(d);f=f0*(f1/f0)**((t/d)**curve);return np.sin(2*np.pi*np.cumsum(f)/SR)
def mix(*parts):
    n=max(int(o*SR)+len(x) for x,o,_ in parts);y=np.zeros(n)
    for x,o,g in parts:i=int(o*SR);y[i:i+len(x)]+=x*g
    return y
def mallet(f,d=.5,bright=1.0):   # wooden bar with a glassy top
    t=T(d);y=np.sin(2*np.pi*f*t)*env(t,.002,d*.30)+.45*bright*np.sin(2*np.pi*f*3.98*t)*env(t,.001,d*.09)+.16*bright*np.sin(2*np.pi*f*9.1*t)*env(t,.001,d*.035)
    return y+.35*band(noise(len(t)),900,5200)*env(t,.0005,.006)
def bell(f,d=1.6):
    t=T(d);return sum(a*np.sin(2*np.pi*f*r*t+p)*env(t,.002,d*q) for r,a,q,p in((1,1,.30,0),(2.0,.55,.22,1),(2.76,.36,.15,2),(4.07,.22,.10,.4),(5.4,.13,.07,1.7),(.5,.25,.33,0)))
def puff(d=.22,lo=500,hi=5000):t=T(d);return band(noise(len(t)),lo,hi)*env(t,.006,d*.28)
def ooh(f0,f1,d,vib=6):          # a small ghost voice
    t=T(d);f=f0*(f1/f0)**(t/d)*(1+.018*np.sin(2*np.pi*vib*t));ph=2*np.pi*np.cumsum(f)/SR
    y=sum(np.sin(ph*k)*a for k,a in((1,1),(2,.34),(3,.10),(4,.05)));return y*np.sin(np.pi*np.clip(t/d,0,1))**.7
def room(x,wet=.22,d=.7):         # short bright hall
    t=T(d);ir=band(noise(len(t)),350,5200)*np.exp(-t/(d*.22));ir/=np.sqrt((ir**2).sum());n=len(x)+len(ir);y=np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n);y[:len(x)]+=x/wet*1.0;return y*wet
def save(name,x,peak=.82,wet=.0,tail=.7):
    if wet:x=room(x,wet,tail)
    x=x/np.abs(x).max()*peak;x=np.tanh(x*1.15)/np.tanh(1.15)
    n=np.nonzero(np.abs(x)>.0012)[0][-1]+1;x=x[:n];k=min(400,n);x[-k:]*=np.linspace(1,0,k)
    with wave.open(f'{OUT}/{name}.wav','wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((x*32767).astype('<i2').tobytes())
note=lambda m:440*2**((m-69)/12)
# D minor pentatonic, two and a half octaves: each ghost in a group and each chain step climbs it.
S=[62,65,67,69,72,74,77,79,81,84,86,89,91,93]
for i,m in enumerate(S):
    f=note(m);t=T(.16);cork=np.sin(2*np.pi*np.cumsum(f*.55*(1+1.6*np.exp(-t/.016)))/SR)*env(t,.001,.035)
    save(f'pop_{i}',mix((cork,0,.75),(mallet(f*2,.42),.006,.62),(puff(.20,900,6500),.0,.16),(ooh(f*1.0,f*1.5,.17),.02,.13)),.74,.16,.5)
save('fire',mix((sweep(240,760,.13,.6)*env(T(.13),.004,.05),0,.55),(puff(.24,350,3800),.0,.55),(mallet(note(50),.2,.3),0,.55),(ooh(520,880,.16),.03,.16)),.62)
save('join',mix((mallet(note(57),.16,.5),0,.8),(mallet(note(64),.12,.7),.018,.35),(puff(.08,1200,7000),0,.22)),.55)
save('swap',mix((mallet(note(76),.16),0,.5),(mallet(note(81),.2),.055,.6),(puff(.12,1500,6000),0,.2)),.45)
save('miss',mix((puff(.34,180,1500),0,.7),(ooh(330,190,.30),.01,.34)),.42)
save('clash',mix((mallet(note(45),.2,.4),0,.9),(mallet(note(52),.16,.8),.012,.5),(puff(.10,300,2600),0,.4)),.62)
save('match',mix(*[(bell(note(m),1.0),.02*i,.5) for i,m in enumerate((74,77,81))]),.40,.25)
save('match_big',mix(*[(bell(note(m),1.4),.035*i,.5) for i,m in enumerate((62,69,74,77,81))],(puff(.5,2000,9000),.05,.2)),.55,.3)
save('chain',mix(*[(bell(note(m),.9),.045*i,.42) for i,m in enumerate((74,77,79,81,84,86,89))],(ooh(440,990,.42),.02,.2)),.55,.3)
save('grand',mix((mallet(note(38),.9,.4),0,.9),*[(bell(note(m),1.8),.06*i,.45) for i,m in enumerate((50,62,69,74,77,81,86))],(puff(.9,2500,10000),.12,.22)),.72,.35,1.2)
save('freed',mix((band(noise(int(.28*SR)),2500,9000)*env(T(.28),.002,.05),0,.45),(bell(1810,.6),0,.4),(bell(2740,.5),.03,.3),(mallet(note(67),.2),0,.4)),.55,.2)
save('gap',mix(*[(bell(note(m),1.0),.06*i,.5) for i,m in enumerate((81,86,93))]),.45,.3)
save('slow',mix((sweep(900,140,.75,.7)*env(T(.75),.02,.35),0,.4),*[(bell(note(m),1.2),.12*i,.35) for i,m in enumerate((81,77,74,69))]),.55,.35)
save('reverse',mix((sweep(180,900,.5,1.5)*np.linspace(0,1,int(.5*SR))**2,0,.5),(band(noise(int(.5*SR)),500,6000)*np.linspace(0,1,int(.5*SR))**3,0,.5),(mallet(note(57),.35),.5,.8)),.6,.25)
save('beam',mix(*[(bell(note(m),1.5),.03*i,.35) for i,m in enumerate((86,93,98))],(puff(.8,4000,12000),0,.22)),.42,.4)
boom=lambda f,d:np.sin(2*np.pi*np.cumsum(f*(1+2.6*np.exp(-T(d)/.03)))/SR)*env(T(d),.002,d*.28)
save('burst',mix((boom(48,1.0),0,1.0),(puff(.7,120,3200),0,.65),(bell(note(74),1.0),.05,.2)),.9,.2)
save('banish',mix((sweep(140,1500,.30,1.8)*np.linspace(0,1,int(.30*SR))**2,0,.25),(boom(42,1.4),.28,1.0),(puff(1.0,100,2600),.28,.6),*[(bell(note(m),2.0),.30+.05*i,.32) for i,m in enumerate((50,57,62,69,74))]),.94,.3,1.4)
save('ready',mix(*[(bell(note(m),1.4),.08*i,.45) for i,m in enumerate((69,74,81))],(bell(note(50),2.0),.24,.4)),.5,.35)
save('arm',mix((bell(note(62),1.0),0,.6),(sweep(200,640,.3)*env(T(.3),.05,.12),0,.3)),.45,.25)
save('breach',mix((boom(36,1.6),0,1.0),(ooh(294,98,1.1,5),.05,.42),(ooh(349,110,1.1,5.6),.05,.34),(puff(.9,80,900),0,.6)),.9,.35,1.4)
save('heart',mix((boom(46,.30),0,1.0),(boom(41,.34),.24,.75)),.62)
save('wisp',mix(*[(bell(note(m)*2,.9),.05*i,.3) for i,m in enumerate((81,84,88,93))]),.26,.45)
save('catch',mix(*[(bell(note(m),1.2),.05*i,.42) for i,m in enumerate((74,81,86,93,98))],(puff(.4,3000,11000),0,.2)),.55,.35)
save('win',mix(*[(bell(note(m),2.2),o,.42) for m,o in((62,0),(69,0),(74,0),(74,.18),(77,.36),(81,.54),(86,.78),(81,.78),(74,.78),(62,.78),(93,1.02))],(mallet(note(38),1.0,.4),.78,.6)),.75,.35,1.6)
save('lose',mix(*[(bell(note(m),2.4),o,.42) for m,o in((69,0),(65,.26),(62,.52),(57,.86),(50,.86))],(ooh(220,110,1.3,5),.86,.35)),.66,.4,1.8)
for i,m in enumerate((74,81,86)):save(f'star_{i+1}',mix((bell(note(m),1.5),0,.6),(bell(note(m+12),1.0),.05,.3),(puff(.3,4000,12000),0,.15),(boom(70,.2),0,.4)),.62,.3)
save('click',mix((mallet(note(81),.10,.8),0,.6),(mallet(note(69),.08),0,.4)),.34);save('back',mix((mallet(note(74),.10,.6),0,.6),(mallet(note(67),.12),.04,.5)),.32)
save('start',mix((bell(note(50),2.0),0,.6),(bell(note(62),1.6),.02,.4),(bell(note(69),1.4),.08,.35),(puff(.6,700,5000),0,.25)),.6,.35,1.2)
print(len(os.listdir(OUT)),'files',sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1024,'KB')
