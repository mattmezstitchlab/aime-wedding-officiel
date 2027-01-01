import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Images, Link2, Loader2, Trash2, UploadCloud, X } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { PanelDetails, usePanelSurface } from '../ui/PanelSurface';
import { FieldError, fieldClass, labelClass } from '../ui/Modal';

export function AlbumApp({ focusId }: { focusId?: number } = {}) {
  const { media, uploadPhoto, addMedia, deleteMedia, workspace, notify } = useWorkspace();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState('');
  const [uploader, setUploader] = useState('');
  const [urlMode, setUrlMode] = useState(false);
  const [externalUrl, setExternalUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(() => { const i = media.findIndex(m => m.id === focusId); return i >= 0 ? i : null; });
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const panel = usePanelSurface();
  useEffect(() => {
    if (lightbox === null || panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') setLightbox((i) => (i !== null && media.length ? (i + 1) % media.length : i));
      if (e.key === 'ArrowLeft') setLightbox((i) => (i !== null && media.length ? (i - 1 + media.length) % media.length : i));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, media.length, panel]);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Veuillez choisir un fichier image (JPG, PNG, WebP…).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('Cette image dépasse 20 Mo. Choisissez une version plus légère.');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadPhoto(file);
      await addMedia({ url, caption: caption.trim() || file.name.replace(/\.[^.]+$/, ''), uploader_name: uploader.trim() || 'Un invité' });
      setCaption('');
      notify('Photo ajoutée à l’album partagé.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi de la photo impossible.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalUrl.trim().startsWith('http')) {
      setError('Saisissez une adresse d’image valide commençant par https://');
      return;
    }
    setUploading(true);
    try {
      await addMedia({ url: externalUrl.trim(), caption: caption.trim() || 'Souvenir partagé', uploader_name: uploader.trim() || 'Un invité' });
      setExternalUrl('');
      setCaption('');
      notify('Photo ajoutée à l’album partagé.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ajout impossible.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div data-app-context="album" className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="rounded-[24px] border-2 border-dashed border-[#0071e3]/30 bg-white p-6 text-center lg:col-span-7"
        >
          <UploadCloud size={34} className="mx-auto text-[#0071e3]" />
          <p className="mt-2 text-[16px] font-semibold text-[#1d1d1f]">Chaque invité contribue au souvenir.</p>
          {!panel && <p className="mt-1 text-[12.5px] text-[#6e6e73]">Glissez une photo ici ou sélectionnez-la depuis votre téléphone ou ordinateur. Elle est optimisée automatiquement pour tous les écrans.</p>}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Légende (ex. L’ouverture du bal)" aria-label="Légende de la photo" className={`${fieldClass} py-2 text-[13px]`} />
            <input type="text" value={uploader} onChange={(e) => setUploader(e.target.value)} placeholder="Votre prénom" aria-label="Votre prénom" className={`${fieldClass} py-2 text-[13px]`} />
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="apple-pill inline-flex items-center gap-2 px-5 py-2.5 text-[13px] disabled:opacity-50"
              data-aime-label="Importer une photo depuis mon appareil"
            >
              {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
              {uploading ? 'Téléversement…' : 'Choisir une photo'}
            </button>
            <button type="button" onClick={() => setUrlMode((v) => !v)} className="rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]">
              <Link2 size={14} className="mr-1 inline" /> Lien URL
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />

          {urlMode && (
            <form onSubmit={submitUrl} className="mt-4 space-y-2 border-t border-black/5 pt-4 text-left">
              <label htmlFor="album-url" className={labelClass}>URL publique de l’image</label>
              <div className="flex gap-2">
                <input id="album-url" value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://…" className={fieldClass} />
                <button type="submit" disabled={uploading} className="apple-pill shrink-0 px-4 text-[13px]">Ajouter</button>
              </div>
            </form>
          )}
          <FieldError message={error} />
        </div>

        <PanelDetails title={`Contributions (${media.length} photos)`}>
        <div className="flex flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#fdf2f8] to-[#eff6ff] p-6 lg:col-span-5">
          <div>
            <Images size={28} className="text-pink-500" />
            <h4 className="sf-title mt-3 text-[22px] text-[#1d1d1f]">L’album qui appartient à tous.</h4>
            <p className="mt-2 text-[13px] leading-relaxed text-[#424245]">Pas besoin d’application à télécharger ni de compte. Les proches partagent leurs photos, tout se retrouve au même endroit.</p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl bg-white/80 p-3">
              <p className="text-[26px] font-bold text-pink-500">{media.length}</p>
              <p className="text-[11px] text-[#6e6e73]">souvenirs partagés</p>
            </div>
            <div className="rounded-2xl bg-white/80 p-3">
              <p className="text-[26px] font-bold text-[#0071e3]">{new Set(media.map((m) => m.uploader_name)).size}</p>
              <p className="text-[11px] text-[#6e6e73]">contributeurs</p>
            </div>
          </div>
        </div>
        </PanelDetails>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {media.map((m, idx) => (
          <div key={m.id} className="group relative overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/[0.06]">
            <button type="button" onClick={() => setLightbox(idx)} className="block w-full overflow-hidden" data-aime-label={`Photo : ${m.caption}`}>
              <img src={m.url} alt={m.caption} className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />
            </button>
            <div className="p-3">
              <p className="truncate text-[12.5px] font-semibold text-[#1d1d1f]">{m.caption}</p>
              <p className="text-[11px] text-[#6e6e73]">par {m.uploader_name}</p>
            </div>
            {confirmDelete === m.id ? (
              <button type="button" onClick={() => deleteMedia(m.id).catch(() => undefined).finally(() => setConfirmDelete(null))} className="absolute top-2 right-2 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                Supprimer ?
              </button>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(m.id)} className="icon-only absolute top-2 right-2 rounded-full bg-white/90 p-1.5 text-[#1d1d1f] opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100" aria-label={`Supprimer la photo ${m.caption}`}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
        {media.length === 0 && (
          <div className="col-span-full rounded-2xl bg-white py-10 text-center text-[13px] text-[#6e6e73]">
            Aucune photo pour l’instant. Soyez la première personne à partager un souvenir !
          </div>
        )}
      </div>

      {lightbox !== null && media[lightbox] && (
        <div className={panel ? "ud-inline-photo flex flex-col" : "fixed inset-0 z-[110] flex flex-col bg-black/90 p-4 backdrop-blur-sm"} data-panel-form={panel ? true : undefined} data-aime-ignore onClick={() => { if (!panel) setLightbox(null); }} onKeyDown={e => { if (panel && e.key === 'Escape') { e.stopPropagation(); setLightbox(null); } }}>
          <div className="flex justify-end">
            <button type="button" onClick={() => setLightbox(null)} className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25" aria-label="Fermer la photo">
              <X size={22} />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center gap-4" onClick={(e) => e.stopPropagation()}>
            <img src={media[lightbox].url} alt={media[lightbox].caption} className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl" />
          </div>
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <div>
              <p className="text-[15px] font-semibold">{media[lightbox].caption}</p>
              <p className="text-[12px] text-white/70">Partagé par {media[lightbox].uploader_name} · {lightbox + 1}/{media.length}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setLightbox((lightbox - 1 + media.length) % media.length)} className="rounded-full bg-white/15 px-4 py-2 text-[12px] hover:bg-white/25">Précédente</button>
              <button type="button" onClick={() => setLightbox((lightbox + 1) % media.length)} className="rounded-full bg-white/15 px-4 py-2 text-[12px] hover:bg-white/25">Suivante</button>
            </div>
          </div>
          <p className="text-center text-[11px] text-white/50">{workspace?.name}</p>
        </div>
      )}
    </div>
  );
}
