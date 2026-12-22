# Fabrique UNE seule page HTML qui contient tout (scripts, carte, images) :
# elle marche même si on l'ouvre depuis le .zip ou sur un autre PC.
import base64, glob, json, os, re
ROOT=os.path.join(os.path.dirname(__file__),"..")
os.chdir(ROOT)
imgs={}
for f in glob.glob("assets/**/*.png",recursive=True):
    imgs[f.replace(os.sep,"/")]="data:image/png;base64,"+base64.b64encode(open(f,"rb").read()).decode()
html=open("index.html",encoding="utf-8").read()
def inline(m):
    src=m.group(1); code=open(src,encoding="utf-8").read()
    return "<script>\n"+code+"\n</script>"
html=re.sub(r'<script src="([^"]+)"></script>',inline,html)
html=html.replace("<script>","<script>\nconst IMAGES_EMBARQUEES = "+json.dumps(imgs)+";\n</script>\n<script>",1)
open("Facteur_Casbah_JEU.html","w",encoding="utf-8").write(html)
print("ok", round(len(html)/1e6,2),"Mo")
