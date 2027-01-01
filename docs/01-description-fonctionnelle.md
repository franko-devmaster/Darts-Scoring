# Fléchettes : description fonctionnelle

Nom de travail : « Fléchettes ». Dépôt : `franko-devmaster/Darts-Scoring`.

## 1. Vision

Noter une partie de fléchettes sans rien calculer, sur un iPad mini 6 partagé près de la cible ou sur un iPhone, en français. On touche le chiffre de la zone où la fléchette est plantée ; l'application tient les scores, les manches, les sets et les statistiques.

## 2. Périmètre

**v1** : 501 et 301 en partie rapide, partie en sets, championnat du monde, joueurs enregistrés et invités, suggestion de sortie, statistiques, export et import.

**Hors v1** : Cricket et autres jeux, adversaire virtuel, exercices, annonces vocales, second écran.

**Exclu** : jeu à distance, comptes, intégration de Claude (pas de clé API).

## 3. Exigences fonctionnelles

### E1. Joueurs

- F1.1 Un joueur enregistré est créé, renommé et supprimé **uniquement dans Réglages**, avec son seul prénom (16 caractères au plus).
- F1.1 bis Un joueur enregistré peut avoir une photo, prise ou choisie sur l'appareil dans Réglages. Elle est recadrée au centre et réduite à 256 px. Sans photo, et pour un invité, l'initiale s'affiche.
- F1.2 La suppression demande confirmation et efface aussi ses statistiques.
- F1.3 Un invité s'ajoute pendant la préparation d'une partie. Rien n'est conservé pour lui après la partie, ni prénom ni fléchettes.
- F1.4 Une partie réunit 1 à 4 joueurs, dans un ordre modifiable. La préparation commence toujours vide ; seule la revanche reprend les mêmes joueurs.

### E2. Préparer une partie

- F2.1 **Partie rapide 501** et **Partie rapide 301** : une manche. La sortie, simple ou double, est demandée à chaque fois, sans présélection.
- F2.2 **Partie en sets** : score de départ (501, 401, 301, 201, 101), sortie, sets à gagner (1 à 7), manches à gagner par set (1 à 5).
- F2.3 Les valeurs par défaut de la partie en sets se modifient dans Réglages. Au départ : 501, sortie double, 2 sets, 3 manches.
- F2.4 **Championnat du monde** : deux joueurs, 501, sortie double, 3 manches par set. Sets à gagner selon le tour : 1er et 2e, 3 ; 3e et 4e, 4 ; quart, 5 ; demi-finale, 6 ; finale, 7.
- F2.5 Commencer une partie alors qu'une autre est en cours demande confirmation.

### E3. Règles du jeu

- F3.1 Entrée libre. Une volée compte trois fléchettes au plus.
- F3.2 Volée annulée si le score passe sous zéro ; en sortie double, aussi si le reste vaut 1 ou si zéro est atteint sans double. Le joueur revient au score du début de la volée. Le 50 compte comme un double.
- F3.3 La manche s'arrête dès que zéro est atteint valablement.
- F3.4 Le premier joueur change à chaque manche, et à chaque set pour la première manche.
- F3.5 Pas de règle d'écart, sauf au championnat du monde à partir du 2e tour : au set décisif, deux manches d'écart ; à 5-5, la 11e manche départage.

### E4. Saisie et écran de jeu

