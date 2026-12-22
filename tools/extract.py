import numpy as np, sys, os, json
from PIL import Image
from scipy import ndimage as nd
A="/mnt/user-data/attachments/390d9b2c-405b-57cb-9c97-a2c271e540ff/"
SRC={"sol":"023e39b8","maison":"ec87684e","murfen":"23238a6a","murs":"dd9ce652","porte":"c66afd54",
 "yref":"3b3f562c","ymarche":"aeb0049b","ymarche2":"a9acbe4f","voisins":"6c77363e","objets":"a41f80f0","blocs":"e54427d1"}
OUT="/home/claude/iso/raw/"
def clean(im):
    a=np.asarray(im.convert("RGB")).astype(int); R,G,B=a[...,0],a[...,1],a[...,2]
    mag=np.minimum(R,B)-G   # magenta-ness
    alpha=np.clip(255-(mag-60)*255/80,0,255)  # mag<60 opaque, >140 transparent
    alpha[(mag>40)&(R>150)&(B>150)&(G<120)]=0
    # despill fringe: pull magenta toward neighbours
    sp=(alpha>0)&(mag>20)
    a[sp,0]=np.minimum(a[sp,0],G[sp]+20); a[sp,2]=np.minimum(a[sp,2],G[sp]+20)
    rgba=np.dstack([a,alpha]).astype(np.uint8)
    return rgba
def comps(rgba,minarea=1500,dil=6):
    m=rgba[...,3]>128
    m2=nd.binary_dilation(m,iterations=dil)
    lab,n=nd.label(m2)
    boxes=[]
    for i,sl in enumerate(nd.find_objects(lab)):
        area=(lab[sl]==i+1).sum()
        if area<minarea: continue
        boxes.append((sl[0].start,sl[1].start,sl[0].stop,sl[1].stop))
    return boxes
if __name__=="__main__":
    info={}
    for k,h in SRC.items():
        im=Image.open(A+h+"-image.png"); rgba=clean(im)
        bx=comps(rgba)
        # row-major: group by row center
        bx.sort(key=lambda b:(b[0]+b[2])/2)
        rows=[];
        for b in bx:
            c=(b[0]+b[2])/2
            if rows and abs(c-rows[-1][0])<120: rows[-1][1].append(b)
            else: rows.append([c,[b]])
        bx=[b for r in rows for b in sorted(r[1],key=lambda b:b[1])]
        info[k]=bx
        for i,(y0,x0,y1,x1) in enumerate(bx):
            Image.fromarray(rgba[y0:y1,x0:x1]).save(f"{OUT}{k}_{i}.png")
        print(k,len(bx),[(b[3]-b[1],b[2]-b[0]) for b in bx])
    json.dump(info,open(OUT+"boxes.json","w"))
