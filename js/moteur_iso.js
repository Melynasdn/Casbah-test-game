// =====================================================================
//  MOTEUR ISOMETRIQUE
//  - lit la carte exportée par Tiled (TileMaps.jour2_iso)
//  - projection iso : écran x = (c - r) * TW/2 , écran y = (c + r) * TH/2 - z * BH
//  - hauteur du sol de chaque case, escaliers, collisions
//  - dessin dans le bon ordre (algorithme du peintre)
// =====================================================================
const TW = 96, TH = 48, BH = 64;          // largeur/hauteur du losange, hauteur d'un étage
const canvas = document.getElementById("jeu");
const ctx = canvas.getContext("2d");
const LARG = canvas.width, HAUT = canvas.height;

let carte, NC, NR, ORIGINE_X, ORIGINE_Y;
const tuiles = {};      // gid -> { img, nom, props, offx }
const couches = {};     // nom du calque -> tableau [r][c] de gid
let hauteur, bloque, escaliers;           // infos de collision par case
const camera = { x: 0, y: 0 };
const images = {};

function chargerImage(src) {
  // version "tout-en-un" : les images sont déjà dans la page (data:)
  if (typeof IMAGES_EMBARQUEES !== "undefined" && IMAGES_EMBARQUEES[src]) src = IMAGES_EMBARQUEES[src];
  return new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => { console.warn("image manquante", src); ok(im); }; im.src = src; });
}

// ---------------------------------------------------------------------
// 1) Chargement de la carte Tiled
// ---------------------------------------------------------------------
async function chargerCarte(nom) {
  carte = TileMaps[nom];
  NC = carte.width; NR = carte.height;
  ORIGINE_X = NR * TW / 2; ORIGINE_Y = 3 * BH + 40;
  const promesses = [];
  for (const ts of carte.tilesets) {
    for (const t of ts.tiles) {
      const gid = ts.firstgid + t.id;
      const props = {};
      (t.properties || []).forEach(p => props[p.name] = p.value);
      const nomImg = t.image.split("/").pop().replace(".png", "");
      tuiles[gid] = { nom: nomImg, props, offx: ts.tileoffset ? ts.tileoffset.x : 0 };
      promesses.push(chargerImage(t.image.replace("../", "")).then(im => tuiles[gid].img = im));
    }
  }
  await Promise.all(promesses);
  for (const l of carte.layers) {
    if (l.type !== "tilelayer") continue;
    const g = [];
    for (let r = 0; r < NR; r++) g.push(l.data.slice(r * NC, (r + 1) * NC));
    couches[l.name] = { data: g, off: l.offsety || 0 };
  }
  calculerHauteurs();
}
const tuile = (couche, c, r) => (couches[couche] && couches[couche].data[r] ? couches[couche].data[r][c] : 0) || 0;

// ---------------------------------------------------------------------
// 2) Hauteur de chaque case (0 = rue, 1 = ville haute, 2-3 = maisons)
// ---------------------------------------------------------------------
function calculerHauteurs() {
  hauteur = []; bloque = []; escaliers = [];
  for (let r = 0; r < NR; r++) {
    hauteur.push([]); bloque.push([]);
    for (let c = 0; c < NC; c++) {
      let h = 0;
      const b0 = tuiles[tuile("Blocs0", c, r)], b1 = tuiles[tuile("Blocs1", c, r)], b2 = tuiles[tuile("Blocs2", c, r)];
      if (b0 && b0.props.type !== "escalier") h = b0.props.type === "porte" ? 2 : 1;
      if (b1) h = Math.max(h, b1.props.type === "porte" ? 3 : 2);
      if (b2) h = 3;
      hauteur[r].push(h);
      const solPresent = h === 0 ? tuile("Sol0", c, r) : tuile("Sol1", c, r);
      bloque[r].push(h > 1 || !solPresent);
    }
  }
  // les escaliers : la tuile est posée sur la case de devant (comme dans Tiled)
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    const t = tuiles[tuile("Blocs0", c, r)];
    if (!t || t.props.type !== "escalier") continue;
    const e = { monte: t.props.monte, c, r, gid: tuile("Blocs0", c, r) };
    e.cases = e.monte === "nord" ? [[c, r - 1], [c, r]] : [[c - 1, r], [c, r]];
    e.dessin = e.cases[0];                 // on le dessine avec la case du fond
    for (const [cc, rr] of e.cases) { bloque[rr][cc] = false; hauteur[rr][cc] = 0; }
    escaliers.push(e);
  }
}
function escalierEn(c, r) {
  return escaliers.find(e => e.cases.some(([a, b]) => a === c && b === r));
}

