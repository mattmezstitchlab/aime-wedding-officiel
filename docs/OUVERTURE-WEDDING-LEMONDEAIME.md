# AIME® Wedding — Préparation d’ouverture expérimentale pour lemondeaime.com

Ce document complète les guides précédents. **Aucun déploiement en production n’a été effectué, le domaine `lemondeaime.com` et les DNS n’ont pas été modifiés.** Seule une balise HTML `<link rel="canonical" href="https://lemondeaime.com/" />` et une variable facultative `VITE_PUBLIC_SITE_URL` documentent le domaine cible (sans aucun effet DNS). La direction artistique validée (blanc, cartes épurées, carrés d’icônes sans dégradé, visuels pleine largeur sans filtre noir, aucun pictogramme étoile) est conservée.

## 1. Deux modes indépendants

### Mode 1 — Démonstration publique (ouverte immédiatement, sans inscription)
- **Mariage fictif Camille & Gabriel** (`slug` local `demo-camille-gabriel`, données fictives à adresses `.invalid`, mention explicite **« Démonstration »** dans le badge Hero, sur la photo, dans la carte de mode, dans la barre supérieure du bureau et dans le bandeau du projet).
- **Exécution 100 % locale dans le navigateur** : `WorkspaceContext` démarre par défaut en `dataSource = 'local-demo'`. Toutes les routes `/api/workspace`, `/api/workspaces`, `/api/budget-items`, `/api/contacts`, `/api/tasks`, `/api/vendors`, `/api/loan-scenarios`, `/api/media`, `/api/aime`, `/api/upload` sont interceptées par `src/lib/localDemoStore.ts` et traitées **en mémoire locale**, sans aucune requête réseau.
- **Conséquences vérifiées** : même si toutes les API de données réelles répondent 503 (ou qu’aucune API n’existe), la démonstration charge, la couronne simule, **Appliquer** met à jour le budget local et revalide le brouillon par une relecture locale, AIME répond localement, le plan de table, les contacts et le budget locaux fonctionnent. **Zéro écriture et zéro lecture réseau vers les données réelles.**
- La démo est volontairement en mémoire de session : un rechargement la réinitialise. Un menu **Fichier → Réinitialiser la Démonstration** permet aussi de la remettre à zéro à tout moment.
- Le mode Universel reste accessible dans un second bac à sable purement local (`demo-universel-local`).

### Mode 2 — Espace personnel (Supabase Auth, fermé par défaut jusqu’à vérification réelle)
- Route : **`/espace-personnel`** (l’ancienne route `/connexion` redirige vers elle).
- Fonctionnalités implémentées côté client (`src/contexts/AuthContext.tsx` et `src/pages/PersonalSpacePage.tsx`) :
  - Inscription (`signUp` avec `emailRedirectTo`) et message « e-mail de confirmation envoyé » + bouton **Renvoyer l’e-mail de confirmation** (`resend`).
  - Connexion (`signInWithPassword`) et déconnexion.
  - Mot de passe oublié (`resetPasswordForEmail` avec `redirectTo …/espace-personnel?recovery=1`) et écran de nouveau mot de passe déclenché par l’événement **`PASSWORD_RECOVERY`** (`updateUser({ password })`).
  - Liste « Mes mariages » chargée via **`GET /api/personal-workspaces`** (serveur vérifie le jeton Supabase, ne renvoie que les mariages dont l’utilisateur est membre dans `wedding_members` ou créateur, avec son rôle). Ouverture dans le bureau par « Ouvrir mon mariage » (`/bureau?espace=<slug>`) qui bascule `WorkspaceContext` en `dataSource = 'personal'` et joint automatiquement le jeton de session en `Authorization: Bearer …` sur toutes les requêtes de cet espace.
- **État par défaut fermé** : dans la base, `launch_settings.features.signups = false` et `signups_verified = false`. Tant que le double verrou n’est pas levé côté serveur, la page n’affiche **aucun formulaire de connexion/inscription** et explique précisément ce qui n’est pas vérifié et quelle configuration manque. La création d’espaces (`weddings`) reste également à `false` et exige de toute façon un utilisateur Supabase authentifié.