- F4.1 Saisie par un tableau de chiffres uniquement. La cible dessinée, présente jusqu'à la 1.3.1, est retirée : elle ne servait pas.
- F4.1 bis Le tableau de chiffres présente 1 à 20 en quatre lignes de cinq, puis 25 et 50. Simple, Double ou Triple se choisit avant le chiffre et revient à Simple après chaque fléchette. Cartes, « Annuler » et « Loupé », multiplicateur, chiffres, puis 25 et 50 forment des zones nettement séparées.
- F4.2 Sur iPhone : contenu juste sous l'îlot de la caméra ; le joueur actif en grand, les autres en tuiles dans l'ordre de passage ; « Annuler » et « Loupé » tout en bas, sans toucher les chiffres. Sans défilement, aussi couché.
- F4.3 Loupé : bouton dédié rouge.
- F4.4 Affichage : sur iPad, cartes de même taille pour tous ; le joueur actif se distingue par une couleur qu'aucun bouton n'utilise et le libellé « Joueur actif ». Photo, reste, sets et manches, dernière volée et son total (la volée en cours pour le joueur actif), moyenne par volée et nombre de fléchettes sur toute la partie, volée en cours comprise. Les tuiles de l'iPhone se limitent au prénom, au reste, aux sets et manches, au total de la dernière volée et à la moyenne.
- F4.5 Passage automatique au joueur suivant, sans bloquer la saisie. La volée reste sur la carte du joueur ; une manche ou un set gagné s'y annonce jusqu'à la fléchette suivante.
- F4.6 « Annuler », gris ardoise avec une flèche de retour, retire la dernière fléchette, y compris après un changement de joueur, de manche ou de set, et depuis l'écran de fin.
- F4.7 La partie est sauvegardée après chaque fléchette et reprise après fermeture.
- F4.8 L'écran reste allumé pendant la partie.
- F4.9 Suggestion de sortie quand elle est possible avec les fléchettes restantes, dans les cases libres de la volée.
- F4.10 « Quitter » propose, dans cet ordre, de continuer (vert), d'abandonner (rouge) ou de mettre en pause (bleu). Une partie abandonnée est effacée et ne compte pas.

### E5. Fin de partie

- F5.1 Vainqueur et résumé par joueur : sets, manches, moyenne, meilleure volée, meilleure finition.
- F5.2 « Revanche » (mêmes joueurs, même format), « Retour à l'accueil », « Corriger la dernière fléchette ».
- F5.3 La partie est archivée quand on quitte cet écran, pour que la correction reste possible. Une partie finie puis remplacée par une nouvelle est archivée aussi.

### E6. Statistiques par joueur enregistré

| Statistique | Définition |
|---|---|
| Parties jouées et gagnées, sets et manches gagnés | Une partie à un joueur compte comme jouée, sans victoire, set ni manche |
| Moyenne par volée | Points / fléchettes x 3, sans les volées à zéro point : annulées ou toutes loupées. Même calcul pendant la partie et à la fin |
| Meilleure volée | Plus haut total d'une volée non annulée |
| Moyenne des 9 premières fléchettes | Trois premières volées de chaque manche, sans les volées à zéro point |
| Parts de triple 20, double 20, doubles, triples, loupées | Sur les fléchettes réellement lancées ; le 50 est un double |
| Volées à 100+, 140+, 180 | Cumulatives : un 180 compte aussi dans 100+ et 140+ |
| Meilleure finition, manche la plus courte | Par score de départ et type de sortie ; une volée annulée compte 3 fléchettes |
| Réussite à la finition | Sortie double : doubles gagnants / fléchettes lancées avec un reste finissable en une fléchette (pair de 2 à 40, ou 50) |

Ces statistiques portent sur les zones touchées, pas sur la zone visée.

- F6.1 Période : 7 jours, 1 mois, 3 mois (par défaut), 1 an, tout. Elle s'applique au graphique et au tableau.
- F6.2 Affichées d'abord : parties jouées et gagnées, manches gagnées, moyenne par volée, meilleure volée. Le reste s'ajoute avec « Statistiques avancées ».
- F6.3 Graphique : moyenne par volée de chaque jour de jeu, une ligne par joueur. Chaque joueur a sa couleur, reprise par une puce devant son prénom dans la légende et le tableau. Toucher un jour affiche ses valeurs dans la légende.

### E7. Données

