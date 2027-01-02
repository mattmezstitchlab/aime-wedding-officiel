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

## 6. Addendum du 2027-01-02 — retour propriétaire : pastilles, 3 phrases, espaces/comptes

### Pastilles encore visibles sur l’aperçu déployé
La capture du propriétaire montre les pastilles d’origine : c’est le site
**déployé depuis `preview-manuel`**, qui ne contient pas encore la PR. La
prévisualisation de la branche de travail a été revérifiée module par module :
aucune pastille `hero-universes` n’est servie (0 occurrence), les commandes
video sont libres. Après merge dans `preview-manuel`, un rechargement forcé
de l’aperçu déployé affichera la même correction (aucun déploiement de
production n’est déclenché par le merge : le workflow reste manuel).

### Les 3 phrases du Hero intégrées
Textes imposés par le propriétaire, dans l’ordre des vidéos :

1. **Comprendre** — « Et si aimer commençait par comprendre ? » —
   *Comprendre les personnes, leurs histoires, leurs besoins et ce qui les relie.*
2. **Relier** — « Et si chaque intention pouvait devenir un projet partagé ? » —
   *Relier les personnes, les compétences et les idées pour construire ensemble.*
3. **Agir** — « Et si la technologie nous aidait à faire vivre l’essentiel ? » —
   *Transformer les intentions en actions concrètes, coordonnées et accessibles.*

Implémentation : champ `eyebrow` ajouté aux volets, manifeste de repli
(`HeroVideos`) et `public/videos/manifest.json` synchronisés (fichiers vidéo,
tailles et affiches inchangés). La surimpression centrale du Hero affiche
désormais eyebrow + phrase + sous-titre du **volet actif** (remonté par
`HeroVideos` via `onActiveSlideChange`), avec fondu à chaque changement ;
compte à rebours et CTA du cockpit restent en dessous, inchangés. Le titre et
le sous-titre uniques du cockpit ne pilotant plus cet affichage, leurs champs
sont retirés du panneau d’administration (aperçu remplacé par les trois
phrases) afin de ne laisser aucun réglage sans effet ; les valeurs stockées
restent compatibles. Géométrie revérifiée au script (`test:hero`) avec les
nouveaux blocs de texte, plus hauts : espacements resserrés sur mobile,
dépassement latéral maximal 16 px à 320 px, absorbé par les réserves.

### Espaces et comptes vérifiés avant merge

Code (parcours complet relu) : e-mail unique → `POST /api/auth-otp` en mode
`auto` (le serveur décide seul de la création, double verrou
`features.signups` + `signups_verified`) → lien magique ou code 6 chiffres
(`verifyOtp`) → profil et espace personnel créés par `/api/personal-profile`
→ bureau personnel ou, si `?creer=1`, modale de création d’espace avec
l’univers présélectionné → `/cadran`. Le cadran personnel ne charge que
l’espace renvoyé par le serveur (jamais un slug d’URL), la déconnexion purge
le contexte personnel, la suppression de compte exige la confirmation
`SUPPRIMER`.

Corrections de code issues de cette revue :

- le lien « Accueil » de l’en-tête du cadran pointait en dur vers le domaine
  de production ; il suit désormais l’hôte courant (production inchangée) ;
- après un lien magique arrivant avec `?creer=1`, l’URL est nettoyée comme
  dans le parcours par code (la modale ne se rouvre plus à chaque rechargement) ;
- si le serveur ne confirme pas la suppression de compte, un message explicite
  s’affiche au lieu d’un silence.

Contrôle Supabase en lecture seule (projet de production du dépôt, aucune
écriture) : `signups`, `weddings` et `invitations` sont à `false`,
`signups_verified` à `false` (inscriptions fermées, comme exigé) ; RLS
activée sur les 18 tables publiques ; 3 espaces, 3 profils, 3 appartenances,
1 administrateur ; e-mail activé, inscription publique désactivée côté
tableau de bord, OTP 600 s / 6 chiffres, modèle de lien magique contenant
lien **et** code, SMTP transactionnel configuré. Aucun réglage n’a été modifié.

