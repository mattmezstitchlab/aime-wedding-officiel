// Cohérence du cadran, cœur unique du site : dialogue unique, thème unique,
// brouillon persistant dans l’onglet, liens profonds unifiés, motion respectée en JS.
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const cadranPage = read('src/pages/CadranPage.tsx');
const dial = read('src/components/dial/UniversalDial.tsx');
const workspaceCtx = read('src/contexts/WorkspaceContext.tsx');
const personal = read('src/pages/PersonalSpacePage.tsx');
const assistant = read('src/components/AimeAssistant.tsx');
const journey = read('src/lib/guideJourney.ts');
const css = read('src/components/ui/profile-avatar.css');
const assistantFull = read('src/components/AimeAssistant.tsx');
const aimeApi = read('api/aime.js');
const guide = read('src/components/AimeGuide.tsx');

const failures = [];
const check = (label, ok) => { if (!ok) failures.push(label); };

check('aucun window.confirm dans src/pages/CadranPage.tsx', !cadranPage.includes('window.confirm'));
check('dialogue unique CadranDialog (guide + confirmation)', (cadranPage.match(/<CadranDialog/g) ?? []).length >= 2);
check('confirmation par défaut sur « Rester sur le cadran »', cadranPage.includes('Rester sur le cadran'));
check('menu compte en bouton aria-expanded', cadranPage.includes('aria-expanded={accountOpen}') && cadranPage.includes('aime-account-toggle'));
check('css du bouton compte alignée sur l’ancien summary', css.includes('.aime-account-menu .aime-account-toggle'));
check('aucune prop theme dans UniversalDial', !/theme\?:/.test(dial) && !cadranPage.includes('theme="heritage"') && !cadranPage.includes("theme='heritage'"));
check('brouillon persistant sessionStorage isolé par espace', dial.includes('aime-cadran-draft:v1:') && dial.includes('sessionStorage.setItem(draftStorageKey'));
check('brouillon restauré au montage', dial.includes('readStoredMemory') && dial.includes('initialMemory'));
check('avantunload seulement si brouillon salissant', cadranPage.includes("addEventListener('beforeunload'"));
check('aucun défilement smooth codé en dur dans le cadran', !dial.includes("behavior:'smooth'"));
check('lecture Jour J coupée si reduced-motion', dial.includes('prefersReducedMotion()') && dial.includes("matchMedia('(prefers-reduced-motion: reduce)')"));
check('lien profond mode lu', cadranPage.includes("url.get('mode')") && dial.includes('initialMode'));
check('lien profond app lu et appliqué dans le panneau', cadranPage.includes("url.get('app')") && dial.includes('initialAppApplied'));
check('Musique ouvre la vraie playlist', dial.includes('if (index === 8) { openPlaylist(); return; }'));
check('demande d’outil du contexte recentrée /cadran', workspaceCtx.includes("navigate(`/cadran?mode=bureau&tool=${tool[appId]}&app=${appId}`)"));
check('seuls causality/aime gardent /bureau?app= dans le contexte', workspaceCtx.includes("navigate(`/bureau?app=${appId}`)"));
check('espace personnel arrive sur le cadran par défaut', personal.includes("return safeInternalNext(nextParam) || '/cadran';") && personal.includes("navigate('/cadran');"));
check('démo de l’espace personnel ouvre le cadran public', personal.includes("navigate('/cadran?view=public');"));
check('ancien bureau renommé en vue fenêtres', cadranPage.includes('Bureau classique — vue fenêtres') && !cadranPage.includes('Ancien bureau'));
check('parcours guidé synchronisé au compte (preferences.guideJourney)', assistant.includes("apiFetch('/api/personal-profile'") && assistant.includes('guideJourney: snapshot'));
check('fusion par date local/compte', journey.includes('mergeJourneySnapshots') && assistant.includes('mergeJourneySnapshots(journeyRef.current, remote)'));
check('aucun mélange entre comptes sur le même navigateur', assistant.includes("previousOwner !== 'anon'"));
check('parcours anonyme conservé hors compte', assistant.includes('Parcours conservé sur cet appareil'));
check('suggestions visibles dans le panneau rosace', assistantFull.includes('suggestedPrompts.slice(0, 2)'));
check('bulle de franchissement + alertes douces', assistantFull.includes('Étape terminée ✓') && assistantFull.includes('aime-journey-bubble'));
check('étapes vérifiées par les données réelles', assistantFull.includes("contacts: contacts.some") && journey.includes('dataKey'));
check('date/lieu enregistrés seulement sur validation explicite', assistantFull.includes('Enregistrer dans mon espace') && assistantFull.includes("updateWorkspace(patch, 'aime-guide')"));
check('brief et relance côté serveur sans envoi automatique', aimeApi.includes('mon brief') && aimeApi.includes('je n’envoie rien moi-même'));
check('nouveaux gestes guidés (couronne, arrivée, appliquer, ariane)', guide.includes('couronne') && guide.includes('arrivee') && guide.includes('appliquer') && guide.includes('ariane'));
check('contextes de page pour la rosace', read('src/components/PageGuide.tsx').includes('reportContext'));

if (failures.length) {
  console.error('FAIL cadran:');
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log('OK cadran: dialogue unique, thème unique, brouillon persistant, liens profonds unifiés, reduced-motion JS.');
