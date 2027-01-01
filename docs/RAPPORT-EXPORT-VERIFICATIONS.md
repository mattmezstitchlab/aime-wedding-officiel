# Rapport d’export et de vérifications — Archive complète AIME® Wedding

## 1. Pourquoi le ZIP précédent pesait 281 Ko (et non ~2,1 Mo)

- L’archive automatique de GitHub (« Download ZIP » / « Source code (zip) ») ne compresse **que les fichiers suivis par Git au commit**, et `.gitignore` exclut `dist/`. Elle ne contient donc ni le dossier compilé ni les artefacts produits par `scripts/build-export.mjs` — d’où une taille de l’ordre de quelques centaines de Ko si le commit est léger. (L’état distant exact de `https://github.com/mattmezstitchlab/aime-wedding-officiel` n’a pas pu être lu depuis ce conteneur : pas d’accès réseau sortant ni de jeton GitHub.)
- Par ailleurs, `aime-launch-export.zip` était produit à la racine du projet (hors `public/` et hors `dist/`). Un fichier à la racine n’est pas servi comme ressource statique par un site compilé : une URL de téléchargement pointant ailleurs ne pouvait pas fournir la bonne archive.

Corrections apportées :
- Génération par **`scripts/build-export.mjs`** d’une archive complète autour de **2,1 Mo** (taille exacte et SHA-256 consignés dans `aime-launch-export.zip.sha256` et affichés par `npm run verify:export` — non auto-référencés à l’intérieur de l’archive pour garantir l’intégrité du SHA-256).
- Contrôle de taille et d’intégrité **bloquant** dans le script de build (`scripts/verify-export.mjs` appelé automatiquement à la fin du packager : refuse toute archive corrompue, de moins de 1,5 Mo, incomplète, contenant `.env` ou des scripts Arena, ou imbriquant un ZIP dans le ZIP).
- **Archive déterministe** : horodatage ZIP fixé à `(2027-01-01 00:00)` et entrées triées ; deux exécutions successives du packager sur un même contenu produisent un fichier **strictement identique octet pour octet** (même taille, même SHA-256).
- **Téléchargement direct** : à chaque exécution réussie, le script copie aussi l’archive et son `.sha256` dans `public/downloads/` et `dist/downloads/` (exclus du staging du ZIP pour éviter toute auto-imbrication). Le lien `/downloads/aime-launch-export.zip` avec attribut `download` est présent dans le pied de page public, et `.gitignore` contient `!public/downloads/*.zip` pour qu’il soit versionné sur GitHub.

## 2. Contenu de l’archive complète

Dossier racine unique `aime-launch/` :
- `src/` complet (bureau classique, cadran isolé `src/components/dial` + page `/cadran` chargée à la demande, contextes, API client, pages d’authentification, disponibilités et participation) ;
- `public/` complet : photographies (`hero-wedding.webp`, `universal-team.webp`, `device-float.webp`, `intergenerational.webp`), `favicon.svg`, police **Outfit** (`public/fonts/outfit-latin.woff2`) ;
- `package.json` et `package-lock.json` alignés (`aime-launch`) ; `tsconfig*.json`, `vite.config.ts`, `vercel.json` (propre, sans bloc `env`), `wrangler.toml`, `index.html` sans scripts Arena ;
- `api/` complet (`db-client.js`, `db-wake.js`, toutes les routes API serveur et utilitaires internes `_*.js`) ;
- Cloudflare : **`functions/api/[[path]].js`** (adaptateur des routes API avec liste blanche) et **`functions/_middleware.js`** (protection `/cadran`), plus `middleware.js` (Vercel Edge) ;
- Supabase : **`supabase/migrations/000_schema_initial.sql`** (schéma initial complet créant les 9 tables métier pour reconstruire la base sur un projet Supabase vierge, clés primaires/étrangères, index, RLS et privilèges), `001_launch_public.sql`, `002_existing_tables_rls.sql`, `003_wedding_members_and_auth.sql`, rollback non destructif, modèle de seed manuel commenté et `docs/SCHEMA-SUPABASE.md` ;
- `.env.example` **sans clé réelle** (testé automatiquement contre les motifs JWT et `sb_secret_`) ;
- `.github/workflows/` (`ci-build.yml`, `deploy-cloudflare-pages.yml` manuel, `deploy-pages-static.yml` manuel) ;
- `docs/` de déploiement et d’architecture (GitHub / Supabase / Cloudflare Pages / `lemondeaime.com`) ;
- `dist/` compilé proprement par `npm run build` (plugin Vite `stripArenaScripts` et `sourceTags` limité au développement : **0 `data-arena-recording`, 0 `data-element-picker`, 0 `rrweb`, 0 `data-source-loc`** dans `dist/index.html` et les bundles JS de production) ;
- `CHECKSUMS.sha256` interne permettant de vérifier chaque fichier après extraction (`sha256sum -c CHECKSUMS.sha256`).

