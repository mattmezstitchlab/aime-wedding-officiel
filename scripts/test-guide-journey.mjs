// Exécuter après npm ci : node scripts/test-guide-journey.mjs
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const compiled = await build({ entryPoints: ['src/lib/guideJourney.ts'], bundle: true, format: 'esm', platform: 'node', write: false });
const { GUIDE_PROFILES, EMPTY_GUIDE_PROGRESS, finalAppForProfile, isGuideProfile, journeyForProfile, isStepDone, currentStepIndex, parseJourneySnapshot, mergeJourneySnapshots } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].text).toString('base64'));

assert.equal(GUIDE_PROFILES.length, 4);
assert.ok(isGuideProfile('couple') && isGuideProfile('invite') && isGuideProfile('prestataire') && isGuideProfile('decouverte'));
assert.ok(!isGuideProfile('inconnu') && !isGuideProfile(null));

for (const profile of GUIDE_PROFILES.map((p) => p.id)) {
  const steps = journeyForProfile(profile);
  assert.ok(steps.length >= 6, `${profile}: parcours trop court`);
  assert.equal(steps[0].kind, 'profil', `${profile}: première étape = qui êtes-vous`);
  assert.equal(steps.at(-1).kind, 'question', `${profile}: dernière étape = question`);
  assert.ok(steps.some((s) => s.kind === 'geste' && s.guideTopic), `${profile}: geste guidé présent`);
  for (const step of steps) {
    if (step.href) assert.ok(step.href.startsWith('/cadran'), `${profile}/${step.id}: lien hors cadran ${step.href}`);
  }
  // Sans aucun signal, seul le profil est fait : la prochaine étape est l’entrée dans le cadran.
  assert.equal(currentStepIndex(steps, EMPTY_GUIDE_PROGRESS, true), 1, `${profile}: départ`);
  assert.equal(currentStepIndex(steps, EMPTY_GUIDE_PROGRESS, false), 0, `${profile}: avant profil`);
}

assert.equal(finalAppForProfile('couple'), 'budget');
assert.equal(finalAppForProfile('invite'), 'website');
assert.equal(finalAppForProfile('prestataire'), 'contracts');
assert.equal(finalAppForProfile('decouverte'), null);
assert.ok(journeyForProfile('couple').some((s) => s.kind === 'simuler'));
assert.ok(journeyForProfile('decouverte').some((s) => s.kind === 'jour'));
assert.ok(journeyForProfile('invite').some((s) => s.kind === 'jour'));

// Progression complète du parcours couple, signal par signal.
const couple = journeyForProfile('couple');
let progress = { ...EMPTY_GUIDE_PROGRESS };
const flags = ['visitedCadran', 'toolOpened', 'guideRan', 'simulated', 'finalOpened', 'questionAsked'];
for (const [i, flag] of flags.entries()) {
  assert.equal(currentStepIndex(couple, progress, true), i + 1, `avant ${flag}`);
  progress = { ...progress, [flag]: true };
}
assert.equal(currentStepIndex(couple, progress, true), -1, 'parcours couple terminé');
assert.ok(couple.every((s) => isStepDone(s, progress, true)));

// Instantanés synchronisables : validation stricte et fusion par date.
assert.equal(parseJourneySnapshot(null), null);
assert.equal(parseJourneySnapshot('x'), null);
assert.equal(parseJourneySnapshot({ profile: 'pirate', progress: {}, updatedAt: 1 }), null);
const clean = parseJourneySnapshot({ profile: 'invite', progress: { visitedCadran: true, inconnu: true }, updatedAt: 42 });
assert.deepEqual(clean, { profile: 'invite', progress: { ...EMPTY_GUIDE_PROGRESS, visitedCadran: true }, updatedAt: 42 });
const localSnap = { profile: 'couple', progress: { ...EMPTY_GUIDE_PROGRESS }, updatedAt: 100 };
const remoteSnap = { profile: 'prestataire', progress: { ...EMPTY_GUIDE_PROGRESS, visitedCadran: true }, updatedAt: 200 };
assert.equal(mergeJourneySnapshots(localSnap, remoteSnap), remoteSnap, 'le plus récent gagne');
assert.equal(mergeJourneySnapshots(remoteSnap, localSnap), remoteSnap, 'local plus récent conservé');
const tieWinner = mergeJourneySnapshots(localSnap, { ...localSnap, profile: 'invite' });
assert.equal(tieWinner.profile, 'invite', 'égalité de date : le compte fait foi');

// Faits réels de l’espace : l’étape se coche sans clic quand la donnée existe.
const coupleSteps = journeyForProfile('couple');
assert.ok(isStepDone(coupleSteps[2], EMPTY_GUIDE_PROGRESS, true, { contacts: true }), 'invités saisis = étape outil faite');
assert.ok(!isStepDone(coupleSteps[2], EMPTY_GUIDE_PROGRESS, true, {}), 'sans contacts ni clic : étape ouverte');
assert.ok(isStepDone(coupleSteps[5], EMPTY_GUIDE_PROGRESS, true, { budgetItems: true }), 'postes budget = étape finale faite');
assert.equal(currentStepIndex(coupleSteps, EMPTY_GUIDE_PROGRESS, true, { contacts: true, budgetItems: true }), 1, 'sans visite du cadran, l’étape cadran reste à faire');
assert.equal(currentStepIndex(coupleSteps, { ...EMPTY_GUIDE_PROGRESS, visitedCadran: true }, true, { contacts: true, budgetItems: true }), 3, 'les faits font avancer le parcours');
assert.ok(journeyForProfile('invite').every((st) => !st.href || st.href.startsWith('/cadran')), 'liens internes');
assert.ok(journeyForProfile('couple')[4].prompt?.includes('financement'), 'question prête pour Simuler');

console.log('OK parcours guidé: 4 profils, prochaines étapes détectées signal par signal, liens internes au cadran.');
