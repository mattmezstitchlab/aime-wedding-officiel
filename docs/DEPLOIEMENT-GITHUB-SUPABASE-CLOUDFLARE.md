# Export AIME® — GitHub, Supabase, Cloudflare (et compatibilité Vercel)

> Préparation uniquement : **aucun déploiement de production, aucune modification de domaine ni de DNS** n’a été effectué dans le cadre de cette livraison.

## 1. Analyse de compatibilité des routes API

L’application utilise 12 points d’API Node (`api/*.js`, style handler `(req, res)`), plus deux fichiers partagés privés (`_helpers.js`, `_auth.js`, `_launchServer.js`) et `db-client.js` / `db-wake.js` (fournis par la plateforme).

| Plateforme | Exécution des API | Adaptation livrée |
|---|---|---|
| **Vercel** | Fonctions serverless Node natives (`api/*.js`). | Conservation directe de `api/`. `vercel.json` de l’export contient les réécritures SPA uniquement pour les routes React (`/bureau`, `/admin`, `/connexion`, `/confidentialite`) — aucune interception de `/api/*` ni des fichiers statiques. |
| **Cloudflare Pages** | Pages Functions dans `functions/api/[[path]].js` (V8 isolates / Workers). | Adaptateur `functions/api/[[path]].js` fourni : liste blanche des 12 routes, hydration de `process.env` depuis `context.env` **avant import dynamique** des modules (indispensable car `api/db-client.js` lit `process.env` à l’import), shim `(req, res)` → `Response` standard Web, CORS et preflight OPTIONS. `wrangler.toml` active `nodejs_compat` (`crypto` de Node utilisé par `_auth.js` est ainsi supporté) et `pages_build_output_dir = "dist"`. |
| **Cloudflare Workers (hors Pages)** | Workers module `export default { fetch }`. | Le même fichier exporte aussi `default.fetch(request, env)`. Ne router via ce script que le préfixe `/api/*` (sinon renverrait 404 sur les assets statiques). En Workers pur, héberger `dist/` via Workers Static Assets et configurer les règles de routage SPA côté script ou panneau. |
| **GitHub Pages** | **Statique uniquement : aucune route API Node ni Worker n’y tourne.** | Compatibilité assurée côté client par `VITE_API_BASE_URL` (toutes les requêtes passent par `apiFetch`, qui préfixe les URL par `VITE_API_BASE_URL` si défini ; CORS `*` et en-tête `X-RSVP-Public` autorisés par l’API). L’API doit être hébergée ailleurs (Vercel, Cloudflare Functions/Workers…). Un workflow Pages fourni copie aussi `dist/index.html` en `dist/404.html` et utilise un domaine racine recommandé. |

### Points d’attention testés et limites connues

- `@supabase/supabase-js` utilise exclusivement `fetch` HTTP (aucun driver TCP `pg` importé) : compatible Workers/Node.
- `api/db-wake.js` : mécanisme spécifique à l’environnement Arena (`FULLSTACK_RESTORE_API_URL`). Hors Arena, ces variables restent vides et la fonction est sans effet. Sur Workers, les tâches en arrière-plan non liées à `waitUntil` ne sont pas garanties — sans impact ici car elle est optionnelle et protégée par `.catch()`.
- `api/upload.js` : exporte `config.api.bodyParser.sizeLimit` (syntaxe Vercel) ignorée par l’adaptateur Cloudflare ; la limite applicative de 4 Mo sur le buffer base64 et l’optimisation canvas côté navigateur restent appliquées.
- Stockage photos : Supabase Storage bucket `album-photos` (URL publiques), écrit uniquement par `/api/upload` côté service role.

## 2. Variables d’environnement (sans aucun secret dans le frontend)

Voir `.env.example` (contient uniquement des noms et placeholders). Règles impératives :

