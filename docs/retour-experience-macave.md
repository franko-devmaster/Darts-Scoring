# Retour d'expérience Ma Cave

À déposer dans le nouveau dépôt sous `docs/retour-experience-macave.md`. Ce document transmet à Claude Code ce qui a été appris en construisant **Ma Cave** : la méthode, les décisions d'architecture, les patrons d'intégration de Claude, les pièges rencontrés et leurs parades. Il sert de point de départ ; ce n'est pas une spécification à recopier.

Règle de lecture : tout ce qui est propre au vin (cépages, garde, grand cru, accords mets-vins) est un **exemple**. Ce qui se transpose, ce sont les mécanismes.

---

## 1. Ma Cave en bref

- **Vision.** Application mobile personnelle de gestion de cave à vin, augmentée par Claude. Un seul utilisateur, un iPhone 16 Pro, en français.
- **Fonctions.** Inventaire par photo d'étiquette ou description lue par Claude ; dégustations notées qui nourrissent un profil de goûts ; verdict sur un vin vu en magasin ; accord avec un plat à partir de la cave ; liste de souhaits ; conseil par vin.
- **Forme.** PWA Angular installée sur l'écran d'accueil, sans backend. Données dans IndexedDB sur le téléphone, export et import JSON. API Claude appelée directement depuis le navigateur avec la clé de l'utilisateur. Hébergement GitHub Pages.
- **Résultat.**
  - v1 livrée en 8 itérations (0 à 7), puis des évolutions de 0.8 à 0.14 issues de la recette, soit 18 pull requests fusionnées.
  - Environ 320 tests unitaires Vitest et environ 60 parcours Playwright, rejoués à chaque PR.
  - Coût d'API estimé à moins de 2 USD pour 60 appels par mois.

---

## 2. La méthode qui a fonctionné

### 2.1 Avant la première ligne de code

1. **Description fonctionnelle** dans `docs/01-description-fonctionnelle.md`, avec cette structure :
   - vision ;
   - périmètre v1 ;
   - exigences fonctionnelles numérotées (E1… avec F1.1…) ;
   - exigences non fonctionnelles ;
   - modèle de données ;
   - intégration Claude, avec les coûts ;
   - stack et hébergement : la décision, le **pourquoi pas** des alternatives, et **ce que ce choix coûte, dit clairement** ;
   - décisions prises ;
   - stratégie de test ;
   - plan d'itérations ;
   - avancement.
2. **Maquette** des écrans principaux avant de coder, avec un design system nommé : tokens de couleurs, typographie, règles. Elle a évité beaucoup d'allers-retours.
3. **CLAUDE.md** adapté au projet : stack, structure des dossiers, conventions, règles de design, intégration Claude, sécurité, tests, déploiement, workflow. C'est un **document vivant**, mis à jour dans chaque PR qui change une convention (voir l'annexe A).
4. **Aucune décision ouverte** au moment de lancer l'itération 0.

### 2.2 Le cycle d'une itération

1. Relire la tranche dans le plan (§ 10 de la description) et la maquette.
2. Code, puis tests Vitest sur toute la logique, puis au moins un parcours Playwright.
3. `npm run lint`, `npm test`, `npm run build:pages`, `npm run e2e`, deux passages des e2e pour repérer les tests instables.
4. Captures d'écran Playwright des écrans touchés, regardées puis envoyées à l'utilisateur.
5. Commit, push sur une branche `claude/*`, pull request vers `main` avec un scénario de recette.
6. Fusion par l'utilisateur, déploiement automatique sur GitHub Pages.
7. **Recette sur le vrai téléphone**, retours dans la conversation, corrections dans la PR suivante, ou dans la même si elle n'est pas encore fusionnée.

Règles associées :

- **Une itération = une tranche verticale** utilisable seule sur le téléphone. Une fonction sans IA est utile dès l'itération 1 ; le connecteur Claude arrive tôt, parce qu'il conditionne le reste.
- **Version** `0.<itération>.<correctif>` dans `package.json`, affichée dans Réglages. On sait ainsi quelle version on recette.
- **Documentation à jour dans chaque PR** : ligne d'avancement, CLAUDE.md si une convention change.
- **Si la PR précédente n'est pas fusionnée**, les retours sur le même sujet s'ajoutent à sa branche. Sinon on repart de `main`.

### 2.3 Mode de collaboration

- Style direct et concis, sans flatterie. Dire quand c'est faux, et dire quand on ne sait pas.
- **Question ouverte ou décision en cours** : Claude joue le sparring partner. Il challenge, cherche les angles morts et propose des contre-arguments.
- **Consigne claire** : Claude exécute d'abord, puis ajoute une remarque critique à la fin si un vrai problème existe.
- Les demandes dictées à la voix sont souvent brouillées : Claude reformule son interprétation en une phrase avant ou avec la livraison, et la signale.
- En fin de livraison : ce qui a été fait, ce qui a été vérifié et comment, ce qui reste à vérifier sur le téléphone, et les limites assumées.

---

## 3. Décisions d'architecture réutilisables

