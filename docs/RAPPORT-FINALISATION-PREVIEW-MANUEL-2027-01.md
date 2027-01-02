# Rapport de finalisation — reprise `preview-manuel` (2027-01-02)

Base de reprise : `preview-manuel` au commit `79431e6` (« feat: add four AIME universes »).
Aucun repart de `main`, aucune refonte : les composants, pages, visuels, vidéos,
parcours et données existants sont conservés. Aucune modification Supabase, RLS,
authentification OTP, Resend, variables d’environnement, secrets, DNS, domaines
ni workflows de déploiement. Les inscriptions restent fermées côté serveur comme
avant (`signups` + `signups_verified` dans `api/auth-otp.js`, inchangé).

## 1. Bug du Hero — cause technique identifiée

Le bas du Hero n’était pas seulement « coupé » : il était **recouvert**.

1. **Pastilles des quatre univers en bas du Hero** (`HeroSection`, `z-[26]`,
   `bottom-5`, hauteur 34 px en une ligne, ~76 px dès que deux lignes passent
   en mobile). Les commandes vidéo de `HeroVideos` (`z-20`, bas du stage) occupent
   exactement la même zone : boutons à 16–56 px du bas, barre de progression à
   ~68–72 px. Sur tous les écrans, les pastilles centrées passaient donc
   **par-dessus Précédent / Lecture-Pause / Suivant** et interceptaient les clics.
2. **Voile plein cadre** (`absolute inset-0`, `bg-black/35`) jusqu’au bord bas,
   sous la progression.
3. **Bloc titre centré à `top-[42%]` sans bornes** : sur les écrans courts, il
   pouvait descendre sur les commandes.
4. **Plancher de scène `min-height: 420px`** insuffisant pour le bloc
   titre + compte à rebours + CTA entre la barre fixe (44 px) et les commandes
   sur les hauteurs courtes : le bas du Hero passait sous le premier écran.
5. **Aucune protection `safe-area`** sous les commandes sur les téléphones à encoche.
6. La hauteur elle-même était saine : `calc(100svh − 44px)` avec repli `vh`,
   la section en `pt-11` compensant exactement la barre fixe de 44 px.

Constat d’historique : la libération des commandes vidéo avait déjà été faite
sur la lignée `main` (commit `9c8b781`) mais **n’était pas présente sur
`preview-manuel`**, d’où la régression visible. La correction ci-dessous est
appliquée sur la base `preview-manuel`, durcie (safe-area, géométrie bornée).

## 2. Correction réalisée

- **Suppression de la navigation des quatre univers en bas du Hero.** Ils restent
  accessibles par la barre de navigation principale et par les portes dédiées
  (`UniverseDoors`) juste sous le Hero, comme demandé.
- **Voile borné** au-dessus des commandes : `bottom-[calc(7rem+env(safe-area-inset-bottom))]`.
- **Zone de texte bornée** : `top-16` (sous la barre fixe) →
  `bottom-[calc(8rem+env(safe-area-inset-bottom))]`, centrée en flex, CTA toujours
  cliquable (`pointer-events-auto`). Pas d’`overflow-hidden` : sur écran très
  court le bloc déborde dans les réserves libres au lieu d’être coupé.
- **Plancher de scène relevé à 480 px** (avec le même calcul `vh` puis `svh`
  moins 44 px) : le Hero dépasse légèrement le viewport sur les écrans très
  courts plutôt que de masquer son bas.
- **Commandes protégées par la zone sûre** :
  `padding-bottom: max(1rem, env(safe-area-inset-bottom))`.
- Les trois vidéos, leur ordre (Attire Muse → Portrait Photographer →
  Ceremony Vows), leurs textes, le compte à rebours, le CTA et les contrôles
  précédent/lecture/suivant sont inchangés.

### Liens « cadran » : destinations vérifiées

