import type { BudgetItem, Contact, TaskItem, Vendor, Workspace } from '../types';
import { eur, daysUntil } from './format';

export interface GuidanceInput {
  label: string;
  appId?: string;
  detail?: string;
  workspace: Workspace | null;
  budgetItems: BudgetItem[];
  contacts: Contact[];
  tasks: TaskItem[];
  vendors: Vendor[];
}

export function getContextualGuidance(input: GuidanceInput): string {
  const { label, appId, detail, workspace, budgetItems, contacts, tasks, vendors } = input;
  const lower = label.toLowerCase();

  if (label === 'Bureau AIME®' || label === 'Mode Mariage' || label === 'Mode Universel') {
    return `Bonjour, je suis AIME. Touchez un dossier, une icône ou un bouton : j’adapte mon conseil à ce que vous regardez, dans votre espace « ${workspace?.name || 'AIME®'} ».`;
  }

  const planned = budgetItems.reduce((s, b) => s + Number(b.planned || 0), 0);
  const committed = budgetItems.reduce((s, b) => s + Number(b.committed || 0), 0);
  const paid = budgetItems.reduce((s, b) => s + Number(b.paid || 0), 0);
  const total = Number(workspace?.budget_total || planned);
  const margin = total - committed;
  const pending = contacts.filter((c) => c.attendance === 'pending');
  const confirmed = contacts.filter((c) => c.attendance === 'confirmed');
  const days = daysUntil(workspace?.event_date || '');

  if (/aime/.test(lower) && !appId) {
    return `Je suis AIME. Cliquez n’importe où sur le bureau : j’observe ce que vous faites et je vous explique la suite, simplement.`;
  }
  if (appId === 'causality' || /propager|causalité/.test(lower)) {
    return `Vous avez cliqué sur « ${label} ». Changez un seul champ maître à gauche : à droite, je montre exactement quels outils vont se mettre à jour — sans aucune ressaisie.`;
  }
  if (appId === 'budget' || /budget|crédit|simulation|mensualité|poste|dépense/.test(lower)) {
    const over = budgetItems.filter((b) => Number(b.committed) > Number(b.planned));
    return `Vous êtes sur « ${label} ». ${eur(committed)} engagés et ${eur(paid)} réglés sur une enveloppe de ${eur(total)}. ${over.length ? `${over.length} poste(s) dépassent leur enveloppe : commençons par « ${over[0].label} ».` : `Il reste ${eur(margin)} non engagés.`} Touchez un montant pour l’ajuster : la simulation financière indicative suit, sans souscription.`;
  }
  if (appId === 'contacts' || /rsvp|invitation|réponse/.test(lower)) {
    return `Vous regardez « ${label} ». ${confirmed.length} confirmations sur ${contacts.length} contacts, ${pending.length} réponses en attente. Partagez le lien « Vue invité » : vos proches répondent sans compte, et tout se propage ici.`;
  }
  if (appId === 'seating' || /table|place/.test(lower)) {
    const seated = confirmed.filter((c) => c.table_number > 0).length;
    return `Vous avez cliqué sur « ${label} ». ${seated} contacts confirmés sont placés. Sélectionnez une personne puis une table : le marque-place et le brief salle se mettent à jour.`;
  }
  if (appId === 'vendors' || appId === 'briefs' || appId === 'contracts' || /prestataire|partenaire|brief|contrat|devis/.test(lower)) {
    const booked = vendors.filter((v) => v.status === 'booked').length;
    return `Vous explorez « ${label} ». ${booked} prestataire(s) confirmé(s) sur ${vendors.length}. ${detail ? `Concernant « ${detail} », le ` : 'Le '}brief reprend automatiquement la date du ${workspace?.event_date ? new Date(`${workspace.event_date}T12:00:00`).toLocaleDateString('fr-FR') : '—'}, le lieu (${workspace?.location || '—'}) et ${workspace?.headcount || 0} personnes. Marquer « Réservé » met aussi à jour le budget.`;
  }
  if (appId === 'planning' || appId === 'logistics' || /planning|tâche|logistique/.test(lower)) {
    const open = tasks.filter((t) => t.status !== 'done');
    return `Vous êtes dans « ${label} ». ${days !== null ? `J-${days} avant la date clé. ` : ''}${open.length} tâche(s) restent ouvertes. Cliquez sur un badge de statut pour faire avancer une tâche : la barre de progression du bureau suit.`;
  }
  if (appId === 'accessibility' || /accessib|contraste|taille|voix|large/.test(lower)) {
    return `Vous réglez « ${label} ». Chaque réglage s’applique immédiatement à tout le bureau et au site public — pratique pour tester ce que voit grand-mère ou un invité malvoyant.`;
  }
  if (appId === 'website' || /site public/.test(lower)) {
    return `Vous apercevez « ${label} ». Modifiez le message d’accueil, le dress code ou les infos d’accès : la page publique et la vue RSVP affichent la nouvelle version dès l’enregistrement.`;
  }
  if (appId === 'album' || /album|photo/.test(lower)) {
    return `Vous avez ouvert « ${label} ». Ajoutez une photo depuis votre appareil : elle est stockée de façon persistante et apparaît aussitôt dans l’album partagé et sur le mur public.`;
  }

  return `Je vois que vous avez cliqué sur « ${label} »${detail ? ` — ${detail}` : ''}. ${workspace ? `Votre espace « ${workspace.name} » — budget : ${eur(margin)} de marge budget, ${pending.length} réponse(s) en attente et ${tasks.filter((t) => t.status !== 'done').length} tâche(s) ouverte(s).` : 'Dites-moi ce que vous souhaitez faire, ou choisissez une suggestion ci-dessous.'}`;
}

export function getSuggestedPrompts(label: string, appId?: string): string[] {
  if (appId === 'budget' || /budget|crédit|mensualité/i.test(label)) {
    return ['Où en est le budget ?', 'Simuler un financement indicatif sur la base du projet', 'Quels postes dépassent ?'];
  }
  if (appId === 'contacts' || /invit|rsvp/i.test(label)) {
    return ['Qui n’a pas répondu ?', 'Comment partager sans compte ?', 'Combien de personnes confirmées ?'];
  }
  if (appId === 'vendors' || appId === 'briefs' || /prestataire|partenaire|brief/i.test(label)) {
    return ['Quels prestataires sont réservés ?', 'Comment envoyer un brief à jour ?', 'Quel impact sur le budget ?'];
  }
  if (appId === 'planning' || /planning|tâche/i.test(label)) {
    return ['Quelles sont les prochaines priorités ?', 'Ajoute une tâche relancer les invités vendredi', 'Avancement du rétroplanning'];
  }
  return ['Que dois-je faire en priorité ?', 'Où en est le budget ?', 'Comment fonctionne le mode Universel ?'];
}