À aligner par le propriétaire **dans le tableau de bord Supabase avant
toute ouverture des inscriptions** (volontairement non fait ici, consigne
infra) : activer « Allow new users to sign up » en même temps que le
basculeur du cockpit, et ajouter `https://lemondeaime.com/espace-personnel`
(ainsi que l’URL de prévisualisation utilisée) à la liste des redirections
autorisées — la liste actuelle couvre `aime-launch.pages.dev` et le
sous-domaine cadran ; la connexion par code fonctionne indépendamment.

### Tests après addendum
Build Vite + TypeScript OK, `ci:verify` OK, `test:hero` OK (7 résolutions,
nouveaux textes), `test:server` 76/76, `test:finance` 30/30, cockpit 12/12,
admin-access et radial-depth OK. La prévisualisation de branche sert bien les
modules corrigés (0 pastille, phrases et eyebrows présents).

## 7. Addendum du 2027-01-02 — vitrine « Mariage seul »

Décision du propriétaire : le site ne fera que le mariage. Application
**vitrine uniquement, moteur et données intacts** :

- Nouvelle constante unique `VITRINE_UNIVERSES = ['mariage']` (+ `VITRINE_DEFS`)
  dans `src/lib/universes.ts`. Navigation principale, menu mobile, recherche
  ⌘K, portes de l’accueil, pied de page et navigation d’Architecture ne
  proposent que le mariage ; la grille de portes devient une grande porte
  centrée reprenant le titre et l’intro de la page Mariage.
- Création d’espace verrouillée sur le mariage : sélecteur d’univers retiré de
  `NewWorkspaceModal`, défauts mariage, `spaceCreatorHref` ne présélectionne
  que les univers en vitrine (idem pour l’indice d’univers sur
  `/espace-personnel`), lien « Entrer par la famille » de Mémoire ramené au
  mariage.
- Ensemble : les pastilles des univers sont retirées et le cockpit collectif
  est verrouillé sur l’exemple mariage (`locked`) ; le récit reste commun.
- Architecture reformulée pour le mariage (« Un mariage. Un seul moteur. »).

Volontairement inchangés : les définitions Famille/Association/Entreprise dans
`UNIVERS`, leurs routes (qui répondent toujours pour les liens et espaces
existants, sans être liées depuis la vitrine), le moteur commun, le cadran et
ses libellés par espace, Supabase/RLS/OTP et les tests qui couvrent les
données des quatre univers. Rouvrir un univers en vitrine = l’ajouter à
`VITRINE_UNIVERSES`.

Vérifications : build production OK, `ci:verify` OK, `test:hero` OK,
`test:server` 76/76, `test:finance` 30/30, cockpit 12/12, admin-access et
radial-depth OK ; aucun nouvel écart ESLint dans les fichiers touchés
(les 5 signalements restants y sont préexistants).

## 8. Addendum du 2027-01-02 — suppression des filtres (voiles photo)

Retour propriétaire sur l’aperçu : il reste une bande visible en bas du Hero
(bord net du voile) et la demande est de supprimer les filtres, sur le Hero
**et sur les autres pages**.

- **Hero** : le voile `bg-black/35` borné est supprimé entièrement. Il n’y a
  plus aucun assombrissement sur la vidéo ; la bande horizontale en bas du
  Hero disparaît avec lui. La lisibilité repose sur l’ombre portée déjà
  présente sur l’eyebrow, le titre et le sous-titre, étendue au compte à rebours.
- **Pages éditoriales et univers** : les voiles dégradés `editorial-shade`
  sont retirés de `EditorialPageShell` (Architecture, Intelligence, Budget,
  Accessibilité, Participer, Ensemble), de la page Mariage et de Mémoire ;
  les règles CSS associées sont supprimées. Une ombre portée équivalente est
  posée sur le bloc texte de chaque hero pour garder le texte lisible sans filtre.
