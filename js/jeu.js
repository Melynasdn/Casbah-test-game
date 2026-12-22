// =====================================================================
//  LE FACTEUR DE LA CASBAH — version isométrique (Jour 2)
//  Entités, physique légère, histoire, interface
// =====================================================================
const PERSOS = ["zohra", "said", "nadia", "rachid", "lounes", "sofiane"];
const PORTRAIT = { zohra: 0, said: 1, nadia: 2, rachid: 3, lounes: 4, sofiane: 5, yacine: 6 };
const NOM_PERSO = { zohra: "Khalti Zohra", said: "Ammi Saïd", nadia: "Nadia", rachid: "Ammi Rachid",
                    lounes: "Ammi Lounès", sofiane: "Sofiane", yacine: "Yacine" };
const GRAV = 9;            // gravité (en étages / s²)
const HEURE_DEBUT = 13 * 60, HEURE_FIN = 19 * 60;

// ------------------------------- clavier -------------------------------
const touches = {};
let appui = {};             // touches appuyées une seule fois (cette image)
addEventListener("keydown", e => {
  if (!touches[e.code]) appui[e.code] = true;
  touches[e.code] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) e.preventDefault();
});
addEventListener("keyup", e => touches[e.code] = false);
const tient = (...cs) => cs.some(c => touches[c]);
const tape = (...cs) => cs.some(c => appui[c]);
const ACTION = ["KeyE", "Space", "Enter"];

// ------------------------------- état -------------------------------
let etat = "titre";         // titre, intro, jeu, dialogue, fin
let temps = 0, heure, reputation, livrees, sacoche, volantes, portesFausses;
let yacine, pnjs, decors, pots, ballon, chat, particules, messages, dialogue, sacocheOuverte, fin;
let introPage = 0;
const livree = id => livrees.includes(id);
const lettre = id => LETTRES.find(l => l.id === id);

function nouvellePartie() {
  heure = HEURE_DEBUT; reputation = 5; livrees = []; sacoche = [1, 2, 3, 4]; volantes = [];
  portesFausses = new Set(); particules = []; messages = []; dialogue = null; fin = null;
  pnjs = []; decors = []; pots = []; casesSolides.clear();
  const objets = carte.layers.find(l => l.name === "Objets").objects;
  for (const o of objets) {
    const p = {}; (o.properties || []).forEach(q => p[q.name] = q.value);
    const x = o.x / TH, y = o.y / TH;
    const img = o.gid ? tuiles[o.gid].img : null;
    if (o.type === "depart") yacine = creerYacine(x, y);
    else if (o.type === "pnj") pnjs.push({ type: "pnj", perso: p.perso, x, y, z: solEn(x, y), apres: p.apres || 0, vx: 0, vy: 0, dessiner() { dessinerPnj(this); } });
    else if (o.type === "porte") decors.push({ type: "porte", nom: o.name, lettre: p.lettre, x, y, z: p.z, dessiner() {} });
    else if (o.type === "pot") pots.push({ x, y, z: p.z, z0: p.z, dc: p.dc, dr: p.dr, etat: "attend", img, vx: 0, vy: 0, vz: 0, dessiner() { dessinerPot(this); } });
    else if (o.type === "chat") chat = { x, y, z: p.z, img, cible: null, attente: 2, sens: 1, dessiner() { dessinerChat(this); } };
    else {
      const d = { type: "deco", nom: o.name, x, y, z: p.z !== undefined ? p.z : solEn(x, y), img, dessiner() { dessinerDeco(this); } };
      decors.push(d);
      if (p.solide) casesSolides.add(Math.floor(x) + "," + Math.floor(y));
    }
  }
  const sof = pnjs.find(p => p.perso === "sofiane");
  ballon = { x: sof.x + 0.6, y: sof.y + 0.3, z: 0, vx: 0, vy: 0, vz: 0, attente: 2, dessiner() { dessinerBallon(this); } };
}

// =====================================================================
// YACINE
// =====================================================================
function creerYacine(x, y) {
  return { x, y, z: solEn(x, y), vx: 0, vy: 0, face: "avant", miroir: false, anim: 0, bouge: false, invincible: 0, dessiner() { dessinerYacine(this); } };
}
function poids() { return sacoche.reduce((s, id) => s + lettre(id).poids, 0); }