## 2. Permissions isolées par mariage et par rôle (serveur + SQL)

Nouvelle table `public.wedding_members` (`workspace_slug`, `user_id`, `email`, `role` dans `owner`/`editor`/`vendor`/`viewer`), créée sur Supabase via les outils et doublée dans la migration **`supabase/migrations/003_wedding_members_and_auth.sql`** (index unique `(workspace_slug, user_id)`, `ENABLE ROW LEVEL SECURITY`, révocation `anon`, droits `authenticated` limités à la lecture de ses propres lignes, politiques RLS).

Contrôle systématique côté serveur (`api/_launchServer.js` sur `api/workspace.js`, `api/workspaces.js` et toutes les routes CRUD de modules) :

| Rôle | Lecture du mariage | Écriture autorisée |
|---|---|---|
| `owner` / créateur | Oui | Tous les modules (dont effectif, budget, invités, réglages) |
| `editor` | Oui | Tous les modules du mariage (même si le drapeau `weddings` *création* est fermé : modifier un mariage existant n’est pas créer un mariage) |
| `vendor` | Oui | Uniquement `tasks` et `vendors` (écriture budget, scénario crédit, effectif ou invités refusée **403 `ROLE_FORBIDDEN`**) |
| `viewer` | Oui | Aucune (**403 `ROLE_FORBIDDEN`**) |
| Non membre (même authentifié) | **403 `NOT_WEDDING_MEMBER`** | **403** |
| Anonyme | **401 `AUTH_REQUIRED`** | **401** |

- `GET /api/workspaces` ne renvoie à un utilisateur authentifié que les espaces réels dont il est membre/créateur (plus les espaces démo serveur s’ils sont listés, jamais les mariages privés d’autrui).
- Toute création de mariage réel via `POST /api/workspaces` insère automatiquement une ligne `wedding_members` avec `role = 'owner'` pour son créateur et positionne `profile.is_demo = false`.
- Les RSVP publics en lien direct sur un mariage réel restent fermés quand `invitations = false`, et même activés ne peuvent modifier que les 4 champs RSVP (nom et table protégés).

## 3. Hero, remarques et mobile

- Hero **AIME® Wedding — Expérimentation publique** : dates **Du 1er au 17 janvier 2027**, deux cartes de modes (« Démonstration » et « Espace personnel »), boutons d’ouverture de démo et d’invitation à participer.
- **Dispositif de remontée des remarques intégré dans le Hero** (`#remarques-hero`) : type (Remarque / Suggestion / Anomalie privée), sujet et message, envoi vers **`POST /api/launch`** (seule API appelée, hors bac à sable local, écrivant uniquement dans la table dédiée `launch_contributions` avec `consent_public = false` et `status = 'pending'`). Confirmation avec numéro de référence réel renvoyé par la base. Si le serveur de collecte est injoignable, message d’erreur honnête « Remarque non envoyée… » (jamais de faux succès) pendant que la démonstration continue de fonctionner. Le formulaire détaillé et le compteur réel restent accessibles via le lien « Formulaire détaillé » (`#participer`).
- **Rendez-vous** : phrase explicite « Le rendez-vous du 18 janvier à 13 h 13, heure de Paris. » et compte à rebours sur la cible calculée en fuseau `Europe/Paris` (`2027-01-18T13:13`).
- **Débordements mobiles du dock corrigés** :
  - la mention « Démonstration » ajoutée dans la barre supérieure faisait déborder les contrôles de droite à 320 px : correctif responsive (`hidden min-[380px]:flex` sur le sélecteur de mode en barre de menu sous 380 px, `min-w-0`, resserrement des espacements) ;
  - règles CSS dédiées mobile forçant `overflow-x: auto`, `overflow-y: hidden`, `max-width: 100%`, `touch-action: pan-x`, `overscroll-behavior` contenu ;
  - gestion du glissement tactile sur le dock : au-delà de 8 px de déplacement horizontal, le clic déclenché au relâchement du doigt est neutralisé (`onClickCapture`) pour ne jamais ouvrir une application en faisant glisser le dock ; zoom sur `pointerType === 'touch'` déjà neutralisé et vérifié.

