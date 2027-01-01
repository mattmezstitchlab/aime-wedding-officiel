# Rapport de stabilisation finale — AIME® Wedding (hors production)

Statut : **aucun déploiement en production, aucun push GitHub, aucune modification du domaine `lemondeaime.com` ni des DNS**. Direction artistique et design system conservés (Outfit exclusivement, blanc/lumineux, icônes plates, grands espaces, dock, interface pleine largeur, aucune nouvelle fonctionnalité décorative). Dissociation maintenue : bureau classique public, cadran uniquement sur `/cadran` protégé côté serveur.

## 1. Boutons du bureau (`Mariés`, `Prestataires`, `Invités`, applications supérieures, widgets, dock)

### Cause racine corrigée
Dans `DraggableDesktopItem` (`src/components/OSDesktop.tsx`), `setPointerCapture(e.pointerId)` était appelé **dès `pointerdown`** sur le `<div>` enveloppe. Cette capture retargetait `pointerup` vers le `<div>` plutôt que le `<button>` enfant : le `click` se synthétisait hors du bouton et l’`onClick` ne s’exécutait pas (dossiers non ouverts, comme sur les captures).

### Nouveau comportement implémenté
- **`pointerdown`** : aucune capture ; enregistrement de la position de départ et écoute temporaire sur `window` (`pointermove`, `pointerup`, `pointercancel`).
- **En dessous de 6 px** : aucun déplacement, aucune capture -> le clic natif se produit **immédiatement sur le bouton enfant**.
- **Au-delà de 6 px** : passage en mode déplacement, `setPointerCapture` appelé **à ce moment-là uniquement** sur l’élément courant (`data-drag-key`), position mise à jour et bornée au-dessus du dock ; `z-index` élevé pendant/après déplacement et zone centrale `os-free-center` en `pointer-events-none` pour que les icônes déplacées ne passent jamais sous un conteneur interceptant les clics ; `onPersist()` enregistre la nouvelle position.
- **Jamais d’ouverture après déplacement** : le clic pointeur (`detail > 0`) généré au relâchement d’un glisser est intercepté une seule fois en phase de capture (`onClickCapture` + `stopPropagation`/`preventDefault`), sans bloquer les clics clavier (`detail === 0`) ni les clics suivants. Échap annule un glisser en cours et restaure la position.
- **Trois dossiers et trois applications supérieures** : `DESKTOP_TOP_APPS` fixé à `['overview', 'budget', 'causality']` (Vue d’ensemble, Budget, Causalité — aucun doublon du guide AIME). Libellés des icônes élargis (`max-w-[110px]`). Bouton « Fermer » explicite ajouté au Launchpad avec `role="dialog" aria-label="Launchpad"`.

## 2. Trois vidéos du Hero : vérification d’accès réel vs rapatriement local

### Vérification externe réussie (preuves observées)
Les 3 fichiers Google Drive ont été vérifiés via l’outil de récupération externe (`web_fetch`, qui s’exécute hors du conteneur) :
1. `1c1lIXUrnYrDB8fJh6QTxMvTLSB-WFggd` : URL directe `https://drive.google.com/uc?export=download&id=…` redirigée vers `drive.usercontent.google.com/download?...` et renvoyant un **flux binaire MP4 réel** (en-tête `ftypisom`, codec `avc1` H.264), **2 626 127 octets lus**, miniature JPEG (`JFIF`) valide.
2. `1lBejkctoewKfCz0thPWMqC9vW28in90v` : MP4 réel, **2 552 433 octets lus**, miniature JPEG valide.
3. `1LFjsSuCBp9Nq0B4BM_AOYJfCxYzvfU9L` : MP4 réel, **2 571 980 octets lus**, miniature JPEG valide.

Conclusion d’accès : **les trois fichiers sont publics et accessibles en MP4 H.264**, légers (~2,5 Mio chacun, sous la limite Cloudflare Pages de 25 Mio par fichier).

### Limite réelle du conteneur : rapatriement local impossible ici
- Depuis le conteneur, `curl` échoue (`Could not resolve host: drive.google.com`, serveur DNS `169.254.0.1`) et l’accès IP direct TLS échoue (`SSL_ERROR_SYSCALL`) : le conteneur **n’a pas de réseau sortant**.
- `web_fetch` lit le fichier sur son backend externe mais ne renvoie que du texte tronqué (perte de bytes binaires) : impossible de reconstruire un MP4 binaire fidèle localement avec les outils disponibles.
- **`scripts/fetch-hero-videos.mjs` a été exécuté réellement dans le conteneur** : il s’est terminé avec **code 1** (`ÉCHEC … This operation was aborted`), **sans laisser de fichier `.part` ni `.mp4` partiel** et **sans modifier `public/videos/manifest.json`** (resté `mode: "drive"`, `localFilesAvailable: false`). Le script écrit uniquement dans des `.part` et ne bascule le manifeste en `mode: "local"` que si les 3 fichiers ont une signature `ftyp` valide et une taille plausible. Test en dossier temporaire avec réponses HTTP simulées : logique de succès et bascule de manifeste validée (**simulation**, pas un téléchargement réel).
- **Commande fournie au propriétaire (sur machine connectée)** : `node scripts/fetch-hero-videos.mjs` -> télécharge les 3 MP4 dans `public/videos/hero-1.mp4`, `hero-2.mp4`, `hero-3.mp4`, vérifie la signature MP4 et passe le manifeste en `mode: "local"` pour que le Hero serve ensuite les MP4 **en local** (fiable sur Cloudflare Pages, sans dépendance au comportement `Content-Disposition` de Drive).

