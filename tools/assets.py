# Prépare toutes les images du jeu à partir des images générées par IA
import numpy as np, os, json, colorsys
from PIL import Image, ImageOps, ImageDraw, ImageEnhance
R="/home/claude/iso/raw/"; O="/home/claude/iso/assets/"
os.makedirs(O+"tuiles",exist_ok=True); os.makedirs(O+"objets",exist_ok=True)
TW,TH,BH=96,48,64
def L(n):
    im=Image.open(R+n+".png").convert("RGBA"); return im.crop(im.split()[3].getbbox())
def piecewise(im,split,top_h,rest_h,w=TW):
    """redimensionne le haut (jusqu'au sommet gauche du losange) et le reste séparément"""
    a=im.crop((0,0,im.width,split)).resize((w,top_h),Image.LANCZOS)
    b=im.crop((0,split,im.width,im.height)).resize((w,rest_h),Image.LANCZOS)
    out=Image.new("RGBA",(w,top_h+rest_h)); out.paste(a,(0,0)); out.paste(b,(0,top_h)); return out
def leftv(im):
    px=im.load(); return next(y for y in range(im.height) if px[2,y][3]>128)
def hexmask(im):
    """coupe proprement le contour du cube (évite les liserés)"""
    w,h=im.size; m=Image.new("L",(w,h),0); d=ImageDraw.Draw(m)
    d.polygon([(w/2,0),(w,TH/2),(w,h-TH/2),(w/2,h),(0,h-TH/2),(0,TH/2)],fill=255)
    a=np.minimum(np.asarray(im.split()[3]),np.asarray(m)); im.putalpha(Image.fromarray(a)); return im