- **Porte Mariage de l’accueil** : le dégradé noir sous le texte de la carte
  est retiré, remplacé par une ombre portée sur le texte.
- **Haut du Hero durci** : le bloc de texte passe en marges automatiques dans
  sa zone bornée — centré quand il tient, collé au haut de la zone quand il
  dépasse. Sur les écrans courts, l’excédent part vers le bas (dans la réserve
  au-dessus des commandes) au lieu de passer sous la barre de navigation fixe,
  comme le montrait la capture.
- Non concernés (ce ne sont pas des filtres photo) : les fonds assombris des
  modales, de la recherche et du bureau classique, qui restent le mécanisme
  de mise au premier plan de ces interfaces.

Vérifications : `test:hero` mis à jour (absence de voile, modèle de
débordement vers le bas, 7 résolutions) OK ; build production OK ;
`ci:verify` OK ; `test:server` 76/76 ; `test:finance` 30/30 ; cockpit 12/12 ;
ESLint propre sur les fichiers touchés ; CSS compilé sans `editorial-shade`
et bundle sans l’ancien voile du Hero.

## 9. Addendum du 2027-01-02 — aucune ombre sur les textes, partout

Décision du propriétaire sur capture : les ombres portées sur les textes ne
sont pas esthétiques et doivent disparaître partout (elles compensaient la
suppression des filtres du §8). Retrait complet :

- Hero : classe `hero-overlay-text-shadow` supprimée des textes (eyebrow,
  phrase, sous-titre, compte à rebours) et sa règle CSS retirée du bloc de
  style de `HeroVideos` ; captions des volets nettoyées de même.
- Pages : styles inline `textShadow` retirés du hero d’`EditorialPageShell`,
  de la page Mariage, de Mémoire et de la porte d’accueil.
- Cadran : halo `text-shadow` des légendes d’instruments retiré (couleurs
  inchangées) ; bureau classique spatial : ombres des textes sur fond photo
  retirées.
- Résultat : **zéro** `text-shadow`/`textShadow` dans `src/` et dans le
  bundle compilé. Les ombres de boîtes (boutons, cartes, modales) ne sont pas
  concernées et restent inchangées.

Garde-fou : `test:hero` vérifie désormais l’absence de toute ombre de texte
dans le Hero. Build production, `ci:verify`, `test:server` (76/76),
`test:finance` (30/30), cockpit (12/12) et radial-depth rejoués OK ; ESLint
des fichiers touchés revenu à ses seuls signalements préexistants.

## 10. Addendum du 2027-01-02 — cadran réparé et cœur unique du site

Demande du propriétaire : « répare tout, et à la base je voulais qu’il y ait
que le cadran — améliore-le pour qu’il soit l’unique cœur du site ». Le cadran
devient la page d’atterrissage par défaut après connexion et la destination
de toutes les demandes d’ouverture d’outil, hors les deux applications sans
panneau radial (Causalité, assistant AIME) qui gardent la vue fenêtres.

- Dialogue unique : les 7 `window.confirm` natifs de la page cadran sont
  remplacés par `CadranDialog` (même dialogue que le guide) — piège de focus,
  Échap, clic sur le fond, retour de focus, bouton sûr par défaut
  (« Rester sur le cadran »). Le menu compte passe d’un `<details>` à un
  bouton `aria-expanded`. Zéro `window.confirm` dans `src/`.
- Thème unique : la prop `theme` est supprimée du moteur ; le rendu
  patrimonial est le seul montable (l’ancien rendu « classique » n’est plus
  accessible depuis aucun écran). Le bouton du guide devient « Bureau
  classique — vue fenêtres ».