### Intégration Hero implémentée et ce qui est vérifié / non vérifié
- Composant `src/components/landing/HeroVideos.tsx` placé **directement après les boutons** dans le Hero : **3 panneaux pleine largeur à la suite**, chacun en `<video loop muted playsInline autoPlay preload="metadata">` avec ralenti **`playbackRate = 0.5`** (`defaultPlaybackRate = 0.5` appliqué aussi à `loadedmetadata`/`playing`), lecture/pause automatique selon visibilité à l’écran (`IntersectionObserver`), respect de `accessibility.reduceMotion` (mise en pause et mention dédiée), `poster` local `/images/hero-wedding.webp` et **repli photo propre sur erreur réelle** avec message honnête « Vidéo distante inaccessible ici — photographie de secours ».
- **Titres et sous-titres provenant du texte du Hero réparti en trois parties** (chaque vidéo affiche les siens sur une carte nacre blanche lisible, sans filtre noir) :
  1. Titre « Trois années de recherche. » / sous-titre « Et si aimer commençait par comprendre ? »
  2. Titre « Dix-sept jours pour expérimenter ensemble. » / sous-titre « Une aventure qui commence avec vous. »
  3. Titre « Du 1er au 17 janvier 2027 » / sous-titre « AIME® Wedding — Expérimentation publique »
- **Limites claires** : l’URL directe Google Drive `uc?export=download` peut comporter des limitations de lecture native (en-têtes `Content-Disposition`, requêtes HTTP `Range` selon configuration Google). Comme le conteneur ne peut pas joindre Google Drive en navigateur, **la lecture réelle décodée des vidéos dans Chromium depuis Google Drive n’a PAS pu être exécutée ici** : nous ne la déclarons donc pas réussie. La vérification effectuée porte sur l’accès HTTP distant des fichiers MP4 via l’outil externe, la structure DOM/attributs, la logique `playbackRate=0.5` (testée avec API média simulée explicitement identifiée) et le repli photo sur erreur réseau réelle. La lecture locale garantie s’obtiendra après exécution de `node scripts/fetch-hero-videos.mjs` sur une machine connectée.

## 3. Résultats des tests navigateur réellement exécutés (build de production, Chromium Playwright)

Données d’espace de démonstration locales : toutes les API d’espace de données réelles simulées indisponibles (503), `/api/launch` répondu en JSON.

### Modules de clics (bureaux intégré et plein écran)
- **Souris bureau intégré : 33/33** réussites (3 dossiers ouverts + 3 ouvertures d’applications internes aux dossiers, 3 applications supérieures, 3 widgets, Personnaliser, toutes les 8 icônes du dock dont Launchpad et Accessibilité).
- **Souris bureau plein écran : 33/33** réussites.
- **Clavier (Enter et Espace) bureau intégré : 36/36** réussites (3 dossiers × 2 touches, 3 apps supérieures, 4 widgets/personnaliser, 8 boutons de dock × 2 touches).
- **Clavier (Enter et Espace) bureau plein écran : 36/36** réussites.
- **Tactile réel via CDP (`Input.dispatchTouchEvent`) bureau intégré mobile 390 px : 18/18** réussites (3 dossiers, 3 applications supérieures, 3 widgets, Personnaliser, 8 icônes du dock — chaque tap vérifié sans capture pointeur).
- **Tactile réel CDP bureau plein écran mobile 390 px : 18/18** réussites.

Sous-total clics et activation multi-entrées : **174/174 réussites** sur les modules dédiés.

### Modules de pointeur, seuil 6 px et déplacement (pages/contextes frais par essai)
- **Souris micro-mouvement (<6 px, 3 px) ouvrant sans capture : 8/8**.
- **Souris glisser complet (>6 px) capturant une seule fois après seuil (distance min au moment de capture ≥ 6 px), déplaçant l’icône sans l’ouvrir, et clic immédiatement suivant ouvrant normalement : 8/8**.
- **Tactile micro-mouvement (<6 px) ouvrant sans capture : 8/8**.
- **Tactile glisser (>6 px) capturant après seuil, déplaçant sans ouvrir : 8/8**.
Sous-total modules isolés de glisser : **32/32 réussites**.

