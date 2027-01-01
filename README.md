# AIME® Wedding — dépôt officiel

Dépôt source officiel : **https://github.com/mattmezstitchlab/aime-wedding-officiel** (branche principale : `main`).
Destination finale cible : **Cloudflare Pages**, déploiement continu depuis `main`, domaine principal **https://lemondeaime.com**.

---

## 1. Prérequis et commandes exactes

- **Node.js 22** (LTS — version inscrite dans `.node-version` ; Vite 7 exige Node >= 20.19).
- **npm 10+** fourni avec Node 22.

```bash
# 1. Installation déterministe à partir du lockfile (package-lock.json fourni)
npm ci --ignore-scripts

# 2. Développement local (serveur Vite avec proxy /api si configuré)
npm run dev

# 3. Build de production (TypeScript vérifié par tsc -b, puis Vite -> dist/)
npm run build

# 4. Prévisualisation locale du dossier compilé dist/
npm run preview

# 5. Tests de sécurité serveur hors ligne (vrais handlers + vrai client supabase-js, transport PostgREST simulé)
npm run test:server

# 6. Génération de l’archive complète et vérification d’intégrité
npm run export:full
npm run verify:export
```

Pour compiler proprement après installation classique avec scripts npm : `npm ci && npm run build` (les tests ci-dessus passent aussi avec `npm ci --ignore-scripts` car esbuild est fourni par paquet binaire optionnel).

---

## 2. Installation de la base Supabase (nouveau projet ou base existante)

Ordre des migrations dans `supabase/migrations/` (toutes idempotentes) :
1. `000_schema_initial.sql` — schéma complet des tables métier (`workspaces`, `budget_items`, `contacts`, `tasks`, `vendors`, `loan_scenarios`, `propagation_events`, `media`, `aime_messages`) avec clés étrangères et index.
2. `001_launch_public.sql` — lancement, réglages de phases, retours modérés, nouveautés (compteur réel à 0 par défaut).
3. `002_existing_tables_rls.sql` — durcissement RLS des tables existantes.
4. `003_wedding_members_and_auth.sql` — table `wedding_members` et appartenances/rôles.
5. `004_user_profiles_auth_feedback.sql` — `user_profiles`, `user_activity_events`, `auth_otp_attempts` (anti-abus OTP), `account_deletion_requests` avec **RLS activée explicitement** et privilèges restreints.

Via CLI sur un nouveau projet lié : `npx supabase link --project-ref <ref>` puis `npx supabase db push`. Sinon coller chaque script dans le SQL Editor de Supabase dans cet ordre.

**Sécurité des accès données** : le navigateur n’utilise Supabase JS que pour `supabase.auth.*` (jamais `supabase.from()` direct en production applicative) : toutes les lectures/écritures métier passent par `api/*.js`, qui vérifient le jeton `Authorization: Bearer <access_token>` via `supabase.auth.getUser(token)` et contrôlent l’appartenance et le rôle (`owner`/`editor`/`vendor`/`viewer`) par mariage. La clé `SUPABASE_SERVICE_ROLE_KEY` reste exclusivement côté serveur. La RLS est la seconde barrière de sécurité directe côté base.

---

## 3. Authentification réelle sans mot de passe (`signInWithOtp` / `verifyOtp`) et SMTP

- **Aucun mot de passe** : `signInWithPassword` n’est appelé nulle part dans le code (`0` occurrence dans `src/`).
- **Une seule saisie initiale d’adresse e-mail** sur `/espace-personnel` (aucun formulaire de mot de passe, aucun onglet inscription séparé) : le formulaire envoie `mode: "auto"` à `POST /api/auth-otp`, qui appelle **`supabase.auth.signInWithOtp`** via la librairie `@supabase/supabase-js` côté serveur.
- Le serveur décide seul de `shouldCreateUser` :
  - `signups` ET `signups_verified` validés dans la base par l’administration -> `create_user: true` : **une personne extérieure crée son compte simplement en saisissant son e-mail** ;
  - sinon (état actuel en base réelle : `signups: false`) -> `create_user: false` : seuls les comptes déjà existants peuvent demander un lien/code. Les inscriptions publiques restent donc fermées tant que la réception réelle des e-mails n’est pas vérifiée.