- Brouillon persistant : le brouillon de simulation est conservé dans la
  session de l’onglet (`sessionStorage`, clé isolée par espace), restauré au
  rechargement à l’identique, avec garde `beforeunload` tant qu’il n’est pas
  appliqué. Il ne quitte jamais le navigateur.
- Liens profonds unifiés : `/cadran?mode=bureau|simuler|jour&tool=0..11&app=<outil>`
  (`?tool=` et `?surface=overview` historiques toujours acceptés). Le contexte
  workspace navigue vers le cadran pour tout outil disposant d’un panneau ;
  l’espace personnel arrive sur `/cadran` par défaut (démo : `?view=public`).
- Accessibilité JS : les défilements et la lecture Jour J automatique
  respectent `prefers-reduced-motion` (classe du site ou préférence système),
  comme le CSS le faisait déjà ; l’aiguille saute directement à sa valeur.
- Musique : l’instrument ouvre le vrai éditeur de playlist (titre, phase,
  ordre) au lieu de la simulation de durée. Cagnotte, Messages et Sécurité
  restent des simulations locales explicitement étiquetées : aucun paiement,
  aucun envoi et aucun rôle ne sont feints.

Non touchés : rosace et ses 144 graduations, ordre horaire des 12 instruments,
isolation par slug serveur, bac à sable démo, Supabase/RLS/OTP, vitrine
mariage seul, filtres photos et ombres de texte (§8-9). Le découpage interne
du moteur (2 263 lignes) n’a pas été fait : risque visuel sans bénéfice
utilisateur dans cette passe.

Vérifications : nouveau `test:cadran` (dialogue unique, thème unique,
persistance, liens profonds, reduced-motion) OK ; `test:hero` OK ;
`test:server` 76/76 ; `test:finance` 30/30 ; radial-depth OK ; build
production et `ci:verify` OK. ESLint des fichiers touchés : seuls les
signalements préexistants du dépôt subsistent (58 problèmes avant, 63 après
sur les 4 fichiers principaux : les hooks ajoutés suivent les motifs déjà
présents dans ces fichiers).

## 11. Addendum du 2027-01-02 — la rosace guide chaque étape, selon qui vous êtes

Demande du propriétaire : si chaque moindre étape était guidée, impossible
d’être perdu — dès le début, la rosace suivrait l’utilisateur sur tout le
site, en demandant d’abord qui il est, puis en guidant en fonction.

- Premier passage : la rosace en bas à droite porte un point d’appel et,
  ouverte, pose la question « qui êtes-vous ? » (4 profils : je prépare un
  mariage / je suis invité(e) / je suis prestataire / je découvre). Le choix
  est conservé dans le navigateur.
- Parcours par profil (`src/lib/guideJourney.ts`, pur et testé) : 6-7
  micro-étapes ordonnées — entrer dans le cadran, ouvrir un premier
  pictogramme adapté au profil, suivre le geste guidé, essayer Simuler ou le
  jour J, ouvrir l’outil final du profil (budget, infos invités, contrats),
  poser une question. Chaque étape dit où l’on est, quoi faire, et propose
  le bouton qui y mène (lien profond du cadran, ou geste guidé lancé depuis
  n’importe quelle page : la rosace navigue puis montre).
- Suivi automatique : les étapes se cochent toutes seules dès que le signal
  réel arrive (visite du cadran, panneau d’outil ouvert via le contexte
  AIME, mode Simuler/Jour J du cadran, geste lancé, première question
  posée). La prochaine étape est toujours visible dans le panneau et dans
  l’étiquette près de la rosace (« Étape 2/7 · Entrez dans le cadran »).
  Bouton « Écouter » par étape (voix existante), et « Recommencer / changer
  de profil » pour repartir de zéro. Aucune donnée ne quitte le navigateur.
- Le geste guidé reste l’existant (survol animé, geste réel requis) ; le
  nouveau parcours l’intègre comme une étape parmi d’autres et le rend
  lançable depuis toutes les pages, pas seulement le cadran.