function majYacine(dt) {
  const p = yacine;
  // direction à l'écran (haut = vers le haut de l'écran) -> direction sur la grille iso
  let ux = 0, uy = 0;
  if (tient("ArrowLeft", "KeyA", "KeyQ")) ux -= 1;
  if (tient("ArrowRight", "KeyD")) ux += 1;
  if (tient("ArrowUp", "KeyW", "KeyZ")) uy -= 1;
  if (tient("ArrowDown", "KeyS")) uy += 1;
  let dc = ux / 2 + uy, dr = uy - ux / 2;              // inverse de la projection
  const n = Math.hypot(dc, dr);
  p.bouge = n > 0;
  if (n > 0) {
    const vitesse = 3.1 * (1 - 0.06 * poids() / 2);    // le colis de Saïd ralentit
    dc = dc / n * vitesse * dt; dr = dr / n * vitesse * dt;
    [dc, dr] = aideEscalier(p, dc, dr);
    // on bouge un axe à la fois pour glisser le long des murs
    if (peutAller(p.x + dc, p.y, p.z) && !gene(p.x + dc, p.y)) p.x += dc;
    if (peutAller(p.x, p.y + dr, p.z) && !gene(p.x, p.y + dr)) p.y += dr;
    p.z = solEn(p.x, p.y);
    // choisir l'image : de face (vers le bas) ou de dos (vers le haut), miroir pour la gauche
    p.face = uy < 0 ? "dos" : "avant";
    if (ux !== 0) p.miroir = ux < 0;
    p.anim += dt * 7;
  } else p.anim = 0;
  if (p.invincible > 0) p.invincible -= dt;
}
// Avec les flèches, on marche "selon l'écran" ; près d'un escalier on aide Yacine
// à rester bien dans l'axe des marches (sinon il buterait sur le côté).
function aideEscalier(p, dc, dr) {
  const c = Math.floor(p.x), r = Math.floor(p.y);
  for (const e of escaliers) {
    const ax = e.monte === "nord" ? [0, -1] : [-1, 0];
    const [hc, hr] = e.cases[0];                      // case du haut
    const zone = [[hc, hr], [e.c, e.r], [e.c - ax[0], e.r - ax[1]], [hc + ax[0], hr + ax[1]]];
    if (!zone.some(([a, b]) => a === c && b === r)) continue;
    const v = Math.hypot(dc, dr), le_long = dc * ax[0] + dr * ax[1];
    if (Math.abs(le_long) < 0.3 * v) continue;
    const s = Math.sign(le_long) * v;
    if (e.monte === "nord") return [(e.c + 0.5 - p.x) * 0.25, s * ax[1]];
    return [s * ax[0], (e.r + 0.5 - p.y) * 0.25];
  }
  return [dc, dr];
}
// les voisins nous bloquent le passage
function gene(x, y) {
  return pnjs.some(n => visible(n) && Math.hypot(n.x - x, n.y - y) < 0.42);
}
function dessinerYacine(p) {
  const s = iso(p.x, p.y, p.z);
  ombre(s.x, s.y, 20);
  if (p.invincible > 0 && Math.floor(temps * 14) % 2) return;
  const cycle = [0, 1, 0, 2];
  const pas = p.bouge ? cycle[Math.floor(p.anim) % 4] : 0;
  const frame = (p.face === "dos" ? 3 : 0) + pas;
  const rebond = p.bouge && pas === 0 ? -2 : 0;
  dessinerFrame(images.yacine, frame, s.x, s.y + rebond, p.miroir);
}
function dessinerFrame(img, i, x, y, miroir) {
  ctx.save(); ctx.translate(Math.round(x), Math.round(y));
  if (miroir) ctx.scale(-1, 1);
  ctx.drawImage(img, i * 84, 0, 84, 104, -42, -102, 84, 104);
  ctx.restore();
}
function ombre(x, y, r) {
  ctx.fillStyle = "rgba(60,40,20,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI * 2); ctx.fill();
}

// =====================================================================
// VOISINS
// =====================================================================
const visible = n => !n.apres || livree(n.apres);
function dessinerPnj(n) {
  if (!visible(n)) return;
  const s = iso(n.x, n.y, n.z);
  ombre(s.x, s.y, 18);
  const vers = iso(yacine.x, yacine.y, yacine.z).x < s.x;   // regarde vers Yacine
  const respire = Math.sin(temps * 2 + n.x * 3) > 0.9 ? 1 : 0;
  dessinerFrame(images.voisins, PERSOS.indexOf(n.perso), s.x, s.y + respire, vers);
}
function majSofiane(dt) {
  const s = pnjs.find(p => p.perso === "sofiane");
  const b = ballon, d = Math.hypot(b.x - s.x, b.y - s.y);
  const lent = Math.hypot(b.vx, b.vy) < 0.4 && b.z - solEn(b.x, b.y) < 0.05;
  if (lent && d > 0.75) {                    // il va chercher son ballon
    const v = 2.2 * dt / d, nx = s.x + (b.x - s.x) * v, ny = s.y + (b.y - s.y) * v;
    if (peutAller(nx, s.y, s.z) && Math.hypot(nx - yacine.x, s.y - yacine.y) > 0.5) s.x = nx;
    if (peutAller(s.x, ny, s.z) && Math.hypot(s.x - yacine.x, ny - yacine.y) > 0.5) s.y = ny;
  } else if (lent) {
    b.attente -= dt;
    if (b.attente <= 0) {                     // et il tire !
      const a = Math.random() * Math.PI * 2, f = 4 + Math.random() * 3;
      b.vx = Math.cos(a) * f; b.vy = Math.sin(a) * f; b.vz = 2.5; b.attente = 2 + Math.random() * 3;
    }
  }
}

