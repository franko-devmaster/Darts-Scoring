# Fléchettes : instructions du projet

## Vue d'ensemble

PWA de marquage de fléchettes, en français, pour un iPad mini 6 partagé et pour les iPhone de la famille. Pas de backend, pas d'intégration de Claude, données dans IndexedDB avec export et import JSON, et synchronisation facultative par un dépôt GitHub privé.

Documents de référence :

- `docs/01-description-fonctionnelle.md` : périmètre, règles, modèle de données, itérations
- `docs/maquette/index.html` : maquette cliquable. Référence pour les écrans et le comportement ; son code n'est pas à recopier tel quel
- `docs/maquette/iphone.html` : maquette cliquable de la version iPhone et de la synchronisation, validée
- `docs/retour-experience-macave.md` : pièges et parades d'un projet antérieur

## Stack

- Angular 22 zoneless (standalone, signals, OnPush), TypeScript strict, SCSS, `@angular/pwa`
- CSS maison à partir des tokens, sans Material ni Bootstrap. Polices par `@fontsource`, disponibles hors ligne
- Dexie 4, base `flechettes`
- Vitest par `ng test` (jsdom, `fake-indexeddb`) ; Playwright rendu par Chromium
- angular-eslint, OnPush et `no-explicit-any` en erreur
- GitHub Actions vers GitHub Pages

## Structure

Cible à terme ; les dossiers se créent quand ils servent.

```
app/
  src/app/
    game/          Moteur pur, sans Angular : replay, checkout, stats
    pages/         accueil, preparation, jeu, fin, statistiques, reglages
    components/    keypad, score-card, avatar, choice...
    datastore/     GameDatastore, PlayerDatastore, SettingsDatastore, StatsDatastore
    db/            schéma Dexie et repositories
    services/      WakeLockService, BackupService, AppUpdateService...
  src/styles/      tokens.scss, base.scss, phone.scss
  e2e/             un fichier par itération, plus mise-en-page.spec.ts
docs/
.github/workflows/ci.yml
```

## Règles propres au jeu

- La liste des fléchettes est la **seule source** d'une partie. Tout le reste vient de `replay()`. Ne jamais stocker ni corriger un score dérivé
- Une volée à zéro point, annulée ou toute loupée, n'entre dans aucune moyenne ; elle compte toujours 3 fléchettes dans la longueur d'une manche
- Annuler retire la dernière fléchette, sans cas particulier
- `game/` n'importe ni Angular ni Dexie
- Règle modifiée : le test d'abord, puis § 3 de la description
- Rien n'est conservé pour un invité : ni prénom ni fléchettes, dans aucune table, après la partie
- Un joueur enregistré ne se crée que dans Réglages
- L'archivage et la nouvelle partie en cours s'écrivent dans une seule transaction : une partie n'est ni perdue ni comptée deux fois
- La partie en cours est écrite après chaque fléchette
- Écran de jeu : rien ne se touche ni ne sort de l'écran, sur iPad et iPhone. `e2e/mise-en-page.spec.ts` le mesure à 1, 2 et 4 joueurs
- `app-keypad` est la seule saisie. La cible dessinée a été retirée en 1.4.0
- Photo d'un joueur : seulement dans `players`, lue par `PlayerDatastore.photoOf(id)`, jamais copiée dans la partie
- Aucun message ni animation ne bloque la saisie
- Fusion (`db/merge.ts`, fonction pure) : même résultat quel que soit l'ordre, et refaire une fusion ne change rien. Un joueur s'identifie par `createdAt`, jamais par `id`, qui ne vaut que sur un appareil ; une partie par joueur et date. Supprimer un joueur retient son identité dans `deletedPlayers`
- Synchronisation (`SyncDatastore`, `db/shared-file.ts`, `GithubFileService`) : dépôt GitHub privé distinct, jamais celui du code. Jamais de photo, d'invité ni de clé envoyés ou exportés ; recevoir des données n'efface pas les photos de l'appareil
- Le fichier partagé a une écriture unique par contenu et l'emporte sur une même partie : sans quoi deux appareils s'écriraient l'un l'autre sans fin. Un fichier illisible ou plus récent n'est jamais écrasé
- Les appels à GitHub portent `ngsw-bypass` et `cache: 'no-store'`, et seulement les en-têtes `Accept`, `Authorization` et `Content-Type`

