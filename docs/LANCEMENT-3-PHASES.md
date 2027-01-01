# AIME® — Lancement public en trois phases (heure de Paris)

Fuseau unique : **Europe/Paris** (`Europe/Paris`). En janvier 2027, Paris est en heure d’hiver **CET (UTC+1)**.

## 1. Dates et bascules automatiques

Les timestamps sont calculés côté serveur par `src/lib/launchShared.js` (`parisLocalToMs`, basé sur `Intl.DateTimeFormat` avec `timeZone: 'Europe/Paris'`).

| Période (`timePeriod`) | Bornes exactes heure de Paris | ISO UTC correspondant | Contenu public automatique |
|---|---|---|---|
| `prelaunch` | Avant le 1er janvier 2027 00h00 | Avant `2026-12-31T23:00:00Z` | Hero complet, compte à rebours d’ouverture + compte à rebours chapitre, démo selon drapeau `demo`, formulaire selon `contributions`, annonce de la phase 2 (pas encore la section complète en automatique). |
| `experiment` (Phases 1 + 2 cumulées) | Du 1er janvier 2027 00h00 inclus au 17 janvier 2027 **23h59 inclus** (bascule le 18 janvier à 00h00) | `2026-12-31T23:00:00Z` ≤ t < `2027-01-17T23:00:00Z` | Phase 1 complète (hero, bureaux Mariés/Prestataires/Invités, démo, cadran, simulations, contributions, mentions légales) **plus** la section « Construisons la suite ensemble ». |
| `phase3` | Du 18 janvier 2027 **00h00** à **13h12** (jusqu’à 13h12:59) | `2027-01-17T23:00:00Z` ≤ t < `2027-01-18T12:13:00Z` | Le compte à rebours du Hero vers **le 18 janvier à 13h13** passe en avant-plan (mis en évidence). Les contenus publiés et le journal restent présents. |
| `chapter` | À partir du 18 janvier 2027 **13h13** | t ≥ `2027-01-18T12:13:00Z` | Le compte à rebours indique que le chapitre est ouvert ; la section communautaire bascule en mode « Archives publiques conservées ». Aucun compte ni contribution n’est supprimé. |

- **Pas de rechargement manuel** : `LaunchContext` horodate localement chaque seconde, recharge `/api/launch` à la seconde de chaque bascule (et au maximum toutes les 30 s pour suivre les changements de configuration administrateur), et le serveur recalcule l’état à chaque requête.
- **Aperçu administrateur** : `phase_override` (`auto`, `1`, `2`, `3`) permet de répéter les phases à l’avance depuis l’administration. Un bandeau visible « Aperçu administrateur · Phase X » avertit alors les visiteurs que l’affichage est forcé. En production finale, laisser `phase_override = auto`.

## 2. Activation progressive et indépendante des six fonctions

Drapeaux stockés dans `public.launch_settings.features` et modifiés uniquement via `/api/launch-admin` authentifié côté serveur :

| Drapeau | Défaut livré | Contrôle côté serveur |
|---|---|---|
| `demo` (démonstration) | `true` | `api/workspace.js` et les routes CRUD du bureau bloquent en HTTP 403 les espaces de démonstration si `demo = false` ; `/api/workspaces` filtre les listes publiques. |
| `signups` (inscriptions / connexion) | `false` (NON vérifié en production) | Double verrou serveur : nécessite à la fois `features.signups = true` ET `signups_verified = true` avec une `signups_note` ≥ 10 caractères, validée dans `/api/launch-admin`. Sinon `features.signups` calculé = `false` et `/connexion` n’affiche aucun formulaire. |
| `weddings` (création de mariages / espaces réels) | `false` | `POST /api/workspaces` renvoie **403** si `weddings = false`, et exige en plus un utilisateur Supabase Auth vérifié côté serveur (ou jeton admin serveur) avec **401** sinon. Les espaces créés ont `profile.is_demo = false`. |
| `invitations` (invitations publiques / RSVP) | `false` | `api/contacts.js` : RSVP public sur espace réel autorisé uniquement avec l’en-tête `X-RSVP-Public: 1` si `invitations = true`, limité aux seuls champs RSVP (`attendance`, `dietary`, `accessibility_needs`, `plus_one`). Lecture publique d’un espace réel (`publicRsvp=1`) n’expose que les champs publics et le nom/réponse (jamais e-mails ni téléphones). |
| `contributions` (contributions / signalements) | `true` | `POST /api/launch` renvoie **403** si fermé. Honeypot anti-robots, limitation de débit (6 envois / 10 min / IP par instance), contrôle de longueur et **rejet des données bancaires (IBAN / cartes)**. |
| `releases` (publication des nouveautés) | `true` | `/api/launch-admin` refuse (`400`) la publication d’une nouvelle entrée si `releases = false` (enregistrement en brouillon toujours possible). Les entrées déjà publiées restent consultables. |