def cube(n,levels=1):
    im=L(n); s=leftv(im); return hexmask(piecewise(im,s,TH//2,TH//2+BH*levels))
def save(im,name,d="tuiles"): im.save(f"{O}{d}/{name}.png"); return im
def flip(im): return ImageOps.mirror(im)
def recolor(im,hue):
    a=np.asarray(im).astype(float)/255; rgb=a[...,:3]
    mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1e-6)
    blue=(rgb[...,2]>rgb[...,0]+0.08)&(rgb[...,2]>=rgb[...,1])&(sat>0.3)
    out=rgb.copy()
    for (y,x) in zip(*np.nonzero(blue)):
        h,l,s=colorsys.rgb_to_hls(*rgb[y,x]); out[y,x]=colorsys.hls_to_rgb((h-0.62+hue)%1,l,s)
    a[...,:3]=out; return Image.fromarray((a*255).astype(np.uint8))

# ---- sol
for i in range(4):
    im=L(f"sol_{i}"); s=leftv(im); top=im.crop((0,0,im.width,2*s)).resize((TW,TH),Image.LANCZOS)
    m=Image.new("L",(TW,TH)); ImageDraw.Draw(m).polygon([(48,0),(96,24),(48,48),(0,24)],fill=255)
    top.putalpha(Image.fromarray(np.minimum(np.asarray(top.split()[3]),np.asarray(m)))); save(top,f"sol_{i}")
# ---- murs
murs=[cube(f"murs_{i}") for i in range(3)]
save(murs[0],"mur"); save(murs[1],"mur_fissure"); save(flip(murs[1]),"mur_fissure_f")
save(murs[2],"mur_brique"); save(flip(murs[2]),"mur_brique_f")
fen=cube("murfen_0"); save(fen,"fenetre_d"); save(flip(fen),"fenetre_g")
# socle (bord du diorama) : pierre plus sombre
soc=ImageEnhance.Brightness(ImageEnhance.Color(murs[2]).enhance(0.7)).enhance(0.62); save(soc,"socle")
# ---- portes (2 niveaux)
p=L("porte_0"); p=hexmask(piecewise(p,leftv(p),TH//2,TH//2+2*BH))
cols={"bleue":p,"verte":recolor(p,0.36),"rouge":recolor(p,0.015)}
for c,im in cols.items(): save(im,f"porte_{c}_d"); save(flip(im),f"porte_{c}_g")
# ---- panneaux (fontaine, atelier) collés sur la face gauche d'un cube
def panneau(n,name):
    pn=L(n).resize((50,66),Image.LANCZOS)
    k=0.38; w,h=pn.size; H=int(h+k*w)+2
    sh=pn.transform((w,H),Image.AFFINE,(1,0,0,-k,1,0),Image.BICUBIC)
    c=murs[0].copy(); c.alpha_composite(sh,(0,TH//2-3))
    save(c,name+"_g"); save(flip(c),name+"_d")
panneau("blocs_2","fontaine"); panneau("blocs_3","atelier")
# ---- maison décorée (la vigne dépasse à droite)
m=L("maison_0"); s=189
m=piecewise(m.crop((0,4,m.width,m.height)),s-4,TH//2,TH//2+BH,w=round(m.width*96/720))
save(m,"maison_d"); save(flip(m),"maison_g")
# ---- terrasse
t=L("blocs_1"); t=piecewise(t,leftv(t),TH//2,55); save(t,"terrasse")
# ---- escaliers : 1 case de large, 2 de long, montent d'un niveau
e=L("blocs_0").resize((144,136),Image.LANCZOS); save(e,"escalier_n"); save(flip(e),"escalier_o")

# ---- objets du décor
ob={"geranium":("objets_0",.2),"citronnier":("objets_1",.24),"basilic":("objets_2",.2),"bougainvillier":("objets_3",.24),
    "lanterne":("objets_4",.2),"linge":("objets_5",.4),"figuier":("objets_6",.38),"etal":("objets_7",.36),
    "chat":("objets_8",.19),"lettre":("objets_9",.16),"colis":("objets_10",.17),"pot_casse":("objets_11",.2)}
for k,(n,s) in ob.items():
    im=L(n); save(im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS),k,"objets")

# ---- personnages : planches de frames, pieds en bas au centre du torse
def torso_cx(im):
    a=np.asarray(im.split()[3])>128; h=a.shape[0]; ys,xs=np.nonzero(a[int(h*.2):int(h*.55)]); return xs.mean()
def planche(frames,scale_h,name,fw=84,fh=104):
    S=Image.new("RGBA",(fw*len(frames),fh))
    for i,(im,hh) in enumerate(frames):
        s=hh/im.height; im2=im.resize((round(im.width*s),hh),Image.LANCZOS)
        cx=torso_cx(im2); S.alpha_composite(im2,(int(i*fw+fw/2-cx),fh-2-hh))
    S.save(O+name+".png"); return S
YH=92
yac=[L(f"ymarche_{i}") for i in range(6)]
planche([(yac[0],YH),(yac[1],YH),(yac[2],YH),(yac[3],YH-2),(yac[4],YH-2),(yac[5],YH-2)],YH,"yacine")
noms=["zohra","said","nadia","rachid","lounes","sofiane"]
vs=[L(f"voisins_{i}") for i in range(6)]
k=88/462; planche([(v,round(v.height*k)) for v in vs],0,"voisins")
# portraits (tête + épaules)
P=Image.new("RGBA",(128*7,128))
for i,v in enumerate(vs+[L("yref_0")]):
    w=v.width; side=int(v.height*0.36); cx=int(torso_cx(v)); x0=max(0,cx-side//2)
    head=v.crop((x0,0,x0+side,side)).resize((128,128),Image.LANCZOS); P.alpha_composite(head,(i*128,0))
P.save(O+"portraits.png")
json.dump(dict(TW=TW,TH=TH,BH=BH,persos=noms),open(O+"meta.json","w"))
print("ok")

# ---- vérifie le côté : "_g" = détail sur la face gauche (moitié gauche de l'image)
def colorful_left(path):
    a=np.asarray(Image.open(path).convert("RGBA")).astype(int); rgb=a[...,:3]
    sat=(rgb.max(-1)-rgb.min(-1))*(a[...,3]>128); w=a.shape[1]
    return sat[:, :w//2].sum() > sat[:, w//2:].sum()
for base in ["atelier","fontaine","fenetre","porte_bleue","porte_verte","porte_rouge","maison"]:
    g=f"{O}tuiles/{base}_g.png"; d=f"{O}tuiles/{base}_d.png"
    if not colorful_left(g):
        os.rename(g,g+".tmp"); os.rename(d,g); os.rename(g+".tmp",d); print("échange",base)
