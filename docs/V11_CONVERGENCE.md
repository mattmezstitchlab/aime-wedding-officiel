# AIME® — Convergence vers un espace radial unique (V11)

## Règles d'interface
- Géométrie officielle inchangée : rosace tissée 30 cercles, couronne 144 graduations; centre immobile.
- Crayon à 12 h, retour à 6 h, informations et action principale sur l'axe vertical. Sur les feuilles invité et musique, le crayon remplace le texte Modifier. En simulation, saisie exacte en haut, −/+ symétriques (sauf commandes spécifiques).
- Panneau de détail à côté sans déplacement du cadran, sous le cadran sur petit écran.
- AIME : petite rosace, chat sombre, contexte sémantique issu du chemin radial; le bouton d'aide ouvre le même guide. Guide visuel à la demande : cible, flèche, pulsation, rosace en déplacement, exemple de glissement. Aucune action automatique, aucun clic synthétique, aucune écriture du guide. Options arrêt/étape suivante et mouvement réduit.

## Inventaire de convergence (code vérifié)
| Entrée / doublon | Décision V11 | Suite |
|---|---|---|
| Dock radial : calendrier, invités, tables, budget, prestataires, logistique | Retirés : outils identiques dans la couronne; dock réduit à Cadran/Synthèse/Accès | Tester la découvrabilité |
| Guide statique + chat + bouton AIME | Entrée d'aide unifiée; les informations légales, expérimentales et raccourcis clavier restent disponibles | Tester les gestes sur mobile et avec lecteur d'écran |
| Ancien bureau interactif embarqué dans HomePage/BureauSection | Retiré de cette page, remplacé par lien vers cadran; navigation mobile et recherche simplifiées | Vérifier les liens publics externes |
| Chat : observation de chaque clic et étiquette « Fermer le panneau » | Remplacé dans /cadran par le contexte du chemin (mode, instrument, élément) | Affiner l'aide métier par instrument |
| Actions du chat « ouvrir app » redirigeant au bureau | Les instruments intégrés s'ouvrent dans le cadran; causalité garde son accès historique | Porter CausalityApp puis vérifier parité |
| /bureau sans app | Déjà redirigé vers synthèse du cadran | Garder les anciennes URL avec paramètres jusqu'à migration complète |
| OSDesktop, dock classique, dossiers, Spotlight, fenêtres, etc. | Compatibilité conservée, ne pas supprimer aveuglément | Inventaire par fonction + tests de régression avant suppression |
| ContactsApp / plan de table / placement radial | Placement radial privilégié; RSVP et profil partageant mêmes données; ancien éditeur reste accessible | Vérifier export, import, partage, contraintes, invitations |
| Planning / website / Jour J / logistique / contrats et briefs | Les données sont réutilisées par le cadran, panneaux métiers encore nécessaires | Fusionner uniquement les actions réellement équivalentes; préserver invitations, briefs, documents |
| CausalityApp, fonctions moteur, causalité et historique | Non encore portés intégralement dans un panneau radial | Concevoir vue Impact/causalité et tester parité |
| Synthèse / cadran | Synthèse conservée comme vue globale distincte, pas second bureau | Vérifier si une synthèse compacte intra-cadran suffit |
| Authentification, admin, pages légales, compte, invitations publiques | Aucune suppression, hors navigation métier | Valider séparation comptes et droits avant ouverture |

## Critères d'élimination
Un chemin canonique pour chaque action; pas de suppression de données ou de fonctions sans test d'équivalence. Le parcours de retour, les états vides, la navigation clavier, le brouillon de simulation et le périmètre des comptes doivent rester fonctionnels. Les maquettes Apple Watch servent uniquement de référence d'ergonomie (lisibilité immédiate, interactions brèves, geste et alternative tactile/clavier), pas de copie d'interface.

## Points à faire examiner par Arena ensuite
1. Cartographier toutes les routes, entrées et actions métier avec leurs écritures et protections.
2. Identifier les actions uniques encore hébergées dans OSDesktop/CausalityApp, notamment exports, partage, accessibilité, moteur et historique.
3. Proposer le chemin radial canonique, les composants mutualisables, les suppressions après critères de parité.
4. Signaler les raccourcis inutiles, ambiguïtés de navigation et risques de régression.
5. Donner un ordre de migration, tests mobiles/clavier/démo/personnel, sans modifier l'authentification ni ouvrir les inscriptions.
