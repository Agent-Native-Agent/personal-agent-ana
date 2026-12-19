# Apply zoom and subtitles to the recorded frames: python3 compose.py <work dir> -> <work dir>/mid.mp4
# Contact sheet instead of a video: python3 compose.py <work dir> sheet <out.jpg> [t1 t2 ...]
# FONT=<ttf/ttc path> FONT_INDEX=<n> to choose the subtitle font.
import json,sys,subprocess,bisect,os
from PIL import Image,ImageDraw,ImageFont
D=sys.argv[1].rstrip('/')+'/';G=json.load(open(D+'log.json'));W,H,FPS,PAD=1280,720,10,120
dur=G['dur'];fr=G['frames'];ft=[t for _,t in fr]
font=ImageFont.truetype(os.environ.get('FONT','/System/Library/Fonts/AppleSDGothicNeo.ttc'),30,index=int(os.environ.get('FONT_INDEX','6')))
zs=[[0,640,360,1]]+G['zooms'];TR=0.7
def ease(k): return k*k*(3-2*k)
def zstate(t):
    cur=zs[0][1:]
    for i in range(1,len(zs)):
        te,x,y,z=zs[i]
        if t<te: break
        k=min(1,(t-te)/TR)
        if k<1:
            e=ease(k);cur=[cur[0]+(x-cur[0])*e,cur[1]+(y-cur[1])*e,cur[2]+(z-cur[2])*e];
            # a later zoom event is ignored until the running transition ends
            if i+1<len(zs) and t>=zs[i+1][0]: continue
            return cur
        cur=[x,y,z]
    return cur
def wrap(d,text,maxw):
    words=text.split(' ');lines=[];cur=''
    for w in words:
        n=(cur+' '+w).strip()
        if d.textlength(n,font=font)<=maxw: cur=n
        else: lines.append(cur);cur=w
    lines.append(cur)
    if len(lines)==2 and d.textlength(lines[1],font=font)<maxw*0.25:  # balance the lines when the last one is very short
        half=len(words)//2+1;lines=[' '.join(words[:half]),' '.join(words[half:])]
    return lines
cache={}
def frame(t):
    i=max(0,bisect.bisect_right(ft,t)-1);f=fr[i][0]
    if cache.get('f') not in (f,f+'p'): cache['f']=f;cache['im']=Image.open(f).convert('RGB')
    if cache.get('f')!=f+'p':  # pad the bottom so the subtitle does not cover the lowest part of the screen while zoomed
        cache['f']=f+'p';src=cache['im'];s0=src.width/W;p=Image.new('RGB',(src.width,src.height+int(PAD*s0)),tuple(src.getpixel((src.width//2,src.height-3))));p.paste(src,(0,0));cache['im']=p
    im=cache['im'];s=im.width/W;cx,cy,z=zstate(t);w,h=W/z,H/z;x0=min(max(cx-w/2,0),W-w);y0=min(max(cy-h/2,0),H-h+(PAD if z>1.05 else PAD*(z-1)/0.05))
    out=im.resize((W,H),Image.LANCZOS,box=(x0*s,y0*s,(x0+w)*s,(y0+h)*s))
    sub=next((x for a,b,x in G['subs'] if a<=t<b+0.15),None)
    if sub:
        d=ImageDraw.Draw(out,'RGBA');ls=wrap(d,sub,1040);lh=42;bw=max(d.textlength(x,font=font) for x in ls)+56;bh=lh*len(ls)+24;bx=(W-bw)/2;by=H-30-bh
        d.rounded_rectangle((bx,by,bx+bw,by+bh),14,fill=(16,24,40,225))
        for n,x in enumerate(ls): d.text((W/2,by+12+lh*n+lh/2),x,font=font,fill=(255,255,255,255),anchor='mm')
    return out
if len(sys.argv)>2:
    ts=[float(x) for x in sys.argv[4:]] or [dur*(i+.5)/16 for i in range(16)];c=Image.new('RGB',(640*4,360*((len(ts)+3)//4)))
    for n,t in enumerate(ts): c.paste(frame(t).resize((640,360)),((n%4)*640,(n//4)*360))
    c.save(sys.argv[3],quality=85);sys.exit()
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','%dx%d'%(W,H),'-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','12','-pix_fmt','yuv420p',D+'mid.mp4'],stdin=subprocess.PIPE)
n=int(dur*FPS)
for i in range(n): p.stdin.write(frame(i/FPS).tobytes())
p.stdin.close();p.wait();print('frames',n,'sec',round(dur,1))