| Variable | Portée | Secret ? | Où la configurer |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Serveur API (`api/db-client.js`) | Non (URL de projet) | Env serveur Vercel / Cloudflare Functions (`process.env` ou binding `env`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Serveur API uniquement | **OUI — SECRET** | Secret Vercel / secret Cloudflare / secret GitHub Actions. **Jamais** préfixée `VITE_` ou `NEXT_PUBLIC_`, jamais dans `.env.example` ni `vercel.json`. |
| `ADMIN_API_TOKEN` | Serveur (`/api/launch-admin`) | **OUI — SECRET** | `npx wrangler secret put ADMIN_API_TOKEN` ou paramètre secret Vercel (≥ 32 caractères aléatoires recommandés ; refusé par le code si < 16). |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Navigateur (uniquement écran `/connexion` quand inscriptions activées) | Publiques par conception | Variables de build (protegées par RLS ; le code ne les utilise pas pour lire les tables). |
| `VITE_API_BASE_URL` | Navigateur (frontend découplé) | Non | À mettre uniquement si le frontend est servi sur un domaine sans `/api` (ex. GitHub Pages). Ex. `https://votre-api.vercel.app` (sans slash final). |

Vite est configuré avec `envPrefix: ['VITE_', 'NEXT_PUBLIC_']` : seules les variables `VITE_*` et `NEXT_PUBLIC_*` peuvent entrer dans le bundle client. `SUPABASE_SERVICE_ROLE_KEY` et `ADMIN_API_TOKEN` n’ont ni l’un ni l’autre préfixe et sont physiquement exclus du bundle (vérifié par scan des fichiers compilés).

## 3. Migrations SQL Supabase

Ordre d’application recommandé :

1. **Sauvegarde** du projet Supabase (point de restauration / export console).
2. **`supabase/migrations/001_launch_public.sql`** — idempotent : crée les 4 tables de lancement si absentes, index, RLS activée (`enable row level security`), droits révoqués à `anon`/`authenticated` sur les tables privées, politique publique `published = true` uniquement sur `launch_releases`, amorçage de `launch_settings` (`on conflict do nothing` : ne réinitialise jamais une config existante) et de 3 entrées factuelles de journal. **Aucune contribution fictive insérée.**
   - Via CLI locale : `npx supabase db push` (après `npx supabase link --project-ref <ref>` — exécuté manuellement par le propriétaire).
   - Ou copier-coller dans **SQL Editor** du dashboard Supabase.
3. **Autoriser un admin Supabase (optionnel, si on n’utilise pas `ADMIN_API_TOKEN`)** :
   `insert into public.launch_admin_users (user_id, email, role) values ('<uuid auth.users>', 'email@exemple.fr', 'admin');`
4. **Vérification sécurité après déploiement de préproduction** :
   `BASE_URL=https://staging... SUPABASE_URL=https://... SUPABASE_ANON_KEY=... node scripts/verify-supabase-security.mjs`
   Vérifie que `/api/launch-admin` refuse un appel anonyme, que l’API publique ne contient pas de champs privés, et que l’accès direct PostgREST à `launch_contributions` avec la clé publique ne retourne aucune donnée privée.
5. **`supabase/migrations/002_existing_tables_rls.sql` (durcissement recommandé, après validation serveur)** — active la RLS et révoque l’accès direct `anon`/`authenticated` sur `workspaces`, `contacts`, `budget_items`, etc. Comme toutes les routes serveur passent par `SUPABASE_SERVICE_ROLE_KEY`, le bureau et les invitations continuent de fonctionner, tandis que la clé publique ne peut plus lire ni écrire directement les tables via PostgREST. **Faire une sauvegarde avant et tester sur préproduction.**

## 4. Compilation et prévisualisation

Prérequis : Node.js **20 ou 22 LTS** (le projet utilise ESM et TypeScript 5.9).

```bash
npm ci --ignore-scripts
npm run build       # exécute tsc -b && vite build → dist/
npm run preview     # sert dist/ en local (Vite preview)
```

- Pour une prévisualisation **complète avec fonctions API** :
  - Vercel : `npx vercel dev` (prévisualisation locale des serverless `api/`) avec `.env.local` non commité.
  - Cloudflare : `npx wrangler pages dev dist --binding NEXT_PUBLIC_SUPABASE_URL=...` (secrets passés via `.dev.vars` local non commité, jamais commité).
- Le bundle `dist/` inclut les polices (`fonts/outfit-latin.woff2`) et les visuels (`images/*.webp`, `images/album-*.jpg`) présents dans `public/`.

## 5. Routes React

| Route | Description |
|---|---|
| `/` | Page publique (hero expérimentation, histoire, démo, cadran, contributions, phase 2 selon période, mentions légales résumées). Accepte `?invite=<slug>` pour ouvrir la vue RSVP invité. |
| `/bureau` | Bureau plein écran (dossiers Mariés/Prestataires/Invités ou Universel, cadran central, dock). Accepte `?app=<idApp>`. |
| `/admin` | Console privée d’administration (authentification par jeton serveur ou session Supabase autorisée vérifiée côté serveur). |
| `/connexion` | État de l’inscription/connexion (désactivée tant que non vérifiée). Affiche le formulaire réel uniquement si `features.signups` est vrai côté serveur. |
| `/confidentialite` | Mentions légales et confidentialité complètes (avec champs éditeur explicitement à compléter par le propriétaire). |

Prise en charge des rechargements directs (SPA fallback) :
- Vercel : `rewrites` dans `vercel.json`.
- Cloudflare Pages : `public/_redirects` (routes explicites uniquement — `/api/*` est servi par `functions/api/[[path]].js`).
- GitHub Pages : `404.html` copié depuis `index.html` (domaine racine recommandé).

## 6. Déploiement (procédures manuelles — NON exécutées ici)

### Vercel (recommandé pour compatibilité native immédiate)
1. Pousser le contenu de l’export vers un dépôt GitHub (privé recommandé).
2. Importer dans Vercel (Framework Preset : **Vite**, Build `npm run build`, Output `dist`).
3. Configurer dans **Settings → Environment Variables** (environnement **Preview** d’abord, puis Production après validation) : `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_API_TOKEN`.
4. Déployer en **Preview**, exécuter les tests (voir section Vérifications), puis promouvoir manuellement.

### Cloudflare Pages + Functions
1. `npm ci && npm run build`.
2. Configurer les variables/secrets dans Cloudflare Dashboard → Pages → Settings (ou `wrangler secret put`) : `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_API_TOKEN`.
3. Vérifier que l’indicateur de compatibilité **`nodejs_compat`** est actif pour l’environnement (présent dans `wrangler.toml`).
4. Déployer un environnement de prévisualisation : `npx wrangler pages deploy dist --project-name aime-launch --branch preview` (branche non-`main` = URL de prévisualisation). Ne passer en branche de production qu’après validation explicite.

### GitHub (dépôt source + éventuelles GitHub Pages)
- Le dépôt contient `.github/workflows/ci-build.yml` (build CI sans secret sur chaque push/PR).
- `.github/workflows/deploy-cloudflare-pages.yml` et `deploy-pages-static.yml` sont en **`workflow_dispatch` manuel uniquement** avec environnement `production` (activer les « required reviewers » dans GitHub). Aucun push n’a été effectué depuis cet environnement (pas de jeton GitHub).
- GitHub Pages seul ne fournit pas de base ni d’API : il exige `vars.API_BASE_URL` vers une API déjà déployée et un domaine racine recommandé.

## 7. Retour arrière (non destructif)

1. **Retour arrière fonctionnel immédiat (quelques secondes, sans toucher au code)** : via `/admin` (ou `POST /api/launch-admin` avec jeton serveur), désactiver `contributions`, `releases`, `invitations`, `weddings`, `signups` et/ou remettre `phase_override = 'auto'`. Pour tout fermer au public : passer aussi `demo = false`.
2. **Retour arrière code** :
   - Vercel : *Deployments → Promote to Production* sur le déploiement précédent.
   - Cloudflare Pages : *Deployments → Rollback* vers le déploiement précédent.
   - GitHub : `git revert <commit>` puis nouvelle exécution manuelle du workflow validé.
3. **SQL non destructif** : `supabase/migrations/rollback_001_launch_public_nondestructif.sql` ferme les fonctions publiques sensibles dans `launch_settings` et remet `phase_override = 'auto'` **sans supprimer aucune table ni contribution**.
4. **Jamais de `DROP TABLE` en procédure de rollback** : les tables `launch_contributions` et `workspaces` (etc.) doivent être sauvegardées et conservées. Si `002_existing_tables_rls.sql` devait être assoupli en cas de problème, rouvrir uniquement une politique de lecture minimale en SQL ciblé (ne pas repasser service role côté navigateur !).
5. **Domaine & DNS** : ne modifier aucun enregistrement DNS ni domaine personnalisé tant que la validation finale écrite du propriétaire n’a pas été donnée.
