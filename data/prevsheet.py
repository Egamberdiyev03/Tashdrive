import sys
from PIL import Image
o=sys.argv[1];ids=sys.argv[2:]
W=Image.new('RGB',(1530,268*2*len(ids)))
for r,i in enumerate(ids):
    for k in range(6):
        im=Image.open(f'/tmp/{o}_{i}_{k}.png').convert('RGB');w,h=im.size;im=im.crop((int(w*.1),int(h*.05),int(w*.8),int(h*.95)) if k in(0,3,4) else (int(w*.2),int(h*.05),int(w*.9),int(h*.95)) if k!=2 else (int(w*.1),int(h*.05),int(w*1),int(h*.95)))
        W.paste(im.resize((510,268)),(510*(k%3),268*(2*r+k//3)))
W.save(f'/tmp/{o}.png')