Tous les liens « Mon cadran / Ouvrir le cadran / Explorer le cadran » pointaient
en dur vers `https://cadran.lemondeaime.com/cadran`. Depuis une prévisualisation
(`pages.dev`, local, preview), le clic quittait donc le site testé vers la
production. Nouveau helper `cadranHref()` / `resolveCadranHref()` (`src/lib/safeNext.ts`) :

- hôtes de production (`lemondeaime.com`, `www.`, `cadran.`) : **URL sous-domaine
  historique inchangée** ;
- tout autre hôte : route interne `/cadran` sur l’hôte courant (la prévisualisation
  reste testable de bout en bout).

Appliqué à la Navbar (bureau, mobile, recherche ⌘K), au CTA du Hero (valeur de
configuration du cockpit résolue au rendu), au pied de page, à Architecture et
Mémoire. La valeur stockée par le cockpit reste l’URL historique : aucun test
ni configuration existante n’est cassé et aucun changement DNS n’est requis.

### Repli Vercel complété

`vercel.json` (repli, la production cible Cloudflare dont le middleware couvre
déjà toutes les routes) ne réécrivait pas les sept routes des univers et des
pages transversales récentes. Ajout de `/mariage`, `/famille`, `/association`,
`/entreprise`, `/architecture`, `/memoire`, `/intelligence` (avec et sans `/` final).

## 3. Audit du site (pages et parcours vérifiés)

Méthode : lecture du code de chaque page, inventaire des `href`/`navigate()`,
recherche de boutons sans action, d’images référencées absentes, d’ancres sans
cible et de promesses sans fonction ; requêtes HTTP sur le serveur de
développement pour chaque route et chaque média du Hero.

| Page / parcours | Vérification |
|---|---|
| Accueil, Hero, portes des 4 univers, pied de page | §1–2 ci-dessus ; portes et nav principale inchangées |
| `/mariage` `/famille` `/association` `/entreprise` | Hero, fonctions « opérationnel/démonstration » étiquetées, exemple interactif local étiqueté « aucune écriture », création d’espace vers `/espace-personnel?creer=1&univers=…`, invitation par identifiant → `/?invite=…` |
| `/architecture`, `/memoire`, `/intelligence` (= causalité), `/causalite` | Contenu, ancres `#experience` existantes, liens cadran corrigés ci-dessus |
| `/ensemble` | Cockpit collectif, bascule d’univers, ancre `#experience` du shell, liens externes officiels |
| `/budget` | Simulateur étiqueté indicatif/non contractuel partout (page, pied de page, légal) ; aucun envoi à un prêteur |
| `/accessibilite` | Panneau de réglages fonctionnel, bouton vue invité câblé (`openPublicInvite`) |
| `/participer`, feedback, suppression de compte (légal) | Formulaires câblés sur `/api/feedback`, messages d’erreur/succès affichés |
| `/connexion` → `/espace-personnel` | OTP inchangé (`/api/auth-otp`, `verifyOtp`), badge d’état des inscriptions fidèle au serveur, création de profil/espaces par les API existantes |
| Invitations | Vue invité publique câblée (`PublicInviteView`, RSVP), accès par `?invite=` |
| `/bureau`, `/cadran`, instruments et panneaux radiaux | Inchangés ; rosace officielle et **144 graduations** toujours en place (`UniversalDial`, inchangé) ; 12 instruments par univers vérifiés par les tests |
| `/admin`, cockpit privé | Inchangés ; accès par jeton/session vérifié par `verify-admin-access` |
| `/confidentialite`, `/conditions`, `/disponibilites` | Contenu légal et statuts fidèles aux drapeaux serveur, inchangés |
| Recherche ⌘K, assistant AIME, modales | Destinations inventoriées ; aucune ne pointe vers une route inconnue |

Résultats négatifs de l’audit (aucun cas trouvé hors Hero et liens cadran) :