## 4. Calculs des simulations : vérifications et corrections apportées

1. **Source unique de calcul financier** : création de `src/lib/financeMath.js` (partagé par `src/lib/format.ts` et `api/_helpers.js` via réexport). Auparavant le simulateur arrondissait différemment du serveur et le serveur ignorait le **différé partiel** (`deferral_months`) dans le calcul de la mensualité enregistrée : un prêt simulé avec différé avait une mensualité affichée différente de celle stockée en base. Désormais écran, scénario sauvegardé et bac à sable local appellent exactement la même fonction (`deferralMonths` compris, capitalisé `P×(1+r)^d` amorti sur `n` mois).
2. **Cohérence au centime entre résumé et tableau d’amortissement** : mensualité hors assurance arrondie au centime, dernière échéance ajustée au capital restant pour un solde exact à **0,00 €** ; `totalPaid`, `totalInterest` et `totalCost` sont calculés comme sommes exactes des lignes du tableau d’amortissement (plus d’écart de quelques centimes entre somme des paiements et `totalPaid`).
3. **Recalcul d’effectif cohérent partout** : les postes liés à l’effectif (`unit_cost > 0`) sont tous recalculés en `Math.round(headcount × unit_cost)` avec `quantity = headcount` dans le serveur (`api/workspaces.js`), le modèle du cadran (`dialModel.ts`) et le bac à sable local. Dans `CausalityApp`, l’aperçu « Budget restauration » affichait auparavant seulement `headcount × premier unit_cost trouvé` (risque de confondre navettes et traiteur et de ne montrer qu’une ligne) : il affiche désormais le total prévu recalculé et l’écart exact sur le nombre de lignes concernées (écart entre aperçu et application supprimé).

Exemples réellement vérifiés par calcul indépendant Python :
- 10 000 € à 5,4 % sur 24 mois, assurance 18 €/mois : mensualité hors assurance **440,51 €**, mensualité totale **458,51 €** ; somme des paiements du tableau = `totalPaid` (11 004,19 €), somme des intérêts = `totalInterest` (572,19 €), solde final 0.
- Différé 3 mois sur 8 000 € à 6 % sur 36 mois (assurance 20 €) : capital capitalisé cohérent, route serveur identique au centime au simulateur.
- 80 / 120 / 140 invités : tables `Math.ceil(effectif / 8)` (120 → 15 tables, 140 → 18 tables), traiteur 63 €/pers. et navettes 10 €/pers. recalculés ensemble (`19420 €` de total prévu après passage 120 → 140, écart `+1460 €` exact sur ce jeu d’exemple).

## 5. Nettoyage Arena, police et images

- Suppression directe dans `index.html` des scripts **`<script data-arena-recording="true">` (rrweb / `arena:init`, `arena:recording-data`)** et **`<script data-element-picker>`**. `index.html` ne contient plus que le HTML de base et `<script type="module" src="/src/main.tsx">`.
- `vite.config.ts` ne charge le plugin `.vite-source-tags.js` qu’en `mode === 'development'` : le build de production (`vite build`, mode `production`) n’injecte **aucun attribut `data-source-loc`**.
- Vérifié par recherche textuelle dans `dist/index.html` et les bundles JS compilés puis par inspection du DOM dans Chromium : **0** `data-arena-recording`, `element-picker`, `rrweb`, `arena:edit-mode`, `data-source-loc`, 0 script CDN `jsdelivr`.
- Police **Outfit** incluse en local (`public/fonts/outfit-latin.woff2`), déclarée en `@font-face` `Outfit` dans `src/index.css` et appliquée au `body` (le cadran conserve son `@font-face` `OutfitDial` sur le même fichier). `document.fonts.check('400 16px Outfit')` renvoie `true` et `getComputedStyle(document.body).fontFamily` commence par `Outfit`.
- Images `hero-wedding.webp`, `universal-team.webp`, `device-float.webp`, `intergenerational.webp` toutes présentes dans `public/images/` et copiées dans `dist/images/` (vérifiées chargées `naturalWidth > 0` et servies HTTP 200). Aucune ressource manquante détectée.

