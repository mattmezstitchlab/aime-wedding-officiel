-- Retour arrière NON DESTRUCTIF du lancement public (priorité données).
-- Ferme immédiatement les fonctions sensibles et repasse en phase automatique,
-- SANS supprimer les contributions, les comptes ni les tables.

begin;

update public.launch_settings
set features = jsonb_build_object(
  'demo', coalesce((features->>'demo')::boolean, true),
  'signups', false,
  'weddings', false,
  'invitations', false,
  'contributions', false,
  'releases', coalesce((features->>'releases')::boolean, true)
),
    phase_override = 'auto',
    updated_by = 'rollback-non-destructif',
    updated_at = now()
where key = 'public';

commit;

-- Pour revenir au code précédent : promouvoir le déploiement précédent (Vercel / Cloudflare Pages)
-- ou `git revert <commit>` suivi d’un rebuild. Aucune table n’est supprimée par cette procédure.