- aucun `href="#"`, aucun `onClick` vide, aucun bouton décoratif sans action
  (chaque `<button>` repéré a un `onClick`, un `submit` ou un état déterministe) ;
- aucune image ou vidéo référencée absente : les 3 MP4 du Hero, leurs affiches
  et les 12 images publiques sont présents aux tailles du manifeste ;
- aucune police Georgia introduite : Outfit exclusivement (`.font-serif` est
  déjà remappé sur Outfit dans `index.css`, inchangé) ;
- aucune simulation présentée comme une opération réelle : démos étiquetées
  « Démonstration », crédit « indicatif / non contractuel », aucun paiement.

## 4. Tests exécutés et résultats

- `npm run build:vite-only` (TypeScript `tsc -b` + build Vite production) : **OK**
  (avertissement préexistant : chunk principal > 500 kB).
- `npm run ci:verify` (build complet + export + vérification d’archive) : **OK**,
  `ok: true`, 3 MP4 vérifiés, aucune route d’adaptateur manquante, aucune fuite.
- `npm run test:server` : **76 validés, 0 échec** (routes SPA directes dont les
  4 univers, handlers serveur, transport simulé).
- `npm run test:finance` : **30 validations, 0 échec**.
- `node scripts/verify-cockpit.mjs` : **12 tests OK**.
- `node scripts/verify-admin-access.mjs` : **OK** (dont « l’OTP ne crée jamais
  de compte tant que les inscriptions sont verrouillées »).
- `node scripts/test-radial-depth.mjs` : **OK** (12 instruments, cadran radial).
- **`npm run test:hero`** (nouveau, `scripts/verify-hero-layout.mjs`) : **OK**.
  Contrôles source (plus de pastilles dans le Hero, voile/texte bornés,
  safe-area, ordre et textes des 3 vidéos) + modèle géométrique aux résolutions
  **320×568, 390×844, 768×1024, 1024×768, 1440×900, 1920×1080** et mobile paysage
  844×390 : dans tous les cas, le voile s’arrête au-dessus des commandes et le
  bloc de texte ne les atteint pas (dépassement latéral maximal 6 px, absorbé
  par les réserves de 20 px haut / 48 px bas).
- `npm run lint` : 114 problèmes **préexistants et inchangés** (98 erreurs,
  16 warnings) — identiques avant/après correction, aucune nouvelle erreur
  introduite dans les fichiers touchés.
- Requêtes HTTP sur le serveur local : toutes les routes (y compris les
  4 univers) et les médias du Hero répondent en 200.

Non exécutés, car ils exigent un environnement réel déjà configuré (rien n’a
été modifié pour les rendre exécutables) : `verify:rls-live` et
`verify-supabase-security` (variables `BASE_URL`, clés Supabase). Le connecteur
Supabase a seulement été consulté en lecture (aucune écriture effectuée).

## 5. Points restant à valider avant publication

1. **Validation visuelle dans un navigateur réel** du Hero aux six largeurs —
   aucun navigateur headless n’était disponible dans l’environnement de travail
   (le téléchargement de Chromium y est bloqué par le proxy sortant) : la
   géométrie ci-dessus est calculée depuis le CSS réel et les classes compilées
   ont été vérifiées dans le build, mais un œil humain sur la prévisualisation
   reste le contrôle final (vidéo en lecture, boutons précédent/suivant cliquables
   en bas du Hero).
2. **Test OTP réel à deux comptes** sur l’URL de prévisualisation Cloudflare
   (réception e-mail, isolation, permissions) avant tout passage de
   `signups_verified` — les inscriptions restent fermées d’ici là.
3. Dette préexistante hors périmètre : erreurs de lint (114) et chunk principal
   volumineux ; à traiter dans un chantier séparé sans modification fonctionnelle.

Aucune fusion dans `main`, aucun déploiement de production : PR de travail
vers `preview-manuel` uniquement, dans l’attente de la validation finale.
