#!/usr/bin/env bash
# Put the pages of a PDF side by side in review images (4 pages per image), so a document can be checked at a glance.
# usage: pdf-sheet.sh <file.pdf> <out prefix>     -> <prefix>-1.jpg, <prefix>-2.jpg, ... and <prefix>-pNN.jpg per page
set -euo pipefail
PDF="$1"; OUT="$2"; T="$(mktemp -d)"
pdftoppm -r 72 -jpeg "$PDF" "$T/p"
python3 - "$T" "$OUT" <<'PY'
import sys,glob
from PIL import Image
t,out=sys.argv[1:];fs=sorted(glob.glob(t+'/p-*.jpg'));ims=[Image.open(f) for f in fs];w,h=ims[0].size
for i,m in enumerate(ims): m.save('%s-p%02d.jpg'%(out,i+1),quality=85)
for n in range(0,len(ims),4):
    c=Image.new('RGB',(w*4,h),'white')
    for i,m in enumerate(ims[n:n+4]): c.paste(m,(i*w,0))
    c.save('%s-%d.jpg'%(out,n//4+1),quality=85)
print(len(ims),'pages')
PY
rm -rf "$T"
