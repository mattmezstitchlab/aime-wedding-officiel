# Export officiel — GitHub (`mattmezstitchlab/aime-wedding-officiel`) & Cloudflare Pages (`lemondeaime.com`)

**État de cette livraison : aucun déploiement, aucun push GitHub, aucune modification de domaine ni de DNS n’a été effectué** (conformément à la consigne « Ne déploie rien »). Les URLs publiques ci-dessous sont indiquées comme cibles à activer lors de la publication validée par le propriétaire ; elles ne sont pas présentées comme déjà en ligne.

## 1. Pourquoi le ZIP récupéré pesait 281 Ko au lieu de ~2,1 Mo

Deux causes possibles et complémentaires, constatées dans la configuration du dépôt :

- **ZIP automatique de GitHub (« Code → Download ZIP » ou release « Source code (zip) »)** : GitHub archive uniquement le contenu suivi par Git à un commit. Comme `.gitignore` exclut `dist/`, ce ZIP automatique **ne contient pas le dossier compilé `dist/`** et ne lance pas `scripts/build-export.mjs` : il est donc beaucoup plus léger (quelques centaines de Ko). De plus, si le commit poussé sur `mattmezstitchlab/aime-wedding-officiel` ne contenait pas encore les dernières images, polices ou fonctions, le ZIP correspondant reste incomplet. (Impossible de vérifier l’état du dépôt distant depuis cet environnement : aucun accès réseau sortant ni identifiant GitHub.)
- **Confusion entre chemin de sortie et dossier web** : le script produit `aime-launch-export.zip` à la racine du projet. Un fichier placé uniquement à la racine n’est pas servi publiquement par Cloudflare Pages ou Vite : si une URL publique pointait vers un ancien petit fichier ou un message d’erreur, elle ne correspondait pas au vrai livrable.

## 2. Génération officielle et vérification automatique

```bash
npm ci --ignore-scripts
npm run build                 # produit dist/ SANS scripts Arena (plugin Vite stripArenaScripts)
node scripts/build-export.mjs # archive complète + auto-vérification
npm run verify:export         # nouvelle vérification indépendante du ZIP
```

`scripts/build-export.mjs` :

- produit **`aime-launch-export.zip`** à la racine et son empreinte **`aime-launch-export.zip.sha256`** ;
- l’archive contient un dossier racine unique `aime-launch/` avec **tous les éléments exigés** :
  - `src/` complet (bureau classique, cadran isolé chargé à la demande, composants, librairies, contextes, pages, CSS) ;
  - `public/` avec toutes les photographies et ressources graphiques (`hero-wedding.webp`, `universal-team.webp`, `device-float.webp`, `intergenerational.webp`, `favicon.svg`) et la police **Outfit** (`public/fonts/outfit-latin.woff2`) ;
  - `package.json` et `package-lock.json` (nom aligné `aime-launch`) ;
  - `api/` complet (routes serveur + `db-client.js` + `db-wake.js` + utilitaires internes `_*.js`) ;
  - Cloudflare : **`functions/api/[[path]].js`** (adaptateur complet des routes API), **`functions/_middleware.js`** (protection serveur `/cadran`) et `middleware.js` (équivalent Vercel), `wrangler.toml` ;
  - Supabase : **`supabase/migrations/000_schema_initial.sql`** (schéma initial complet de reconstruction) + `001`, `002`, `003` + rollback non destructif + `docs/SCHEMA-SUPABASE.md` ;
  - `.env.example` **sans aucune clé réelle** (vérifié automatiquement : refus de tout jeton JWT ou motif `sb_secret_`) ;
  - `.github/workflows/` (`ci-build.yml`, `deploy-cloudflare-pages.yml` manuel, `deploy-pages-static.yml` manuel) ;
  - `docs/` de déploiement complet ;
  - `dist/` compilé vérifié **sans `data-arena-recording`, sans `data-element-picker`, sans `rrweb`, sans `data-source-loc`** ;
  - `CHECKSUMS.sha256` interne pour contrôler chaque fichier extrait.
