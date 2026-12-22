# Construit la carte isométrique "Jour 2" au format Tiled (TMX + TSX + export JavaScript)
#   Chaque calque = un étage : on décale les étages de -64 px (offsety), comme dans Tiled.
import json, os, random
from PIL import Image
random.seed(7)
ROOT=os.path.join(os.path.dirname(__file__),".."); A=ROOT+"/assets/"
W=H=16; TW,TH,BH=96,48,64

# ---------- tilesets ----------
def collection(name, folder, names, props, firstgid, offx=0):
    tiles=[]
    for i,n in enumerate(names):
        im=Image.open(f"{A}{folder}/{n}.png")
        p=[dict(name=k,type="string",value=v) for k,v in props(n).items()]
        tiles.append(dict(id=i,image=f"../assets/{folder}/{n}.png",imagewidth=im.width,imageheight=im.height,properties=p))
    ts=dict(firstgid=firstgid,name=name,columns=0,tilecount=len(names),tilewidth=max(t["imagewidth"] for t in tiles),
            tileheight=max(t["imageheight"] for t in tiles),margin=0,spacing=0,tiles=tiles,
            grid=dict(orientation="isometric",width=TW,height=TH))
    if offx: ts["tileoffset"]=dict(x=offx,y=0)
    return ts
TUILES=["sol_0","sol_1","sol_2","sol_3","mur","mur_fissure","mur_fissure_f","mur_brique","mur_brique_f","fenetre_d","fenetre_g",
        "socle","porte_bleue_d","porte_bleue_g","porte_verte_d","porte_verte_g","porte_rouge_d","porte_rouge_g",
        "fontaine_d","fontaine_g","atelier_d","atelier_g","maison_d","maison_g","terrasse","escalier_n"]
def tprops(n):
    if n.startswith("sol"): return {"type":"sol"}
    if n.startswith("porte"): return {"type":"porte","hauteur":"2","couleur":n.split("_")[1],"face":n[-1]}
    if n.startswith("escalier"): return {"type":"escalier","monte":"nord" if n.endswith("n") else "ouest"}
    if n=="terrasse": return {"type":"deco_toit"}
    return {"type":"bloc"}