## 6. Export GitHub / Cloudflare Pages et fonctionnement indépendant

- Archive : `aime-launch-export.zip` (dossier racine `aime-launch/` avec `src/`, `api/`, `functions/`, `supabase/migrations/001…003`, `docs/`, `public/` (police + images), `dist/` précompilé, `package.json`/`package-lock.json` alignés, `wrangler.toml`, `vercel.json` propre sans `env`, `.github/workflows/`, `.env.example` sans secret, `CHECKSUMS.sha256`).
- Compatibilité Cloudflare Pages : l’adaptateur `functions/api/[[path]].js` embarque aussi la nouvelle route `personal-workspaces` dans sa liste blanche ; `wrangler.toml` conserve `nodejs_compat` et `pages_build_output_dir = "dist"` ; `public/_redirects` contient `/espace-personnel` (ainsi que `/bureau`, `/admin`, `/connexion`, `/confidentialite`).
- Le dossier compilé `dist/` est **indépendant d’Arena** : il a été testé en l’extrayant de l’archive et en le servant par un simple serveur HTTP Node (sans Vite, sans plugin Arena) associé à l’adaptateur Cloudflare Pages Functions extrait. Les routes directes `/`, `/bureau`, `/espace-personnel` s’ouvrent via `_redirects`, `/api/launch` répond 200 via l’adaptateur et enregistre réellement une remarque dans un serveur PostgREST local via les appels HTTP du vrai client `@supabase/supabase-js` (compteur passant de 0 à 1), `/api/launch-admin` renvoie 401 sans jeton, les 5 ressources police/images répondent 200.

## 7. Configuration et accès manquants à compléter avant ouverture (par le propriétaire)

1. **Supabase Auth → URL Configuration** : ajouter dans *Redirect URLs* :
   - `https://lemondeaime.com/espace-personnel`
   - les URLs de prévisualisation utilisées pour la vérification (ex. `https://<projet-preview>.vercel.app/espace-personnel` et/ou URL Cloudflare Pages de test).
   Sans cela, les liens de confirmation d’inscription et de réinitialisation seront refusés ou redirigés vers l’URL par défaut du projet. Définir aussi `Site URL` le moment venu après validation finale, et `VITE_PUBLIC_SITE_URL=https://lemondeaime.com` dans les variables de build au moment de l’ouverture officielle (par défaut vide : les redirections utilisent `window.location.origin`).
2. **Envoi d’e-mails Supabase Auth (SMTP)** : confirmer que le service d’envoi intégré à Supabase est suffisant ou configurer un **SMTP personnalisé** (le service par défaut de Supabase est fortement limité en volume et réservé à des tests restreints) ; vérifier les modèles *Confirm signup* et *Reset password*. Sans SMTP correctement configuré, la confirmation par e-mail ne peut pas fonctionner en conditions réelles.
3. **Migrations SQL à appliquer via SQL Editor / CLI Supabase** (tables créées via outil mais niveau SQL `ENABLE RLS` / `REVOKE` non vérifié par connexion directe faute de réseau sortant) :
   - `supabase/migrations/001_launch_public.sql` ;
   - `supabase/migrations/003_wedding_members_and_auth.sql` ;
   - puis, après validation serveur et sauvegarde, `supabase/migrations/002_existing_tables_rls.sql` (recommandé pour bloquer l’accès direct PostgREST par clé publique aux tables applicatives existantes).
4. **Secrets serveur** à définir chez l’hébergeur (Vercel ou Cloudflare) avant préproduction : `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (secret), `ADMIN_API_TOKEN` (secret ≥ 32 caractères). Ne jamais les mettre avec un préfixe `VITE_`.
5. **Accès non disponibles dans cet environnement** : aucun accès console Supabase Auth pour tester l’envoi d’e-mails réels, aucun identifiant Cloudflare (`wrangler` non installé), aucun jeton GitHub (`git push` non effectué), aucun réseau sortant vers Supabase depuis le conteneur (les tests Auth réels et réseau RLS n’ont pas pu être exécutés en direct).