| Couche | Choix Ma Cave | Pourquoi | Coût accepté |
|---|---|---|---|
| Application | Angular 22 zoneless, standalone, signals, OnPush, TypeScript strict, SCSS | Stack maîtrisée par l'utilisateur, conventions reprises d'un projet antérieur (AquaPlan) | — |
| Forme | PWA installée sur l'écran d'accueil | Pas de Xcode, pas de compte développeur, chaque itération est testable par une URL et vérifiable par Claude dans son conteneur | Service worker parfois capricieux sur Safari iOS |
| Données | IndexedDB via Dexie 4, une base, migrations versionnées | Base embarquée, lecture instantanée, fonctionnement hors ligne natif, aucun serveur | Un seul appareil, pas de synchronisation : export JSON obligatoire et rappel après 30 jours |
| Sauvegarde | Export et import JSON complets, en mode « remplacer » ou « fusionner » | Copie lisible, restaurable | Discipline de l'utilisateur |
| IA | `@anthropic-ai/sdk` depuis le navigateur (`dangerouslyAllowBrowser: true`), clé saisie dans Réglages | Supprime le seul composant qui aurait justifié un backend | Clé sur le téléphone : clé dédiée, limite de dépense, révocable |
| Hébergement | GitHub Pages par GitHub Actions à chaque fusion sur `main` | Statique, gratuit, HTTPS, aucune maintenance | Dépôt public sur un compte gratuit |
| i18n | `@ngx-translate`, traductions embarquées, une langue en v1, clés prêtes pour les autres | Pas de requête réseau, fonctionne hors ligne | — |
| UI | CSS maison à partir des tokens de la maquette, sans Material ni Bootstrap | Identité propre, poids léger | Plus de CSS à écrire |
| Tests | Vitest via `ng test` (jsdom, `fake-indexeddb`) ; Playwright sur le profil iPhone rendu par Chromium | Exécutables dans le conteneur de Claude à chaque itération | Le vrai Safari n'est validé que sur le téléphone |

Patrons de code qui ont tenu dans la durée :

- **Datastore pattern** : une classe par agrégat (`XxxDatastore`), état en signals, persistance par des repositories Dexie, aucun appel Dexie depuis un composant. Les composants de page n'ont pas de logique métier.
- **Logique pure dans `utils/`** (calculs de stock, filtres, recadrage d'image, pluriels…), testée en Vitest sans Angular.
- **Formulaires** : Reactive Forms typés. Contrôles réutilisables en `ControlValueAccessor`.
- **Pas de `any`** : `unknown` et des type guards. Lint angular-eslint avec OnPush et `no-explicit-any` en erreur.

---

## 4. Intégration de Claude : patrons

### 4.1 Structure

- Un seul `ClaudeService`. Un fichier par cas d'usage dans `src/app/ai/`, qui expose une fonction `xxxRequest()` renvoyant un `StructuredRequest` : système, contenu, schéma, effort, parseur.
- SDK chargé à la demande, par import dynamique, pour alléger le bundle initial.
- **Sorties structurées systématiques** : `output_config.format` avec un schéma JSON strict, jamais de parsing de texte libre. Règles de schéma :
  - toutes les propriétés dans `required` et `additionalProperties: false` ;
  - nullabilité par `anyOf` avec `{ "type": "null" }` ;
  - pas de `minimum` ni de `maximum` : le **parseur** contrôle les bornes et met à null une valeur hors bornes.
- **Effort** `low` pour l'extraction et les textes courts, `medium` pour la synthèse et le raisonnement. On ne le relève qu'avec des mesures à l'appui.
- `fallbacks: "default"` (beta `server-side-fallback-…`) : un refus est rejoué côté serveur sur un modèle de repli.
- **Test de clé** par `models.retrieve` : aucun texte généré, rien de facturé. La clé n'est enregistrée qu'après un test réussi.
- **Erreurs** classées par les classes typées du SDK (`classifyError`), jamais par le texte du message. Cas traités : réseau, 401 (renvoi vers Réglages), 429, `stop_reason`, refus.
- **Contexte** : inventaire résumé et profil en tête, comme préfixe stable ; la requête variable en fin.
- **Images** : JPEG redimensionné côté client à 1 280 px de grand côté, jamais l'original. PDF envoyé en bloc `document`.

### 4.2 Maîtriser coûts et appels

- **Mémoriser les résultats d'IA** sur l'objet concerné (par exemple le conseil sur le vin) et ne les redemander que si les entrées changent : fonction `isXxxFresh()`, basée sur `updatedAt`, l'année ou le fichier joint.
- `updatedAt` **ne change que si un champ descriptif change réellement**. Sinon, chaque enregistrement relance l'IA pour rien. Les fichiers joints et la mise en cache d'un résultat d'IA ne le modifient pas non plus.
- **Recalcul seulement si les données sources ont changé** : le profil garde une signature des dégustations utilisées, et `refreshIfStale()` n'appelle Claude que si elle a changé, jamais à l'ouverture de l'écran.
- **Réutiliser un résumé plutôt que renvoyer un fichier** : le PDF d'un vin est résumé une fois ; les autres cas d'usage reçoivent le résumé.
- **Ajouter des champs à un appel existant plutôt que créer un appel** : l'affinité et le « grand cru » sont deux champs de plus dans le conseil.
- **Traitement de masse** (« réévaluer toute la cave ») : confirmation affichant le nombre d'appels, un appel à la fois, progression visible, arrêt à la première erreur.
- **Le parseur ne garde que des identifiants présents dans le contexte envoyé.** Un élément inventé par le modèle est écarté sans erreur.
- **Les corrections de l'utilisateur priment** : appliquées localement tout de suite, puis envoyées à Claude comme prioritaires.
- **Calibration** : les verdicts suivis d'un achat puis d'une note sont renvoyés à Claude dans les verdicts suivants.

### 4.3 Tester sans appel réel

- Vitest : un client factice (`testing/fake-claude.ts`) qui lève les **vraies** classes d'erreurs du SDK. Une erreur se simule par `throw`, pas par un `return`.
- Playwright : `e2e/claude-mock.ts` intercepte `api.anthropic.com`, avec `serviceWorkers: 'block'`, car le service worker relaie les requêtes hors de portée de l'interception.
- Quand plusieurs cas d'usage s'enchaînent dans un parcours, le mock dispatche sur une phrase distinctive du prompt système.

---

## 5. Pièges rencontrés et parades

### 5.1 iOS, Safari et PWA

| Piège | Parade |
|---|---|
| Le conteneur qui défile est `main`, pas la fenêtre : le routeur ne gère pas la position de défilement | `ScrollService` : en haut à chaque navigation ; position rendue au retour, qu'il vienne du bouton du navigateur ou d'un lien d'un écran enfant vers son parent (`isReturnToParent`) |
| Après un enregistrement qui reste sur l'écran, la confirmation est hors de vue et le clavier reste ouvert | `toTop()` : retirer le focus, attendre `afterNextRender` puis `requestAnimationFrame`, régler `scrollTop = 0` |
| Défilement animé interrompu par iOS quand la hauteur du contenu change | Pas de défilement animé |
| **Page plus large que l'écran** (539 px au lieu de 402) : les cases radio masquées héritaient de `input { width: 100% }` d'un composant. Résultat : écran décalé ou dézoomé | `.visually-hidden` impose sa taille en `!important`. Un parcours e2e vérifie sur **chaque écran** que `window.innerWidth` égale la largeur de l'appareil : quand un élément déborde, le navigateur mobile élargit toute la page, donc comparer `scrollWidth` à `innerWidth` ne détecte rien |
| `<dialog>` en feuille basse avec `width: 100%` et marges intérieures : débordement à droite | `inset: auto 0 0; width: auto; max-width: none; margin: 0; box-sizing: border-box` |
| Le service worker intercepte les requêtes à l'API en test | `serviceWorkers: 'block'` dans les parcours qui simulent Claude |
| Écran de lancement iOS | `apple-touch-startup-image` à la taille exacte de l'appareil (1206 × 2622 pour l'iPhone 16 Pro), généré par script |
| Mise à jour de la PWA | `SwUpdate`, vérification au retour au premier plan, version affichée dans Réglages |
| Stockage évincé par le système | `navigator.storage.persist()` au premier lancement, rappel d'export |

