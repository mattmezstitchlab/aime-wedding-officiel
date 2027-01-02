import supabase from './db-client.js';
import { guardAppDataRequest } from './_launchServer.js';
import { setCors, handleOptions, num, computeLoan } from './_helpers.js';
import { calculateProjectFunding } from '../src/lib/projectFinance.js';

const eur = (n) => `${Math.round(num(n)).toLocaleString('fr-FR')} €`;
const frDate = (d) => {
  if (!d) return 'date à définir';
  const dt = new Date(`${d}T12:00:00`);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

function parseNumbers(text) {
  return (text.replace(/\s(?=\d{3}\b)/g, '').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => Number(n.replace(',', '.')));
}

function buildReply(message, context, data, options = {}) {
  const { workspace, budgetItems, contacts, tasks, vendors } = data;
  const text = message.toLowerCase();
  const planned = budgetItems.reduce((s, b) => s + num(b.planned), 0);
  const committed = budgetItems.reduce((s, b) => s + num(b.committed), 0);
  const paid = budgetItems.reduce((s, b) => s + num(b.paid), 0);
  const budgetTotal = num(workspace?.budget_total, planned);
  const remainingBudget = budgetTotal - committed;
  const confirmed = contacts.filter((c) => c.attendance === 'confirmed');
  const pending = contacts.filter((c) => c.attendance === 'pending');
  const confirmedSeats = confirmed.reduce((s, c) => s + 1 + (c.plus_one ? 1 : 0), 0);
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const daysLeft = workspace?.event_date
    ? Math.ceil((new Date(`${workspace.event_date}T12:00:00`).getTime() - Date.now()) / 86400000)
    : null;
  const ctxLabel = context?.label || (workspace?.mode === 'wedding' ? 'Bureau Mariage' : 'Bureau Universel');

  // Explicit action: create a task
  if (options.createTask || (/tâche|tache/.test(text) && /ajoute|ajouter|crée|créer/.test(text))) {
    const title = options.createTask?.title || message
      .replace(/.*?(ajoute[rz]?|crée[rz]?)(\s+une)?\s+t[âa]che\s*/i, '')
      .replace(/^[«:"'\s-]+|[»"'\s.]+$/g, '') || `Relancer ${pending.length ? pending[0].name : 'les réponses en attente'}`;
    const due = options.createTask?.due_date || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    return {
      createTaskRow: {
        workspace_slug: workspace.slug,
        title,
        due_date: due,
        category: 'Organisation',
        owner: workspace.owner_name || 'Équipe',
        status: 'todo',
        priority: 'medium',
        linked_app: 'planning',
      },
      content: `C’est noté. J’ai ajouté la tâche « ${title} » à votre rétroplanning, avec une échéance au ${frDate(due)}. Elle est immédiatement visible dans Planning et sur le bureau.`,
      actions: [{ label: 'Voir dans Planning', kind: 'open_app', target: 'planning' }],
      meta: null,
    };
  }

  // Simulation financière : le capital par défaut vient du même moteur que le budget.
  if (/crédit|credit|mensualit|emprunt|financer|financement|taeg|prêt|pret/.test(text)) {
    const nums = parseNumbers(message);
    const funding = calculateProjectFunding({
      budgetTotal,
      headcount: workspace?.headcount || 1,
      targetHeadcount: workspace?.headcount || 1,
      budgetItems,
      paid,
      funds: 0,
      reserveRate: 0,
    });
    let principal = funding.loan;
    let duration = 24;
    let rate = 5.4;
    if (nums.length >= 1 && nums[0] >= 500) principal = nums[0];
    for (const n of nums) {
      if (n >= 6 && n <= 120 && Number.isInteger(n) && n !== principal) duration = n;
      if (n > 0 && n <= 20 && !Number.isInteger(n)) rate = n;
    }
    if (nums[1] && nums[1] <= 120 && nums[1] >= 3 && Number.isInteger(nums[1])) duration = nums[1];
    if (nums[2] && nums[2] > 0 && nums[2] <= 20) rate = nums[2];
    // Aucun revenu réel n’est inventé : l’effort mensuel reste une hypothèse
    // à renseigner dans le simulateur personnel.
    const income = Number(context?.monthly_income || 0);
    const calc = computeLoan({ principal, annualRate: rate, durationMonths: duration, insuranceMonthly: 18 });
    const ratio = income > 0 ? (calc.monthlyPayment / income) * 100 : null;
    return {
      content: `Simulation financière indicative, sans souscription : pour financer ${eur(principal)} sur ${duration} mois à ${rate.toLocaleString('fr-FR')} % de taux nominal (assurance hypothétique de 18 €/mois), votre mensualité estimée est de ${eur(calc.monthlyPayment)}. Coût total des intérêts et assurance : ${eur(calc.totalCost)}. ${ratio === null ? 'Aucun revenu réel n’est supposé ; renseignez-le dans le simulateur pour estimer votre effort mensuel.' : `Avec un revenu mensuel de ${eur(income)}, cela représente ${ratio.toFixed(1).replace('.', ',')} % d’effort mensuel.`} Ouvrez la simulation complète pour comparer durées, apports et différés.`,
      actions: [
        { label: 'Ouvrir la simulation complète', kind: 'open_credit', target: 'budget' },
        { label: 'Voir les postes du budget', kind: 'open_app', target: 'budget' },
      ],
      meta: { simulation: { principal, duration, rate, ...calc } },
    };
  }

  // Budget
  // Brief en une phrase : la synthèse du moment, depuis les données réelles.
  if (/mon brief|fais-moi mon brief|où en suis|ou en suis-je|où j'en suis/.test(text)) {
    const nextTask = tasks.filter((t) => t.status !== 'done').sort((a, b) => String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')))[0];
    return {
      content: `Votre brief — ${daysLeft !== null ? `J-${daysLeft} avant le ${frDate(workspace?.event_date)}` : 'date à définir'}. Budget : ${eur(remainingBudget)} non engagés sur ${eur(budgetTotal)}. Invités : ${confirmed.length} confirmé(s), ${pending.length} en attente.${nextTask ? ` Prochaine tâche : « ${nextTask.title} » (${frDate(nextTask.due_date)}).` : ''} Vous étiez sur : ${ctxLabel}.`,
      actions: [
        { label: 'Voir le budget', kind: 'open_app', target: 'budget' },
        { label: 'Voir le planning', kind: 'open_app', target: 'planning' },
      ],
      meta: null,
    };
  }

  // Relance des sans-réponse : un brouillon prêt à copier, aucun envoi automatique.
  if (/relance|relancer/.test(text)) {
    if (!pending.length) {
      return { content: 'Bonne nouvelle : personne n’est en attente de réponse dans votre espace. Rien à relancer.', actions: [{ label: 'Voir les invités', kind: 'open_app', target: 'contacts' }], meta: null };
    }
    const names = pending.slice(0, 3).map((c) => c.name).join(', ');
    return {
      content: `Il reste ${pending.length} réponse(s) en attente (${names}${pending.length > 3 ? '…' : ''}). Voici un brouillon prêt à copier — je n’envoie rien moi-même :\n« Bonjour, nous préparons notre mariage du ${frDate(workspace?.event_date)}${workspace?.location ? ` à ${workspace.location}` : ''} et nous n’avons pas encore votre réponse. Pouvez-vous nous dire si vous serez des nôtres ? Merci beaucoup ! »`,
      actions: [{ label: 'Voir les invités', kind: 'open_app', target: 'contacts' }],
      meta: null,
    };
  }

  if (/budget|dépass|depass|postes?\b|enveloppe|dépense|depense|économ|econom|argent|prix|coût|cout|reste/.test(text)) {
    const over = budgetItems.filter((b) => num(b.committed) > num(b.planned));
    const flex = [...budgetItems]
      .filter((b) => num(b.planned) - num(b.committed) > 0)
      .sort((a, b) => (num(b.planned) - num(b.committed)) - (num(a.planned) - num(a.committed)))
      .slice(0, 2);
    return {
      content: `Votre budget global est de ${eur(budgetTotal)}. Vous avez engagé ${eur(committed)} et réglé ${eur(paid)}. Il reste ${eur(remainingBudget)} disponibles sur l’enveloppe (${planned > budgetTotal ? `attention : vos prévisions par poste totalisent ${eur(planned)}, soit un dépassement de ${eur(planned - budgetTotal)}` : `soit ${Math.round((remainingBudget / Math.max(1, budgetTotal)) * 100)} % de marge`}). ${over.length ? `Vigilance sur : ${over.map((b) => b.label).join(', ')}.` : 'Aucun poste ne dépasse son enveloppe.'} ${flex.length ? `Les postes les plus souples sont « ${flex.map((b) => b.label).join(' » et « ')} ».` : ''} Une saisie ici met à jour le plan de financement automatiquement.`,
      actions: [
        { label: 'Ajuster les postes', kind: 'open_app', target: 'budget' },
        { label: 'Simuler un financement', kind: 'open_credit', target: 'budget' },
      ],
      meta: { metrics: { budgetTotal, committed, paid, remainingBudget } },
    };
  }

  // Invitations / RSVP
  if (/invit|rsvp|réponse|reponse|présen|presen|confirm|allergie|table/.test(text)) {
    const needs = contacts.filter((c) => c.dietary || c.accessibility_needs);
    const names = pending.slice(0, 4).map((c) => c.name).join(', ');
    return {
      content: `Sur ${contacts.length} foyers ou contacts dans votre liste, ${confirmed.length} ont confirmé (${confirmedSeats} personnes avec les accompagnants), ${pending.length} n’ont pas encore répondu et ${contacts.length - confirmed.length - pending.length} sont absents. ${pending.length ? `À relancer en priorité : ${names}${pending.length > 4 ? '…' : ''}.` : 'Tout le monde a répondu, félicitations.'} ${needs.length} contact(s) ont indiqué une contrainte alimentaire ou d’accessibilité — elles sont déjà visibles dans le brief salle. Aucune ressaisie nécessaire.`,
      actions: [
        { label: 'Ouvrir Invitations & RSVP', kind: 'open_app', target: 'contacts' },
        { label: 'Voir le plan de table', kind: 'open_app', target: 'seating' },
      ],
      meta: { rsvp: { confirmed: confirmed.length, pending: pending.length, total: contacts.length, confirmedSeats } },
    };
  }

  // Vendors
  if (/prestataire|partenaire|devis|contrat|brief|réserv|réservé|reserv|traiteur|lieu/.test(text)) {
    const booked = vendors.filter((v) => v.status === 'booked');
    const quoted = vendors.filter((v) => v.status !== 'booked');
    return {
      content: `Vous avez ${vendors.length} prestataires ou partenaires référencés : ${booked.length} confirmé(s) (${eur(booked.reduce((s, v) => s + num(v.quoted_amount), 0))}) et ${quoted.length} en cours de décision. Leur brief contient déjà votre date (${frDate(workspace?.event_date)}), votre lieu (${workspace?.location}) et l’effectif (${workspace?.headcount} personnes). Si vous changez l’un de ces champs dans Causalité, tous leurs briefs suivent. Réserver un prestataire ajoute son devis au budget engagé.`,
      actions: [
        { label: 'Gérer les prestataires', kind: 'open_app', target: 'vendors' },
        { label: 'Envoyer un brief synchronisé', kind: 'open_app', target: 'briefs' },
      ],
      meta: null,
    };
  }

  // Planning
  if (/planning|tâche|tache|retard|échéance|echeance|jour|j-|rétro|retro|quand/.test(text)) {
    const upcoming = tasks.filter((t) => t.status !== 'done').slice(0, 3);
    return {
      content: `${daysLeft !== null ? (daysLeft >= 0 ? `J-${daysLeft} avant le rendez-vous du ${frDate(workspace.event_date)}.` : `L’échéance principale (${frDate(workspace.event_date)}) est passée : pensez à passer en mode Universel pour votre prochain projet.`) : ''} ${doneTasks} tâche(s) sur ${tasks.length} sont terminées (${Math.round((doneTasks / Math.max(1, tasks.length)) * 100)} %). Prochaines priorités : ${upcoming.map((t) => `« ${t.title} » (${frDate(t.due_date)})`).join(', ') || 'aucune tâche en attente'}. Cliquez sur une tâche pour la faire avancer d’un statut.`,
      actions: [
        { label: 'Ouvrir le rétroplanning', kind: 'open_app', target: 'planning' },
        { label: 'Voir la logistique', kind: 'open_app', target: 'logistics' },
      ],
      meta: { progress: { doneTasks, total: tasks.length, daysLeft } },
    };
  }

  // Accessibility
  if (/accessib|voix|parle|lisible|gros|gros caractère|contraste|aîné|aine|mamie|handicap|pmr/.test(text)) {
    return {
      content: `Tout est prévu pour que chacun participe à son rythme : taille du texte réglable jusqu’à 120 %, contraste renforcé, réduction des animations, cibles tactiles élargies, lecture vocale de mes réponses et vue invité simplifiée sans compte. Les besoins d’accessibilité indiqués par chaque invité remontent directement dans la logistique. Souhaitez-vous activer un réglage maintenant ?`,
      actions: [
        { label: 'Ouvrir les réglages d’accessibilité', kind: 'open_app', target: 'accessibility' },
        { label: 'Ouvrir la vue invité sans compte', kind: 'open_invite', target: workspace?.slug },
      ],
      meta: null,
    };
  }

  // Mode switch
  if (/universel|entreprise|professionnel|société|societe|changer de mode/.test(text)) {
    return {
      content: `Le mariage est notre vitrine, pas notre frontière. Le mode Universel remplace simplement les dossiers : « Mariés » devient « Équipe », « Prestataires » devient « Partenaires » et « Invités » devient « Communauté ». Même causalité intelligente, mêmes outils budget et crédit, même AIME — pour une équipe, une association ou un projet familial.`,
      actions: [
        { label: 'Passer en mode Universel', kind: 'switch_mode', target: 'universal' },
        { label: 'Revenir au mode Mariage', kind: 'switch_mode', target: 'wedding' },
      ],
      meta: null,
    };
  }

  // Default contextual guidance anchored on what user clicked
  const contextReplies = {
    budget: `Vous explorez « ${ctxLabel} ». Ici, chaque euro prévu, engagé ou payé vit dans la même source. Il vous reste ${eur(remainingBudget)} de marge non engagée. Vous pouvez ajouter un poste, modifier un montant ou tester une mensualité sans quitter cette fenêtre.`,
    causality: `Vous êtes dans « ${ctxLabel} », le cœur de l’innovation. Modifiez un champ maître (date, lieu, effectif ou budget) puis cliquez sur « Propager » : je trace chaque destination mise à jour et j’en garde la trace dans le journal ci-dessous.`,
    vendors: `Vous consultez « ${ctxLabel} ». ${vendors.filter((v) => v.status === 'booked').length} prestataires sont déjà confirmés. Le bouton « Brief » génère un message qui reprend automatiquement la date, le lieu et l’effectif actuels.`,
    contacts: `Vous regardez « ${ctxLabel} ». ${pending.length} réponse(s) sont encore en attente. Vous pouvez partager le lien invité : vos proches répondent en deux clics, sans créer de compte, et le plan de table se met à jour.`,
    planning: `Vous êtes sur « ${ctxLabel} ». ${daysLeft !== null ? `Il reste ${daysLeft} jours jusqu’au ${frDate(workspace.event_date)}.` : ''} Cliquez sur le statut d’une tâche pour la faire passer de « À faire » à « En cours » puis « Terminé ».`,
  };

  const base = contextReplies[context?.appId] || `Vous avez cliqué sur « ${ctxLabel} »${context?.detail ? ` (${context.detail})` : ''}. Je suis juste à côté de vous : je connais l’état réel de votre espace — ${eur(committed)} engagés sur ${eur(budgetTotal)}, ${confirmed.length} confirmations et ${tasks.length - doneTasks} tâches ouvertes. Dites-moi ce que vous voulez faire ou choisissez une suggestion.`;

  return {
    content: base,
    actions: [
      { label: 'Expliquer ce que je vois', kind: 'prompt', prompt: 'Que dois-je regarder en priorité ici ?' },
      { label: 'État du budget', kind: 'prompt', prompt: 'Où en est le budget ?' },
      { label: 'Réponses des invités', kind: 'prompt', prompt: 'Qui n’a pas répondu ?' },
    ],
    meta: null,
  };
}

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;
  if (!(await guardAppDataRequest(req, res, 'workspaces'))) return;

  try {
    if (req.method === 'GET') {
      const slug = String(req.query.workspace_slug || 'mariage-camille-leo');
      const { data, error } = await supabase
        .from('aime_messages')
        .select('*')
        .eq('workspace_slug', slug)
        .order('created_at', { ascending: false })
        .limit(60);
      if (error) throw error;
      return res.status(200).json((data || []).reverse());
    }

    if (req.method === 'DELETE') {
      const slug = String(req.query.workspace_slug || req.body?.workspace_slug);
      const { error } = await supabase.from('aime_messages').delete().eq('workspace_slug', slug);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST') {
      const { workspace_slug, message, context, options } = req.body || {};
      if (!workspace_slug || !message || !String(message).trim()) {
        return res.status(400).json({ error: 'Le message est requis.' });
      }

      const [ws, b, c, t, v] = await Promise.all([
        supabase.from('workspaces').select('*').eq('slug', workspace_slug).maybeSingle(),
        supabase.from('budget_items').select('*').eq('workspace_slug', workspace_slug),
        supabase.from('contacts').select('*').eq('workspace_slug', workspace_slug),
        supabase.from('tasks').select('*').eq('workspace_slug', workspace_slug).order('due_date', { ascending: true }),
        supabase.from('vendors').select('*').eq('workspace_slug', workspace_slug),
      ]);
      if (!ws.data) return res.status(404).json({ error: 'Espace introuvable' });

      const data = {
        workspace: ws.data,
        budgetItems: b.data || [],
        contacts: c.data || [],
        tasks: t.data || [],
        vendors: v.data || [],
      };

      const reply = buildReply(String(message).trim(), context || {}, data, options || {});

      if (reply.createTaskRow) {
        const { error: taskError } = await supabase.from('tasks').insert(reply.createTaskRow);
        if (taskError) throw taskError;
      }

      const ctxLabel = context?.label || 'Bureau';
      const { data: inserted, error: insertError } = await supabase
        .from('aime_messages')
        .insert([
          { workspace_slug, role: 'user', content: String(message).trim(), context_label: ctxLabel, actions: [], meta: null },
          { workspace_slug, role: 'aime', content: reply.content, context_label: ctxLabel, actions: reply.actions || [], meta: reply.meta || null },
        ])
        .select();
      if (insertError) throw insertError;

      return res.status(201).json({
        messages: inserted || [],
        reply: inserted?.[1] || { role: 'aime', content: reply.content, actions: reply.actions, meta: reply.meta },
        taskCreated: Boolean(reply.createTaskRow),
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('aime API error:', err);
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
}
