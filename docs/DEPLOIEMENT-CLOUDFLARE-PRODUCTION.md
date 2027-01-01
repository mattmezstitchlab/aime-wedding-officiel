# Runbook de mise en production — GitHub (`mattmezstitchlab/aime-wedding-officiel`) → Cloudflare Pages → `lemondeaime.com`

## État de la prévisualisation — 1er janvier 2027

Ce dépôt est désormais publié sur la branche `preview-manuel`. Le projet Cloudflare Pages **aime-launch** possède déjà une publication à l'adresse **https://aime-launch.pages.dev** ; sa branche de production technique est `preview-manuel` pour l'expérimentation uniquement. Les déploiements automatiques sont à vérifier après la réautorisation GitHub. Les instructions historiques ci-dessous ne justifient pas de recréer le projet ni de basculer le domaine principal.

- Le domaine `lemondeaime.com` n'a pas été modifié.
- Un projet Supabase dédié `aime-launch`, en région européenne, a été initialisé avec les migrations 000–005. Les 18 tables ont RLS activé et aucun droit direct de lecture/écriture pour les rôles anon/authenticated. Les comptes publics restent verrouillés.
- `wrangler.toml` contient uniquement les paramètres publiables du projet et l'URL de prévisualisation.
- Les secrets `SUPABASE_SERVICE_ROLE_KEY` et `ADMIN_API_TOKEN` restent à configurer comme secrets Cloudflare, jamais dans Git.
- Avant ouverture des inscriptions, configurer les URL de redirection et le SMTP transactionnel Supabase, puis vérifier la réception réelle et l'isolation de deux comptes sur l'URL de prévisualisation.
- L'état actuel du déploiement doit être vérifié dans Cloudflare : le succès de GitHub Actions ne prouve pas qu'une version a été effectivement publiée.

---

Ce document est la procédure exacte à exécuter par le propriétaire. Dans l’environnement de préparation actuel :
- Aucun identifiant Cloudflare, GitHub ou SMTP n’est disponible et le réseau sortant du conteneur vers Internet est bloqué.
- Par conséquent, le **push sur GitHub, la connexion Cloudflare Pages, le branchement de `lemondeaime.com` et la réception réelle d’e-mails n’ont pas été effectués par nos soins** (classés BLOQUANT d’accès dans le rapport). Aucun DNS de messagerie n’a été touché.

---

## A. Préparer et pousser le dépôt GitHub propre (commandes exactes)

Sur une machine disposant de Git et des droits d’écriture sur `https://github.com/mattmezstitchlab/aime-wedding-officiel` :

```bash
# À partir de l’archive aime-launch-export.zip extraite dans un dossier aime-launch :
npm ci --ignore-scripts
npm run test:server
npm run build
npm run export:full
npm run verify:export

git init                         # si le dossier n’est pas déjà un clone du dépôt
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/mattmezstitchlab/aime-wedding-officiel.git
git checkout -B main
# Vérifier qu’aucun .env n’est indexé :
git status --short
# .gitignore exclut .env et .env.* ; seul .env.example (sans secrets) est suivi.
git add -A
git status --short | grep -E "^A  \.env$" && { echo "ERREUR: .env indexé — NE PAS COMMITTER"; exit 1; } || true
git commit -m "AIME Wedding — stabilisation ouverture publique, auth sans mot de passe, profils et Cloudflare Pages"
git push -u origin main
```

Remarque : GitHub ne calcule pas `dist/` dans ses ZIP automatiques (et notre dépôt le régénère côté Cloudflare via la commande de build). Si vous souhaitez que l’archive complète générée reste téléchargeable directement sur le site Pages, conservez `public/downloads/aime-launch-export.zip` dans Git (`.gitignore` l’autorise explicitement) après l’avoir générée **avant** le `git add -A` :

```bash
npm run build && npm run export:full   # place la copie finale dans public/downloads/ et dist/downloads/
git add public/downloads/aime-launch-export.zip aime-launch-export.zip.sha256
git commit -m "Ajout archive complète téléchargeable"
git push origin main
```

---

## B. Supabase : migrations, RLS, Auth SMTP et vérification réseau réelle

