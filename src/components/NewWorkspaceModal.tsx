import React, { useState } from 'react';
import { Building2, Heart, Loader2 } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { useLaunch } from '../contexts/LaunchContext';
import { Modal, FieldError, fieldClass, labelClass } from './ui/Modal';
import type { WorkspaceMode } from '../types';

export function NewWorkspaceModal() {
  const { newWorkspaceModalOpen, setNewWorkspaceModalOpen, createWorkspace, mode: currentMode } = useWorkspace();
  const { launch } = useLaunch();
  const weddingsEnabled = launch.features.weddings;
  const [name, setName] = useState('');
  const [mode, setMode] = useState<WorkspaceMode>(currentMode);
  const [eventDate, setEventDate] = useState(new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10));
  const [location, setLocation] = useState('');
  const [headcount, setHeadcount] = useState('100');
  const [budget, setBudget] = useState('25000');
  const [owner, setOwner] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError('Donnez un nom à votre espace (ex. Mariage d’Alice & Sami, Lancement Orion…).');
    if (!location.trim()) return setError('Indiquez une ville ou un lieu.');
    if (!eventDate) return setError('Choisissez une date.');
    if (Number(headcount) < 1) return setError('Le nombre de participants doit être d’au moins 1.');
    if (Number(budget) < 0) return setError('Le budget ne peut pas être négatif.');
    setSaving(true);
    try {
      await createWorkspace({
        name: name.trim(),
        mode,
        event_date: eventDate,
        location: location.trim(),
        headcount: Number(headcount),
        budget_total: Number(budget),
        owner_name: owner.trim() || name.trim(),
      });
      setNewWorkspaceModalOpen(false);
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={newWorkspaceModalOpen} onClose={() => setNewWorkspaceModalOpen(false)} title="Créer votre propre bureau" subtitle="Un espace persistant, relié à la base de données, prêt à être partagé." wide>
      {!weddingsEnabled ? (
        <div className="rounded-2xl bg-[#f5f5f7] p-6 text-[14.5px] leading-relaxed text-[#424245]" data-testid="weddings-disabled-modal">
          <p className="text-[16px] font-semibold text-[#1d1d1f]">Création d’espaces actuellement indisponible.</p>
          <p className="mt-2">{launch.featureStatuses.weddings.note}</p>
          <p className="mt-2 text-[13px] text-[#6e6e73]">Ce blocage est appliqué côté serveur. L’espace de démonstration préchargé reste utilisable sans compte et sans toucher aux données réelles.</p>
          <button type="button" onClick={() => setNewWorkspaceModalOpen(false)} className="apple-pill mt-5 px-5 py-2.5 text-[14px]">Fermer et explorer la démonstration</button>
        </div>
      ) : (
      <form onSubmit={submit} className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => { setMode('wedding'); if (!budget || budget === '40000') setBudget('25000'); }}
            className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${mode === 'wedding' ? 'border-[#ff5a5f] bg-rose-50/60' : 'border-black/10 bg-white'}`}
          >
            <Heart className={mode === 'wedding' ? 'text-[#ff5a5f]' : 'text-[#6e6e73]'} size={24} />
            <div>
              <p className="text-[14px] font-semibold text-[#1d1d1f]">Mode Mariage</p>
              <p className="text-[11.5px] text-[#6e6e73]">Mariés · Prestataires · Invités</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => { setMode('universal'); if (!budget || budget === '25000') setBudget('40000'); }}
            className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${mode === 'universal' ? 'border-[#0071e3] bg-blue-50/60' : 'border-black/10 bg-white'}`}
          >
            <Building2 className={mode === 'universal' ? 'text-[#0071e3]' : 'text-[#6e6e73]'} size={24} />
            <div>
              <p className="text-[14px] font-semibold text-[#1d1d1f]">Mode Universel</p>
              <p className="text-[11.5px] text-[#6e6e73]">Équipe · Partenaires · Communauté</p>
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="nw-name" className={labelClass}>{mode === 'wedding' ? 'Noms des mariés *' : 'Nom du projet / de l’événement *'}</label>
            <input id="nw-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={mode === 'wedding' ? 'Alice & Sami' : 'Lancement Orion'} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="nw-owner" className={labelClass}>Responsable principal</label>
            <input id="nw-owner" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Prénom ou équipe référente" className={fieldClass} />
          </div>
          <div>
            <label htmlFor="nw-date" className={labelClass}>Date clé *</label>
            <input id="nw-date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="nw-loc" className={labelClass}>Lieu *</label>
            <input id="nw-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ville ou domaine" className={fieldClass} />
          </div>
          <div>
            <label htmlFor="nw-hc" className={labelClass}>Nombre de participants</label>
            <input id="nw-hc" type="number" min={1} value={headcount} onChange={(e) => setHeadcount(e.target.value)} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="nw-bud" className={labelClass}>Budget global envisagé (€)</label>
            <input id="nw-bud" type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} className={fieldClass} />
          </div>
        </div>

        <FieldError message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setNewWorkspaceModalOpen(false)} className="rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[14px] font-medium">Annuler</button>
          <button type="submit" disabled={saving} className="apple-pill inline-flex items-center gap-2 px-6 py-2.5 text-[14px] disabled:opacity-50">
            {saving && <Loader2 size={15} className="animate-spin" />} {saving ? 'Création…' : 'Créer mon espace'}
          </button>
        </div>
      </form>
      )}
    </Modal>
  );
}