## 3. Liens et chemins de téléchargement — ce qui existe aujourd’hui vs ce qui demande publication

- **Disponible immédiatement dans l’espace de travail** :
  - fichier racine : `aime-launch-export.zip` (et son empreinte `aime-launch-export.zip.sha256`) ;
  - copies servables dans le build : `public/downloads/aime-launch-export.zip` et `dist/downloads/aime-launch-export.zip`.
- **Vérifié en HTTP et dans un navigateur sur le dossier compilé `dist/` servi par un serveur HTTP statique simple (pas de Vite)** :
  - requête `GET /downloads/aime-launch-export.zip` -> **HTTP 200**, `Content-Type: application/zip`, nombre d’octets exact égal à l’archive racine (~2,14 Mo décimaux) et **SHA-256 identique** ;
  - lien `<a href="/downloads/aime-launch-export.zip" download="aime-launch-export.zip">` présent dans le pied de page et réponse lue par `fetch` depuis le navigateur de taille exacte.
  - Lien local sur un serveur de prévisualisation de ce build : **`/downloads/aime-launch-export.zip`** (chemin absolu à préfixer de l’origine du serveur de prévisualisation).
- **Non disponibles en ligne aujourd’hui (car aucun push et aucun déploiement n’ont été faits)** :
  - `https://github.com/mattmezstitchlab/aime-wedding-officiel/raw/refs/heads/main/public/downloads/aime-launch-export.zip` — fonctionnera uniquement une fois le fichier versionné et poussé par le propriétaire sur la branche principale (branche `main` à confirmer) ;
  - `https://lemondeaime.com/downloads/aime-launch-export.zip` (ou l’URL `https://<projet>.pages.dev/downloads/aime-launch-export.zip`) — fonctionnera une fois Cloudflare Pages déployé sur le build actuel, et sur `lemondeaime.com` uniquement après validation finale du domaine et des DNS. À noter : éviter le lien GitHub « Source code (zip) » qui exclut `dist/`.

## 4. Sécurité corrigée lors des vérifications de permissions serveur

Les tests de matrice exhaustive ont d’abord révélé trois failles d’autorisation inter-mariages dans les routes génériques, **corrigées puis retestées à 100 %** :
1. **Substitution de `id` + slug usurpé** : `PUT`/`DELETE` avec `id` appartenant au mariage B et `workspace_slug` du mariage A étaient autorisés sur la base du slug fourni alors que l’update visait `id`. Désormais `guardAppDataRequest` résout **toujours le `workspace_slug` réel en base à partir de `id`** avant tout contrôle de rôle (404 si ligne inexistante), supprime `workspace_slug` du corps en `PUT`/`DELETE` et liste en blanc les champs modifiables dans `budget-items` et `workspaces`.
2. **Listes globales non restreintes** : un appel authentifié `GET /api/<ressource>` sans `workspace_slug` pouvait renvoyer les lignes de tous les mariages. Désormais refusé **400 (`WORKSPACE_REQUIRED`)**, et `req.query.workspace_slug` est systématiquement forcé au slug autorisé avant exécution de la requête.
3. **Injection multi-espace en lot (`POST` tâches)** : un membre du mariage A pouvait passer `items[].workspace_slug = B`. Le serveur force désormais tous les éléments insérés à l’espace autorisé (`b.workspace_slug` dans `api/tasks.js` et imposé dans la garde), et `resolveWorkspaceSlugForContact` (`api/contacts.js`) donne priorité absolue au `id` de la ligne en base.