1. **Migrations** (SQL Editor Supabase ou `npx supabase db push`) dans l’ordre : `000`, `001`, `002`, `003`, `004`. La migration `004` applique `ALTER TABLE … ENABLE ROW LEVEL SECURITY` et les `CREATE POLICY` sur `user_profiles` (SELECT/INSERT/UPDATE/DELETE propres à `auth.uid()::text = user_id`), `user_activity_events` (SELECT/INSERT propres), `auth_otp_attempts` (aucun accès client) et `account_deletion_requests` (lecture propre uniquement).
2. **Test RLS réel avec clé publique (à exécuter depuis votre machine connectée, hors conteneur)** :
   - Remplacer les valeurs et exécuter en bash :
     ```bash
     SUPA="https://<VOTRE_PROJET>.supabase.co"
     ANON="<CLE_ANON_PUBLIQUE>"
     # 1) Lecture anonyme SANS clé -> doit échouer 401 à la gateway PostgREST
     curl -s -o /dev/null -w "%{http_code}\n" "$SUPA/rest/v1/user_profiles?select=user_id"
     # 2) Lecture avec clé anon seule (sans jeton utilisateur) -> RLS doit renvoyer [] ou 401 (jamais les lignes des utilisateurs)
     curl -s -H "apikey: $ANON" -H "Authorization: Bearer $ANON" "$SUPA/rest/v1/user_profiles?select=user_id"
     # 3) Lecture auth_otp_attempts avec clé anon -> doit renvoyer [] (policy false / service_role uniquement)
     curl -s -H "apikey: $ANON" -H "Authorization: Bearer $ANON" "$SUPA/rest/v1/auth_otp_attempts?select=id"
     ```
     Si `user_profiles` renvoie `[]` (alors qu’un compte de test y a une ligne) et `auth_otp_attempts` renvoie `[]`, la RLS bloque la lecture directe. Vérifier aussi dans Dashboard → Authentication → Policies que le bouton **RLS enabled** apparaît bien sur les 4 nouvelles tables et `wedding_members` / `launch_contributions`.
3. **Auth & SMTP** : suivre README §3 (URL de redirection `https://lemondeaime.com/espace-personnel`, modèle Magic Link contenant `{{ .ConfirmationURL }}` et `{{ .Token }}`, SMTP transactionnel configuré, Sender domain authentifié SPF/DKIM sans toucher aux MX existants).

---

## C. Cloudflare Pages — projet `aime-launch` : 1) publication manuelle contrôlée, 2) déploiement continu (aucune publication sans confirmation)

**Principe** : dans la préparation actuelle nous n’avons rien déployé (ni Cloudflare, ni GitHub, ni domaine). La publication doit être déclenchée par le propriétaire en deux phases, dans l’ordre, avec confirmation explicite.

### Phase 1 — Première publication manuelle contrôlée (sur URL de préversion `preview-manuel`, hors domaine final)
1. Prérequis sur la machine du propriétaire : Node 22, compte Cloudflare avec droits sur le compte où créer/vérifier le projet **`aime-launch`**. Authentification Wrangler interactive locale (`npx wrangler login` — ouvre le navigateur du propriétaire, aucun jeton écrit dans les fichiers du projet).
2. Build vérifié en local : `npm ci --ignore-scripts && npm run test:server && npm run build` (génère `dist/` avec `public/_redirects`, functions et assets).
3. Créer le projet **`aime-launch`** s’il n’existe pas : `npx wrangler pages project create aime-launch --production-branch main` (si le message indique qu’il existe déjà, continuer).
4. Dans Cloudflare Dashboard → **Workers & Pages → aime-launch → Settings → Environment variables** : renseigner Production ET Preview avec `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_SITE_URL` (mettre l’URL de préversion pour Preview, `https://lemondeaime.com` pour Production), `NODE_VERSION=22`, et **les secrets** `SUPABASE_SERVICE_ROLE_KEY` et `ADMIN_API_TOKEN`. Vérifier dans Settings → Functions que le flag **`nodejs_compat`** est bien activé (`compatibility_flags` dans `wrangler.toml`).
5. **Publier manuellement sur la branche de préversion (commande exacte)** :
   ```bash
   npx wrangler pages deploy dist --project-name aime-launch --branch preview-manuel
   ```
   Cela déploie l’archive de prévisualisation à l’URL générée par Wrangler (`https://preview-manuel.aime-launch.pages.dev` ou URL d’alias affichée par Wrangler), **sans toucher au domaine final `lemondeaime.com` ni à la production**.
   Alternative sans CLI : dans Cloudflare Dashboard → `aime-launch` → Create deployment → **Direct Upload** de `dist/` sur une branche non-production.