## 3. Comptes, contributions et compteur réel

- **Aucune suppression automatique** : aucune route publique ou admin ne supprime une ligne de `launch_contributions` (pas de méthode `DELETE` exposée dans `api/launch*.js`). Le classement utilise les statuts `archived` / `rejected` (conservés en base). Le retour arrière de lancement est non destructif.
- **Modération** : tout envoi public naît avec `status = 'pending'`, `is_public = false`, `public_summary = ''`. La page publique ne lit que les lignes ayant `status = 'published'`, `is_public = true`, `consent_public = true`, `kind != 'signalement'` et un `public_summary` non vide, et ne sélectionne **jamais** les colonnes `message`, `contact_email` ni `admin_note`.
- **Signalements privés** : `kind = 'signalement'` force `is_public = false` côté serveur même si un administrateur tente de l’inverser.
- **Compteur réel** : obtenu par requête SQL `count: 'exact', head: true` sur `launch_contributions`. Il démarre à **0** réel (aucune ligne factice insérée). Après soumission ou modération, le frontend recharge le compteur depuis le serveur (jamais d’incrément local fictif). Si le serveur ne répond pas, l’interface affiche « Compteur momentanément indisponible » plutôt qu’un chiffre inventé.

## 4. Isolation démonstration / données réelles

- Espaces de démonstration : `mariage-camille-leo` et `studio-lumiere` (ou `profile.is_demo = true`). Ils sont librement manipulables quand `demo` est ouvert, sans toucher aux espaces réels.
- Espaces non démo (`profile.is_demo = false` ou hors slugs de démo) : **lecture et écriture anonymes interdites** par `api/workspace.js` et les gardes CRUD (`401 AUTH_REQUIRED` sans jeton valide). Les données réelles existantes n’ont pas été modifiées par cette préparation.
- Finances : uniquement des simulations (`computeLoan` etc.), **aucun paiement réel, aucune coordonnée bancaire collectée**.

## 5. Administration privée

- Route React : `/admin` (lien discret en pied de page). Aucune donnée admin n’est servie sans authentification serveur.
- Deux méthodes acceptées par le serveur (`api/_auth.js`) :
  1. Jeton Bearer égal à la variable secrète serveur `ADMIN_API_TOKEN` (minimum 16 caractères exigés par le code, **32+ caractères aléatoires recommandés**), comparaison à temps constant `crypto.timingSafeEqual`. Dans l’interface `/admin`, le jeton saisi n’est conservé qu’en mémoire React (jamais dans `localStorage`).
  2. Jeton de session **Supabase Auth** valide (`supabase.auth.getUser(token)` côté serveur) appartenant à une ligne de `public.launch_admin_users` (`user_id`). Pour autoriser un administrateur par compte Supabase :
     `insert into public.launch_admin_users (user_id, email, role) values ('<UUID_AUTH_USER>', 'admin@domaine.tld', 'admin');` (à faire depuis la console SQL Supabase avec la table `auth.users`).
- L’administration permet : activer indépendamment les 6 fonctions, régler `phase_override`, modérer/classer les retours (statut, priorité, résumé public, publication sous consentement, note interne, archivage) et publier/dépublier des avancées.