### 5.2 Android

| Piège | Parade |
|---|---|
| Chrome Android refuse de partager un fichier `.json` par `navigator.share` | `canShare`, sinon téléchargement. Tout échec de partage autre qu'une annulation bascule aussi vers le téléchargement, au lieu d'une erreur muette |
| URL `blob:` libérée après 1 s : le gestionnaire de téléchargements Android lit le fichier après coup, et les gros exports échouent | URL gardée 60 s. Message « Export téléchargé… dossier Téléchargements » et erreur visible |
| Pas d'appareil Android pour tester | Parcours e2e sur le profil Pixel 7, avec `navigator.share` simulé en échec |

### 5.3 Angular

- Un `<form>` sans `ReactiveFormsModule` n'a pas de `ngSubmit` : écouter `(submit)` avec `$event.preventDefault()`.
- Un pipe est interdit dans un host binding : passer le libellé dans le template.
- `withComponentInputBinding()` lie les paramètres de route, les query params **et** les `data` de route aux `input()`. Pratique pour un mode de page (`/ajouter/souhait` avec `data: { wish: true }`) ou une vue gardée dans l'adresse (`?vue=souhaits`).
- `router.currentNavigation()` est un signal. On peut le lire dans le constructeur d'une page pour récupérer un `state` transmis, comme une confirmation « Dégustation enregistrée ».
- État de vue de session (filtres, recherche) dans un service racine : on le retrouve au retour d'une fiche. Ce qui doit survivre au retour par le bouton du navigateur ou au partage d'un lien va dans l'adresse.

### 5.4 Données et export

- Photos en `ArrayBuffer` dans la table `photos`, exportées en base64. Un `ArrayBuffer` passé à `JSON.stringify` devient `{}` : tout champ binaire ajouté plus tard, comme une vignette, doit être exclu de l'export ou encodé.
- **Champs dérivés dans l'export** (stock, dernier prix) pour qu'un humain lise le JSON, puis **retirés à l'import** : les mouvements restent la source.
- Stock = somme des mouvements. Une correction manuelle devient un mouvement `correction`, jamais un écrasement.
- Champs ajoutés après coup : rendus optionnels, sans index Dexie, donc sans migration. Une migration de schéma n'intervient que si un index change, et on exporte avant.

### 5.5 Tests Playwright

