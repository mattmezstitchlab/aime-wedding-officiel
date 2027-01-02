// Vérification du Hero : cause du masquage (pastilles des univers sur les
// commandes vidéo), géométrie bornée et ordre des trois vidéos.
// Contrôle source + modèle géométrique CSS aux résolutions demandées.
// Ce script ne remplace pas un rendu navigateur réel (voir rapport).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const heroSectionRaw = readFileSync(new URL('../src/components/landing/HeroSection.tsx', import.meta.url), 'utf8');
const heroVideos = readFileSync(new URL('../src/components/landing/HeroVideos.tsx', import.meta.url), 'utf8');
// Les commentaires expliquant les garde-fous citent les motifs interdits : on raisonne hors commentaires.
const heroSection = heroSectionRaw.replace(/\/\*[\s\S]*?\*\//g, '');

// 1. La duplication de navigation en bas du hero a disparu.
assert.ok(!heroSection.includes('hero-universes'), 'pastilles des univers encore présentes dans le hero');
assert.ok(!heroSection.includes("from '../../lib/universes'"), 'HeroSection importe encore les univers');
assert.ok(!heroSection.includes('bottom-5'), 'ancienne position des pastilles encore présente');

// 2. Aucun filtre/voile sur la vidéo ; texte borné au-dessus des commandes, safe-area incluse.
assert.ok(!heroSection.includes('bg-black/35'), 'voile du hero encore présent (filtre)');
assert.ok(!heroSection.includes('text-shadow') && !heroSection.includes('textShadow') && !heroSection.includes('hero-overlay-text-shadow'), 'ombre de texte réintroduite dans le hero');
assert.ok(!heroVideos.includes('text-shadow') && !heroVideos.includes('textShadow') && !heroVideos.includes('hero-overlay-text-shadow'), 'ombre de texte réintroduite dans les volets vidéo');
assert.ok(!heroSection.includes('bottom-[calc(7rem+env(safe-area-inset-bottom))]'), 'ancien voile borné encore présent');
assert.ok(heroSection.includes('m-auto w-full'), 'bloc de texte sans marges automatiques (déborde vers le haut)');
assert.ok(heroSection.includes('top-16'), 'zone de texte sans réserve haute sous la barre fixe');
assert.ok(heroSection.includes('bottom-[calc(8rem+env(safe-area-inset-bottom))]'), 'zone de texte sans réserve basse commandes');
assert.ok(!heroSection.includes('overflow-hidden'), 'le bloc de texte ne doit pas être coupé (overflow-hidden)');

// 3. Hauteur de scène : vh en repli AVANT svh, 44px de barre fixe déduits, plancher 480px.
const stageRule = heroVideos.match(/\.hero-video-fixed-stage \{([^}]+)\}/);
assert.ok(stageRule, 'règle .hero-video-fixed-stage introuvable');
const rule = stageRule[1];
assert.ok(rule.indexOf('100vh') < rule.indexOf('100svh'), 'svh doit suivre le repli vh');
assert.ok((rule.match(/100svh - 44px/g) || []).length >= 1, 'hauteur svh sans les 44px de la barre fixe');
assert.ok(rule.includes('min-height: 480px'), 'plancher de hauteur du hero modifié');