### Module de répétitions d’ouverture rapide (stress)
- Clics propres souris 16/16, micro-mouvements 3 px 16/16, clavier 16/16, ouvertures d’applications internes 16/16, bascule du dock pendant qu’une fenêtre est déjà ouverte 12/12, taps tactiles sur dossiers 24/24 : **100/100 réussites** (sans aucun échec). Les échecs transitoires observés en cours d’écriture des scripts de test provenaient de fenêtres laissées ouvertes par le script de test (superposition normale d’une fenêtre au-dessus du bureau, qui rend le bureau inerte) ou de coordonnées calculées pendant un défilement CSS doux (`scroll-behavior: smooth`) ; avec isolation propre, le taux observé est de 100 %.

### Module Hero vidéos, dates Europe/Paris et dissociation (`/cadran`)
**12/12 vérifications réussies (non vacuques)** :
- Bornes Europe/Paris exactes : ouverture `2027-01-01T00:00` = `2026-12-31T23:00:00.000Z` ; pré-ouverture juste avant ; ouverture `phase2WindowOpen=true` dès `2026-12-31T23:00:00Z` ; expérimentation jusqu’au **17 janvier 23:59 inclus** (`2027-01-17T22:59:59.999Z` vrai, `2027-01-17T23:00:00Z` faux, bascule à 18 janvier 00h00 heure de Paris) ; chapitre `2027-01-18T13:13` = `2027-01-18T12:13:00.000Z` (`chapterReached` faux à 13h12:59, vrai à 13h13).
- Séquence des 3 vidéos placée directement après les boutons ; 3 panneaux pleine largeur et à la suite (`sequential=True`) ; 3 balises `<video>` présentes au moment du contrôle (requêtes vidéo maintenues en attente pendant la mesure) avec `loop`, `muted`, `playsInline`, `data-playback-rate="0.5"` et sources Google Drive directes ; titres et sous-titres exacts répartis en trois parties.
- **[SIMULATION API média HTML explicite, non vacuque — 3 balises `<video>` présentes]** : `playbackRate` forcé à 1 puis événement `loadedmetadata` simulé -> remise à `0.5` et `defaultPlaybackRate` à `0.5` sur les 3. **Ce n’est pas un décodage réel des vidéos Drive.**
- **Événements d’erreur réels du navigateur** déclenchés en interrompant réellement les requêtes réseau Google Drive (sans événement `error` synthétique) : les 3 panneaux basculent sur l’image locale chargée (`naturalWidth > 0`) et affichent honnêtement « Vidéo distante inaccessible ici — photographie de secours ».
- Mode `local` du manifeste (manifeste simulé en test, mode resté `drive` dans le livrable) : les chemins `/videos/hero-1..3.mp4` seraient bien utilisés lorsque le manifeste réel passe en `local` après téléchargement local des MP4.
- Dissociation intacte : aucun cadran ni référence publique à Universel/cadran sur le bureau ; `/cadran` protégé côté serveur (portail fermé et chunk non chargé sans code ; rosace officielle, 12 instruments et police Outfit présents après code équipe validé par le vrai handler serveur en sidecar ; seule la vraie signature HttpOnly de serveur débloque). Guide AIME unique et rétractable présent.

## 4. Export, intégrité, absence de 404 et compatibilité Cloudflare Pages

