// =====================================================================
//  HISTOIRE : introduction, lettres, voisins, fin
// =====================================================================

const INTRO = [
  "Alger, la Casbah. Deuxième jour de travail pour Yacine, 19 ans, nouveau facteur du quartier.",
  "Il remplace Ammi Rachid, le vieux facteur qui a monté ces escaliers pendant quarante ans.",
  "Ici, les portes n'ont pas de numéro. Les adresses sont des indices, et les voisins savent tout.",
  "Quatre lettres à livrer avant le coucher du soleil. Chaque lettre doit arriver.",
];

// Les 4 lettres du jour. poids : la sacoche lourde ralentit Yacine.
const LETTRES = [
  { id: 1, pour: "Khalti Zohra", perso: "zohra", indice: "Porte bleue, à côté de la fontaine", poids: 1,
    livraison: [
      "Une lettre ? Pour moi ? … C'est l'écriture de Karim, mon fils !",
      "Il est parti à Marseille il y a trois ans. « Yemma, je rentre pour l'Aïd. » Qu'Allah te garde, mon fils !",
    ] },
  { id: 2, pour: "Ammi Saïd", perso: "said", indice: "Porte verte, à côté de l'atelier de radios", poids: 3, colis: true,
    livraison: [
      "Mes lampes pour la vieille radio ! Je les attends depuis des semaines.",
      "Elle ne marche plus depuis que ma femme est partie… Ce soir, elle chantera encore du El Anka. Merci, petit.",
    ] },
  { id: 3, pour: "Nadia", perso: "nadia", indice: "Porte rouge, sous le linge, en haut des escaliers", poids: 1,
    livraison: [
      "L'université… ! J'ai été acceptée en médecine ! Je vais pouvoir soigner tout le quartier !",
      "Attends ! Ammi Rachid veut te voir. Tout en haut, la porte bleue entre les deux lanternes.",
    ] },
  { id: 4, pour: "Ammi Rachid", perso: "rachid", indice: "Porte bleue entre les deux lanternes", poids: 1, cache: 3,
    livraison: [
      "Te voilà, petit. Quarante ans j'ai monté ces marches… Je voulais voir si le quartier allait t'adopter.",
      "Zohra, Saïd, Nadia… ils m'ont déjà tout raconté. Tiens, prends ma vieille casquette. Elle te portera chance.",
      "Ah… et ceci est arrivé pour toi ce matin. Pas de nom, pas de timbre. Juste ton prénom.",
    ] },
];

// Ce que disent les voisins (touche E). livree(n) = la lettre n a été livrée.
const DIALOGUES = {
  sofiane: () => livree(1)
    ? ["Khalti Zohra pleure de joie ! C'est toi qui lui as apporté la lettre ?"]
    : ["Tu cherches Khalti Zohra ? Sa porte bleue est juste à côté de la fontaine, contre le mur de gauche.",
       "Mais fais attention : il y a d'autres portes bleues dans le quartier !"],
  lounes: () => livree(2)
    ? ["Tu as livré Saïd ? Ce soir, on écoutera du chaâbi sur sa vieille radio !"]
    : ["Bienvenue à l'atelier, le nouveau ! Ammi Saïd habite juste à côté de chez moi, la porte verte.",
       "Son colis est lourd, hein ? Avec lui dans la sacoche, tu marches moins vite."],
  zohra: () => ["Karim rentre pour l'Aïd… je n'arrive pas encore à y croire.",
                "Tu cherches quelqu'un d'autre ? Nadia étend son linge tous les jours, en haut des escaliers."],
  said:  () => ["Écoute bien ce soir : la radio chantera dans toute la rue.",
                "Et méfie-toi des pots de fleurs sur les toits : ils tombent quand on passe dessous !"],
  nadia: () => ["Ammi Rachid t'attend ! La porte bleue entre les deux lanternes, juste là."],
  rachid: () => ["…"],
};

// Petites bulles quand on passe à côté (comme sur l'illustration)
const BULLES = {
  sofiane: () => livree(1) ? "Bravo le facteur !" : "La porte bleue ? Près de la fontaine !",
  lounes:  () => livree(2) ? "Merci pour Saïd !" : "La porte verte ? Juste à côté !",
  zohra:   () => "Qu'Allah te garde, mon fils !",
  said:    () => "Ce soir, la radio chantera !",
  nadia:   () => "Ammi Rachid t'attend !",
  chat:    () => "Miaou !",
};

const MAUVAISE_PORTE = [
  "« Ce n'est pas ici, mon fils ! »",
  "« Personne n'attend de lettre dans cette maison… »",
  "« Tu t'es trompé de porte, le nouveau ! »",
];

const LETTRE_MYSTERE = "« Yacine, retrouve-moi demain au marché. Tu comprendras pourquoi les lettres de la Casbah n'arrivent jamais par hasard. »";