- Profil `iPhone 16 Pro` rendu par Chromium. WebKit n'est pas utilisé : le vrai Safari est validé sur le téléphone.
- Toucher le `label`, pas l'`input` masqué. Utiliser `exact: true` quand un libellé est contenu dans un autre.
- Attendre la confirmation **propre** à l'action, pas un message générique déjà affiché.
- Avec les transitions de vue, attendre le titre du nouvel écran avant de remplir un champ : sinon le remplissage part dans l'ancien écran.
- Un test de garde doit être **prouvé** : le faire échouer sur l'ancien code avant de le valider.
- Jeux de données par l'import d'une sauvegarde (`importBackup`) plutôt que par l'interface.
- **Tour en captures** de tous les parcours, en script jetable non commité, pour une revue UX : il a révélé des défauts invisibles aux tests fonctionnels.

---

## 6. Patrons UX validés en recette

- **Action principale à portée de pouce** : barre collée en bas (`position: sticky; bottom: 0`) pour l'enregistrement des formulaires longs et pour la décision en magasin.
- **Question qui interrompt un parcours** (doublon détecté) : feuille `<dialog>` modale qui monte du bas, jamais un bloc en bas de page.
- **Confirmation visible après chaque action**, avec « Annuler » quand l'action est réversible (une bouteille ouverte, un achat).
- **Boutons explicites** : verbes et objets (« Ouvrir une bouteille », « Ajouter une bouteille ») plutôt que des raccourcis (« + 1 acheté »). Lien souligné réservé à la navigation secondaire.
- **Pluriels** par une fonction (`pluralKey`) et des clés `one` / `other`, jamais « (s) ».
- **Indicateurs compacts dans les listes** : puce de couleur sous le nombre, icônes à gauche dans un ordre fixe, sans colonnes réservées. Libellés complets sur la fiche détaillée.
- **Filtres combinables par groupe** : OU dans un groupe, ET entre groupes, « Tous » efface tout, et les filtres sont gardés au retour d'une fiche.
- **Reconnaissance visuelle** : vignette recadrée de la photo dans la liste, plus parlante qu'un nombre.
- **Visionneuse plein écran** pour les photos et PDF, sur fond clair, actions en bas.
- **L'IA est signalée** par une icône et un libellé (« Conseil », « Verdict »), jamais par une interface de chat.
- **Tout est éditable après coup**, y compris les données dérivées comme le stock et le prix.

---

## 7. Ce qu'il faut faire dès le départ, cette fois

Ces points ont été ajoutés en cours de route sur Ma Cave. Les prévoir dès l'itération 0 évite des reprises :

1. **Parcours e2e de garde contre le débordement horizontal**, sur chaque écran.
2. **Barre d'action collante** pour les formulaires longs, et feuilles modales pour les interruptions.
3. **Pluriels** par clés `one` / `other` dès les premières chaînes.
4. **`updatedAt` modifié seulement sur un vrai changement**, avant le premier appel d'IA mémorisé.
5. **Position de défilement et état de vue** (filtres, onglet) gardés au retour d'un écran de détail.
6. **Export** : champs dérivés lisibles, binaires exclus ou encodés, test aller-retour.
7. **Export sur Android** (téléchargement de repli) si l'application peut être utilisée hors iPhone.
8. **Tour en captures** de tous les écrans à chaque itération, en plus des tests.
9. **Liste de souhaits ou état « pas encore possédé »** : prévoir dès le modèle de données qu'un objet puisse exister sans stock.

---

## 8. Gabarit de démarrage

Livrables de la phase 0, avant tout code :

