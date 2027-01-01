-- Migration 003 — Appartenance et rôles par mariage (Mode 2 Espace personnel)
-- Ne s’applique PAS à l’ouverture publique tant que signups reste désactivé.
-- Non destructive pour les tables existantes.

begin;

create table if not exists public.wedding_members (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  user_id text not null,
  email text not null default '',
  role text not null default 'editor' check (role in ('owner', 'editor', 'vendor', 'viewer')),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_wedding_members_unique on public.wedding_members (workspace_slug, user_id);
create index if not exists idx_wedding_members_user on public.wedding_members (user_id);
create index if not exists idx_workspaces_profile_creator on public.workspaces ((profile->>'created_by'));

alter table public.wedding_members enable row level security;

revoke all on public.wedding_members from anon;
revoke all on public.wedding_members from authenticated;
grant select on public.wedding_members to authenticated;
grant all on public.wedding_members to service_role;
grant usage, select on sequence public.wedding_members_id_seq to service_role;

-- Un utilisateur authentifié ne lit directement via PostgREST que ses propres lignes d’appartenance.
-- Aucune écriture directe : l’ajout de membres est réservé au serveur (service_role après contrôle du rôle owner).
drop policy if exists wedding_members_own_select_only on public.wedding_members;
create policy wedding_members_own_select_only on public.wedding_members
  for select to authenticated using (user_id = auth.uid()::text);

drop policy if exists wedding_members_no_direct_write on public.wedding_members;
create policy wedding_members_no_direct_write on public.wedding_members
  for all to anon, authenticated using (false) with check (false);

commit;

-- Rôles contrôlés par le serveur dans api/_launchServer.js :
--   owner / editor : lecture et écriture sur les modules de leur mariage
--   vendor         : lecture générale, écriture limitée à tasks et vendors
--   viewer         : lecture seule
--   non membre     : refus 403 (aucun accès à un autre mariage)