// =====================================================================
// LE BALLON (petite physique : gravité, rebonds sur les murs, frottement)
// =====================================================================
function majBallon(dt) {
  const b = ballon;
  b.vz -= GRAV * dt; b.z += b.vz * dt;
  const sol = solEn(b.x, b.y);
  if (b.z <= sol) { b.z = sol; if (b.vz < -1) { b.vz = -b.vz * 0.5; } else b.vz = 0; b.vx *= 1 - 1.4 * dt; b.vy *= 1 - 1.4 * dt; }
  const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
  if (obstacle(nx, b.y, b.z)) b.vx = -b.vx * 0.7; else b.x = nx;
  if (obstacle(b.x, ny, b.z)) b.vy = -b.vy * 0.7; else b.y = ny;
  // Yacine peut pousser le ballon
  const dx = b.x - yacine.x, dy = b.y - yacine.y, d = Math.hypot(dx, dy), v = Math.hypot(b.vx, b.vy);
  if (d < 0.38 && Math.abs(b.z - yacine.z) < 0.6) {
    if (v > 3 && yacine.invincible <= 0) { eparpiller("Le ballon de Sofiane !"); b.vx = -b.vx * 0.5; b.vy = -b.vy * 0.5; }
    else if (yacine.bouge) { b.vx = dx / d * 3.5; b.vy = dy / d * 3.5; b.vz = 1.5; }
  }
}
// un objet qui roule/vole touche-t-il un mur ou une marche trop haute ?
function obstacle(x, y, z) {
  const c = Math.floor(x), r = Math.floor(y);
  if (c < 0 || r < 0 || c >= NC || r >= NR) return true;
  const h = solEn(x, y);
  if (bloque[r][c] && h > z) return true;
  if (casesSolides.has(c + "," + r) && z < 1.2) return true;
  return h > z + 0.05;
}
function dessinerBallon(b) {
  const sol = iso(b.x, b.y, solEn(b.x, b.y)); ombre(sol.x, sol.y, 7);
  const s = iso(b.x, b.y, b.z);
  ctx.save(); ctx.translate(s.x, s.y - 8); ctx.rotate((b.x + b.y) * 3);
  ctx.fillStyle = "#fbfbf6"; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d8352a"; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = "#3a2a20"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// =====================================================================
// LES LETTRES QUI S'ENVOLENT
// =====================================================================
function eparpiller(raison) {
  if (yacine.invincible > 0 || sacoche.length === 0) return;
  yacine.invincible = 1.5;
  const n = Math.min(2, sacoche.length);
  for (let i = 0; i < n; i++) {
    const id = sacoche.splice(Math.floor(Math.random() * sacoche.length), 1)[0];
    const a = Math.random() * Math.PI * 2;
    volantes.push({ id, x: yacine.x, y: yacine.y, z: yacine.z + 0.9, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, vz: 3,
                    vie: 14, age: 0, tourne: Math.random() * 6, dessiner() { dessinerVolante(this); } });
  }
  for (let i = 0; i < 10; i++) particule(yacine.x, yacine.y, yacine.z + 0.6, "#fff8e8");
  message(raison + " Des lettres s'envolent : rattrape-les !", 3);
}
function majVolantes(dt) {
  for (const f of volantes) {
    f.age += dt; f.vie -= dt; f.tourne += dt * 4;
    const sol = solEn(f.x, f.y);
    if (f.z > sol + 0.01) {
      f.vz = Math.max(f.vz - GRAV * 0.6 * dt, -1.1);           // le papier plane
      f.vx += Math.sin(temps * 3 + f.tourne) * 1.5 * dt;          // le vent le fait danser
      const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
      if (obstacle(nx, f.y, f.z)) f.vx = -f.vx * 0.5; else f.x = nx;
      if (obstacle(f.x, ny, f.z)) f.vy = -f.vy * 0.5; else f.y = ny;
      f.z = Math.max(solEn(f.x, f.y), f.z + f.vz * dt);
    }
    if (f.age > 0.5 && Math.hypot(f.x - yacine.x, f.y - yacine.y) < 0.55 && Math.abs(f.z - yacine.z) < 1.2) {
      f.fini = true; sacoche.push(f.id); message("Lettre récupérée !", 1.3);
    } else if (f.vie <= 0) {
      f.fini = true; sacoche.push(f.id);
      reputation = Math.max(0, reputation - 1); heure += 30;
      message("Le vent a emporté la lettre… un voisin te la rapporte, mais tu as perdu 30 minutes.", 3.5);
    }
  }
  volantes = volantes.filter(f => !f.fini);
}
function dessinerVolante(f) {
  if (f.vie < 3 && Math.floor(temps * 8) % 2) return;
  const sol = iso(f.x, f.y, solEn(f.x, f.y)); ombre(sol.x, sol.y, 9);
  const s = iso(f.x, f.y, f.z);
  const img = lettre(f.id).colis ? images.colis : images.lettre;
  ctx.save(); ctx.translate(s.x, s.y - 12 + Math.sin(temps * 4 + f.tourne) * 2);
  ctx.rotate(Math.sin(f.tourne) * 0.5);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

// =====================================================================
// LES POTS DE FLEURS QUI TOMBENT DES TOITS
// =====================================================================
function majPots(dt) {
  for (const pot of pots) {
    if (pot.cx === undefined) { pot.cx = pot.x + pot.dc; pot.cy = pot.y + pot.dr; }
    const cx = pot.cx, cy = pot.cy;                          // là où il va tomber
    if (pot.etat === "attend") {
      if (Math.hypot(yacine.x - cx, yacine.y - cy) < 1.1 && Math.abs(yacine.z - solEn(cx, cy)) < 0.3) { pot.etat = "tremble"; pot.t = 0.55; }
    } else if (pot.etat === "tremble") {
      pot.t -= dt;
      if (pot.t <= 0) { pot.etat = "tombe"; pot.vx = pot.dc * 2.4; pot.vy = pot.dr * 2.4; pot.vz = 0.6; pot.case0 = Math.floor(pot.x) + "," + Math.floor(pot.y); }
    } else if (pot.etat === "tombe") {
      pot.vz -= GRAV * dt; pot.z += pot.vz * dt;
      if (Math.abs(pot.x - cx) > 0.02) pot.x += pot.vx * dt;
      if (Math.abs(pot.y - cy) > 0.02) pot.y += pot.vy * dt;
      const surLeToit = Math.floor(pot.x) + "," + Math.floor(pot.y) === pot.case0;
      const sol = surLeToit ? -9 : solEn(pot.x, pot.y);
      if (Math.hypot(pot.x - yacine.x, pot.y - yacine.y) < 0.42 && pot.z - yacine.z < 1.3 && pot.z > yacine.z) {
        casser(pot); eparpiller("Aïe ! Un pot de fleurs !");
      } else if (pot.z <= sol && pot.vz < 0) { pot.z = sol; casser(pot); }
    }
  }
}
function casser(pot) {
  pot.etat = "casse"; pot.z = solEn(pot.x, pot.y);
  for (let i = 0; i < 14; i++) particule(pot.x, pot.y, pot.z + 0.2, i % 3 ? "#c46a3a" : "#4f8f3a");
}
function dessinerPot(pot) {
  if (pot.etat === "casse") { const s = iso(pot.x, pot.y, pot.z); ctx.drawImage(images.pot_casse, s.x - images.pot_casse.width / 2, s.y - images.pot_casse.height + 6); return; }
  if (pot.etat !== "attend") {   // l'ombre prévient le joueur
    const cx = pot.cx, cy = pot.cy;
    const o = iso(cx, cy, solEn(cx, cy)); ombre(o.x, o.y, 14);
  }
  const s = iso(pot.x, pot.y, pot.z);
  const dx = pot.etat === "tremble" ? Math.sin(temps * 60) * 2 : 0;
  ctx.drawImage(pot.img, Math.round(s.x - pot.img.width / 2 + dx), Math.round(s.y - pot.img.height + 4));
}

// =====================================================================
// DECOR : objets, chat, particules
// =====================================================================
function dessinerDeco(d) {
  if (!d.img) return;
  const s = iso(d.x, d.y, d.z);
  if (d.nom === "lanterne") {   // petite lueur
    const g = ctx.createRadialGradient(s.x, s.y - 18, 2, s.x, s.y - 18, 40);
    g.addColorStop(0, `rgba(255,200,90,${0.25 + nuit() * 0.5})`); g.addColorStop(1, "rgba(255,200,90,0)");
    ctx.fillStyle = g; ctx.fillRect(s.x - 40, s.y - 58, 80, 80);
  }
  ctx.drawImage(d.img, Math.round(s.x - d.img.width / 2), Math.round(s.y - d.img.height + 3));
}
function majChat(dt) {
  const c = chat; if (!c) return;
  if (c.cible) {
    const dx = c.cible[0] - c.x, dy = c.cible[1] - c.y, d = Math.hypot(dx, dy);
    if (d < 0.05) { c.cible = null; c.attente = 2 + Math.random() * 4; }
    else { const v = Math.min(d, 1.2 * dt); c.x += dx / d * v; c.y += dy / d * v; c.sens = (dx - dy) < 0 ? -1 : 1; }
  } else if ((c.attente -= dt) <= 0) {
    for (let k = 0; k < 10; k++) {
      const nx = c.x + (Math.random() * 2 - 1) * 1.5, ny = c.y + (Math.random() * 2 - 1) * 1.5;
      if (peutAller(nx, ny, c.z, 0.15) && peutAller((nx + c.x) / 2, (ny + c.y) / 2, c.z, 0.15)) { c.cible = [nx, ny]; break; }
    }
    c.attente = 1;
  }
}
function dessinerChat(c) {
  const s = iso(c.x, c.y, c.z); ombre(s.x, s.y, 12);
  ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y + 3)); if (c.sens < 0) ctx.scale(-1, 1);
  ctx.drawImage(c.img, -c.img.width / 2, -c.img.height); ctx.restore();
}
function particule(x, y, z, couleur) {
  const a = Math.random() * Math.PI * 2;
  particules.push({ x, y, z, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, vz: 2 + Math.random() * 2, vie: 0.8, couleur });
}
function majParticules(dt) {
  for (const q of particules) { q.vz -= GRAV * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vie -= dt; }
  particules = particules.filter(q => q.vie > 0);
}
function dessinerParticules() {
  for (const q of particules) { const s = iso(q.x, q.y, q.z); ctx.fillStyle = q.couleur; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
}

// =====================================================================
// PORTES ET DIALOGUES
// =====================================================================
function procheDe() {
  // la porte ou le voisin le plus proche (pour la touche E)
  let meilleur = null, dmin = 1e9;
  for (const d of decors) if (d.type === "porte") {
    const dist = Math.hypot(d.x - yacine.x, d.y - yacine.y);
    if (dist < 0.75 && Math.abs(d.z - yacine.z) < 0.3 && dist < dmin) { dmin = dist; meilleur = d; }
  }
  for (const n of pnjs) if (visible(n)) {
    const dist = Math.hypot(n.x - yacine.x, n.y - yacine.y);
    if (dist < 1.1 && Math.abs(n.z - yacine.z) < 0.3 && dist < dmin) { dmin = dist; meilleur = n; }
  }
  return meilleur;
}
function ouvrirDialogue(lignes, fin) { dialogue = { lignes, i: 0, fin }; etat = "dialogue"; }
function interagir(cible) {
  if (cible.type === "pnj") {
    ouvrirDialogue(DIALOGUES[cible.perso]().map(t => ({ qui: cible.perso, texte: t })));
    return;
  }
  const id = cible.lettre;
  if (!id) {                                       // mauvaise porte
    const cle = cible.x + "," + cible.y;
    if (portesFausses.has(cle)) { ouvrirDialogue([{ qui: null, texte: "« Je te l'ai déjà dit : il n'y a personne qui attend de lettre ici ! »" }]); return; }
    portesFausses.add(cle); reputation = Math.max(0, reputation - 1); heure += 15;
    ouvrirDialogue([{ qui: null, texte: MAUVAISE_PORTE[portesFausses.size % MAUVAISE_PORTE.length] }, { qui: "yacine", texte: "(Je perds du temps… Relis bien les indices : touche L.)" }]);
    return;
  }
  const L = lettre(id);
  if (livree(id)) { ouvrirDialogue([{ qui: L.perso, texte: "Merci encore, mon fils !" }]); return; }
  if (!sacoche.includes(id)) { ouvrirDialogue([{ qui: "yacine", texte: "Sa lettre s'est envolée… il faut d'abord la rattraper !" }]); return; }
  if (id === 4 && livrees.length < 3) { ouvrirDialogue([{ qui: "rachid", texte: "Pas encore, petit… Termine d'abord ta tournée, puis reviens me voir." }]); return; }
  sacoche.splice(sacoche.indexOf(id), 1); livrees.push(id);
  for (let i = 0; i < 16; i++) particule(cible.x, cible.y, cible.z + 1, ["#ffd75e", "#ffffff", "#7fc4ff"][i % 3]);
  const lignes = L.livraison.map(t => ({ qui: L.perso, texte: t }));
  if (id === 4) ouvrirDialogue(lignes, () => terminer(true));
  else ouvrirDialogue(lignes);
}

// =====================================================================
// MISE A JOUR
// =====================================================================
function message(t, d = 2) { messages = [{ t, d }]; }
function nuit() { return Math.max(0, Math.min(1, (heure - 16.5 * 60) / (2.5 * 60))); }

function maj(dt) {
  temps += dt;
  if (etat === "titre") { if (tape(...ACTION)) { etat = "intro"; introPage = 0; } return; }
  if (etat === "intro") {
    if (tape(...ACTION)) { introPage++; if (introPage >= INTRO.length) { etat = "jeu"; sacocheOuverte = true; } }
    return;
  }
  if (etat === "fin") { if (tape("KeyR", "Enter")) { nouvellePartie(); etat = "jeu"; sacocheOuverte = true; } return; }
  if (etat === "dialogue") {
    if (tape(...ACTION)) { dialogue.i++; if (dialogue.i >= dialogue.lignes.length) { const f = dialogue.fin; dialogue = null; etat = "jeu"; if (f) f(); } }
    return;
  }
  // --- jeu
  if (tape("KeyL", "Tab")) sacocheOuverte = !sacocheOuverte;
  if (sacocheOuverte) { if (tape(...ACTION, "Escape")) sacocheOuverte = false; return; }
  heure += dt * 60 / 60;                      // 1 seconde = 1 minute dans le jeu
  if (heure >= HEURE_FIN) { terminer(false); return; }
  majYacine(dt); majSofiane(dt); majBallon(dt); majPots(dt); majVolantes(dt); majChat(dt); majParticules(dt);
  for (const m of messages) m.d -= dt; messages = messages.filter(m => m.d > 0);
  const c = procheDe();
  if (c && tape(...ACTION)) interagir(c);
  // la caméra suit Yacine en douceur
  const cx = (yacine.x - yacine.y) * TW / 2 + ORIGINE_X - LARG / 2, cy = (yacine.x + yacine.y) * TH / 2 - yacine.z * BH + ORIGINE_Y - HAUT / 2 - 20;
  camera.x += (cx - camera.x) * Math.min(1, dt * 5); camera.y += (cy - camera.y) * Math.min(1, dt * 5);
}
function terminer(gagne) {
  const etoiles = Math.max(1, Math.min(5, reputation - (heure > 18 * 60 ? 1 : 0)));
  fin = { gagne, etoiles: gagne ? etoiles : Math.min(etoiles, Math.max(1, livrees.length)), heure }; etat = "fin";
}

// =====================================================================
// DESSIN
// =====================================================================
function dessiner() {
  // ciel
  const n = nuit();
  const g = ctx.createLinearGradient(0, 0, 0, HAUT);
  g.addColorStop(0, melange("#8fd0f0", "#3b2c5e", n)); g.addColorStop(1, melange("#f7e7c4", "#f0905a", n));
  ctx.fillStyle = g; ctx.fillRect(0, 0, LARG, HAUT);
  // mer au loin
  ctx.fillStyle = melange("#5aa9c9", "#4a3f74", n); ctx.fillRect(0, HAUT * 0.62 - camera.y * 0.15, LARG, HAUT);

  const entites = [yacine, ...pnjs.filter(visible), ...decors.filter(d => d.type === "deco"), ...pots, ballon, ...volantes];
  if (chat) entites.push(chat);
  dessinerMonde(entites, yacine);
  dessinerParticules();
  // lumière du soir
  if (n > 0) { ctx.fillStyle = `rgba(255,120,40,${n * 0.18})`; ctx.fillRect(0, 0, LARG, HAUT); ctx.fillStyle = `rgba(30,20,70,${n * 0.25})`; ctx.fillRect(0, 0, LARG, HAUT); }

  if (etat === "titre") return ecranTitre();
  if (etat === "intro") return ecranIntro();
  dessinerBulles();
  const c = etat === "jeu" ? procheDe() : null;
  if (c && !sacocheOuverte) { const s = iso(c.x, c.y, c.z); touche("E", s.x, s.y - (c.type === "pnj" ? 118 : 140)); }
  hud(); miniCarte(); aide();
  if (messages.length) bandeau(messages[0].t);
  if (sacocheOuverte) panneauSacoche();
  if (etat === "dialogue") boiteDialogue();
  if (etat === "fin") ecranFin();
}
function melange(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",")})`;
}

// ------------------------------- interface -------------------------------
const CREME = "#fbf3df", BRUN = "#5a3a22", BLEU = "#2d5f9a";
function panneau(x, y, w, h, r = 12) {
  ctx.fillStyle = "rgba(60,35,15,0.35)"; arrondi(x + 3, y + 4, w, h, r); ctx.fill();
  ctx.fillStyle = CREME; arrondi(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = BRUN; ctx.lineWidth = 3; arrondi(x, y, w, h, r); ctx.stroke();
}
function arrondi(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function texte(t, x, y, taille = 18, couleur = BRUN, align = "left", gras = true) {
  ctx.font = `${gras ? "bold " : ""}${taille}px "Trebuchet MS", system-ui, sans-serif`; ctx.fillStyle = couleur; ctx.textAlign = align; ctx.fillText(t, x, y); ctx.textAlign = "left";
}
function hhmm(m) { m = Math.floor(m); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
function hud() {
  panneau(16, 16, 230, 132);
  texte("JOUR 2", 32, 48, 24, BLEU);
  ctx.drawImage(images.lettre, 30, 60, 28, 20);
  texte(`LETTRES ${livrees.length}/4`, 66, 77, 18);
  texte("🕑", 33, 106, 18); texte(hhmm(heure), 66, 106, 20, heure > 18 * 60 ? "#b02a1a" : BRUN);
  for (let i = 0; i < 5; i++) texte(i < reputation ? "★" : "☆", 32 + i * 22, 136, 20, "#d49a1a");
  texte("réputation", 148, 135, 13, "#8a6a4a", "left", false);
}
function aide() {
  texte("Flèches / ZQSD : marcher   ·   E : parler, livrer   ·   L : sacoche", LARG / 2, HAUT - 12, 14, "rgba(60,35,15,0.85)", "center", false);
}
function bandeau(t) {
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif'; const w = ctx.measureText(t).width + 40;
  panneau(LARG / 2 - w / 2, 18, w, 40, 20); texte(t, LARG / 2, 44, 17, BRUN, "center");
}
function touche(t, x, y) {
  y += Math.sin(temps * 5) * 3;
  ctx.fillStyle = CREME; arrondi(x - 14, y - 14, 28, 28, 6); ctx.fill();
  ctx.strokeStyle = BRUN; ctx.lineWidth = 2.5; arrondi(x - 14, y - 14, 28, 28, 6); ctx.stroke();
  texte(t, x, y + 6, 17, BRUN, "center");
}
function bulle(t, x, y) {
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  const w = ctx.measureText(t).width + 24, h = 32, bx = Math.round(x - w / 2), by = Math.round(y - h);
  ctx.fillStyle = "#ffffff"; arrondi(bx, by, w, h, 14); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 8, by + h - 1); ctx.lineTo(x + 2, by + h + 12); ctx.lineTo(x + 10, by + h - 1); ctx.fill();
  ctx.strokeStyle = "#3a2e1e"; ctx.lineWidth = 2; arrondi(bx, by, w, h, 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 8, by + h); ctx.lineTo(x + 2, by + h + 12); ctx.lineTo(x + 10, by + h); ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 6, by + h - 3, 15, 4);
  texte(t, x, by + 21, 15, "#2a2018", "center");
}
function dessinerBulles() {
  if (etat !== "jeu" || sacocheOuverte) return;
  let best = null, dmin = 3.2;
  for (const n of pnjs) if (visible(n)) { const d = Math.hypot(n.x - yacine.x, n.y - yacine.y); if (d < dmin) { dmin = d; best = n; } }
  if (best) { const s = iso(best.x, best.y, best.z); bulle("« " + BULLES[best.perso]() + " »", s.x, s.y - 108); }
  else if (chat && Math.hypot(chat.x - yacine.x, chat.y - yacine.y) < 1.5) { const s = iso(chat.x, chat.y, chat.z); bulle(BULLES.chat(), s.x, s.y - 50); }
}
function boiteDialogue() {
  const l = dialogue.lignes[dialogue.i];
  const x = 120, y = HAUT - 190, w = LARG - 240, h = 150;
  panneau(x, y, w, h, 16);
  let tx = x + 28;
  if (l.qui) {
    ctx.fillStyle = "#e9dcc0"; arrondi(x + 18, y + 14, 122, 122, 12); ctx.fill();
    ctx.drawImage(images.portraits, PORTRAIT[l.qui] * 128, 0, 128, 128, x + 15, y + 11, 128, 128);
    ctx.strokeStyle = BRUN; ctx.lineWidth = 2; arrondi(x + 18, y + 14, 122, 122, 12); ctx.stroke();
    texte(NOM_PERSO[l.qui], x + 160, y + 38, 20, BLEU);
    tx = x + 160;
  }
  ecrireLignes(l.texte, tx, y + (l.qui ? 70 : 52), w - (tx - x) - 30, 19);
  texte("E ▸", x + w - 40, y + h - 16, 15, "#8a6a4a");
}
function ecrireLignes(t, x, y, largeur, taille, couleur = "#2a2018", centre = false) {
  ctx.font = `${taille}px "Trebuchet MS", sans-serif`;
  const mots = t.split(" "); let ligne = "", yy = y;
  for (const m of mots) {
    const test = ligne ? ligne + " " + m : m;
    if (ctx.measureText(test).width > largeur && ligne) { texte(ligne, centre ? x + largeur / 2 : x, yy, taille, couleur, centre ? "center" : "left", false); ligne = m; yy += taille * 1.4; }
    else ligne = test;
  }
  texte(ligne, centre ? x + largeur / 2 : x, yy, taille, couleur, centre ? "center" : "left", false);
  return yy;
}
function panneauSacoche() {
  ctx.fillStyle = "rgba(30,20,10,0.45)"; ctx.fillRect(0, 0, LARG, HAUT);
  const w = 640, h = 420, x = (LARG - w) / 2, y = (HAUT - h) / 2;
  panneau(x, y, w, h, 18);
  texte("La sacoche de Yacine", x + w / 2, y + 44, 26, BLEU, "center");
  texte("Ici, pas de numéros : lis bien les indices !", x + w / 2, y + 72, 15, "#8a6a4a", "center", false);
  LETTRES.forEach((L, i) => {
    const yy = y + 100 + i * 70;
    ctx.fillStyle = livree(L.id) ? "#e3efd8" : "#f3e6c8"; arrondi(x + 24, yy, w - 48, 60, 10); ctx.fill();
    ctx.drawImage(L.colis ? images.colis : images.lettre, x + 36, yy + 10, L.colis ? 40 : 44, L.colis ? 40 : 32);
    texte(L.pour + (L.colis ? "  (colis lourd)" : ""), x + 94, yy + 25, 18);
    const cache = L.cache && !livree(L.cache);
    texte(cache ? "Indice : ??? (quelqu'un te le dira plus tard…)" : "Indice : " + L.indice, x + 94, yy + 47, 15, "#5a4a3a", "left", false);
    const etatL = livree(L.id) ? "✔ livrée" : sacoche.includes(L.id) ? "dans la sacoche" : "envolée !";
    texte(etatL, x + w - 40, yy + 25, 14, livree(L.id) ? "#3a7a2a" : sacoche.includes(L.id) ? "#8a6a4a" : "#b02a1a", "right");
  });
  texte("E ou L pour fermer", x + w / 2, y + h - 16, 14, "#8a6a4a", "center", false);
}

// --- mini-carte ronde avec boussole
function miniCarte() {
  const R = 78, cx = LARG - R - 22, cy = R + 22, k = 0.15;
  ctx.save();
  ctx.fillStyle = "rgba(60,35,15,0.35)"; ctx.beginPath(); ctx.arc(cx + 3, cy + 4, R + 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = CREME; ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = "#7fb7d0"; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  const px = (yacine.x - yacine.y) * TW / 2 * k, py = (yacine.x + yacine.y) * TH / 2 * k;
  const pt = (c, r) => [cx + (c - r) * TW / 2 * k - px, cy + (c + r) * TH / 2 * k - py];
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    const h = hauteur[r][c];
    let col = bloque[r][c] ? (h >= 3 ? "#f4efe6" : "#e6ddcc") : h === 1 ? "#e8c48e" : "#d6a46a";
    if (escalierEn(c, r)) col = "#b98a58";
    const g0 = tuiles[tuile("Blocs0", c, r)], g1 = tuiles[tuile("Blocs1", c, r)];
    for (const t of [g0, g1]) if (t && t.props.type === "porte") col = { bleue: "#2f6fc0", verte: "#3a9a3a", rouge: "#c0303a" }[t.props.couleur];
    ctx.fillStyle = col; ctx.beginPath();
    const [a, b] = pt(c, r), [c2, d2] = pt(c + 1, r), [e, f] = pt(c + 1, r + 1), [g, hh] = pt(c, r + 1);
    ctx.moveTo(a, b); ctx.lineTo(c2, d2); ctx.lineTo(e, f); ctx.lineTo(g, hh); ctx.closePath(); ctx.fill();
  }
  for (const n of pnjs) if (visible(n)) { const [a, b] = pt(n.x, n.y); ctx.fillStyle = "#3a2a1a"; ctx.beginPath(); ctx.arc(a, b, 3, 0, 7); ctx.fill(); }
  for (const f of volantes) { const [a, b] = pt(f.x, f.y); ctx.fillStyle = Math.floor(temps * 6) % 2 ? "#ffffff" : "#ffcc33"; ctx.fillRect(a - 3, b - 2, 6, 4); }
  ctx.fillStyle = "#d8352a"; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = BRUN; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, Math.PI * 2); ctx.stroke();
  // boussole : le nord de la carte (là où montent les escaliers) est en haut à droite
  const bx = cx - R + 4, by = cy + R - 4, a = -Math.atan2(TH / 2, TW / 2);
  ctx.fillStyle = CREME; ctx.beginPath(); ctx.arc(bx, by, 20, 0, 7); ctx.fill(); ctx.strokeStyle = BRUN; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
  ctx.fillStyle = "#c0303a"; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(0, -5); ctx.lineTo(0, 5); ctx.fill();
  ctx.fillStyle = BRUN; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(0, -5); ctx.lineTo(0, 5); ctx.fill();
  ctx.restore();
  texte("N", bx + Math.cos(a) * 30, by + Math.sin(a) * 30 + 6, 14, "#c0303a", "center");
}

// ------------------------------- écrans -------------------------------
function voile(a = 0.5) { ctx.fillStyle = `rgba(25,15,5,${a})`; ctx.fillRect(0, 0, LARG, HAUT); }
function ecranTitre() {
  voile(0.35);
  panneau(LARG / 2 - 360, 150, 720, 260, 24);
  texte("LE FACTEUR", LARG / 2, 235, 64, BLEU, "center");
  texte("DE LA CASBAH", LARG / 2, 300, 44, BRUN, "center");
  texte("Jour 2 — Les portes sans numéro", LARG / 2, 345, 20, "#8a6a4a", "center", false);
  if (Math.floor(temps * 2) % 2) texte("Appuie sur Entrée", LARG / 2, 390, 18, BRUN, "center");
}
function ecranIntro() {
  voile(0.55);
  panneau(LARG / 2 - 380, HAUT / 2 - 110, 760, 220, 20);
  ctx.drawImage(images.portraits, PORTRAIT.yacine * 128, 0, 128, 128, LARG / 2 - 360, HAUT / 2 - 64, 128, 128);
  ecrireLignes(INTRO[introPage], LARG / 2 - 210, HAUT / 2 - 40, 560, 21);
  texte(`${introPage + 1}/${INTRO.length}   Entrée ▸`, LARG / 2 + 360, HAUT / 2 + 95, 15, "#8a6a4a", "right");
}
function ecranFin() {
  voile(0.6);
  const w = 760, h = 400, x = (LARG - w) / 2, y = (HAUT - h) / 2;
  panneau(x, y, w, h, 20);
  if (fin.gagne) {
    texte("Une lettre sans timbre…", x + w / 2, y + 60, 30, BLEU, "center");
    ctx.drawImage(images.lettre, x + w / 2 - 34, y + 80, 68, 48);
    ecrireLignes(LETTRE_MYSTERE, x + 60, y + 170, w - 120, 21, "#2a2018", true);
    texte("FIN DU JOUR 2", x + w / 2, y + 285, 24, BRUN, "center");
  } else {
    texte("Le soleil se couche sur la Casbah…", x + w / 2, y + 70, 28, BLEU, "center");
    ecrireLignes(`Il est 19:00. ${4 - livrees.length} lettre(s) n'ont pas trouvé leur porte aujourd'hui. Demain, Yacine recommencera.`, x + 60, y + 140, w - 120, 20, "#2a2018", true);
  }
  let et = ""; for (let i = 0; i < 5; i++) et += i < fin.etoiles ? "★" : "☆";
  texte(et, x + w / 2, y + 330, 34, "#d49a1a", "center");
  texte(`Heure : ${hhmm(fin.heure)}   ·   Lettres livrées : ${livrees.length}/4   ·   R pour rejouer`, x + w / 2, y + 370, 16, "#8a6a4a", "center", false);
}

// =====================================================================
// DEMARRAGE
// =====================================================================
async function demarrer() {
  await chargerCarte("jour2_iso");
  for (const n of ["yacine", "voisins", "portraits"]) images[n] = await chargerImage(`assets/${n}.png`);
  for (const n of ["lettre", "colis", "pot_casse"]) images[n] = await chargerImage(`assets/objets/${n}.png`);
  nouvellePartie();
  camera.x = (yacine.x - yacine.y) * TW / 2 + ORIGINE_X - LARG / 2; camera.y = (yacine.x + yacine.y) * TH / 2 + ORIGINE_Y - HAUT / 2;
  let avant = performance.now();
  function boucle(t) {
    const dt = Math.min(0.05, (t - avant) / 1000); avant = t;
    maj(dt); dessiner(); appui = {};
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
}
demarrer();