// Hauteur du sol au point (x, y) (en cases). null = hors de la carte
function solEn(x, y) {
  const c = Math.floor(x), r = Math.floor(y);
  if (c < 0 || r < 0 || c >= NC || r >= NR) return null;
  const e = escalierEn(c, r);
  if (e) {
    const t = e.monte === "nord" ? (e.r + 1 - y) / 2 : (e.c + 1 - x) / 2;
    return Math.max(0, Math.min(1, t));
  }
  return hauteur[r][c];
}
function praticable(x, y) {
  const c = Math.floor(x), r = Math.floor(y);
  if (c < 0 || r < 0 || c >= NC || r >= NR) return false;
  return !bloque[r][c] && !casesSolides.has(c + "," + r);
}
const casesSolides = new Set();   // arbres, étal... (remplis par le jeu)

// Peut-on se tenir en (x, y) quand on est à la hauteur z ? (on teste les 4 coins du pied)
function peutAller(x, y, z, rayon = 0.2) {
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = x + dx * rayon, py = y + dy * rayon;
    if (!praticable(px, py)) return false;
    const h = solEn(px, py);
    if (h === null || Math.abs(h - z) > 0.34) return false;
  }
  return true;
}

// ---------------------------------------------------------------------
// 3) Projection
// ---------------------------------------------------------------------
function iso(x, y, z = 0) {
  return { x: (x - y) * TW / 2 + ORIGINE_X - camera.x, y: (x + y) * TH / 2 - z * BH + ORIGINE_Y - camera.y };
}

// dessine une tuile Tiled : coin bas-gauche de l'image sur (sommet gauche, sommet bas) de la case
function dessinerTuile(gid, c, r, off, alpha = 1) {
  const t = tuiles[gid]; if (!t || !t.img) return;
  const p = iso(c, r);
  const x = p.x - TW / 2 + t.offx, y = p.y + TH + off - t.img.height;
  if (alpha < 1) { ctx.globalAlpha = alpha; ctx.drawImage(t.img, Math.round(x), Math.round(y)); ctx.globalAlpha = 1; }
  else ctx.drawImage(t.img, Math.round(x), Math.round(y));
}

// ---------------------------------------------------------------------
// 4) Algorithme du peintre : on dessine du fond (c+r petit) vers l'avant
// ---------------------------------------------------------------------
function dessinerMonde(entites, joueur) {
  // le sol de la rue et le socle sont toujours derrière tout le reste
  for (let s = 0; s < NC + NR - 1; s++) for (let c = 0; c <= s; c++) {
    const r = s - c; if (c >= NC || r >= NR) continue;
    if (tuile("Socle", c, r)) dessinerTuile(tuile("Socle", c, r), c, r, couches.Socle.off);
    if (tuile("Sol0", c, r)) dessinerTuile(tuile("Sol0", c, r), c, r, 0);
  }
  // les entités sont rangées par "diagonale" (c + r de la case où sont leurs pieds)
  const parDiag = {};
  for (const e of entites) {
    const k = Math.floor(e.x) + Math.floor(e.y);
    (parDiag[k] = parDiag[k] || []).push(e);
  }
  // rectangle de Yacine à l'écran : les murs devant lui deviennent transparents
  const pj = iso(joueur.x, joueur.y, joueur.z);
  const rj = { x: pj.x - 24, y: pj.y - 92, w: 48, h: 92 };
  const sj = Math.floor(joueur.x) + Math.floor(joueur.y);

  for (let s = -1; s < NC + NR + 2; s++) {
    for (let c = 0; c <= s; c++) {
      const r = s - c; if (c >= NC || r >= NR || r < 0) continue;
      for (const nom of ["Blocs0", "Sol1", "Blocs1", "Blocs2"]) {
        const gid = tuile(nom, c, r); if (!gid) continue;
        const t = tuiles[gid];
        if (t.props.type === "escalier") continue;
        let alpha = 1;
        if (nom !== "Sol1" && s > sj && toucheEcran(t, c, r, couches[nom].off, rj)) alpha = 0.38;
        dessinerTuile(gid, c, r, couches[nom].off, alpha);
      }
      for (const e of escaliers) if (e.dessin[0] === c && e.dessin[1] === r) dessinerTuile(e.gid, e.c, e.r, 0);
    }
    const liste = parDiag[s];
    if (liste) { liste.sort((a, b) => (a.x + a.y) - (b.x + b.y)); for (const e of liste) e.dessiner(); }
  }
}
function toucheEcran(t, c, r, off, rect) {
  const p = iso(c, r);
  const x = p.x - TW / 2, y = p.y + TH + off - t.img.height;
  return x < rect.x + rect.w && x + t.img.width > rect.x && y < rect.y + rect.h && y + t.img.height - 20 > rect.y;
}