- Vérification par **`verifyOtp`** (`sb.auth.verifyOtp({ email, token, type: 'email' })` côté navigateur, ou clic direct sur le lien magique `{{ .ConfirmationURL }}` traité automatiquement par Supabase Auth) -> session persistante stockée par Supabase -> **création automatique du profil et de l’espace personnel** via `/api/personal-profile` -> **redirection automatique vers le bureau personnel** (`/bureau?espace=…`).
- Déconnexion (`signOut` purgant les jetons locaux et réinitialisant la démo locale), reconnexion retrouvant profil et données, renvoi limité (cooldown 45 s SQL + compteur 5/15 min), liens expirés (`otp_expired`) et codes invalides affichés en messages explicites.
### Configuration Supabase Auth à faire dans le tableau de bord (avant ouverture des comptes)
1. **Authentication → Providers → Email** : activer **Email** (Magic Link et **Email OTP**) ; régler « OTP expiry » sur **600 secondes (10 min)** ou selon choix ; configurer « Rate limits » raisonnable.
2. **Authentication → URL Configuration** :
   - `Site URL` : `https://lemondeaime.com`
   - `Redirect URLs` (ajouter exactement) :
     - `https://lemondeaime.com/espace-personnel`
     - `https://lemondeaime.com/espace-personnel?recovery=1` (ou règle wildcard `https://lemondeaime.com/**` selon réglage Supabase accepté)
     - `https://<votre-projet>.pages.dev/espace-personnel` (pour tester la prévisualisation Cloudflare)
     - `http://localhost:5173/espace-personnel` (développement local uniquement)
3. **Authentication → Email Templates → Magic Link** : inclure **à la fois le lien et le code à 6 chiffres**, par exemple :
   - Bouton lien : `{{ .ConfirmationURL }}`
   - Paragraphe : `Votre code de vérification : {{ .Token }}`
   Sans `{{ .Token }}` dans le modèle, seul le lien serait reçu et l’utilisateur n’aurait pas de code à saisir.
4. **Authentication → SMTP Settings (SMTP personnalisé obligatoire pour l’ouverture publique)** :
   - Le service SMTP intégré de secours de Supabase est limité à quelques e-mails par heure et réservé au dépannage (limite actuelle exacte affichée dans le tableau de bord Supabase).
   - Renseigner un **SMTP transactionnel** (ex. Brevo, SendGrid, Postmark, Resend SMTP, Mailgun) : `Host`, `Port` (587 TLS ou 465 SSL selon fournisseur), `Username`, `Password` (dans Supabase uniquement, jamais dans GitHub), `Sender email` (ex. `bonjour@lemondeaime.com`) et `Sender name` (`AIME® Wedding`).
   - Ajouter les enregistrements **SPF / DKIM / DMARC** fournis par le fournisseur SMTP dans Cloudflare DNS **sans supprimer ni modifier les enregistrements MX / messagerie existants** (les DNS de messagerie ne sont pas touchés par nos soins).
5. **Protocol de validation réelle obligatoire avant d’activer `signups`** (voir `docs/DEPLOIEMENT-CLOUDFLARE-PRODUCTION.md` §6) : envoyer un vrai lien/code depuis l’URL déployée, **constater physiquement sa réception dans une vraie boîte e-mail**, cliquer le lien et tester le code, vérifier `email_confirmed_at`, la ligne `user_profiles`, la sauvegarde d’une modification dans le bureau, la déconnexion/reconnexion, l’isolation entre 2 comptes, puis uniquement dans `/admin` cocher le flag `signups`, cocher la confirmation de vérification réelle avec note et enregistrer (le serveur refuse l’activation sans les trois conditions).

---

## 4. Cloudflare Pages — paramètres exacts et routes

**Projet Cloudflare Pages : `aime-launch`** (déjà `name = "aime-launch"` dans `wrangler.toml`). **Ne rien déployer sans confirmation finale du propriétaire.**

- **Étape 1 — Première publication manuelle contrôlée (sur URL de préversion)** : à lancer par le propriétaire uniquement après accord explicite (`npx wrangler login` sur sa propre machine, aucun jeton en dur) :
  1. `npm ci && npm run build`
  2. Créer les variables/secrets serveur dans le projet Pages `aime-launch` (ou via console Cloudflare) avant test de production ;
  3. `npx wrangler pages deploy dist --project-name aime-launch --branch preview-manuel` -> publie une URL de préversion `https://preview-manuel.aime-launch.pages.dev` sans modifier la production ni le domaine final. Tester l’e-mail réel, l’OTP, 2 comptes et les permissions sur cette URL.
  4. Publication manuelle vers production (`https://aime-launch.pages.dev`) uniquement après validation et confirmation finale : `npx wrangler pages deploy dist --project-name aime-launch --branch main`.
  - Le workflow GitHub `.github/workflows/deploy-cloudflare-pages.yml` est également **manuel uniquement** (`workflow_dispatch`) avec saisie obligatoire de `DEPLOY` et branche par défaut `preview-manuel` (jamais de déclenchement automatique).