## Conventions Angular

- Signals, `input()`, `output()`, `computed()` ; `@if`, `@for`, `@switch` ; `inject()`
- Jamais `any` : `unknown` et des type guards
- Une classe par agrégat dans `datastore/`, persistance par les repositories. Aucun appel Dexie depuis un composant, aucune logique métier dans une page
- Reactive Forms typés ; contrôles réutilisables en `ControlValueAccessor`
- `XxxPage`, `XxxComponent`, `XxxDatastore`, `XxxService`, `XxxRepository` ; fichiers en kebab-case
- Textes français dans les templates, sans `@ngx-translate`. Pluriels par une fonction, jamais « (s) »

## Design system « Pub »

Un seul thème, sombre. Couleurs et tailles uniquement par les tokens de `src/styles/tokens.scss`.

| Token | Valeur | Usage |
|---|---|---|
| `--color-bg` | `#12382b` | Fond |
| `--color-deep` | `#0b261d` | Panneaux, champs de saisie |
| `--color-line` | `#3c6354` | Bordures |
| `--color-cream` | `#f5ecd7` | Texte, sélection |
| `--color-soft` | `#bcd0c4` | Texte secondaire |
| `--color-ink` | `#14201b` | Texte sur crème |
| `--color-ink-soft` | `#4a5750` | Texte secondaire sur crème |
| `--color-red` | `#c5301f` | Abandon, suppression, remplacement (`.btn-danger`), volée annulée, « Loupé ». Jamais une autre action |
| `--color-button` | `#9cc4ac` | Boutons : fond du principal (libellé `--color-deep`), contour et libellé du secondaire |
| `--color-active` | `#2a6f9e` | Carte du joueur actif, jamais un bouton |
| `--color-undo` | `#51606b` | « Annuler » pendant la partie |
| `--color-pause` | `#a9d3ee` | « Mettre en pause » |
| `--color-series-1` à `-8` | `#4da3ff` `#ff7f2a` `#ffb0e4` `#ffe14d` `#a78bfa` `#8ee66b` `#ff6f91` `#5fe0e0` | Couleur d'un joueur dans les statistiques (puce `.player-dot`, ligne du graphique), par ordre de création. Distinctes aussi pour un daltonien. Dès le neuvième joueur : puce creuse et ligne en tirets |

- Barlow Condensed 600 et 700 pour titres et scores, Barlow 400 à 600 pour le texte, chiffres tabulaires
- Les listes de joueurs restent sur une seule colonne, aussi en paysage.
- Deux styles de boutons : `.btn` secondaire (contour, sans fond), `.btn.btn-main` principal (fond clair). Seuls les champs ont un fond foncé. `.btn-danger` pour ce qui efface
- Cartes des joueurs de même taille sur iPad ; l'actif se distingue par la couleur et un libellé. Sur iPhone, l'actif en grand et les autres en tuiles, dans l'ordre de passage
- Actions répétées dans une liste : bouton icône (`app-icon`, `.btn-icon`) avec `aria-label`
- Boutons de 48 px au minimum (sur l'écran de jeu de l'iPhone : 44 px, 38 px sur un petit écran ou couché), contrastes 4.5:1, pas d'emoji
- Questions qui interrompent : `<dialog>` modal. Action principale toujours visible

## PWA et iPadOS