1. `docs/01-description-fonctionnelle.md`, avec la structure du § 2.1.
2. Maquette des écrans principaux et design system nommé (tokens, typographie, règles d'accessibilité : cibles de 44 px, contrastes 4.5:1).
3. `CLAUDE.md` du nouveau projet, en partant de l'annexe A :
   - remplacer Overview, Domaines fonctionnels, design system, Intégration Claude (cas d'usage), URL et nom du dépôt ;
   - garder les sections Conventions, PWA, Sécurité, Principes, Tests, Déploiements et Workflow, en retirant ce qui est propre au vin ;
   - ne reporter les conventions de la section « Pour tout le code » qui décrivent des fonctions de Ma Cave (indicateurs, liste de souhaits, vignettes) que si le nouveau projet a l'équivalent.
4. Plan d'itérations en tranches verticales, chacune avec un scénario de recette sur le téléphone.

---

## Annexe A — CLAUDE.md final de Ma Cave (version 0.14)

Copie conforme du fichier du dépôt Ma Cave. À **adapter**, pas à recopier tel quel.

````markdown
# Ma Cave — Project Instructions

## Overview

Ma Cave est une application mobile personnelle de gestion de cave à vin, augmentée par Claude. Un seul utilisateur, un iPhone 16 Pro, français. Elle stocke les vins de la cave, les dégustations et un profil de goûts ; Claude lit les étiquettes, juge un vin inconnu en magasin, propose l'accord avec un plat et synthétise les goûts.

Pas de backend. L'application est une PWA Angular installée sur l'écran d'accueil ; les données vivent sur le téléphone (IndexedDB) avec export et import JSON ; l'API Claude est appelée directement depuis l'application avec la clé de l'utilisateur.

Documents de référence :

- `docs/01-description-fonctionnelle.md` — périmètre, exigences, modèle de données, stack, plan d'itérations
- Maquette (7 écrans) : https://claude.ai/artifact/Q2iFq9qLcrrZuZPZXdjcY2

## Domaines fonctionnels

- Cave — liste groupée par couleur, filtres, recherche, fiche vin, stock (+1 acheté, −1 ouvert), à boire
- Ajouter — photo d'étiquette lue par Claude ou description libre, confirmation manuelle, référentiels pays / régions / cépages
- Dégustations — note 1 à 5, descripteurs aimés et gênants, commentaire, à racheter
- Profil de goûts — synthèse par Claude, cinq axes, cépages favoris, à éviter, corrections utilisateur
- Magasin — verdict d'affinité pour un vin inconnu, raisons + / − / i
- Accords — plat → choix principal dans la cave, alternatives, écartés
- Réglages — clé API Claude, export / import JSON, langue

## Tech Stack

- Frontend : Angular 22 zoneless (standalone + signals + OnPush), TypeScript 6 strict, SCSS, PWA (`@angular/pwa`, service worker). Node 22.22.3 ou plus récent
- UI : CSS maison à partir des tokens de la maquette. Pas d'Angular Material, pas de Bootstrap. Polices auto-hébergées via `@fontsource` (disponibles hors ligne)
- Forms : Reactive Forms typés. Pas de ngx-formly
- Stockage : IndexedDB via Dexie 4, une base `macave`, export / import JSON complet (vins, mouvements, dégustations, profil, verdicts, accords, photos en base64)
- IA : `@anthropic-ai/sdk` chargé à la demande (import dynamique) et appelé depuis le navigateur (`dangerouslyAllowBrowser: true`), modèle `claude-opus-5-5`, sorties structurées (`output_config.format` + schéma JSON strict), vision pour les étiquettes et les plats
- i18n : `@ngx-translate` 18, traductions embarquées dans le bundle (`src/i18n/fr.json`, chargeur `BundledTranslateLoader`), français complet en v1, clés prêtes pour de / en, locale fr-CH
- Tests : Vitest via `ng test` (jsdom, `fake-indexeddb`) pour la logique ; Playwright pour les parcours, avec le profil `iPhone 16 Pro` rendu par Chromium (viewport, user agent, tactile). WebKit n'est pas utilisé : le vrai Safari est validé sur le téléphone
- Lint : angular-eslint, OnPush et `no-explicit-any` en erreur
- Build / déploiement : GitHub Actions → GitHub Pages (site statique). Aucun conteneur, aucune base serveur

## Solution Structure

```
app/                         Projet Angular (racine du workspace Angular)
  src/build-info.ts          Version, commit, date de build (réécrit en CI par scripts/write-build-info.mjs)
  src/i18n/fr.json           Traductions
  src/app/
    pages/                   Un dossier par écran : cave/, fiche/, modifier/, ajouter/, noter/, accords/, magasin/, gouts/, reglages/
    components/              Composants partagés : tab-bar, page-header, empty-state, add-mode-switch, wine-row, label-thumb, badge-icon, wine-form, color-dot, label-photo, info-attachment, media-viewer, score-picker, chip-group, tasting-list, wine-advice
    datastore/               Classes signal-based : WineDatastore, ReferenceDatastore, SettingsDatastore, AddWineDatastore, TastingDatastore, ProfileDatastore, PairingDatastore, VerdictDatastore, AdviceDatastore
    services/                ClaudeService (appels IA), BackupService (export/import), PhotoService (redimensionnement + lecture), ScrollService (défilement), NetworkService (en ligne / hors ligne), AppUpdateService, StoragePersistenceService, FileShareService, ThumbnailService, CellarViewState
    db/                      Dexie : schema.ts (tables, versions), repositories (wine, photo, tasting, profile, pairing, verdict, reference, settings)
    models/                  Types et enums du domaine
    ai/                      Prompts, schémas JSON de sortie, parseurs
    testing/                 Utilitaires de test (base Dexie isolée, fixtures)
    pipes/ directives/ utils/ constants/
  src/styles/                tokens.scss (couleurs, typographie, espacements), base.scss
  e2e/                       Tests Playwright, un fichier par itération, helpers.ts, claude-mock.ts (API simulée), static-server.mjs (sert le build sous /MaCave/ comme Pages)
  scripts/                   write-build-info.mjs, generate-icons.mjs
docs/                        Description fonctionnelle et décisions
.github/workflows/           ci.yml (lint + tests + build + déploiement Pages)
```

## Conventions Angular

### Pour tout le code

- Standalone components, pas de NgModules
- Signals partout : `signal()`, `computed()`, `input()`, `output()`, `linkedSignal()` si besoin
- Contrôle de flux `@if` / `@for` / `@switch` uniquement
- `inject()` au lieu de l'injection par constructeur
- `ChangeDetectionStrategy.OnPush` obligatoire
- Jamais `any` — `unknown` + type guards, ou types propres
- `takeUntilDestroyed`, `viewChild`, `resource()` ou `forkJoin` pour l'asynchrone
- Datastore pattern : une classe par agrégat dans `datastore/`, état en signals, persistance via les repositories Dexie, aucun appel Dexie depuis un composant
- Composants de page sans logique métier : ils lisent les datastores et appellent leurs méthodes
- Indicateurs de la liste (`badge-icon`) : puce sous le nombre de bouteilles, rouge `--color-soon` ou verte `--color-ready`, selon `readiness()` (fin de garde, puis état du conseil, puis début de garde), qui alimente aussi le compteur « à boire » ; à gauche du nombre, étoile puis couronne, sans colonne réservée. Sur la fiche, `wineBadges()` liste les mêmes indicateurs avec libellé, à droite du millésime. `starWineIds` dans `WineDatastore` (moyenne des notes ≥ 4, sinon `advice.affinity` ≥ 8) ; `isGrandCru` = `advice.grandCru`, l'évaluation de Claude, jamais le nom. Filtres `CellarFilters` (`utils/cellar-filters.ts`) : couleur, moment, goût ; OU dans un groupe, ET entre groupes. Aucun appel dédié : tout vient des données locales et du conseil de fiche
- Liste de la cave : vignette d'étiquette (`label-thumb`, `ThumbnailService`) recadrée par `labelCrop()` (heuristique, sans Claude), enregistrée dans `Photo.thumbnail` à la première demande et jamais exportée ; millésime après le nom. Filtre « Dégustés » (`CellarFilters.drunk`, `WineDatastore.drunkWineIds` : ouverture ou dégustation), qui fait entrer les vins épuisés dans la liste. Filtres, recherche et épuisés dépliés vivent dans `CellarViewState` (session) pour être retrouvés au retour d'une fiche
- Liste de souhaits : `Wine.wishlist`, créé par `createWish` sans mouvement de stock ; `/ajouter/souhait` (formulaire en mode `wish`, sans quantité ni prix) ; vue `?vue=souhaits` de la Cave ; toute entrée de bouteilles (`addMovement` avec delta > 0) retire le vin de la liste. Issue de verdict `souhait`
- Boutons d'action principaux à portée de pouce : barre collante en bas (`position: sticky; bottom: 0`) pour l'enregistrement des formulaires vin et la décision en magasin ; les questions qui interrompent un parcours (doublon) en feuille `<dialog>` modale, jamais en bas de page
- Rien ne doit dépasser la largeur de l'écran (iOS décale ou dézoome la page) : `.visually-hidden` impose sa taille en `!important`, et `e2e/mise-en-page.spec.ts` vérifie chaque écran
- Pluriels par `pluralKey()` et des clés `one` / `other`, jamais « (s) »
- Modifier le vin : tous les champs sont éditables, y compris le stock en cave et le prix payé. Le stock est la somme des mouvements : un écart devient un mouvement `correction`, le prix corrige le dernier achat (`setLastPrice`). `update` ne change `updatedAt` que si un champ descriptif change
- Nommage : `XxxPage`, `XxxComponent`, `XxxDatastore`, `XxxService`, `XxxRepository` ; fichiers en kebab-case
- Couleurs et tailles uniquement via les tokens de `src/styles/tokens.scss` — pas de hex dans les composants
- Le conteneur qui défile est `main.content`, pas la fenêtre : passer par `ScrollService` (`toTop()` après un enregistrement qui reste sur l'écran ; le service remet en haut à chaque navigation et rend la position au retour, bouton du navigateur ou lien d'un enfant vers son parent, `isReturnToParent`). Pas de défilement animé : iOS l'interrompt quand la hauteur du contenu change
- Transitions entre écrans par `withViewTransitions()`, désactivées par `prefers-reduced-motion`
- Un `<form>` sans `ReactiveFormsModule` n'a pas de `ngSubmit` : écouter `(submit)` avec `$event.preventDefault()`
- Contrôles de saisie réutilisables (score-picker, chip-group) en `ControlValueAccessor`, branchés par `formControlName` ; boutons radio et cases natifs masqués visuellement, le libellé sert de cible tactile (en Playwright, toucher le `label`, pas l'`input`)

### Design system « Étiquette »

- Fond blanc `#FFFFFF`, surface secondaire `#F3F1EC`, encre `#17120F`, texte atténué `#6B625B`, filet `#ECE8E1`, bordure `#E3DED6`
- Un seul accent : bordeaux `#7A1F2E`, pour l'action principale, les notes et le signal IA. Exception voulue par l'utilisateur : puces d'état de la cave, rouge `#C62828` (à boire rapidement) et verte `#2E7D32` (prêt à boire), toujours avec un libellé accessible
- Couleurs de vin : rouge `#7A1F2E`, blanc `#D4A72C`, rosé `#E08A9B`, bulles `#4F7F96`. Toujours accompagnées du libellé
- Typographie : Barlow Condensed 600 / 700 pour titres et millésimes ; Inter 400 / 500 / 600 pour le texte ; IBM Plex Mono 400 / 500 en capitales espacées pour les étiquettes de champ
- Cibles tactiles 44 px au minimum, contrastes 4.5:1, pas de barre d'état simulée, pas d'emoji, icônes SVG en trait
- L'IA est signalée par l'icône étincelle et le libellé « Conseil » ou « Verdict », jamais par un chat

### PWA / iOS

- Installable sur l'écran d'accueil (manifest, icônes, `apple-mobile-web-app-capable`, `viewport-fit=cover`, safe areas via `env(safe-area-inset-*)`). Écran de lancement `apple-touch-startup-image` pour l'iPhone 16 Pro (1206 × 2622), généré par `scripts/generate-icons.mjs` ; un autre modèle d'iPhone demande sa propre taille
- Photo via `<input type="file" accept="image/*" capture="environment">`, redimensionnée côté client à 1 280 px de grand côté en JPEG avant stockage et envoi
- Deux fichiers par vin, tous deux dans la table `photos` : la photo Bouteille (`labelPhotoId`) et la fiche info (`infoAttachmentId`, image à 2 048 px ou PDF de 10 Mo au plus, choisi sans `capture` pour accéder à Fichiers). Ajouter ou remplacer un fichier ne modifie pas `updatedAt`. Toucher la photo Bouteille l'ouvre dans la visionneuse plein écran partagée (`media-viewer`, fond blanc, croix de fermeture, actions projetées en bas avec `viewerAction class="btn"`), d'où on la remplace ; sans photo, toucher ouvre l'appareil photo
- Service worker activé, y compris sur Safari iOS : vérifier à chaque itération que l'installation et la mise à jour fonctionnent ; en cas de problème, désactiver par userAgent comme sur AquaPlan et le documenter ici
- Export : chaque vin exporté porte aussi `bottles` et `lastPricePaid` (résumé lisible, ignoré à l'import). `FileShareService.deliver` tente la feuille de partage (iOS), sinon ou en cas d'échec télécharge le fichier (Android refuse de partager un `.json`) ; l'URL du fichier vit 60 s (`DOWNLOAD_URL_LIFETIME_MS`) pour le gestionnaire de téléchargements Android. Parcours `e2e/export-android.spec.ts` sur le profil Pixel 7
- IndexedDB est la source de vérité. Demander `navigator.storage.persist()` au premier lancement. Rappeler l'export si le dernier remonte à plus de 30 jours
- Consultation de la cave hors ligne ; les fonctions IA affichent un état explicite sans réseau

## Intégration Claude

- Un seul `ClaudeService` ; les prompts et schémas de sortie vivent dans `src/app/ai/`, un fichier par cas d'usage : `label-reading`, `store-verdict`, `pairing`, `taste-profile`, `wine-advice`. Chaque fichier expose une fonction `xxxRequest()` qui renvoie un `StructuredRequest` (système, contenu, schéma, effort, parseur)
- Appels via `client.beta.messages.create` avec `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) : un refus est rejoué côté serveur sur un modèle de repli
- Effort `low` pour l'extraction et les textes courts (étiquettes, descriptions, conseil de fiche), `medium` pour la synthèse et le raisonnement (profil de goûts, accords, verdict magasin) ; à relever seulement si la qualité le justifie, mesures à l'appui
- Schémas stricts : toutes les propriétés dans `required`, `additionalProperties: false`, nullabilité par `anyOf` avec `{ "type": "null" }`, pas de `minimum` / `maximum` (bornes contrôlées par le parseur, qui met à null une valeur hors bornes)
- Test de clé par `models.retrieve` : aucun texte généré, rien de facturé
- Erreurs classées par les classes typées du SDK (`classifyError`), jamais par le texte du message
- Toujours `output_config.format` avec un schéma JSON strict ; jamais de parsing de texte libre
- Contexte envoyé : inventaire résumé + profil, placés en tête comme préfixe stable ; la requête variable en fin
- Images : JPEG base64 redimensionné, jamais l'original
- Réutiliser plutôt que dupliquer : le verdict magasin imbrique `LABEL_READING_SCHEMA`, `parseLabelReading` et `LABEL_FIELD_RULES` ; `profileText` sert aux accords et au verdict
- Conseil de fiche : demandé une fois par vin, mémorisé sur le vin (`advice`), redemandé seulement après modification du vin, changement d'année ou changement de fiche info (`isAdviceFresh`) ; `setAdvice` ne modifie pas `updatedAt`. La photo Bouteille n'est jamais envoyée pour le conseil
- Réévaluer ma cave (Mes goûts) : `AdviceDatastore.reevaluateAll()` redemande le conseil des vins en stock, un par un, état `reevaluation` (fait / total / erreur), arrêt à la première erreur ; confirmation obligatoire, car un appel par vin
- Conseil de fiche : rend aussi `affinity` (0 à 10, null sans profil ni dégustation, consigne d'exigence) et `grandCru` (premier rang seulement, false dans le doute) ; un conseil sans ces champs est redemandé une fois (`isAdviceFresh`)
- Fiche info : envoyée avec la demande de conseil (bloc `document` pour un PDF, `image` sinon) ; Claude en rend un résumé (`infoSummary`) mémorisé avec le conseil. Les accords réutilisent ce résumé (`currentInfoSummary`) au lieu de renvoyer le fichier
- Calibration : chaque verdict suivi d'un achat (`boughtWineId`) puis d'une note est renvoyé à Claude dans les verdicts suivants (`calibrationText`)
- Le parseur ne garde que des identifiants de vins présents dans le contexte envoyé (en stock pour les accords) : un vin inventé ou épuisé est écarté sans erreur
- Gérer `stop_reason`, les erreurs réseau, les erreurs 401 (clé invalide → renvoi vers Réglages) et 429
- Le profil de goûts n'est recalculé qu'après une nouvelle dégustation ou une correction, jamais à l'ouverture : il garde la signature (`profileSignature`) des dégustations et corrections utilisées, et `refreshIfStale()` n'appelle Claude que si elle a changé. Les corrections de l'utilisateur s'appliquent localement tout de suite (`applyOverrides`) et sont envoyées à Claude comme prioritaires
- Tester la logique autour des appels (construction des prompts, parsing, erreurs) avec des réponses fixtures ; aucun appel réel dans les tests. Vitest : `testing/fake-claude.ts` (client factice, vraies classes d'erreurs). Playwright : `e2e/claude-mock.ts` intercepte `api.anthropic.com`, avec `serviceWorkers: 'block'` car le service worker relaie les requêtes hors de portée de l'interception

## Sécurité

Application personnelle, un seul utilisateur, mais la clé API a une valeur monétaire.

- La clé API est saisie dans Réglages et stockée dans IndexedDB sur l'appareil. Elle ne figure jamais dans le code, le dépôt, les logs ou l'export JSON
- Utiliser une clé dédiée à l'application avec une limite de dépense dans la Console Anthropic ; la révoquer si le téléphone est perdu
- Pas de `bypassSecurityTrust*`
- Les photos ne quittent l'appareil que vers l'API Anthropic, pour la durée de la requête
- Jamais commiter de secrets ; `.env` et fichiers locaux ignorés par Git

## Principes

- KISS — le plus simple qui marche
- YAGNI — uniquement ce qui est demandé maintenant
- DRY — extraire la duplication quand elle est prouvée (règle de trois)
- Changements minimaux — ne toucher que ce qui est strictement nécessaire
- Une itération = une tranche verticale testable sur le téléphone. Voir le plan dans `docs/01-description-fonctionnelle.md` § 10
- Version : `0.<itération>.<correctif>` dans `app/package.json`, affichée dans Réglages

## Tests

- Vitest obligatoire sur datastores, repositories, services, utilitaires et toute la couche `ai/`. Pas de logique sans test
- Nommage : `<méthode> should <attendu>` ou `<méthode> when <condition> should <attendu>`
- Sujet sous test : `sut`
- Playwright : un parcours par itération au minimum, profil `iPhone 16 Pro`, contre le build de production servi sous `/MaCave/` ; `npm run e2e` désactive les traces
- Sélecteurs Playwright : viser un lien d'onglet dans `navigation "Navigation principale"`, utiliser `exact: true` quand un libellé est contenu dans un autre, et attendre la confirmation propre à l'action (pas un message générique déjà affiché)
- Vérification manuelle de l'UI sur le vrai téléphone via l'URL GitHub Pages à la fin de chaque itération

## Déploiements

| Cible | URL | Build | Data |
|---|---|---|---|
| localhost (dev) | http://localhost:4200 | `cd app && npm start` (service worker inactif) | IndexedDB du navigateur |
| localhost (comme Pages) | http://localhost:4310/MaCave/ | `npm run build:pages && node e2e/static-server.mjs` | IndexedDB du navigateur |
| Téléphone en local | http://<ip-du-mac>:4200 (même Wi-Fi), ou tunnel HTTPS pour tester la PWA | `npm start -- --host 0.0.0.0` | IndexedDB de Safari |
| GitHub Pages | https://franko-devmaster.github.io/MaCave/ | push sur `main` → `.github/workflows/ci.yml` | IndexedDB du téléphone |

`npm run build:pages` construit avec `--base-href /MaCave/` et copie `index.html` en `404.html` pour les routes profondes. Pages doit être activé une fois dans les réglages du dépôt, source « GitHub Actions ».

### Workflow typique

```bash
# 1. Dev local
cd app && npm start
# 2. Lint et tests
npm run lint && npm test
npm run build:pages && npm run e2e
# 3. Commit + push
git add ...
git commit -m "feat(cave): ..."
git push -u origin <branche>
# 4. Pull request vers main → CI → GitHub Pages
# 5. Ouvrir l'URL Pages sur l'iPhone, forcer la mise à jour de la PWA si besoin
```

## GitHub

- Repo : https://github.com/franko-devmaster/MaCave
- Branche par défaut : `main`. Développement sur branches `claude/*`, fusion par pull request
- CI : `.github/workflows/ci.yml` (lint, tests, build, déploiement Pages)
- Pas de force-push sur `main`, pas de `--no-verify`

### Message de commit

- Format : `type(scope): description courte`
- Types : feat, fix, refactor, docs, test, chore
- Scopes : cave, ajouter, noter, gouts, accords, magasin, reglages, ai, db, pwa, ci, docs
- Terminer par la ligne Co-Authored-By demandée par le harness

### Avant de commit

- `git status` pour voir ce qui est staged
- Vérifier qu'aucune clé API ni photo personnelle ne part dans le dépôt

## Workflow Claude

Pas de suivi Jira ni de tests Xray. Tout reste dans Claude Code + GitHub.

Pour une itération :

1. Relire la tranche dans `docs/01-description-fonctionnelle.md` § 10 et la maquette
2. Écrire le code Angular et les tests Vitest ; un parcours Playwright
3. Lancer `npm run lint`, `npm test`, `npm run build:pages`, `npm run e2e`
4. Commit + push, pull request vers `main`
5. Test manuel sur l'iPhone, retours dans la conversation, corrections

Si bloqué :

- Service worker iOS : vider le site dans Réglages Safari, réinstaller la PWA
- Données : exporter le JSON avant toute migration de schéma Dexie ; les migrations sont versionnées dans `db/schema.ts`
- API Claude : vérifier la clé, la limite de dépense et le message d'erreur exact avant de toucher au code
````