OBJ=["geranium","citronnier","basilic","bougainvillier","lanterne","linge","figuier","etal","chat","lettre","colis","pot_casse"]
PERSOS=["yacine","zohra","said","nadia","rachid","lounes","sofiane"]
ts1=collection("casbah_iso","tuiles",TUILES,tprops,1)
ts2=collection("escalier_ouest","tuiles",["escalier_o"],lambda n:{"type":"escalier","monte":"ouest"},1+len(TUILES),offx=-TW//2)
ts3=collection("objets","objets",OBJ,lambda n:{},ts2["firstgid"]+1)
ts4=collection("personnages","persos",PERSOS,lambda n:{"type":"perso"},ts3["firstgid"]+len(OBJ))
G={n:1+i for i,n in enumerate(TUILES)}; G["escalier_o"]=ts2["firstgid"]
for i,n in enumerate(OBJ): G[n]=ts3["firstgid"]+i
for i,n in enumerate(PERSOS): G[n]=ts4["firstgid"]+i

# ---------- calques (un par étage) ----------
NOMS=["Socle","Sol0","Blocs0","Sol1","Blocs1","Blocs2"]
OFF={"Socle":BH,"Sol0":0,"Blocs0":0,"Sol1":-BH,"Blocs1":-BH,"Blocs2":-2*BH}
L={n:[[0]*W for _ in range(H)] for n in NOMS}
def put(layer,c,r,name): L[layer][r][c]=G[name]
def sol(layer,c,r): put(layer,c,r,random.choice(["sol_0","sol_0","sol_1","sol_2","sol_3"]))
def mur(face):   # mur blanc au hasard, détail du côté visible
    return random.choice(["mur","mur","mur","mur_fissure"+("_f" if face=="g" else ""),"mur_brique"+("_f" if face=="g" else "")])
def maison(c,r,base,face,special=None):
    """maison de 2 étages posée à l'étage 'base'. special = nom de tuile pour le bas (porte, fontaine...)"""
    b0,b1=("Blocs0","Blocs1") if base==0 else ("Blocs1","Blocs2")
    if special and special.startswith("porte"): put(b0,c,r,special); L[b1][r][c]=0; return
    put(b0,c,r,special or mur(face))
    put(b1,c,r,random.choice(["fenetre_"+face,mur(face),mur(face)]) if not special else mur(face))

# --- sol de la ville basse et socle du diorama
for r in range(H):
    for c in range(W):
        sol("Sol0",c,r)
        if r==H-1 or c==W-1: put("Socle",c,r,"socle")
# --- ville haute : rangées 0 à 4, posée sur un étage de pierre
for r in range(0,5):
    for c in range(W):
        put("Blocs0",c,r,"mur_brique" if (c+r)%4==0 else "mur"); 
        if r>=1 and c>=1: sol("Sol1",c,r)
# maisons du haut (rangée 0, porte vers le bas-gauche => face g)
for c in range(W): maison(c,0,1,"g")
for r in range(1,5): maison(0,r,1,"d")
maison(8,0,1,"g","porte_bleue_g")     # Ammi Rachid, entre les deux lanternes
maison(4,0,1,"g","porte_rouge_g")     # leurre
maison(12,0,1,"g","porte_rouge_g")    # Nadia, sous le linge
maison(14,0,1,"g","porte_bleue_g")    # leurre
maison(0,2,1,"d","porte_verte_d")     # leurre
put("Blocs2",15,0,"terrasse") if False else None
# escaliers (montent vers le nord, 1 case de large, 2 de long)
for c in (3,12):
    put("Blocs0",c,6,"escalier_n");
# --- maisons de la ville basse, colonne de gauche (portes vers le bas-droite => face d)
for r in range(5,H): maison(0,r,0,"d")
maison(0,6,0,"d","porte_bleue_d")     # leurre (pas de fontaine)
maison(0,10,0,"d","fontaine_d")
maison(0,11,0,"d","porte_bleue_d")    # Khalti Zohra, à côté de la fontaine
maison(0,13,0,"d","porte_rouge_d")    # leurre
put("Blocs1",0,14,"maison_d")
# --- îlot du milieu
for r in range(8,11):
    for c in range(6,9):
        maison(c,r,0,"g" if r==10 else "d")
maison(7,10,0,"g","atelier_g")        # l'atelier de radios d'Ammi Lounès
maison(6,10,0,"g","porte_verte_g")    # Ammi Saïd, à côté de l'atelier
maison(8,8,0,"d","porte_verte_d")     # leurre
maison(8,10,0,"d","fenetre_d")
put("Blocs2",0,15,"terrasse")
# --- îlot de droite
for r in range(8,10):
    for c in range(11,14):
        maison(c,r,0,"g" if r==9 else "d")
maison(11,9,0,"g","porte_bleue_g")    # leurre
maison(13,9,0,"g","porte_rouge_g")    # leurre
put("Blocs1",12,9,"maison_g")
# --- petite maison en bas à droite (avec le linge des voisins)
for r in range(12,14):
    for c in range(13,15):
        maison(c,r,0,"g" if r==13 else "d")
maison(13,13,0,"g","porte_verte_g")   # leurre
maison(14,12,0,"d","fenetre_d")

# ---------- objets ----------
objects=[]
def obj(name,c,r,typ="deco",**props):
    o=dict(id=len(objects)+1,name=name,type=typ,gid=G[name if name in G else props.get("img")],x=c*TH,y=r*TH,
           width=0,height=0,rotation=0,visible=True,properties=[])
    props.pop("img",None)
    o["width"]=next(t["imagewidth"] for ts in (ts1,ts2,ts3,ts4) for t in ts["tiles"] if ts["firstgid"]+t["id"]==o["gid"])
    o["height"]=next(t["imageheight"] for ts in (ts1,ts2,ts3,ts4) for t in ts["tiles"] if ts["firstgid"]+t["id"]==o["gid"])
    for k,v in props.items(): o["properties"].append(dict(name=k,type="int" if isinstance(v,int) else "float" if isinstance(v,float) else "string",value=v))
    objects.append(o)
obj("yacine",6.5,13.5,"depart")
# voisins (dialogue = clé dans histoire.js)
obj("sofiane",4.5,13.0,"pnj",perso="sofiane")
obj("lounes",7.5,11.7,"pnj",perso="lounes")
obj("zohra",1.6,11.5,"pnj",perso="zohra",apres=1)     # sort sur le pas de sa porte après la livraison
obj("said",6.5,11.6,"pnj",perso="said",apres=2)
obj("nadia",11.4,1.5,"pnj",perso="nadia",apres=3)
# portes (la porte elle-même est une tuile, l'objet donne qui habite là)
def porte(c,r,face,lettre,nom,z):
    x,y=(c+1.05,r+0.5) if face=="d" else (c+0.5,r+1.05)
    o=dict(id=len(objects)+1,name=nom,type="porte",x=x*TH,y=y*TH,width=0,height=0,rotation=0,visible=True,point=True,
           properties=[dict(name="lettre",type="int",value=lettre),dict(name="z",type="int",value=z)])
    objects.append(o)
porte(8,0,"g",4,"Ammi Rachid",1); porte(4,0,"g",0,"",1); porte(12,0,"g",3,"Nadia",1); porte(14,0,"g",0,"",1)
porte(0,2,"d",0,"",1); porte(0,6,"d",0,"",0); porte(0,11,"d",1,"Khalti Zohra",0); porte(0,13,"d",0,"",0)
porte(6,10,"g",2,"Ammi Saïd",0); porte(8,8,"d",0,"",0); porte(11,9,"g",0,"",0); porte(13,9,"g",0,"",0); porte(13,13,"g",0,"",0)
# décor
obj("etal",10.5,12.5,solide=1); obj("figuier",14.4,6.0,solide=1); obj("figuier",2.5,3.5,solide=1,z=1)
obj("citronnier",1.4,9.6,solide=1); obj("citronnier",12.4,14.4,solide=1); obj("linge",10.6,15.3); obj("figuier",10.4,6.4,solide=1); obj("geranium",15.4,10.6)
obj("basilic",1.3,12.5); obj("geranium",9.3,10.4); obj("basilic",5.6,11.3)
obj("bougainvillier",6.4,1.3,z=1); obj("bougainvillier",1.4,3.6,z=1); obj("geranium",13.6,1.3,z=1); obj("basilic",10.6,1.3,z=1)
obj("linge",12.6,2.0,z=1); obj("chat",5.2,2.6,"chat",z=1)
obj("lanterne",7.3,1.02,z=2); obj("lanterne",9.6,1.02,z=2)
# pots de fleurs qui tombent des toits (z = 2 étages)
for (c,r,dc,dr) in [(0.5,8.5,1,0),(8.5,9.5,1,0),(11.5,9.5,0,1),(5.5,0.5,0,1),(0.5,15.5,1,0),(13.5,8.6,1,0)]:
    obj("geranium",c,r,"pot",z=2 if r>4.9 else 3,dc=dc,dr=dr)

# ---------- écriture ----------
def tl(i,n): return dict(id=i,name=n,type="tilelayer",width=W,height=H,x=0,y=0,offsetx=0,offsety=OFF[n],
                         opacity=1,visible=True,data=[v for row in L[n] for v in row])
layers=[tl(i+1,n) for i,n in enumerate(NOMS)]
layers.append(dict(id=len(NOMS)+1,name="Objets",type="objectgroup",draworder="topdown",opacity=1,visible=True,x=0,y=0,objects=objects))
m=dict(compressionlevel=-1,height=H,width=W,infinite=False,orientation="isometric",renderorder="right-down",
       tiledversion="1.10.2",version="1.10",type="map",tilewidth=TW,tileheight=TH,nextlayerid=len(layers)+1,
       nextobjectid=len(objects)+1,tilesets=[ts1,ts2,ts3,ts4],layers=layers)
os.makedirs(ROOT+"/maps",exist_ok=True)
open(ROOT+"/maps/jour2_iso.js","w").write("(function(name,data){\n if(typeof onTileMapLoaded === 'undefined') {\n  if(typeof TileMaps === 'undefined') TileMaps = {};\n  TileMaps[name] = data;\n } else {\n  onTileMapLoaded(name,data);\n }})(\"jour2_iso\",\n"+json.dumps(m,ensure_ascii=False)+");\n")

def esc(s): return str(s).replace("&","&amp;").replace('"',"&quot;").replace("<","&lt;")
def tsx(ts,fn):
    x=[f'<?xml version="1.0" encoding="UTF-8"?>',f'<tileset version="1.10" tiledversion="1.10.2" name="{ts["name"]}" tilewidth="{ts["tilewidth"]}" tileheight="{ts["tileheight"]}" tilecount="{ts["tilecount"]}" columns="0">']
    if "tileoffset" in ts: x.append(f' <tileoffset x="{ts["tileoffset"]["x"]}" y="0"/>')
    x.append(f' <grid orientation="isometric" width="{TW}" height="{TH}"/>')
    for t in ts["tiles"]:
        x.append(f' <tile id="{t["id"]}">')
        if t["properties"]:
            x.append('  <properties>'); x+= [f'   <property name="{p["name"]}" value="{esc(p["value"])}"/>' for p in t["properties"]]; x.append('  </properties>')
        x.append(f'  <image width="{t["imagewidth"]}" height="{t["imageheight"]}" source="{t["image"]}"/>\n </tile>')
    x.append('</tileset>'); open(ROOT+"/maps/"+fn,"w").write("\n".join(x)+"\n")
fns=["casbah_iso.tsx","escalier_ouest.tsx","objets.tsx","personnages.tsx"]
for ts,fn in zip([ts1,ts2,ts3,ts4],fns): tsx(ts,fn)
x=['<?xml version="1.0" encoding="UTF-8"?>',f'<map version="1.10" tiledversion="1.10.2" orientation="isometric" renderorder="right-down" width="{W}" height="{H}" tilewidth="{TW}" tileheight="{TH}" infinite="0" nextlayerid="{len(layers)+1}" nextobjectid="{len(objects)+1}">']
for ts,fn in zip([ts1,ts2,ts3,ts4],fns): x.append(f' <tileset firstgid="{ts["firstgid"]}" source="{fn}"/>')
for l in layers[:-1]:
    x.append(f' <layer id="{l["id"]}" name="{l["name"]}" width="{W}" height="{H}" offsety="{l["offsety"]}">\n  <data encoding="csv">')
    x.append(",\n".join(",".join(str(v) for v in L[l["name"]][r]) for r in range(H))+"\n</data>\n </layer>")
x.append(f' <objectgroup id="{layers[-1]["id"]}" name="Objets">')
for o in objects:
    g=f' gid="{o["gid"]}"' if "gid" in o else ""
    sz=f' width="{o["width"]}" height="{o["height"]}"' if "gid" in o else ""
    x.append(f'  <object id="{o["id"]}" name="{esc(o["name"])}" type="{o["type"]}"{g} x="{o["x"]:.1f}" y="{o["y"]:.1f}"{sz}>')
    if o["properties"]:
        x.append('   <properties>'); x+=[f'    <property name="{p["name"]}" type="{p["type"]}" value="{p["value"]}"/>' for p in o["properties"]]; x.append('   </properties>')
    if o.get("point"): x.append('   <point/>')
    x.append('  </object>')
x.append(' </objectgroup>\n</map>'); open(ROOT+"/maps/jour2_iso.tmx","w").write("\n".join(x)+"\n")
print("carte ok", len(objects),"objets")