Vérifications : nouveau `test:guide` (4 profils, progression signal par
signal, liens internes au cadran) OK ; `test:cadran`, `test:hero`,
`test:server` 76/76, `test:finance` 30/30, radial-depth, build et
`ci:verify` OK.

## 12. Addendum du 2027-01-02 — parcours guidé sauvegardé sur le compte

Le parcours du §11 se synchronise désormais avec le compte connecté, sans
aucun changement de schéma ni de serveur : il vit dans la colonne
`preferences` déjà sauvegardée du profil personnel
(`/api/personal-profile`), sous la clé `guideJourney`, fusionnée avec — jamais
à la place de — les autres préférences.

- À la connexion, le parcours du compte est lu et fusionné avec celui de
  l’appareil par date de dernière modification (helpers purs testés dans
  `guideJourney.ts`) ; chaque progression est ensuite renvoyée au compte
  (envoi différé court, uniquement après une lecture réussie des préférences
  existantes).
- Parcours commencé en visiteur anonyme : il se fusionne au compte à la
  première connexion s’il est plus récent.
- Deux comptes sur le même navigateur ne se mélangent jamais : le local est
  étiqueté par propriétaire, tout changement de compte (ou déconnexion)
  repart de zéro côté appareil, puis le parcours du nouveau compte prend le
  relais.
- Hors ligne ou inscriptions verrouillées : le parcours reste local, aucune
  erreur n’est affichée ; la note du panneau distingue les deux cas
  (« sauvegardé sur votre compte » / « conservé sur cet appareil »).
- « Recommencer le parcours » se propage aussi au compte.

Vérifications : `test:guide` étendu (validation + fusion des instantanés),
`test:cadran` étendu (présence de la synchro), `test:hero`, `test:server`
76/76, `test:finance` 30/30, radial-depth, build et `ci:verify` OK.

## 13. Addendum du 2027-01-02 — tout le lot rosace (§11 enrichi)

Mise en œuvre complète des pistes P0+P1+P2 discutées avec le propriétaire :

- P0 : questions suggérées visibles dans le panneau rosace (limitées à 2 en
  mode guide) + question prête à poser par étape du parcours ; bulle de
  franchissement près de la rosace (« Étape terminée ✓… », lue à voix haute
  si le guide vocal est actif) ; contextes de page pour toutes les pages
  éditoriales (`PageGuide`, conseils adaptés Financing/Mémoire/Ensemble/
  Confidentialité…) ; 4 gestes guidés ajoutés (couronne de simulation,
  pointage d’arrivée — l’action obtient son marqueur de guide — application
  d’un brouillon, fil d’Ariane).
- P1 : étapes vérifiées par les faits réels de l’espace (contacts saisis,
  postes budget, prestataires/devis, tâches, infos invités) en plus des
  gestes ; formulaire date/lieu dans le parcours du couple, enregistré dans
  l’espace personnel uniquement sur validation explicite du bouton ; intent
  « Mon brief » (J-x, marge, RSVP, prochaine tâche) et intent « relance »
  (brouillon prêt à copier, aucun envoi automatique) côté serveur AIME.
- P2 : alertes douces de la rosace, une fois par fait (poste au-dessus de
  l’enveloppe, tâche en retard, J-30 avec réponses en attente), fermables et
  mémorisées sur l’appareil, seulement après choix du profil ; vue invité
  numérotée jusqu’à l’envoi (« 3. Envoyez ») et contexte signalé à la rosace ;
  secours OTP (lien expiré expliqué par la rosace dès l’arrivée sur la page) ;
  « Reprendre où j’en étais » (étape courante + dernier échange) dans le
  panneau.

Aucune IA externe, aucun nouvel endpoint, aucune écriture sans confirmation.
Vérifications : `test:guide` et `test:cadran` étendus, `test:hero`,
`test:server` 76/76 (intents brief/relance inclus), `test:finance` 30/30,
radial-depth, build et `ci:verify` OK.