- `npm run build` puis `node scripts/build-export.mjs` exécutés ; `scripts/verify-export.mjs` appelé automatiquement et concluant à **`ok: true`** (`lockfile_ok: true`, aucune clé réelle ni URL de projet réel dans `.env.example`, aucun `.env`, aucune imbrication de ZIP, aucun script Arena dans `dist`). La taille exacte en octets et le SHA-256 de l’archive finale sont dans `aime-launch-export.zip.sha256` et `aime-launch-export-info.json` (non auto-référencés ici pour garder le SHA-256 exact de l’archive contenant ce rapport). Copie téléchargeable directe identique placée dans `public/downloads/aime-launch-export.zip` et `dist/downloads/aime-launch-export.zip` (lien dans le pied de page `/downloads/aime-launch-export.zip`).
- Extraction dans un dossier vierge créé par `tempfile.mkdtemp` : `sha256sum -c CHECKSUMS.sha256` code 0 sur l’intégralité des fichiers internes ; `package-lock.json` JSON valide ; `.env.example` sans secrets ; toutes les migrations SQL présentes (`000`, `001`, `002`, `003`, rollback) ; `functions/api/[[path]].js`, `functions/_middleware.js`, `middleware.js` et tous les scripts de vérification présents et validés par `node --check` ; police Outfit et images présentes dans `public/` et `dist/`.
- **Balayage des références d’images** dans `src/` et `dist/assets/*.js` : les **8 images référencées** (`album-bouquet.jpg`, `album-cake.jpg`, `album-rings.jpg`, `album-table.jpg`, `hero-wedding.webp`, `intergenerational.webp`, `universal-team.webp` — 7 chemins distincts listés par l’exécution, `device-float.webp` conservé dans `public/images/` et exigé aussi par les scripts de contrôle) existent dans `dist/` ; toutes sont maintenant aussi exigées explicitement par `verify-export.mjs` et `build-export.mjs`. `device-float.webp` est également présent dans `public/` et `dist/`.
- **Compilation isolée depuis l’archive extraite** : `npm run build` code 0 (en reliant uniquement `node_modules` hors ligne — registre npm inaccessible depuis le conteneur ; `package-lock.json` inclus pour `npm ci`), `dist` reconstruit sans aucun marqueur `data-arena-recording` / `data-element-picker` / `rrweb` / `data-source-loc`.
- **Zéro 404 sur les ressources locales et compatibilité Cloudflare Pages testés sur l’archive extraite** :
  - Pipeline simulant Cloudflare Pages construit à partir des fichiers **extraits** `functions/_middleware.js` et `functions/api/[[path]].js` (adaptateur appelant un serveur PostgREST local en vraies requêtes HTTP via le vrai client `@supabase/supabase-js`) :
    * `GET /api/launch` -> **200 JSON** (`totalContributions: 0` réel du mock, `signups: false`) ;
    * `GET /api/personal-workspaces` sans session -> **401** ;
    * `GET /cadran` sans cookie -> **401** HTML portail côté serveur (sans `<div id="root">`) via `_middleware.js` ;
    * `POST /api/cadran-access` avec le code équipe -> cookie, puis `GET /cadran` avec cookie -> **200** HTML SPA via `_redirects` avec en-tête `X-Robots-Tag: noindex, nofollow` posé par le middleware ;
    * `GET /downloads/aime-launch-export.zip` -> **200 `application/zip`** (~2,15 Mo) ;
    * Parcours Chromium sur `/`, `/bureau`, `/disponibilites`, `/espace-personnel`, `/confidentialite` (avec défilement complet des pages pour charger les images lazy et ouverture des 3 dossiers et de leurs applications) : **0 réponse HTTP 404 ou >= 400 sur l’origine locale, 0 requête de ressource locale en échec réseau, 0 erreur JavaScript non capturée, 0 image cassée** ; `/videos/manifest.json` renvoie **200 JSON** (`videos: 3`). Les URL distantes Google Drive n’ont pas été chargées comme contenu local (liste distincte : 0 requête statique locale vers des fichiers vidéo absents en mode `drive`).

## 5. Inscriptions et dates

- Inscriptions/connexion réelles **non activées** : relue en base via outil après tests -> `features.signups = false`, `signups_verified = false`. Vérification réelle de l’envoi et de la réception d’e-mails Supabase Auth toujours requise avant activation.
- Dates officielles `Europe/Paris` vérifiées exactes (`src/lib/launchShared.js` non modifié) : 1er janvier 2027 00 h 00, expérimentation jusqu’au 17 janvier 2027 23 h 59 inclus, nouveau chapitre le 18 janvier 2027 à 13 h 13 — sans publication automatique du cadran.

## 6. Tests NON réellement exécutés / limites / accès manquants récapitulés

- **Lecture vidéo réelle décodée dans Chromium depuis Google Drive non testée** (réseau sortant du conteneur bloqué) et fichiers MP4 non embarqués localement tant que `node scripts/fetch-hero-videos.mjs` n’a pas été lancé sur une machine connectée. Les vérifications de `playbackRate` ont utilisé une simulation explicite de l’API média HTML ; le repli photo et le manifeste `local` ont été testés séparément.
- **Compatibilité Cloudflare Pages testée par serveur HTTP local de pipeline** reproduisant `_middleware` + Functions + `_redirects` et appelant les fichiers réels de l’archive extraite, **pas sur l’infrastructure Cloudflare hébergée** (`wrangler` non installé, aucun compte/jeton Cloudflare).
- **E-mail / Supabase Auth réel et RLS PostgREST direct par clé publique non testés en réseau** (blocage réseau du conteneur) ; permissions serveur testées par matrice applicative (dont les 347 tests des travaux précédents validés avant ce rapport ; les modifications de ce tour n’ont touché ni les gardes serveur ni les routes API).
- **Push sur `https://github.com/mattmezstitchlab/aime-wedding-officiel` non effectué** (aucun jeton GitHub) -> liens de téléchargement publics en ligne non actifs aujourd’hui.
- Compilation en dossier vierge faite avec lien symbolique uniquement vers `node_modules` du workspace (npm hors ligne).
- Navigateur testé : Chromium uniquement (pas de Safari/iOS physique).
