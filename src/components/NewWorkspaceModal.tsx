import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { useLaunch } from '../contexts/LaunchContext';
import { Modal, FieldError, fieldClass, labelClass } from './ui/Modal';
import { spaceCreatorHref } from '../lib/safeNext';
import { UNIVERS, universeById, type UniverseId } from '../lib/universes';

function initialDate() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 180);
  return date.toISOString().slice(0, 10);
}

function WorkspaceDraft({
  initialUniverse,
  onClose,
}: {
  initialUniverse: UniverseId;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { createWorkspace } = useWorkspace();
  const [universeId, setUniverseId] = useState<UniverseId>(initialUniverse);
  const universe = universeById(universeId);
  const [name, setName] = useState('');
  const [eventDate, setEventDate] = useState(initialDate);
  const [location, setLocation] = useState('');
  const [headcount, setHeadcount] = useState(universe.defaults.headcount);
  const [budget, setBudget] = useState(universe.defaults.budget);
  const [owner, setOwner] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const chooseUniverse = (id: UniverseId) => {
    const chosen = universeById(id);
    setUniverseId(id);
    setHeadcount(chosen.defaults.headcount);
    setBudget(chosen.defaults.budget);
    setRole('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user) {
      onClose();
      navigate(spaceCreatorHref(universeId));
      return;
    }
    if (!name.trim()) return setError('Donnez un nom à votre espace.');
    if (!location.trim()) return setError('Indiquez une ville ou un lieu.');
    if (!eventDate) return setError('Choisissez une date.');
    if (Number(headcount) < 1) return setError('Le nombre de participants doit être d’au moins 1.');
    if (Number(budget) < 0) return setError('Le budget ne peut pas être négatif.');
    setSaving(true);
    try {
      await createWorkspace({
        name: name.trim(),
        subtitle: universe.defaults.subtitle,
        mode: universe.mode,
        event_date: eventDate,
        location: location.trim(),
        headcount: Number(headcount),
        budget_total: Number(budget),
        owner_name: owner.trim() || name.trim(),
        universe: universeId,
        preferred_role: role,
      });
      onClose();
      setName('');
      navigate('/cadran');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Univers de l’espace">
        {UNIVERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={universeId === item.id}
            onClick={() => chooseUniverse(item.id)}
            className={`rounded-2xl border-2 p-3 text-left ${universeId === item.id ? 'border-[#0071e3] bg-[#f5f9ff]' : 'border-black/10 bg-white'}`}
          >
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#1d1d1f]">{item.label}</p>
            <p className="text-[12px] text-[#6e6e73]">{item.verb}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="nw-name" className={labelClass}>Nom de l’espace *</label>
          <input id="nw-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={universe.defaults.name} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="nw-owner" className={labelClass}>Votre nom dans l’espace</label>
          <input id="nw-owner" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Prénom" className={fieldClass} />
        </div>
        <div>
          <label htmlFor="nw-role" className={labelClass}>Place souhaitée</label>
          <select id="nw-role" value={role} onChange={(e) => setRole(e.target.value)} className={fieldClass}>
            <option value="">Sans place désignée</option>
            {universe.roles.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="nw-date" className={labelClass}>Date clé *</label>
          <input id="nw-date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="nw-loc" className={labelClass}>Lieu *</label>
          <input id="nw-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder={universe.defaults.location} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="nw-hc" className={labelClass}>Nombre de participants</label>
          <input id="nw-hc" type="number" min={1} value={headcount} onChange={(e) => setHeadcount(e.target.value)} className={fieldClass} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="nw-bud" className={labelClass}>Budget global envisagé (€)</label>
          <input id="nw-bud" type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} className={fieldClass} />
        </div>
      </div>
      <p className="text-[12.5px] leading-relaxed text-[#6e6e73]">Cette place décrit votre rôle dans le collectif. Elle n’attribue aucun droit d’administration et ne change pas les invitations déjà envoyées. Le compte qui crée l’espace peut le retrouver dans le cadran.</p>
      <FieldError message={error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[14px] font-medium">Annuler</button>
        <button type="submit" disabled={saving} className="apple-pill inline-flex items-center gap-2 px-6 py-2.5 text-[14px] disabled:opacity-50">
          {saving && <Loader2 size={15} className="animate-spin" />} {saving ? 'Création…' : user ? 'Créer mon espace' : 'Créer mon profil d’abord'}
        </button>
      </div>
    </form>
  );
}

export function NewWorkspaceModal() {
  const { newWorkspaceModalOpen, setNewWorkspaceModalOpen, creatorUniverse, mode: currentMode } = useWorkspace();
  const { launch } = useLaunch();
  const weddingsEnabled = launch.features.weddings;
  const initialUniverse = creatorUniverse ?? (currentMode === 'universal' ? 'entreprise' : 'mariage');

  return (
    <Modal open={newWorkspaceModalOpen} onClose={() => setNewWorkspaceModalOpen(false)} title="Créer votre espace" subtitle="L’univers est présélectionné. Le rôle choisi n’accorde aucun droit d’administration." wide>
      {!weddingsEnabled ? (
        <div className="rounded-2xl bg-[#f5f5f7] p-6 text-[14.5px] leading-relaxed text-[#424245]" data-testid="weddings-disabled-modal">
          <p className="text-[16px] font-semibold text-[#1d1d1f]">Création d’espaces actuellement indisponible.</p>
          <p className="mt-2">{launch.featureStatuses.weddings.note}</p>
          <p className="mt-2 text-[13px] text-[#6e6e73]">Ce blocage est appliqué côté serveur. La démonstration publique reste utilisable sans compte et sans toucher aux données réelles.</p>
          <button type="button" onClick={() => setNewWorkspaceModalOpen(false)} className="apple-pill mt-5 px-5 py-2.5 text-[14px]">Fermer et explorer la démonstration</button>
        </div>
      ) : newWorkspaceModalOpen ? (
        <WorkspaceDraft key={initialUniverse} initialUniverse={initialUniverse} onClose={() => setNewWorkspaceModalOpen(false)} />
      ) : null}
    </Modal>
  );
}