// 4. Commandes vidéo intactes et au-dessus de tout overlay du hero.
for (const testid of ['hero-video-prev', 'hero-video-toggle-play', 'hero-video-next', 'hero-video-controls']) {
  assert.ok(heroVideos.includes(`data-testid="${testid}"`) || heroVideos.includes(`data-testid={\`${testid}\`}`) || heroVideos.includes(testid), `commande ${testid} absente`);
}
assert.ok(heroVideos.includes("paddingBottom: 'max(1rem, env(safe-area-inset-bottom))'"), 'commandes sans protection safe-area');
for (const file of ['/videos/hero-1.mp4', '/videos/hero-2.mp4', '/videos/hero-3.mp4']) {
  assert.ok(heroVideos.includes(file), `vidéo ${file} absente du manifeste de repli`);
}
const titles = [...heroVideos.matchAll(/^[ \t]+title: '([^']+)'/gm)].map((m) => m[1]).slice(0, 3);
assert.deepEqual(titles, [
  'Et si aimer commençait par comprendre ?',
  'Et si chaque intention pouvait devenir un projet partagé ?',
  'Et si la technologie nous aidait à faire vivre l’essentiel ?',
], 'ordre/textes des trois vidéos modifiés');
const eyebrows = [...heroVideos.matchAll(/^[ \t]+eyebrow: '([^']+)'/gm)].map((m) => m[1]);
assert.deepEqual(eyebrows, ['Comprendre', 'Relier', 'Agir'], 'eyebrows des trois volets modifiés');
assert.ok(heroVideos.includes('onActiveSlideChange'), 'HeroVideos ne remonte plus le volet actif');
assert.ok(heroSection.includes('activeSlide.title'), 'surimpression centrale non branchée sur le volet actif');
assert.ok(!heroSection.includes('{h.title}'), 'ancien titre unique du cockpit encore affiché');
const manifest = JSON.parse(readFileSync(new URL('../public/videos/manifest.json', import.meta.url), 'utf8'));
assert.deepEqual(manifest.videos.map((v) => v.eyebrow), ['Comprendre', 'Relier', 'Agir'], 'eyebrows du manifeste modifiés');
assert.deepEqual(manifest.videos.map((v) => v.title), titles, 'titres du manifeste différents du repli');
assert.deepEqual(manifest.videos.map((v) => v.expectedBytes), [2571980, 2552433, 2626127], 'fichiers vidéo du manifeste modifiés');

// 5. Modèle géométrique (px, safe-area iPhone de 34px incluse au pire cas).
//    Stage = max(viewport − 44, 480). Commandes = 24 (pt-6) + 4 (barre) + 12 (gap)
//    + 40 (boutons) + max(16, inset). Aucun voile. Texte : haut 64 (barre fixe 44
//    + marge), bas à 128+inset, bloc en marges automatiques. En cas de dépassement,
//    le bloc reste au haut de la zone et déborde vers le bas, dans la réserve libre
//    ((128+inset) − hauteur des commandes) sans jamais toucher les boutons.
const NAV = 44;
function check(label, viewportW, viewportH, textNeed, inset) {
  const stage = Math.max(viewportH - NAV, 480);
  const controlsTop = 24 + 4 + 12 + 40 + Math.max(16, inset); // hauteur depuis le bas du stage
  const veilBottom = 112 + inset;
  assert.ok(veilBottom >= controlsTop, `${label} : le voile recouvre les commandes`);
  const zoneTop = 64;
  const zoneBottomReserve = 128 + inset;
  const zone = stage - zoneTop - zoneBottomReserve;
  // Marges automatiques du bloc : s\'il dépasse la zone, il reste collé au haut
  // de la zone (jamais sous la barre fixe) et déborde vers le bas seulement,
  // dans la réserve libre au-dessus des commandes vidéo.
  const spill = Math.max(0, textNeed - zone);
  assert.ok(spill <= zoneBottomReserve - controlsTop, `${label} : le texte descendrait sur les commandes (${Math.round(spill)}px)`);
  console.log(`  ${label} ${viewportW}x${viewportH} stage=${stage}px zone=${zone}px bloc≈${textNeed}px dépassement bas=${Math.round(spill)}px OK`);
}
// Hauteurs de bloc estimées au pire cas (titres clamp + compte à rebours + CTA).
check('mobile 320', 320, 568, 330, 34);
check('mobile 390', 390, 844, 325, 34);
check('tablette 768', 768, 1024, 310, 0);
check('tablette paysage 1024', 1024, 768, 330, 0);
check('desktop 1440', 1440, 900, 440, 0);
check('desktop 1920', 1920, 1080, 440, 0);
check('mobile paysage 844x390', 844, 390, 320, 0);

console.log('Hero layout: vérifications source + géométrie OK (7 résolutions)');
