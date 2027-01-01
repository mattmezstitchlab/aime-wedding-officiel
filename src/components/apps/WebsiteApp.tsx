import { useLaunch } from '../../contexts/LaunchContext';
import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Globe2, Save } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { frDate } from '../../lib/format';
import { PanelDetails, usePanelInvite, usePanelSurface } from '../ui/PanelSurface';
import { FieldError, fieldClass, labelClass } from '../ui/Modal';

export function WebsiteApp() {
  const { workspace, tasks, openPublicInvite, updateWorkspace, notify, reportContext } = useWorkspace();
  const { cockpit } = useLaunch();
  const panel = usePanelSurface();
  const panelInvite = usePanelInvite();
  const [profile, setProfile] = useState({
    welcome_message: '', story: '', dress_code: '', program_note: '', access_notes: '', hashtag: '', contact_email: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace) return;
    setProfile({
      welcome_message: workspace.profile?.welcome_message || '',
      story: workspace.profile?.story || '',
      dress_code: workspace.profile?.dress_code || '',
      program_note: workspace.profile?.program_note || '',
      access_notes: workspace.profile?.access_notes || '',
      hashtag: workspace.profile?.hashtag || '',
      contact_email: workspace.profile?.contact_email || '',
    });
  }, [workspace?.slug, workspace?.updated_at]);

  const save = async () => {
    setError(null);
    if (profile.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.contact_email)) {
      setError('L’adresse e-mail de contact n’est pas valide.');
      return;
    }
    setSaving(true);
    try {
      await updateWorkspace({ profile: { ...profile } }, 'Site public');
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publication impossible.');
    } finally {
      setSaving(false);
    }
  };

  const copyUrl = async () => {
    const url = `${window.location.origin}/?invite=${workspace?.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Lien public copié.', 'success');
    } catch {
      notify(url, 'info');
    }
  };

  const isWedding = workspace?.mode === 'wedding';
  const programTasks = tasks.slice(0, 3);

  return (
    <div data-app-context="website" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-4 rounded-[24px] bg-white p-5 ring-1 ring-black/[0.06] lg:col-span-5">
        <div>
          <h4 className="text-[15px] font-semibold text-[#1d1d1f]">Contenu du site public</h4>
          <p className="mt-0.5 text-[12px] text-[#6e6e73]">Publiez une fois. Invitations, RSVP et infos pratiques suivent.</p>
        </div>
        {panel && <div>
          <label htmlFor="web-prog" className={labelClass}>Programme résumé</label>
          <textarea id="web-prog" rows={5} value={profile.program_note} onChange={(e) => setProfile({ ...profile, program_note: e.target.value })} className={fieldClass} />
        </div>}
        <PanelDetails title="Autres informations du site">
        <div>
          <label htmlFor="web-welcome" className={labelClass}>Message d’accueil</label>
          <button type="button" className="mb-2 rounded-full bg-[#f5f5f7] px-3 py-2 text-xs font-medium text-[#0071e3]" onClick={()=>setProfile(p=>({...p,...cockpit.website}))}>Appliquer le modèle LE MONDE AIME au brouillon</button>
          <textarea id="web-welcome" rows={2} value={profile.welcome_message} onChange={(e) => setProfile({ ...profile, welcome_message: e.target.value })} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="web-story" className={labelClass}>Votre histoire / présentation</label>
          <textarea id="web-story" rows={3} value={profile.story} onChange={(e) => setProfile({ ...profile, story: e.target.value })} className={fieldClass} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="web-dress" className={labelClass}>{isWedding ? 'Dress code' : 'Code vestimentaire'}</label>
            <input id="web-dress" value={profile.dress_code} onChange={(e) => setProfile({ ...profile, dress_code: e.target.value })} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="web-tag" className={labelClass}>Hashtag</label>
            <input id="web-tag" value={profile.hashtag} onChange={(e) => setProfile({ ...profile, hashtag: e.target.value })} className={fieldClass} />
          </div>
        </div>
        {!panel && <div>
          <label htmlFor="web-prog" className={labelClass}>Programme résumé</label>
          <input id="web-prog" value={profile.program_note} onChange={(e) => setProfile({ ...profile, program_note: e.target.value })} className={fieldClass} />
        </div>}
        <div>
          <label htmlFor="web-access" className={labelClass}>Informations d’accessibilité</label>
          <textarea id="web-access" rows={2} value={profile.access_notes} onChange={(e) => setProfile({ ...profile, access_notes: e.target.value })} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="web-email" className={labelClass}>E-mail de contact</label>
          <input id="web-email" type="email" value={profile.contact_email} onChange={(e) => setProfile({ ...profile, contact_email: e.target.value })} className={fieldClass} />
        </div>
        </PanelDetails>
        <FieldError message={error} />
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={save} disabled={saving} className="apple-pill inline-flex items-center gap-2 px-4 py-2.5 text-[13px]">
            {saved ? <Check size={14} /> : <Save size={14} />} {saving ? 'Publication…' : saved ? 'Publié !' : 'Publier les modifications'}
          </button>
          <button type="button" onClick={copyUrl} className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]">
            <Copy size={13} /> Copier le lien
          </button>
        </div>
      </div>

      {/* Live preview */}
      <PanelDetails title="Aperçu de la page publique">
      <div className="lg:col-span-7">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-600"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Aperçu public en direct</span>
          <button type="button" onClick={() => panelInvite ? panelInvite() : openPublicInvite()} className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0071e3] hover:underline">
            Ouvrir la page RSVP <ExternalLink size={12} />
          </button>
        </div>
        <div className="overflow-hidden rounded-[26px] bg-white shadow-lg ring-1 ring-black/10">
          <div className="flex items-center gap-1.5 border-b border-black/5 bg-[#f5f5f7] px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            <span className="mx-auto flex items-center gap-1 rounded-md bg-white px-4 py-1 text-[10px] text-[#6e6e73]"><Globe2 size={10} /> aime./{workspace?.slug.slice(0, 22)}</span>
          </div>
          <div className="bg-white">
            <div className="h-48 w-full overflow-hidden sm:h-56">
              <img src={isWedding ? '/images/hero-wedding.webp' : '/images/universal-team.webp'} alt="Visuel de l’événement" className="block h-full w-full object-cover" />
            </div>
            <div className="px-5 pt-4 text-[#1d1d1f]">
              <p className="text-[10px] font-semibold tracking-widest text-[#6e6e73] uppercase">{frDate(workspace?.event_date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
              <h3 className="sf-headline mt-1 text-[26px] sm:text-[30px]">{workspace?.name}</h3>
            </div>
          </div>
          <div className="space-y-4 p-5">
            <p className="text-center text-[16px] font-medium text-[#1d1d1f]">{profile.welcome_message}</p>
            {profile.story && <p className="text-center text-[12.5px] leading-relaxed text-[#6e6e73]">{profile.story}</p>}
            <div className="grid grid-cols-2 gap-2.5 text-[12px]">
              <div className="rounded-xl bg-[#f5f5f7] p-3"><strong className="block text-[#1d1d1f]">Lieu</strong>{workspace?.location}</div>
              <div className="rounded-xl bg-[#f5f5f7] p-3"><strong className="block text-[#1d1d1f]">{isWedding ? 'Dress code' : 'Infos'}</strong>{profile.dress_code}</div>
            </div>
            <div className="rounded-xl bg-[#f5f5f7] p-3 text-[12px]">
              <p className="font-semibold text-[#1d1d1f]">Programme</p>
              <p className="mt-1 text-[#424245]">{profile.program_note}</p>
              <ul className="mt-2 space-y-1 text-[11px] text-[#6e6e73]">
                {programTasks.map((t) => <li key={t.id}>• {t.title}</li>)}
              </ul>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 text-[11.5px] text-emerald-900">
              <strong>Accessibilité :</strong> {profile.access_notes}
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[12px] font-semibold text-[#0071e3]">{profile.hashtag}</span>
              <button type="button" onClick={() => { reportContext('Bouton RSVP du site public', 'site-rsvp', workspace?.name, 'website'); if (panelInvite) panelInvite(); else openPublicInvite(); }} className="apple-pill px-4 py-2 text-[12px]">
                Répondre à l’invitation
              </button>
            </div>
          </div>
        </div>
      </div>
      </PanelDetails>
    </div>
  );
}
