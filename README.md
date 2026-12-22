# Le Facteur de la Casbah — Jour 2 (version isométrique 2.5D)

![Capture du jeu : Yacine le facteur dans la Casbah](docs/capture.png)

Prototype de jeu d'exploration en 2.5D : on joue **Yacine**, facteur dans la Casbah d'Alger.
Les lettres n'ont pas de numéro de porte, seulement des indices : il faut interroger les voisins,
trouver la bonne porte et tout livrer avant le coucher du soleil.

**Technologies :** JavaScript et Canvas HTML5 (sans framework), Tiled pour la carte, Python pour la préparation des images.

## Lancer le jeu
1. Télécharge le projet : bouton vert **Code > Download ZIP**, puis extrais le dossier.
2. Double-clique sur **index.html** (Chrome, Edge ou Firefox). Pas besoin de serveur.

Le fichier **Facteur_Casbah_JEU.html** contient tout le jeu en une seule page : il marche seul, sans les autres dossiers.

## Commandes
| Touche | Action |
|---|---|
| Flèches / ZQSD / WASD | marcher |
| E, Espace ou Entrée | parler à un voisin, livrer à une porte, passer le dialogue |
| L ou Tab | ouvrir la sacoche (les indices des lettres) |
| R | rejouer (à la fin) |

## Le niveau
1. **Lire l'indice** : la sacoche s'ouvre au début, chaque lettre a un indice (pas de numéro de porte).
2. **Explorer et interroger** : Sofiane et Ammi Lounès donnent des indices (bulles + dialogues).
3. **Trouver la porte** : attention aux fausses portes (−15 min et −1 étoile de réputation).
4. **Livrer** : Zohra, Saïd (colis lourd, Yacine marche moins vite), Nadia, puis Ammi Rachid.
5. **Découvrir l'histoire** : Rachid donne à Yacine une lettre mystérieuse sans timbre.

Dangers (physique légère) : le ballon de Sofiane et les pots de fleurs qui tombent des toits
font s'envoler des lettres, qu'il faut rattraper avant que le vent les emporte.
Le soleil se couche à 19:00 (1 seconde = 1 minute de jeu).

## Organisation des fichiers
```
index.html            la page du jeu
Facteur_Casbah_JEU.html  le jeu complet en un seul fichier (généré par tools/bundle.py)
js/moteur_iso.js      projection iso, hauteurs, escaliers, collisions, ordre de dessin (peintre)
js/jeu.js             Yacine, voisins, ballon, pots, lettres, dialogues, HUD, mini-carte
js/histoire.js        tous les textes de l'histoire
maps/jour2_iso.tmx    la carte, ouvrable dans Tiled (carte isométrique 96×48)
maps/*.tsx            les tilesets (collection d'images)
maps/jour2_iso.js     la même carte exportée par Tiled en "JavaScript map file" (lue par le jeu)
assets/               toutes les images découpées et nettoyées
tools/                scripts Python : découpage des images IA, génération de la carte
```

## La carte dans Tiled
- Orientation **isométrique**, tuiles 96×48, carte 16×16.
- Un calque par étage : `Sol0`, `Blocs0`, `Sol1`, `Blocs1`, `Blocs2` (+ `Socle` pour le bord du diorama).
  Chaque étage est décalé de **−64 px** (propriété *Décalage Y* du calque) : c'est ce qui donne la hauteur.
- Propriétés des tuiles : `type` = sol / bloc / porte / escalier, `couleur` des portes.
- Calque d'objets `Objets` : départ de Yacine, voisins (`pnj`), portes avec la propriété `lettre`,
  pots qui tombent (`pot`, avec `z`, `dc`, `dr`), décor (`solide` = on ne peut pas traverser).
- Après une modification : *Fichier > Exporter sous… > JavaScript map files* → `maps/jour2_iso.js`.

## Crédits graphiques
Les images (sol, murs, portes, escaliers, fontaine, atelier, objets, Yacine et les voisins) ont été
générées par IA à partir de nos prompts. Le fond magenta a été retiré et les images
redimensionnées par `tools/extract.py` et `tools/assets.py` ; les portes verte et rouge sont la porte
bleue recolorée automatiquement.