- **Contrôles bloquants intégrés au script** : la génération échoue si le ZIP est corrompu (`testzip()`), s’il fait moins de **1,5 Mo** (protection contre un export incomplet de type 281 Ko), s’il manque une ressource exigée, contient un `.env` réel, imbrique un ZIP dans le ZIP ou contient des scripts Arena dans `dist/`.
- **Téléchargement direct intégré au site** : à la fin de sa génération, le script copie aussi le ZIP et son `.sha256` dans **`public/downloads/aime-launch-export.zip`** et **`dist/downloads/aime-launch-export.zip`**, sans jamais l’inclure dans le ZIP lui-même (exclusion anti-imbrication en début d’exécution suivante). `.gitignore` a été ajusté (`!public/downloads/*.zip`) pour que ce fichier soit bien versionné sur GitHub.

## 3. Liens de téléchargement : disponibles maintenant vs après mise en ligne

- **Dans cet environnement de travail (disponible immédiatement en local)** : le fichier complet est présent à la racine (`aime-launch-export.zip`, ~2,1 Mo, vérifié) et sous `public/downloads/aime-launch-export.zip` / `dist/downloads/aime-launch-export.zip`.
- **Sur le site servi à partir du dossier compilé `dist/` (testé localement par serveur HTTP)** : **`/downloads/aime-launch-export.zip`** renvoie HTTP **200** avec le type `application/zip` et la taille exacte de l’archive complète (lien avec attribut `download` ajouté dans le pied de page). Ce lien est donc fonctionnel dès qu’un aperçu / serveur de prévisualisation sert le `dist/` actuel.
- **Une fois le propriétaire aura poussé sur le dépôt officiel (non fait ici)** :
  - URL brute GitHub directe (branche `main` à confirmer selon la branche par défaut) : `https://github.com/mattmezstitchlab/aime-wedding-officiel/raw/refs/heads/main/public/downloads/aime-launch-export.zip`
  - Via Cloudflare Pages une fois déployé et validé : `https://lemondeaime.com/downloads/aime-launch-export.zip` (ou l’URL `*.pages.dev` de prévisualisation avant validation du domaine).
  Ces liens publics en ligne ne sont **pas** actifs aujourd’hui puisque nous n’avons ni déployé ni poussé sur GitHub.

## 4. Mise en ligne future (procédure manuelle par le propriétaire — NON exécutée)

1. **Pousser les sources sur `https://github.com/mattmezstitchlab/aime-wedding-officiel`** (branche principale à confirmer) après revue : `git remote add origin ...` si nécessaire puis `git push`. Le `.gitignore` conserve `node_modules`, `.env*` (sauf `!.env.example`), les logs et `.vite-source-tags.js` hors du dépôt, tout en gardant `public/` (photos, police, ZIP téléchargeable) et `supabase/migrations/`.
2. **Supabase d’un nouveau projet** : appliquer `000` → `001` → `002` → `003` (voir `docs/SCHEMA-SUPABASE.md`). Configurer Supabase Auth (Redirect URLs `https://lemondeaime.com/espace-personnel` + URLs `*.pages.dev` de prévisualisation, SMTP) **sans activer `signups` tant que la réception réelle des e-mails n’est pas validée**.
3. **Cloudflare Pages connecté au dépôt GitHub** (Dashboard → Workers & Pages → Create → Pages → Connect to Git → choisir `mattmezstitchlab/aime-wedding-officiel`) :
   - Build command : `npm run build`
   - Build output directory : `dist`
   - Variables d’environnement (Build & Production/Preview) : `NEXT_PUBLIC_SUPABASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publique), et **Secrets** `SUPABASE_SERVICE_ROLE_KEY` et `ADMIN_API_TOKEN` (+ `CADRAN_PREVIEW_TOKEN` pour l’aperçu équipe du cadran, facultatif tant qu’on ne veut pas l’ouvrir). Ajouter le flag de compatibilité **`nodejs_compat`** (présent aussi dans `wrangler.toml`).
   - Vérifier sur l’URL **`*.pages.dev` de prévisualisation** : fonctions `/api/launch` et `/api/personal-workspaces`, middleware `/cadran` (401 sans cookie), téléchargement `/downloads/aime-launch-export.zip` (200 ~2,1 Mo), routes SPA (`/bureau`, `/espace-personnel`, `/disponibilites`, `/confidentialite`) via `public/_redirects`.
4. **Domaine `lemondeaime.com`** : ne l’attacher au projet Cloudflare Pages et ne modifier ses DNS qu’après validation finale écrite. Documenter également le retour arrière : retour à un déploiement Pages précédent et SQL non destructif `rollback_001_launch_public_nondestructif.sql` (ne supprime aucune donnée).
