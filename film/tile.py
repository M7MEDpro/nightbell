import sys
from PIL import Image
out,*fs=sys.argv[1:]; ims=[Image.open(f).convert('RGB') for f in fs]; h=max(i.height for i in ims)
o=Image.new('RGB',(sum(i.width+12 for i in ims),h),'#777'); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width+12
o.save(out)
