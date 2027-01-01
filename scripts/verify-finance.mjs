import { examples, projectImpact } from '../src/lib/collective.ts';
import { editorials } from '../src/lib/editorials.ts';
import { UNIVERS, isUniverseId } from '../src/lib/universes.ts';
import { safeInternalNext } from '../src/lib/safeNext.ts';
import { normalizeCockpit } from '../src/lib/cockpitConfig.js';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createMockWorld, callHandler } from './verify-server-security.mjs';
import {
  LOCAL_DEMO_WEDDING_SLUG,
  localDemoApiFetch,
  resetLocalDemoStore,
} from '../src/lib/localDemoStore.ts';

const world = createMockWorld();
let checks = 0;
const check = (condition, label) => {
  assert.ok(condition, label);
  checks += 1;
  console.log(`  [OK] ${label}`);
};

try {
  const { default: workspacesHandler } = await import('../api/workspaces.js');
  const { default: workspaceHandler } = await import('../api/workspace.js');
  const { default: aimeHandler } = await import('../api/aime.js');
  const userA = world.users['tok-user-a'];

  world.tables.workspaces.push({
    slug: 'real-project', mode: 'wedding', name: 'Projet réel test', subtitle: '',
    event_date: '2027-06-19', location: 'Lieu test', headcount: 120,
    budget_total: 28000, currency: 'EUR', profile: {},
  });
  world.tables.budget_items.push(
    { id: 10, workspace_slug: 'real-project', category: 'Traiteur', label: 'Dîner', planned: 7560, committed: 0, paid: 2000, quantity: 120, unit_cost: 63 },
    { id: 11, workspace_slug: 'real-project', category: 'Lieu', label: 'Salle', planned: 9200, committed: 0, paid: 3000, quantity: 1, unit_cost: 0 },
  );
  world.tables.wedding_members.push({ workspace_slug: 'real-project', user_id: userA.id, role: 'owner' });

  const realWorkspace = () => world.tables.workspaces.find((row) => row.slug === 'real-project');

  let response = await callHandler(workspacesHandler, 'PUT', { body: { slug: 'real-project', headcount: 999 } });
  check(response.statusCode === 401 && realWorkspace().headcount === 120, 'Écriture refusée sans session sur un projet réel');

  response = await callHandler(workspacesHandler, 'PUT', { token: 'tok-user-b', body: { slug: 'real-project', headcount: 999 } });
  check(response.statusCode === 403 && realWorkspace().headcount === 120, 'Écriture refusée pour un membre non autorisé');

  response = await callHandler(workspacesHandler, 'PUT', { token: 'tok-user-a', body: { slug: 'real-project', headcount: 140, source_app: 'Test propagation' } });
  check(response.statusCode === 200, `Propagation autorisée : ${JSON.stringify(response.body)}`);
  check(realWorkspace().headcount === 140 && realWorkspace().budget_total === 29260, 'Effectif et budget global propagés avec le delta partagé');
  check(world.tables.budget_items.find((row) => row.id === 10).planned === 8820, 'Poste variable recalculé depuis l’effectif');
  check(world.tables.budget_items.find((row) => row.id === 11).planned === 9200, 'Poste fixe inchangé');
  check(world.tables.propagation_events.some((row) => row.workspace_slug === 'real-project' && row.field_key === 'budget_total'), 'Propagation enregistrée dans le journal serveur');

  response = await callHandler(workspacesHandler, 'PUT', { token: 'tok-user-a', body: { slug: 'real-project', headcount: 160, budget_total: 30000, source_app: 'Validation explicite' } });
  check(response.statusCode === 200 && realWorkspace().budget_total === 30000, 'Budget explicite validé sans ajouter une seconde fois le delta');

  response = await callHandler(workspaceHandler, 'GET', { token: 'tok-user-a', query: { slug: 'real-project' } });
  check(response.statusCode === 200 && response.body.workspace.headcount === 160 && response.body.workspace.budget_total === 30000, 'Relecture serveur après rechargement : valeurs persistées');

  response = await callHandler(aimeHandler, 'POST', {
    token: 'tok-user-a',
    body: { workspace_slug: 'real-project', message: 'Simuler un financement', context: { label: 'Budget' } },
  });
  check(response.statusCode === 201 && response.body.reply?.meta?.simulation?.principal === 25000, 'AIME utilise le montant restant calculé par le moteur partagé');
  check(String(response.body.reply?.content || '').includes('sans souscription') && String(response.body.reply?.content || '').includes('Aucun revenu réel n’est supposé'), 'Réponse AIME sans souscription ni revenu inventé');

  // La démo locale ne connaît que ses slugs fictifs et ne touche pas la base mock.
  resetLocalDemoStore();
  const realBeforeDemo = JSON.stringify(realWorkspace());
  await localDemoApiFetch('/api/workspaces', {
    method: 'PUT',
    body: JSON.stringify({ slug: LOCAL_DEMO_WEDDING_SLUG, headcount: 140, source_app: 'Test démo locale' }),
  });
  const demoBundle = await localDemoApiFetch(`/api/workspace?slug=${LOCAL_DEMO_WEDDING_SLUG}`);
  check(demoBundle.workspace.headcount === 140 && demoBundle.workspace.budget_total === 29460, 'Démo locale : propagation 120 → 140 et 28 000 → 29 460 €');
  check(JSON.stringify(realWorkspace()) === realBeforeDemo, 'La démo locale ne modifie aucun projet réel');

  let rejected = false;
  try {
    await localDemoApiFetch('/api/workspaces', {
      method: 'PUT', body: JSON.stringify({ slug: 'real-project', headcount: 999 }),
    });
  } catch {
    rejected = true;
  }
  check(rejected && JSON.stringify(realWorkspace()) === realBeforeDemo, 'Un slug réel ne peut pas être écrit par le store de démo');

  await localDemoApiFetch('/api/loan-scenarios', {
    method: 'POST',
    body: JSON.stringify({ workspace_slug: LOCAL_DEMO_WEDDING_SLUG, name: 'Test session', principal: 1000, duration_months: 24, annual_rate: 5 }),
  });
  check(world.tables.loan_scenarios.length === 0, 'Scénario de démo non écrit dans la base personnelle/serveur');
  resetLocalDemoStore();
  const resetBundle = await localDemoApiFetch(`/api/workspace?slug=${LOCAL_DEMO_WEDDING_SLUG}`);
  check(resetBundle.loanScenarios.length === 0 && resetBundle.workspace.headcount === 120, 'Scénario et modifications de démo sont limités à la session');

  check(editorials.length === 5 && editorials.every(p => existsSync(new URL('../public' + p.image, import.meta.url))), 'Visuels des cinq pages éditoriales présents');
  check(normalizeCockpit({}).sections.ensemble === true, 'Ensemble visible avec la configuration existante');
  const hidden = normalizeCockpit({ sections: { ensemble: false }, hero: { href: '/ensemble' } });
  check(!hidden.sections.ensemble && hidden.hero.href === '/ensemble', 'Destination et visibilité d’Ensemble configurables');
  for (const [key, p] of Object.entries(examples)) {
    const initial = projectImpact(key, p.people, p.unit);
    const changed = projectImpact(key, p.people + 2, p.unit + 1);
    check(initial.estimate === p.fixed + p.people * p.unit && changed.estimate === p.fixed + (p.people + 2) * (p.unit + 1)
      && changed.actions.length === p.roles.length, p.name + ' · recalcul sans doublon et une action par rôle');
  }
  check(projectImpact('association', 40, 15).balance === 300, 'Atelier · marge de départ');
  check(projectImpact('association', 60, 15).balance === 0, 'Atelier · équilibre à 60 participants');
  const extra = projectImpact('association', 70, 15);
  check(extra.balance === -150 && extra.actions[1].includes('150') && extra.actions[2].includes('70 kits'), 'Atelier · même impact pour la trésorerie et les bénévoles');
  check(UNIVERS.length === 4 && UNIVERS.every((item) => isUniverseId(item.id) && existsSync(new URL('../public' + item.image, import.meta.url))), 'Quatre univers avec visuel existant');
  check(new Set(UNIVERS.map((item) => item.mode)).size === 2, 'Mariage sur le moteur mariage, les trois autres sur le moteur universel');
  check(UNIVERS.every((item) => item.roles.length >= 4 && item.instruments.length === 12), 'Rôles et douze instruments par univers');
  check(safeInternalNext('/famille?creer=1') === '/famille?creer=1' && safeInternalNext('https://evil.example') === null && safeInternalNext('//evil.example') === null, 'Redirection interne limitée aux chemins connus');

  console.log(`FINANCE CHECKS: ${checks} validations locales, 0 échec`);
} finally {
  world.restore();
}
