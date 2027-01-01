-- Migration 005 — CORRECTIF CRITIQUE SÉCURITÉ LIVE : activer effectivement RLS et verrouiller l’accès REST direct.
-- Appliquer en préproduction après examen de la base cible et des applications qui la partagent.
-- À exécuter une fois dans Supabase Dashboard → SQL Editor (ou via supabase db push). Idempotent, non destructif.

begin;

-- 1) Activer explicitement ROW LEVEL SECURITY sur les 18 tables publiques de l’application.
alter table if exists public.workspaces enable row level security;
alter table if exists public.budget_items enable row level security;
alter table if exists public.contacts enable row level security;
alter table if exists public.tasks enable row level security;
alter table if exists public.vendors enable row level security;
alter table if exists public.loan_scenarios enable row level security;
alter table if exists public.propagation_events enable row level security;
alter table if exists public.media enable row level security;
alter table if exists public.aime_messages enable row level security;
alter table if exists public.wedding_members enable row level security;
alter table if exists public.launch_settings enable row level security;
alter table if exists public.launch_contributions enable row level security;
alter table if exists public.launch_releases enable row level security;
alter table if exists public.launch_admin_users enable row level security;
alter table if exists public.user_profiles enable row level security;
alter table if exists public.user_activity_events enable row level security;
alter table if exists public.auth_otp_attempts enable row level security;
alter table if exists public.account_deletion_requests enable row level security;

-- 2) Le navigateur de l’application ne fait AUCUN appel PostgREST direct : toutes les données passent par api/*.js
--    authentifiées par Bearer et contrôlées côté serveur (service_role conserve tous ses droits).
--    On révoque donc tout privilège direct pour anon sur toutes les tables, et on limite authenticated aux seules
--    lignes propres garanties ensuite par RLS (défense en profondeur).
revoke all on table public.workspaces from anon, authenticated;
revoke all on table public.budget_items from anon, authenticated;
revoke all on table public.contacts from anon, authenticated;
revoke all on table public.tasks from anon, authenticated;
revoke all on table public.vendors from anon, authenticated;
revoke all on table public.loan_scenarios from anon, authenticated;
revoke all on table public.propagation_events from anon, authenticated;
revoke all on table public.media from anon, authenticated;
revoke all on table public.aime_messages from anon, authenticated;
revoke all on table public.wedding_members from anon, authenticated;
revoke all on table public.launch_settings from anon, authenticated;
revoke all on table public.launch_contributions from anon, authenticated;
revoke all on table public.launch_releases from anon, authenticated;
revoke all on table public.launch_admin_users from anon, authenticated;
revoke all on table public.user_profiles from anon, authenticated;
revoke all on table public.user_activity_events from anon, authenticated;
revoke all on table public.auth_otp_attempts from anon, authenticated;
revoke all on table public.account_deletion_requests from anon, authenticated;

-- Limiter les opérations sur les séquences aux tables de ce projet, sans modifier les autres applications.
do $$
declare seq_name text; t text;
begin
  foreach t in array array['budget_items','contacts','tasks','vendors','loan_scenarios','propagation_events','media','aime_messages','launch_contributions','launch_releases','wedding_members','user_activity_events','auth_otp_attempts','account_deletion_requests']
  loop
    seq_name := pg_get_serial_sequence('public.' || t, 'id');
    if seq_name is not null then
      execute format('revoke all on sequence %s from anon, authenticated', seq_name);
      execute format('grant usage, select on sequence %s to service_role', seq_name);
    end if;
  end loop;
end $$;

-- Lecture directe autorisée uniquement pour l’utilisateur authentifié sur son propre profil (si RLS active)
-- Profil créé et modifié uniquement par les API serveur pour respecter le verrou d’inscription.
-- Historique écrit exclusivement par le serveur.
-- Les appartenances sont contrôlées par les API serveur.

-- Politiques propres garanties (idempotentes)
alter table if exists public.user_profiles enable row level security;
drop policy if exists user_profiles_own_select on public.user_profiles;
create policy user_profiles_own_select on public.user_profiles for select using (auth.uid()::text = user_id);
drop policy if exists user_profiles_own_insert on public.user_profiles;
create policy user_profiles_own_insert on public.user_profiles for insert with check (auth.uid()::text = user_id);
drop policy if exists user_profiles_own_update on public.user_profiles;
create policy user_profiles_own_update on public.user_profiles for update using (auth.uid()::text = user_id) with check (auth.uid()::text = user_id);
drop policy if exists user_profiles_own_delete on public.user_profiles;
create policy user_profiles_own_delete on public.user_profiles for delete using (auth.uid()::text = user_id);

alter table if exists public.user_activity_events enable row level security;
drop policy if exists user_activity_own_select on public.user_activity_events;
create policy user_activity_own_select on public.user_activity_events for select using (auth.uid()::text = user_id);
drop policy if exists user_activity_own_insert on public.user_activity_events;
create policy user_activity_own_insert on public.user_activity_events for insert with check (auth.uid()::text = user_id);

-- service_role conserve l’intégralité des privilèges pour les routes API serveur
grant all on table public.workspaces, public.budget_items, public.contacts, public.tasks,
  public.vendors, public.loan_scenarios, public.propagation_events, public.media,
  public.aime_messages, public.wedding_members, public.launch_settings,
  public.launch_contributions, public.launch_releases, public.launch_admin_users,
  public.user_profiles, public.user_activity_events, public.auth_otp_attempts,
  public.account_deletion_requests to service_role;

commit;
