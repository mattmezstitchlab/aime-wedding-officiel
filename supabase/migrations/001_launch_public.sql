-- Migration 001 — Lancement public AIME® (tables, index, RLS, droits, amorçage non destructif)
-- Idempotente : ne supprime ni ne modifie les tables existantes (workspaces, contacts, etc.).
-- Appliquer avec Supabase CLI (`supabase db push`) ou dans l’éditeur SQL du tableau de bord Supabase.

begin;

create table if not exists public.launch_settings (
  key text primary key,
  features jsonb not null default '{}'::jsonb,
  dates jsonb not null default '{}'::jsonb,
  signups_verified boolean not null default false,
  signups_note text not null default '',
  phase_override text not null default 'auto',
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.launch_contributions (
  id serial primary key,
  kind text not null check (kind in ('contribution', 'suggestion', 'signalement')),
  category text not null default 'autre',
  title text not null,
  message text not null,
  author_label text not null default '',
  contact_email text not null default '',
  consent_public boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'approved', 'published', 'rejected', 'archived')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  admin_note text not null default '',
  is_public boolean not null default false,
  public_summary text not null default '',
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by text not null default ''
);

create table if not exists public.launch_releases (
  id serial primary key,
  version text not null default '',
  title text not null,
  summary text not null default '',
  kind text not null default 'journal' check (kind in ('feature', 'improvement', 'in-development', 'journal')),
  status text not null default 'available' check (status in ('available', 'in-development', 'shipped')),
  published boolean not null default false,
  sort_order integer not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.launch_admin_users (
  user_id text primary key,
  email text,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

create index if not exists idx_launch_contributions_status on public.launch_contributions (status, is_public, consent_public);
create index if not exists idx_launch_contributions_created on public.launch_contributions (created_at desc);
create index if not exists idx_launch_releases_public on public.launch_releases (published, sort_order);

-- RLS activée explicitement
alter table public.launch_settings enable row level security;
alter table public.launch_contributions enable row level security;
alter table public.launch_releases enable row level security;
alter table public.launch_admin_users enable row level security;

-- Principe : aucun accès direct par clé publique aux retours (message/e-mail privés), ni à la configuration.
-- Tout passe par les routes serveur qui utilisent la clé de service côté serveur et filtrent les colonnes publiques.
revoke all on public.launch_settings from anon, authenticated;
revoke all on public.launch_contributions from anon, authenticated;
revoke all on public.launch_admin_users from anon, authenticated;
revoke all on public.launch_releases from anon, authenticated;

grant select on public.launch_releases to anon, authenticated;
grant all on public.launch_settings to service_role;
grant all on public.launch_contributions to service_role;
grant all on public.launch_releases to service_role;
grant all on public.launch_admin_users to service_role;
-- Séquences utilisées par le serveur service_role
grant usage, select on sequence public.launch_contributions_id_seq to service_role;
grant usage, select on sequence public.launch_releases_id_seq to service_role;

drop policy if exists launch_releases_public_published_only on public.launch_releases;
create policy launch_releases_public_published_only on public.launch_releases
  for select using (published = true);

-- Nettoyage idempotent des politiques créées par les outils d’amorçage, puis politique publique unique et sûre.
drop policy if exists launch_settings_no_direct_public_read on public.launch_settings;
drop policy if exists launch_settings_no_direct_public_write on public.launch_settings;
drop policy if exists launch_contributions_deny_direct_select on public.launch_contributions;
drop policy if exists launch_contributions_deny_direct_all on public.launch_contributions;
drop policy if exists launch_releases_public_published_only on public.launch_releases;
drop policy if exists launch_releases_no_direct_write on public.launch_releases;
drop policy if exists launch_admin_users_no_direct_access on public.launch_admin_users;
drop policy if exists launch_admin_users_no_direct_select on public.launch_admin_users;

create policy launch_releases_public_published_only on public.launch_releases
  for select to anon, authenticated using (published = true);

-- Amorçage idempotent : n’écrase jamais une configuration déjà modifiée par l’administrateur.
insert into public.launch_settings (key, features, dates, signups_verified, signups_note, phase_override, updated_by)
values (
  'public',
  jsonb_build_object(
    'demo', true,
    'signups', false,
    'weddings', false,
    'invitations', false,
    'contributions', true,
    'releases', true
  ),
  jsonb_build_object(
    'openLocal', '2027-01-01T00:00',
    'phase2EndLocal', '2027-01-17T23:59',
    'chapterLocal', '2027-01-18T13:13',
    'timezone', 'Europe/Paris'
  ),
  false,
  'Inscription et connexion non activées : leur fonctionnement réel en production n’a pas encore été vérifié.',
  'auto',
  'migration-001'
)
on conflict (key) do nothing;

-- Aucune contribution de démonstration n’est insérée : le compteur public démarre à 0 réel.
insert into public.launch_releases (version, title, summary, kind, status, published, sort_order, published_at)
select * from (values
  ('0.1.0', 'Bureau interactif, rosace et causalité intelligente',
   'Le bureau par rôles (Mariés, Prestataires, Invités, ou mode Universel), le dock corrigé, la propagation d’une information saisie une seule fois et la rosace des douze instruments sont réunis dans l’espace de démonstration.',
   'journal', 'available', true, 1, '2026-12-30T18:30:00+00'::timestamptz),
  ('0.2.0', 'Fiabilité de connexion et gestion des erreurs',
   'Reprise sur réponses serveur invalides sans erreur de lecture nulle, nouvelle tentative contrôlée sur les réveils de base et conservation des données existantes.',
   'improvement', 'shipped', true, 2, '2026-12-31T08:00:00+00'::timestamptz),
  ('0.3.0-dev', 'Espaces personnels et comptes sécurisés',
   'En cours de préparation : l’inscription et la création d’espaces personnels restent fermées tant que leur fonctionnement réel n’a pas été vérifié en production. Non disponible pour le public à ce stade.',
   'in-development', 'in-development', true, 3, '2026-12-31T08:05:00+00'::timestamptz)
) as seed
where not exists (select 1 from public.launch_releases);

commit;