- **Étape 2 — Bascule vers déploiement continu** (uniquement après validation de la publication manuelle) : dans Cloudflare → projet **`aime-launch`** → **Settings → Builds & deployments → Git repository → Connect to Git**, choisir GitHub `mattmezstitchlab/aime-wedding-officiel`, production branch **`main`**, build command `npm ci --ignore-scripts && npm run build`, répertoire de sortie **`dist`**, et confirmer le basculement de Direct Upload vers Git (Cloudflare affiche une confirmation lors de la connexion Git). À partir de cette confirmation propriétaire, chaque push sur `main` déploie automatiquement.

| Paramètre Cloudflare Pages | Valeur exacte |
|---|---|
| Source Git | GitHub → `mattmezstitchlab/aime-wedding-officiel` (branche production `main`) |
| Framework preset | `Vite` (ou None — commandes explicites ci-dessous) |
| Build command | `npm ci --ignore-scripts && npm run build` (ou `npm run build` après étape `npm ci` automatique de Cloudflare) |
| Build output directory | `dist` (déjà dans `wrangler.toml` → `pages_build_output_dir = "dist"`) |
| Root directory | laisser vide (`/`) |
| Compatibility flags | `nodejs_compat` (déjà dans `wrangler.toml` ; vérifier dans Settings → Functions) |
| Version Node | `22` (`NODE_VERSION=22` en variable d’environnement et fichier `.node-version` fourni) |

**Fonctions serveur Cloudflare incluses** :
- `functions/api/[[path]].js` — routeur unique de toutes les routes `/api/*` avec liste blanche stricte (les modules internes `_*.js` et `db-client.js` ne sont pas exposés).
- `functions/_middleware.js` — sert `/cadran` en accès public pour l’**état collectif sans données personnelles**, en posant `X-Robots-Tag: noindex, nofollow` et `Cache-Control: private, no-store`. L’**état personnel** sur `/cadran` ne charge des données que via des appels API authentifiés par Bearer token (vérifiés par `supabase.auth.getUser` et contrôlés par rôle/mariage côté serveur).

**Routes SPA et accès directs** (`public/_redirects` — rewrites explicites 200 vers `/index.html`, sans `/*` générique qui masquerait les Functions `/api/*`) :
`/` (fichier statique), `/bureau`, `/admin`, `/connexion`, `/confidentialite`, `/conditions`, `/espace-personnel`, `/cadran`, `/disponibilites` (avec variantes `/` finales). Chaque route est testée en accès direct.

**Variables d’environnement Cloudflare Pages** (Settings → Environment variables, à renseigner pour **Production** et **Preview**) :
- Publiques (build & client) : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Non secrètes : `PUBLIC_SITE_URL=https://lemondeaime.com` (Production ; URL `*.pages.dev` pour Preview si test de liens), `NODE_VERSION=22`
- **Secrets (jamais préfixés VITE_/NEXT_PUBLIC_)** : `SUPABASE_SERVICE_ROLE_KEY` (à définir comme variable chiffrée/secrète dans Cloudflare Pages), `ADMIN_API_TOKEN` (au moins 32 caractères aléatoires générés par vous).

**Domaine, HTTPS et redirection www → apex (à configurer par le propriétaire dans Cloudflare)** :
1. **Workers & Pages → `<projet>` → Custom domains** : ajouter **`lemondeaime.com`** (domaine principal) et **`www.lemondeaime.com`**.
   - Si `lemondeaime.com` est déjà géré dans une zone DNS Cloudflare, Cloudflare ajoute automatiquement l’enregistrement CNAME proxifié.
   - Sinon (DNS externe) : créer `CNAME` pour `@` vers `<projet>.pages.dev` (proxy Cloudflare activé, nuage orange) et `CNAME` `www` vers `<projet>.pages.dev`.
2. **HTTPS** : SSL/TLS → Overview → chiffrement **Full (strict)** ; SSL/TLS → Edge Certificates → **Always Use HTTPS** = **Activé** (redirection HTTP → HTTPS automatique). Le certificat est émis automatiquement par Cloudflare (Universal SSL).
3. **Redirection www → apex** : Cloudflare → **Rules → Redirect Rules** → Create rule :
   - Si : `Hostname` `equals` `www.lemondeaime.com`
   - Alors : Type **Dynamic**, expression `concat("https://lemondeaime.com", http.request.uri.path_and_query)`, code de statut **301**.
4. **DNS e-mail (MX/SPF existants)** : ne modifier aucun enregistrement MX existant ; n’ajouter que les enregistrements SPF/DKIM/DMARC précisément fournis par le fournisseur SMTP choisi pour le domaine d’envoi (idéalement un sous-domaine ou un enregistrement SPF aligné, en évitant un second enregistrement SPF contradictoire sur la même racine).