Matrice de rôles serveur appliquée :
- `owner` / `editor` : lecture et écriture CRUD sur leur mariage ; refus 403 sur tout autre mariage ; `PUT` effectif autorisé avec recalcul budget.
- `vendor` : lecture sur son mariage ; écriture **uniquement** sur `tasks` et `vendors` ; refus 403 sur `budget-items`, `contacts`, `loan-scenarios`, `media`, `workspaces` (PUT) et `/api/upload`.
- `viewer` : lecture sur son mariage ; **toute écriture refusée 403** sur tous les modules et API de fichiers/AIME.
- Non membre authentifié : refus 403 sur lecture et écriture de tout mariage auquel il n’appartient pas.
- Anonyme : refus 401 sur tout accès aux espaces non démo (hors RSVP public explicitement autorisé uniquement quand `invitations=true`, désactivé par défaut).

## 5. Autres corrections effectuées pendant les tests demandés

- **Retour visuel de récupération de mot de passe** : les messages d’erreur (mots de passe différents, refus serveur) et de succès n’étaient pas rendus dans le formulaire de réinitialisation (affichés dans une autre branche du JSX, ou masqués immédiatement par la remise à zéro de l’état `PASSWORD_RECOVERY` dans `AuthContext.updatePassword`). Corrigé dans `src/pages/PersonalSpacePage.tsx` : erreurs affichées dans le formulaire, écran de confirmation « Votre mot de passe a été mis à jour. » persistant jusqu’au clic sur « Continuer vers mon espace ».
- **Honnêteté « Chiffré et synchronisé »** : `OSDesktop` affiche désormais « Démonstration locale » en démo, « Connexion indisponible » si erreur API ou `navigator.onLine = false` (écoute des événements `online`/`offline`), « Connexion… » pendant le chargement, et « Chiffré et synchronisé » **uniquement** lorsqu’un espace personnel est réellement chargé, sans erreur et connecté. Même traitement dans le badge « Vue d’ensemble » et retrait des formulations « est synchronisé » dans les messages de bienvenue AIME / guidance quand l’espace est local.

## 6. Résultats réellement observés (tous exécutés sur cette version hors production)

1. **Permissions serveur & anti-IDOR** — script Node appelant les vrais handlers `api/*.js` avec le vrai client `@supabase/supabase-js` sur transport PostgREST/GoTrue simulé en mémoire : **347 vérifications, 347 réussies, 0 échec** (matrice exhaustive GET/POST/PUT/DELETE sur `budget-items`, `contacts`, `tasks`, `vendors`, `loan-scenarios`, `media` pour 6 profils `anon`, non membre, `viewer`, `vendor`, `editor`, `owner` ; lectures inter-mariages refusées ; listes globales vides/refusées ; spoof `id` d’un autre mariage + slug autorisé systématiquement bloqué sans altérer la ligne cible ; injection batch bloquée ; liste `/api/workspaces` filtrée ; `/api/personal-workspaces` limité à l’appartenance ; upload refusé anonyme / autre mariage).
2. **Schéma SQL initial (`000`) + `001` + `003`** — exécution des DDL `CREATE TABLE`/`CREATE INDEX` dans une base relationnelle vide via mappage de types PostgreSQL → SQLite, vérification des clés étrangères (`PRAGMA foreign_key_check`) et rejet d’une ligne orpheline : **14 tables créées, toutes les colonnes insérées/mises à jour par l’API présentes, contraintes FK effectives**. **Limite** : binaire PostgreSQL/`psql` absent du conteneur — le DDL n’a donc pas été exécuté sur un serveur PostgreSQL réel.
3. **Tests navigateur sur le build de production (Chromium Playwright)** — session Supabase réelle gérée par la vraie librairie `@supabase/supabase-js` avec points de terminaison GoTrue HTTP interceptés, routes API interceptées : **18 vérifications, 18 réussies, 0 échec** :
   - connexion `signInWithPassword` -> jeton de session transmis exactement en `Authorization: Bearer …` aux appels `/api/personal-workspaces`, aux chargements du bureau en mode personnel (`/api/workspace*`) **et aux mutations métier** (`PUT /api/workspaces` déclenché depuis l’interface Causalité) ;
   - inscription renvoyant un utilisateur sans session -> message « E-mail de confirmation envoyé… » affiché sans fausse session ;
   - récupération : clic « Mot de passe oublié » -> requête `/auth/v1/recover` avec le bon e-mail + message neutre ; ouverture d’un lien avec fragment `#type=recovery` (chargement complet de page) -> détection par Supabase Auth -> événement `PASSWORD_RECOVERY` -> formulaire de nouveau mot de passe ; mots de passe non identiques -> erreur affichée dans le formulaire et **0 requête `PUT /auth/v1/user`** ; mots de passe identiques -> exactement 1 `PUT /auth/v1/user` avec le nouveau mot de passe et écran de confirmation visible ;
   - démonstration autonome avec **toutes les requêtes `/api/**` interrompues** : bureau Camille & Gabriel et fenêtres métier Budget fonctionnels localement, **0 requête vers les API d’espace** (seules 2 requêtes de configuration `/api/launch` bloquées sans impact), libellé « Démonstration locale » et aucune mention « Chiffré et synchronisé » ;
   - « Chiffré et synchronisé » vérifié dans les 4 sens : présent en espace personnel sain et connecté, remplacé immédiatement par « Connexion indisponible » dès la perte de connexion (`offline`), absent au rechargement avec API 503, absent en démo autonome ;
   - téléchargement direct de `/downloads/aime-launch-export.zip` depuis le `dist/` servi en HTTP simple : HTTP 200 `application/zip`, taille exacte et SHA-256 identique à l’archive racine, lien du pied de page avec attribut `download` présent.