6. **Tests sur cette URL de préversion (avant toute mise en production)** : ajouter `https://preview-manuel.aime-launch.pages.dev/espace-personnel` aux Redirect URLs de Supabase Auth, puis suivre le protocole de réception réelle des e-mails (§E) avec 2 vraies boîtes e-mail. Ne pas passer à la production tant que cette phase n’est pas réellement validée.

### Phase 1bis — Publication manuelle contrôlée vers la production (`aime-launch.pages.dev`), uniquement après confirmation finale
Après accord écrit/verbal explicite du propriétaire :
- Commande exacte depuis la machine du propriétaire : `npx wrangler pages deploy dist --project-name aime-launch --branch main`
- Ou workflow GitHub manuel : GitHub → Actions → « Publication Cloudflare Pages (manuelle contrôlée uniquement) » → Run workflow → `branch` = `preview-manuel` (pour préversion) puis `main` (seulement après confirmation finale), `confirm` = `DEPLOY`. Secrets GitHub requis uniquement si ce workflow est utilisé : `CLOUDFLARE_API_TOKEN` (permissions Pages:Edit) et `CLOUDFLARE_ACCOUNT_ID` (+ `vars` `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `PUBLIC_SITE_URL`). Ne pas activer ce workflow en push automatique.

### Phase 2 — Bascule vers le déploiement continu (après validation de la publication manuelle)
- Dans Cloudflare → **`aime-launch`** → **Settings → Builds & deployments → Git repository** → **Connect to Git** → GitHub `mattmezstitchlab/aime-wedding-officiel` → Production branch **`main`** → Build command `npm ci --ignore-scripts && npm run build` (ce script `build` compile `dist/` ET génère `/downloads/aime-launch-export.zip` dans `dist/downloads/` sans committer le ZIP dans Git) → Build output directory `dist` → **Save and Deploy** (confirmer explicitement le basculement de Direct Upload vers Git proposé par Cloudflare).
- À partir de cette action du propriétaire, chaque push sur `main` déclenche un déploiement de production automatique, et chaque pull request une URL de préversion. Les branches de préversion peuvent aussi être limitées dans « Branch deployments » (production `main` uniquement + previews choisies).
- Si le projet `aime-launch` est déjà connecté à Git dès la création et que vous préférez garder une confirmation manuelle de production avant la phase 2 : garder Direct Upload (`wrangler pages deploy`) jusqu’à validation, puis connecter Git comme ci-dessus.

## D. Domaine `lemondeaime.com`, HTTPS, redirection www et DNS

1. **Custom domains** (Pages → projet → Custom domains) : ajouter `lemondeaime.com` puis `www.lemondeaime.com`.
   - Zone DNS sur Cloudflare : enregistrements CNAME automatiques (proxifiés).
   - DNS chez un registrar externe : créer chez ce registrar `CNAME` `@` → `<projet>.pages.dev` et `CNAME` `www` → `<projet>.pages.dev` (ou transférer la zone DNS chez Cloudflare en changeant uniquement les **nameservers** du domaine après export complet de tous les enregistrements DNS existants, **y compris MX et TXT mail**).
2. **HTTPS** : SSL/TLS → **Full (strict)**, **Always Use HTTPS** activé. Vérifier `curl -I https://lemondeaime.com` → HTTP 200, `strict-transport-security` ou redirection 301 depuis `http://`.
3. **www → apex** : Rules → Redirect Rules → Hostname equals `www.lemondeaime.com` → Dynamic `concat("https://lemondeaime.com", http.request.uri.path_and_query)` → 301.
4. **Redirections Auth Supabase** : une fois le domaine actif, ajouter/vérifier dans Supabase URL Configuration `https://lemondeaime.com/espace-personnel` (et `https://www.lemondeaime.com/espace-personnel` en Redirect URL additionnelle au cas où un lien partirait de l’URL www avant redirection).

---

## E. Protocole de validation réelle OBLIGATOIRE avant ouverture des comptes (`signups`)

À exécuter sur l’URL réellement déployée (`*.pages.dev` ou `https://lemondeaime.com`) — **aucun de ces points ne doit être coché à l’avance** :

1. **Configuration SMTP & modèles** en place ; `signups` reste `false` pendant les essais initiaux.
2. Préparer au moins **deux vraies adresses e-mail de test distinctes** dont vous avez accès à la boîte de réception (A et B). Pour pouvoir créer ces comptes de test avant ouverture publique, soit utiliser des invitations manuelles `supabase.auth.admin.inviteUserByEmail` depuis un script local serveur (`SUPABASE_SERVICE_ROLE_KEY` local non partagé), soit activer temporairement la création sur un environnement de préproduction dédié :
   - Ouvrir `https://<env-test>/espace-personnel` → onglet « Lien / Code (sans mot de passe) ».
   - Saisir e-mail A → « Recevoir mon lien magique et mon code » → **constater la réception réelle de l’e-mail dans la boîte A** (vérifier expéditeur, absence de rejet SPF/DKIM, présence à la fois du lien et du code `{{ .Token }}` — si le code n’apparaît pas, corriger le modèle Magic Link dans Supabase et renvoyer après cooldown).
3. **Test lien magique** : ouvrir le lien depuis l’e-mail → redirection vers `https://<domaine>/espace-personnel` avec session connectée, badge « E-mail vérifié », profil créé (`user_profiles` contient une ligne pour ce `user_id` dans Supabase Table Editor), espace personnel créé.
4. **Test OTP code** : demander un nouvel envoi sur une seconde session / après cooldown (45 s), saisir le code à 6 chiffres dans l’interface → session ouverte ; tester aussi un code volontairement faux (`000000`) → message d’erreur explicite, aucune session.
5. **Accès bureau et persistance** : cliquer « Accéder directement à mon bureau » → modifier un poste budget ou ajouter une tâche dans cet espace personnel → revenir à `/espace-personnel`, sauvegarder un nom affiché et des préférences → **Se déconnecter** → se reconnecter par lien magique/code → vérifier que le nom affiché, le poste budget modifié et la tâche ajoutée sont retrouvés.
6. **Isolation entre 2 comptes** : répéter avec le compte B (code `654321` remplacé par le vrai code reçu dans la boîte B) → vérifier que B obtient un autre espace personnel et ne voit ni le profil ni les budgets de A. Tester aussi dans la console réseau une requête directe avec le jeton de B vers l’URL de l’espace de A (`GET /api/workspace?slug=<slugA>`) → doit retourner **403**.
7. **Liens expirés et déconnexion** : réutiliser un ancien lien magique déjà consommé ou expiré → message explicite « lien magique a expiré ou a déjà été utilisé » ; bouton déconnexion → jetons `sb-…-auth-token` supprimés du `localStorage`.
8. **Suppression du compte de test** : sur le compte B, cliquer « Supprimer mon compte et mes données », taper `SUPPRIMER` → retour à l’accueil, session fermée ; vérifier dans Supabase Dashboard → Authentication → Users que l’utilisateur B a bien disparu et dans `user_profiles` qu’aucune ligne B ne reste.
9. **Seulement après réussite de 1–8** : ouvrir `/admin` → section « Configuration des activations » → cocher le drapeau `signups`, cocher `signups_verified` et saisir une note de vérification réelle (« Réception e-mails, lien magique, OTP, persistance et isolation 2 comptes vérifiés le … ») → Enregistrer. Le serveur refuse l’activation si une de ces conditions manque.

---

## F. Après ouverture — retour arrière rapide

- Les drapeaux serveur (`demo`, `weddings`, `invitations`, `contributions`, `releases` ou re-passer `signups` à `false`) coupent une fonctionnalité côté serveur **sans redéploiement** et sans supprimer la moindre donnée utilisateur.
- Si un déploiement Cloudflare Pages pose problème : Pages → projet → Deployments → sélectionner le dernier déploiement stable → **Rollback to this deployment**.
- Ne jamais utiliser `supabase/migrations/rollback_001_launch_public_nondestructif.sql` pour supprimer des données : il désactive uniquement les fonctions par drapeaux.