- iPad : paysage 1133 x 744 en priorité, portrait utilisable. iPhone : droit en priorité, dès 375 x 667. Styles propres au téléphone par `@include phone` (`src/styles/phone.scss`). `viewport-fit=cover` et safe areas
- Rien ne dépasse la largeur de l'écran : `e2e/mise-en-page.spec.ts` vérifie chaque écran en comparant `window.innerWidth` à la largeur de l'appareil
- iPadOS floute une dizaine de pixels sous la barre d'état : rien à toucher dans cette bande (`--clear-top`). Sur iPhone, le contenu commence juste sous l'îlot. `showSystemBars(page, insets)` simule les barres dans les tests
- Écran allumé par `navigator.wakeLock` pendant la partie, redemandé au retour au premier plan. Un refus ne bloque pas le jeu
- `navigator.storage.persist()` au premier lancement
- `SwUpdate` : ne jamais recharger l'application pendant une partie. Hors ligne, `checkForUpdate()` répond `false` comme si l'application était à jour : ne l'affirmer qu'après `NO_NEW_VERSION_DETECTED`
- Export par feuille de partage si `canShare`, sinon ou en cas d'échec téléchargement (`FileShareService`). Tout nouveau champ stocké s'ajoute à `db/backup-format.ts`, qui valide l'import champ par champ

## Tests

- Vitest obligatoire sur `game/`, datastores, repositories et services
- Nommage : `<méthode> when <condition> should <attendu>` ; sujet sous test : `sut`
- Playwright : un parcours au minimum par itération, contre le build servi sous `/Darts-Scoring/`, traces désactivées
- Un test de garde est prouvé : il échoue sur le code fautif avant d'être validé
- Captures de tous les écrans touchés, regardées puis envoyées à l'utilisateur

## Principes et sécurité

- KISS, YAGNI, DRY à la troisième répétition, changements minimaux
- Pas de `bypassSecurityTrust*`. Jamais de secret ni de sauvegarde personnelle dans le dépôt
- Migration Dexie seulement si un index change ; format d'export versionné

## Workflow

1. Relire la tranche au § 10 de la description et la maquette
2. Coder, tests Vitest, parcours Playwright
3. `npm run lint`, `npm test`, `npm run build:pages`, `npm run e2e` (deux passages)
4. Commit et push sur une branche `claude/*`, pull request vers `main` avec un scénario de recette
5. Fusion par l'utilisateur, déploiement, recette sur l'iPad

- Version `<majeure>.<évolution>.<correctif>` dans `app/package.json`, affichée dans Réglages
- À chaque PR : § 11 de la description, et ce fichier si une convention change
- Commits : `type(scope): description`. Types : feat, fix, refactor, docs, test, chore. Scopes : jeu, joueurs, stats, reglages, db, pwa, ci, docs, maquette
- Pas de force-push sur `main`, pas de `--no-verify`
- `npm run build:pages` construit sous `/Darts-Scoring/` et copie `index.html` en `404.html` pour les routes profondes. Le commit affiché dans Réglages vient de `BUILD_COMMIT`
- `npm run icons` régénère icônes et écrans de lancement
- `@playwright/test` reste épinglé à la version du Chromium préinstallé dans le conteneur de Claude (1.63.0)
- `e2e/helpers.ts` : `startGame()` et `throwDarts(page, 'T20 5 D16')` touchent le tableau de chiffres
- `restore(page, noms, parties)` de `e2e/helpers.ts` remplit les statistiques par un import, sans jouer
- `src/test-setup.ts` charge `fake-indexeddb` pour tous les tests unitaires
- `saved(page)` avant tout `goto` ou `reload` qui suit une écriture, `toHaveCount` avant de mesurer une liste : sinon le test échoue une fois sur plusieurs
- Tout nouvel écran s'ajoute à `e2e/mise-en-page.spec.ts`
- URL : https://franko-devmaster.github.io/Darts-Scoring/ (Pages à activer une fois, source « GitHub Actions »)

## Collaboration

Direct et concis, sans flatterie. Question ouverte : challenger. Consigne claire : exécuter, puis signaler un vrai problème s'il existe. Message dicté brouillé : reformuler en une phrase. Fin de livraison : fait, vérifié et comment, à vérifier sur l'iPad, limites.