---

## 5. Export complet (`aime-launch-export.zip`)

```bash
npm run export:full
npm run verify:export
# Pour exiger la présence et les tailles exactes des 3 MP4 originaux + les 3 images extraites :
npm run verify:export -- aime-launch-export.zip --require-videos
```
- Le script produit `aime-launch-export.zip` à la racine, son fichier `aime-launch-export.zip.sha256` et place des copies identiques dans `public/downloads/` et `dist/downloads/` (téléchargement direct via `/downloads/aime-launch-export.zip` sur le site).
- `package.json` s’appelle désormais `aime-wedding-officiel` (`package-lock.json` synchronisé). `.gitignore` ignore explicitement `.env` et `.env.*` tout en gardant `!.env.example`, et inclut `public/downloads/*.zip`.
- **Statut vidéos Hero** : les 3 MP4 originaux Google Drive n’ont pas pu être téléchargés dans cet environnement (blocage réseau sortant du conteneur) — voir rapport : merci de fournir directement les 3 fichiers et lancer `npm run hero:videos -- "<attire.mp4>" "<portrait.mp4>" "<ceremony.mp4>"` pour les installer, extraire les vraies images de secours et passer le manifeste en `local`.

---

## 6. Administration et modération

- `/admin` : accessible après saisie du jeton `ADMIN_API_TOKEN` (vérifié côté serveur, jamais stocké en clair dans un cookie) ou d’une session utilisateur Supabase inscrite dans la table serveur `launch_admin_users`.
- Permet de : consulter et modérer les contributions et **retours contextualisés du bureau/cadran** (remarques, problèmes, suggestions, idées, appréciations — privés par défaut, datés, avec contexte), consulter les **demandes de suppression** de compte/données et les marquer traitées, consulter le **diagnostic technique des vidéos du Hero**, contrôler les **drapeaux serveur** (`demo`, `signups`, `weddings`, `invitations`, `contributions`, `releases`) et les dates officielles.

## Note finale — archive complète `/downloads/aime-launch-export.zip` vs ZIP standard

- **Ne pas utiliser le « ZIP standard »** (export de plateforme ou « Code → Download ZIP » de GitHub : ~146 fichiers / quelques centaines de Ko). Ces canaux filtrent `.env*` (dont `.env.example`), `dist/` (via `.gitignore`), parfois les médias binaires ou les chemins à crochets `[[path]].js` — d’où l’échec de `npm ci` (absence de `package-lock.json`).
- **La véritable archive est `aime-launch-export.zip`**, générée par `node scripts/build-export.mjs`. Elle n’est **pas commitée** dans le dépôt Git source (`.gitignore` ignore `*.zip`, `public/downloads/` et `aime-launch-export-info.json`).
- **`npm run build` produit automatiquement `/downloads/aime-launch-export.zip` dans `dist/downloads/`** : après `npm run build`, tout hébergeur statique servant `dist/` (Cloudflare Pages compris) sert ce binaire ZIP directement à l’URL **`/downloads/aime-launch-export.zip`** (en-tête `Content-Type: application/zip`, signature binaire `PK`, jamais du HTML — les réécritures SPA sont limitées aux routes applicatives explicites).
- Un bouton temporaire dans **`/admin`** (visible dès l’ouverture de la page, avant même la saisie du jeton) télécharge cette archive via une URL absolue calculée sur l’origine courante (`https://<domaine>/downloads/aime-launch-export.zip`). Pour vérifier le binaire après téléchargement : `node scripts/verify-export.mjs aime-launch-export.zip --require-videos` (code retour 0 exigé).
- Pour un lien absolu public externe à la toute dernière archive sans commit du ZIP dans Git, l’administrateur peut aussi créer une **Release GitHub** manuelle avec l’outil `gh` connecté à son compte : `gh release create v1.0.0-release aime-launch-export.zip --repo mattmezstitchlab/aime-wedding-officiel --title "AIME livraison complète"` (commande manuelle à autorisation explicite, non exécutée ici).

### Sécurité avant publication

Vérifier la base cible, appliquer les migrations 000–005 dans l’ordre et vérifier les permissions RLS. Les inscriptions restent fermées jusqu'à la confirmation de réception d’e-mails réels et de l’isolation de deux comptes de test. Configurer la vérification d’adresse e-mail dans Supabase Auth et le SMTP transactionnel. Ne jamais appliquer de migration à une base partagée sans validation et sauvegarde.

La branche de validation ne constitue pas un déploiement public. Ne pas rattacher le domaine avant validation des tests et de la configuration de production.
