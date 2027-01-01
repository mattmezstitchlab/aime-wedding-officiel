# Livraison finale — vérifications, limites et procédures (sans déploiement ni push)

Date de génération du rapport : 31 décembre 2026 (UTC), heure de référence des tests locaux. Gel fonctionnel et design respecté : accueil et ses 3 vidéos locales, bureau, applications et fenêtres, guide Rosace, cadrans public et personnel, authentification sans mot de passe, profils, retours, administration et Design System conservés. Seuls ont été modifiés : sécurité/verrou anti-contournement côté serveur, `.gitignore` source sans ZIP, build produisant `/downloads/aime-launch-export.zip`, et bouton temporaire de téléchargement dans `/admin`.

## 1. Pourquoi le « ZIP standard v17 » (146 fichiers, ~413 Kio) n’était pas le bon fichier

1. **Le ZIP standard ≠ `aime-launch-export.zip`** :
   - Un ZIP « Source code » GitHub ou un export de fichiers source de plateforme exclut `dist/` (`.gitignore`), filtre souvent les dotfiles `.env*` (dont `.env.example`) et peut ignorer les binaires lourds ou les chemins à crochets `functions/api/[[path]].js`. Sans `package-lock.json`, `npm ci` échoue immédiatement.
   - `aime-launch-export-info.json` était un fichier texte de rapport externe figé sur une ancienne valeur de taille (`18 357 638`) : il n’a jamais été une preuve que le fichier que l’utilisateur avait téléchargé avait cette taille. Il est maintenant ignoré par Git et **régénéré par script uniquement à partir de la taille et du SHA-256 réellement mesurés** sur l’archive finale.
2. **Rendre `/downloads/aime-launch-export.zip` incontournable sans commettre le ZIP dans Git** :
   - La commande `npm run build` est désormais `tsc -b && vite build && node scripts/build-export.mjs`.
   - Après compilation Vite dans `dist/`, le script construit l’archive complète, la vérifie par `scripts/verify-export.mjs` (échoue avec code non nul si un élément manque), puis la copie dans **`dist/downloads/aime-launch-export.zip`** (et `public/downloads/` en local, dossier ignoré par Git).
   - Cloudflare Pages servant `dist/` sert donc automatiquement ce vrai binaire sous **`/downloads/aime-launch-export.zip`**, sans stocker le ZIP redondant dans le dépôt GitHub.
   - Les redirections SPA (`public/_redirects` et `vercel.json`) ne ciblent **que des routes explicitement nommées** (`/bureau`, `/admin`, `/confidentialite`, etc.) : aucun `/*` générique ne réécrit `/downloads/aime-launch-export.zip` vers `index.html`.
   - Un **bouton temporaire** est ajouté dans `/admin` (carte visible en haut de la page, même avant authentification) avec un `<a href="<origine>/downloads/aime-launch-export.zip" download="aime-launch-export.zip">` pointant vers l’URL absolue du domaine servant l’application, et l’URL absolue affichée en clair.

## 2. Lien absolu externe — vérité testée (aucune invention)

Mesures réseau réelles effectuées depuis l’extérieur via outil de récupération HTTP :
- L’ancien aperçu hébergé précédemment possède une ancienne URL `/downloads/aime-launch-export.zip` qui renvoie bien un binaire `PK` (ZIP, `.env.example` en première entrée) mais une **ancienne version plus lourde de plusieurs Mo seulement** (flux tronqué par la limite de lecture de 5 Mio de l’outil, inférieure à l’archive complète actuelle de ~18,5 Mo) : **ne pas utiliser cette ancienne URL pour la livraison finale**.
- L’URL finale prévue sur le domaine cible `/downloads/aime-launch-export.zip` renvoie actuellement **HTTP 404** (le domaine cible n’est pas encore branché sur ce build).
- **Un lien absolu public externe à jour ne peut pas être créé depuis ce conteneur sans déploiement ou sans autorisation externe de téléversement** (aucun jeton GitHub / Cloudflare / hébergeur de fichiers générique disponible, conformément à l’interdiction de déployer ou modifier du distant sans accord).

