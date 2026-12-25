"""Writes the asset list of game.rml from the files on disk. Everything above it is kept."""
import os
new=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','game')
s=open(new+'/game.rml').read(); head=s[:s.index('    <!-- assets -->')]
kinds={'.wav':'Audio','.mp3':'Audio','.webp':'Image','.ttf':'Font','.bin':'Blob'}
L=['    <!-- assets -->','    <ScriptAsset file="main.as" name="main" id="0:80"/>']; n=200
for d in ('data','textures','fonts','audio'):
    p=f'{new}/{d}'
    for f in sorted(os.listdir(p)) if os.path.isdir(p) else []:
        b,e=os.path.splitext(f)
        if e in kinds: L.append(f'    <{kinds[e]}Asset file="{d}/{f}" name="{b}" id="0:{n}"/>'); n+=1
open(new+'/game.rml','w').write(head+'\n'.join(L)+'\n</Rive>\n'); print(len(L)-2,'assets')