- F7.1 Export d'une sauvegarde JSON complète, photos comprises, avec numéro de version du format. La partie en cours n'en fait pas partie.
- F7.2 Import validé avant écriture, puis choix entre « Fusionner » et « Remplacer ». Le dialogue annonce ce que la fusion ajoute et supprime. Un fichier invalide ne modifie rien. Refusé pendant une partie.
- F7.2 bis Fusionner ajoute ce que l'autre appareil a en plus, sans doublon ni perte, et donne le même contenu quel que soit l'ordre. Une partie est reconnue à son joueur et à sa date ; un joueur à sa date de création, sinon à son prénom. Le dernier renommage l'emporte. Un joueur supprimé d'un côté l'est aussi de l'autre. Photos et réglages de l'appareil ne changent pas.
- F7.2 ter Remplacer efface d'abord tout. C'est le seul moyen de faire revenir un joueur supprimé.
- F7.3 Rappel d'export si le dernier, ou la dernière synchronisation, remonte à plus de 30 jours et que des parties ont été jouées depuis. Sans aucun export, le délai part de la première partie. Le rappel s'affiche sur l'accueil.
- F7.4 Synchronisation facultative par un fichier unique, `flechettes.json`, dans un dépôt GitHub privé distinct de celui du code. Elle s'active dans Réglages, une fois par appareil, avec une clé limitée à ce dépôt. Un dépôt public est refusé.
- F7.5 Elle a lieu au lancement, après chaque partie (à la sortie de l'écran de fin), au retour au premier plan et au retour du réseau. Règles de la fusion (F7.2 bis). Hors ligne, rien ne se perd et rien ne bloque ; l'envoi se fait ensuite. L'état s'affiche sur l'accueil et dans Réglages.
- F7.6 Ni photo, ni invité, ni réglage, ni partie en cours ne part. GitHub garde chaque version du fichier.
- F7.7 « Remplacer » est indisponible tant que la synchronisation est active : les données partagées reviendraient aussitôt.

### E8. Mise à jour de l'application

- F8.1 Réglages affiche la version et permet de rechercher une mise à jour, avec un résultat toujours visible : à jour, nouvelle version prête, ou recherche impossible.
- F8.2 Une nouvelle version ne s'installe qu'à la demande et ne perd aucune donnée. Elle est aussi signalée sur l'accueil.

## 4. Exigences non fonctionnelles

- **Appareils** : iPad mini 6, paysage (1133 x 744) en priorité, portrait utilisable. iPhone droit en priorité, utilisable couché, à partir de 375 x 667. Système à jour. Chaque appareil a ses propres données, réunies par la synchronisation si elle est activée.
- **Hors ligne** : tout fonctionne sans réseau après l'installation.
- **Lisibilité** : reste du joueur actif lisible depuis la ligne de lancer (2,37 m).
- **Toucher** : boutons de 48 px au minimum ; anneaux double et triple d'environ 8 mm.
- **Accessibilité** : contrastes 4.5:1, `prefers-reduced-motion` respecté.
- **Style** : sobre, sans emoji.

## 5. Modèle de données

| Table | Contenu |
|---|---|
| `players` | `id` (propre à l'appareil), `name`, `createdAt` (identité commune à tous les appareils), `aliases` (autres identités du même joueur après fusion), `renamedAt`, `photo` (JPEG en `data:`, facultative) |
| `currentGame` | Au plus une partie : configuration, joueurs dans l'ordre (invités compris), fléchettes `{ m, v }` |
| `results` | Une ligne par **joueur enregistré** et par partie terminée : `playerId`, date, score de départ, sortie, partie en solo ou non, victoire, sets gagnés, fléchettes de chaque manche |
| `settings` | Valeurs par défaut, date du dernier export, identités des joueurs supprimés, accès et date de la dernière synchronisation (jamais exportés) |

- La liste des fléchettes est la seule source d'une partie en cours. Scores, tour et vainqueur sont recalculés par `replay()`. Annuler, c'est retirer la dernière fléchette.
- **Conséquence du choix sur les invités** : une partie archivée ne peut pas être rejouée en entier. Les statistiques, elles, restent recalculables, car les fléchettes des joueurs enregistrés sont gardées manche par manche, et chaque manche se rejoue.
- Les statistiques ne sont jamais stockées.

## 6. Intégration de Claude

Aucune. Le calcul des scores et des sorties est déterministe et doit fonctionner hors ligne. Coût d'API : nul.

## 7. Stack et hébergement

**Décision** : PWA Angular 22, Dexie (IndexedDB), GitHub Pages par GitHub Actions.

| Alternative | Pourquoi pas |
|---|---|
| Application native iPadOS | Xcode et compte développeur, pour un gain faible ici |
| TypeScript et Vite sans framework | Plus léger, mais perd les conventions et les outils éprouvés sur Ma Cave |
| Backend | Un fichier dans un dépôt privé suffit à réunir les appareils d'une famille |

**Ce que ce choix coûte** : données sur un seul iPad, donc export nécessaire ; dépôt public avec un compte GitHub gratuit ; vrai Safari validé seulement sur l'iPad.

**Écart avec Ma Cave** : pas de `@ngx-translate`. Une seule langue est prévue, les textes restent dans les templates. Ajouter une langue plus tard demandera de les extraire.

## 8. Décisions prises

| Sujet | Décision |
|---|---|
| Saisie | Tableau de chiffres seul (1.4.0) |
| Claude | Aucune intégration |
| Création de joueurs | Dans Réglages seulement |
| Invités | Rien n'est conservé |
| Sortie en partie rapide | Demandée à chaque partie |
| Championnat du monde | Mode à part, deux joueurs, règle des deux manches d'écart |
| Suggestion de sortie | Itération 2 |
| Vocabulaire | « Manche » pour un leg (« jeu ») |

## 9. Stratégie de test

- **Vitest** : moteur de jeu, suggestion de sortie, statistiques, repositories, export et import (aller-retour).
- **Playwright** : au moins un parcours par itération, dimensions de l'iPad mini 6 en paysage et en portrait et de l'iPhone, rendu Chromium, tactile activé.
- **Garde** dès l'itération 0 : aucun débordement horizontal, sur chaque écran.
- **Sur l'iPad** : toucher réel, écran allumé, installation, mise à jour, hors ligne.

## 10. Plan d'itérations

| N° | Contenu | Recette sur l'iPad |
|---|---|---|
| 0 | Socle Angular, PWA installable, tokens, accueil, CI, déploiement, garde e2e | Installer depuis l'URL, couper le réseau, relancer : l'accueil s'affiche avec la version |
| 1 | Partie rapide avec invités : cible, règles, annulation, reprise, écran allumé, fin de partie, revanche | Jouer un 501 à deux ; annuler après un changement de joueur ; fermer et reprendre ; ne pas toucher l'iPad 10 minutes : l'écran reste allumé |
| 2 | Partie en sets, valeurs par défaut, championnat du monde, suggestion de sortie | Gagner une partie en 2 sets ; vérifier qui commence chaque manche ; suivre une sortie proposée |
| 3 | Joueurs enregistrés dans Réglages, statistiques | Créer deux joueurs, jouer avec un invité : seuls les deux joueurs ont des statistiques |
| 4 | Export, import, rappel, finitions | Exporter, supprimer un joueur, importer : tout est revenu |

## 11. Avancement

| Étape | État |
|---|---|
| Maquette cliquable (`docs/maquette/index.html`) | Validée, toucher sur l'iPad compris. L'application s'en écarte pour la taille de la cible (F4.2 bis) |
| Description fonctionnelle et `CLAUDE.md` | Rédigés |
| Itération 0 (0.0.1) | Livrée et déployée. Écran allumé vérifié sur l'iPad ; son bouton de test est retiré à l'itération 1 |
| 0.0.2 | Recherche et installation d'une mise à jour depuis Réglages |
| Itération 1 (0.1.0) | Livrée et acceptée |
| Itération 2 (0.2.0) | Livrée et acceptée |
| Itération 3 (0.3.0) | Livrée et acceptée |
| Itération 4 (0.4.0) | Livrée avec une passe d'interface, déployée |
| 0.4.1 | Boutons de « Quitter », cadres de la préparation, joueurs de la dernière partie non reproposés, sous-titre de l'accueil |
| 0.4.2 | Parties rapides sans rouge sur l'accueil, listes de joueurs sur une colonne |
| 0.4.3 | Boutons principaux et secondaires distincts des champs de saisie, rouge réservé à ce qui efface ou annule |
| 0.5.0 | Cartes des joueurs enrichies, photos, tableau de chiffres, « Annuler » en rouge. Acceptée sur l'iPad |
| 1.0.0 | Première version stable : contenu de la 0.5.0, sans changement fonctionnel |
| 1.1.0 | Anneau intérieur des simples élargi ; saisie par chiffres plus aérée, « Annuler » et « Loupé » plus hauts |
| 1.2.0 | Écran de jeu dégagé de la barre d'état, panneau des scores plus étroit, type de jeu en grand, « Loupé » en rouge et « Annuler » en gris |
| 1.3.0 | Moyennes sans les volées annulées ; statistiques par période, graphique d'évolution, statistiques avancées sur demande |
| 1.3.1 | Moyennes sans les volées entièrement loupées ; une couleur vive par joueur, avec une puce dans les statistiques |
| Maquette iPhone (`docs/maquette/iphone.html`) | Validée |
| 1.4.0 | Version iPhone ; cible dessinée retirée, saisie par chiffres seule. Fusionnée |
| 1.5.0 | Fusion des données de plusieurs appareils par import d'une sauvegarde, sans doublon ni perte. Fusionnée |
| 1.6.0 | Synchronisation automatique par un dépôt GitHub privé, sans les photos |