Méthodes réellement accessibles fournies :
1. **Dans `/admin` de ce build (ou d’un serveur local de prévisualisation)** : le bouton temporaire pointe vers l’URL absolue `${window.location.origin}/downloads/aime-launch-export.zip`. Le téléchargement HTTP réel a été testé et renvoie le binaire ZIP (`Content-Type: application/zip`, signature `PK`), pas du HTML (voir codes de sortie réels fournis dans le rapport de fin).
2. **En local sur votre machine** : après `npm run build`, lancer `npm run preview` et ouvrir `http://localhost:4173/downloads/aime-launch-export.zip` (sert directement le binaire ZIP).
3. **Pour obtenir un vrai lien HTTPS absolu public externe sur votre domaine de préversion sans committer le ZIP** : le propriétaire exécute depuis sa machine authentifiée (`npx wrangler login`) la publication manuelle contrôlée documentée : `npx wrangler pages deploy dist --project-name aime-launch --branch preview-manuel` -> l’URL absolue **`https://preview-manuel.aime-launch.pages.dev/downloads/aime-launch-export.zip`** sert alors le ZIP complet (à tester par `curl -I` et par téléchargement SHA-256).
4. **Alternative par GitHub Releases (ne pollue pas `main` avec le ZIP)** : le propriétaire connecté (`gh auth login`) peut lancer manuellement `gh release create livraison-complete aime-launch-export.zip --repo mattmezstitchlab/aime-wedding-officiel --title "AIME — archive complète"` -> lien absolu public de l’asset sur GitHub Releases. Non exécuté ici faute d’autorisation et de jeton.

## 3. Contenu de l’archive `aime-launch-export.zip` (vérifié par script bloquant)

- Sources React/TypeScript/CSS complètes (`src/**/*.tsx`, `src/**/*.ts`, `src/**/*.css`) ;
- `package.json` et `package-lock.json` alignés (`npm ci` testé) ; `.env.example` sans secrets ; `.gitignore`, `.gitattributes`, `.node-version` (`22`) ; configurations Vite (`vite.config.ts`), TypeScript (`tsconfig*.json`), GitHub Actions (`.github/workflows/ci-build.yml` et `deploy-cloudflare-pages.yml` manuel), Cloudflare (`wrangler.toml`, `vercel.json` propre) ;
- `functions/api/[[path]].js` (adaptateur couvrant les 18 routes publiques) et `functions/_middleware.js`, `middleware.js` ; tous les fichiers `api/*.js` et `api/_*.js` serveur ; `db-client.js` et `db-wake.js` ;
- **toutes les migrations Supabase** `000_schema_initial.sql` à `005_enable_rls_and_lock_privileges.sql` + rollback non destructif ;
- toutes les images (`public/images/`), police Outfit locale (`public/fonts/outfit-latin.woff2` et `dist/fonts/`), fond d’écran de bureau (`os-wallpaper.jpg`), **les 3 MP4 originaux locaux** (`hero-1.mp4`, `hero-2.mp4`, `hero-3.mp4`, somme exacte **7 750 540 octets**, SHA-256 consignés dans le manifeste) et les 3 photographies de secours extraites de chaque vidéo (`hero-poster-1..3.jpg`) ;
- scripts de vérification et d’installation (`verify-export.mjs`, `verify-server-security.mjs`, `verify-live-rls.mjs`, `build-export.mjs`, `install-hero-videos.mjs`) ;
- documentation complète (`README.md`, `docs/…`) ; `dist/` compilé.
- **Exclusions vérifiées par script** : aucun `.env` réel (seul `.env.example` est admis), aucun `.dev.vars`, aucun `node_modules`, aucune archive `.zip` imbriquée, aucun dossier `uploads/` (pièces jointes utilisateur), pas de `.git`, pas de `.vercel`, pas de logs, et **aucun script ni marqueur d’inspection Arena** (`data-arena-recording`, `data-element-picker`, `rrweb`, `data-source-loc`) dans `index.html` ou `dist/`.

## 4. Sécurité Supabase — avant ouverture des comptes

Appliquer et vérifier les migrations sur le projet Supabase identifié, en préproduction d'abord. Vérifier RLS, les droits des rôles et l'isolation des comptes. Configurer la confirmation des e-mails, le SMTP et autoriser les inscriptions uniquement après tests réels. Les résultats réseau détaillés de l'audit sont conservés hors du dépôt public.