4. **Archive complète & reproductibilité** : deux exécutions successives de `scripts/build-export.mjs` ont produit deux archives de taille strictement identique et de **même SHA-256** (aucune imbrication), avec `scripts/verify-export.mjs` concluant à `ok: true` (aucun fichier manquant, aucun `.env`, aucune clé réelle dans `.env.example`, aucun script Arena dans `dist`, `src/` et `docs/` complets). Vérification finale de l’archive extraite dans un dossier vierge : `CHECKSUMS.sha256` valide à 100 %, compilation isolée `npm run build` réussie (code 0, `dist/` propre sans scripts Arena, police Outfit et images présentes).
5. **Inscriptions réelles dans Supabase (base partagée)** — relue par outil après tous les tests : `launch_settings.features.signups` toujours **`false`** et `signups_verified` toujours **`false`** ; `launch_contributions` toujours à **0 ligne** ; aucune ligne de production modifiée.

## 7. Limites, tests non exécutés et accès manquants (non présentés comme réussis)

- **Aucun déploiement ni push** : `deploy_to_vercel`, `wrangler`, et `git push` n’ont pas été appelés. Le dépôt distant `https://github.com/mattmezstitchlab/aime-wedding-officiel` n’a pas été modifié et ses liens publics de téléchargement ne sont pas actifs aujourd’hui. La destination finale Cloudflare Pages / `lemondeaime.com` est préparée et documentée, non déployée ; DNS/domaine non touchés.
- **Envoi et réception réels d’e-mails Supabase Auth non validés** : les tests Auth utilisent le vrai client navigateur `@supabase/supabase-js` mais interceptent les réponses HTTP de GoTrue (`/auth/v1/*`). Le conteneur n’a pas de résolution réseau sortante vers Supabase ; aucun e-mail réel n’a été envoyé ni reçu. **L’espace personnel et les inscriptions restent désactivés en base (`signups=false`).**
- **PostgreSQL réel non exécuté** : les migrations `000`/`001`/`003` ont été validées structurellement (14 tables, colonnes API, FK via moteur SQLite mappé), pas via `psql`/`supabase db push` (binaires absents). À exécuter sur un projet Supabase de préproduction vierge par le propriétaire.
- **Permissions RLS directes via clé publique PostgREST non testées en réseau** : la matrice teste l’autorisation applicative des routes serveur (qui utilisent la clé `service_role`). Les requêtes directes avec la clé publique doivent être bloquées par `ENABLE RLS`/`REVOKE` (`000`–`003` SQL à appliquer). Script `scripts/verify-supabase-security.mjs` fourni à lancer sur préproduction.
- **Cloudflare Pages réel non déployé ni testé en runtime V8 Workers** : l’adaptateur et le middleware sont inclus dans l’archive mais l’environnement Workers hébergé n’a pas été utilisé (`wrangler` non installé, aucun identifiant Cloudflare).
- **Compilation de l’archive extraite** : `node_modules` n’est volontairement pas inclus dans le ZIP ; la compilation dans le dossier vierge a utilisé un lien symbolique vers le `node_modules` du workspace (registre npm inaccessible hors réseau), sans partager aucun fichier source. `package-lock.json` est fourni pour un `npm ci` normal sur GitHub Actions / Cloudflare Pages.
- Tests navigateur effectués sous Chromium uniquement (pas de Safari/iOS physique).