## 5. Dépôt Git source préparé (pas de ZIP redondant, pas de push)

- `.gitignore` exclut `.env` et `.env.*` (sauf `!.env.example`), `.dev.vars*`, `node_modules`, `dist`, `.vercel`, les logs, `uploads/` (pièces jointes d’atelier), et **toutes les archives `*.zip`, `*.zip.sha256`, `public/downloads/` et `aime-launch-export-info.json`** (jamais de ZIP redondant dans Git).
- En revanche `.env.example`, `package.json` et `package-lock.json`, `src/`, `functions/`, `api/`, `supabase/`, `public/images` (dont `os-wallpaper.jpg`), `public/fonts`, **les 3 `public/videos/hero-*.mp4` originaux** sont bien suivis dans Git (vérifié par `git ls-files` et `git check-ignore` dans un dépôt de test local, sans push).
- Dépôt local préparé sur la branche **`main`** avec `origin` pointant vers `https://github.com/mattmezstitchlab/aime-wedding-officiel.git` (simple configuration locale dans `.git/config` — aucun dépôt distant créé, aucun push). Branche locale `preview-manuel` également prête si besoin. Commandes exactes de push une fois autorisé (par le propriétaire uniquement) fournies dans le rapport final et README.

## 6. Cloudflare Pages `aime-launch` (prévisualisation puis production, un seul mécanisme automatique)

- Projet **`aime-launch`**, source GitHub officielle (en Phase 2 après validation manuelle), **Node 22** (`.node-version` + `NODE_VERSION=22`), preset Vite, commande de build **`npm run build`** (qui produit `dist/` ET `/downloads/aime-launch-export.zip` dedans), répertoire de sortie **`dist`**, Pages Functions incluses (`functions/api/[[path]].js` et `functions/_middleware.js`), `nodejs_compat` (dans `wrangler.toml` et Settings → Functions).
- Variables publiques séparées des secrets serveur : liste exacte dans le README. Jamais `SUPABASE_SERVICE_ROLE_KEY` ni `ADMIN_API_TOKEN` en préfixe `VITE_`/`NEXT_PUBLIC_`.
- **Un seul mécanisme de déploiement automatique** : la connexion Git native Cloudflare Pages sur la branche de production `main` (Phase 2, activée manuellement par le propriétaire après validation de la préversion). Le workflow GitHub `deploy-cloudflare-pages.yml` reste **strictement manuel** (`workflow_dispatch` + `DEPLOY`) et n’entre pas en concurrence avec Git automatique (ne pas l’utiliser en parallèle de Git auto une fois la Phase 2 activée). En Phase 1, publication manuelle uniquement (`npx wrangler pages deploy dist --project-name aime-launch --branch preview-manuel` pour la préversion, puis `--branch main` seulement après confirmation finale).
- Domaines `lemondeaime.com` (canonique) et `www.lemondeaime.com` : HTTPS **Full (strict)** + Always Use HTTPS, redirection canonique 301 de `www` vers `https://lemondeaime.com` en conservant chemin et requête. Retour arrière : fonction **Rollback** intégrée aux déploiements Cloudflare Pages vers le dernier déploiement stable + drapeaux de fonctionnalités côté serveur non destructifs. Aucun DNS ni site existant modifié sans validation.

## Addendum — codes de sortie réellement mesurés lors de cette livraison (avant push/déploiement)

- `npm run test:server` (tests serveur locaux hors réseau) : **code 0** — 37/37 tests réussis (y compris 4 tests de verrou anti-contournement par jeton Supabase Auth direct).
- Les tests d’accès à la base réelle doivent être renouvelés sur une préproduction dédiée après les migrations.

- L’exécution finale des codes de sortie sur l’archive HTTP téléchargée (`verify-export`, `--require-videos`, `npm ci`, `npm run build` depuis l’extraction vierge, `npm run test:server`, téléchargement navigateur depuis le bouton `/admin`) est consignée dans `aime-launch-export-info.json` (hors ZIP, hors Git) et communiquée dans le rapport de remise final, car le SHA-256 de l’archive ne peut pas figurer à l’intérieur de l’archive elle-même.
