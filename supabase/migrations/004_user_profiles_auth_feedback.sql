-- Migration 004 — Profils utilisateurs, historique perso, limitation OTP et demandes de suppression
-- Idempotente. À exécuter après 000, 001, 002, 003.
-- Active explicitement RLS et révoque l’accès direct anon sur les tables internes.

begin;

create table if not exists public.user_profiles (
  user_id text primary key,
  email text not null,
  display_name text default '',
  preferences jsonb default '{}'::jsonb,
  folders_state jsonb default '{}'::jsonb,
  personal_slug text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.user_activity_events (
  id serial primary key,
  user_id text not null,
  workspace_slug text,
  kind text default 'action',
  context_label text default '',
  detail text default '',
  created_at timestamptz default now()
);
create index if not exists idx_user_activity_user_created on public.user_activity_events (user_id, created_at desc);

create table if not exists public.auth_otp_attempts (
  id serial primary key,
  email_hash text,
  ip_hash text,
  created_at timestamptz default now()
);
create index if not exists idx_auth_otp_email_created on public.auth_otp_attempts (email_hash, created_at desc);
create index if not exists idx_auth_otp_ip_created on public.auth_otp_attempts (ip_hash, created_at desc);

create table if not exists public.account_deletion_requests (
  id serial primary key,
  email text not null,
  user_id text,
  reason text default '',
  status text default 'pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_deletion_requests_status on public.account_deletion_requests (status, created_at desc);

alter table public.user_profiles enable row level security;
alter table public.user_activity_events enable row level security;
alter table public.auth_otp_attempts enable row level security;
alter table public.account_deletion_requests enable row level security;

drop policy if exists user_profiles_own_select on public.user_profiles;
create policy user_profiles_own_select on public.user_profiles for select using (auth.uid()::text = user_id);
drop policy if exists user_profiles_own_insert on public.user_profiles;
create policy user_profiles_own_insert on public.user_profiles for insert with check (auth.uid()::text = user_id);
drop policy if exists user_profiles_own_update on public.user_profiles;
create policy user_profiles_own_update on public.user_profiles for update using (auth.uid()::text = user_id) with check (auth.uid()::text = user_id);
drop policy if exists user_profiles_own_delete on public.user_profiles;
create policy user_profiles_own_delete on public.user_profiles for delete using (auth.uid()::text = user_id);

drop policy if exists user_activity_own_select on public.user_activity_events;
create policy user_activity_own_select on public.user_activity_events for select using (auth.uid()::text = user_id);
drop policy if exists user_activity_own_insert on public.user_activity_events;
create policy user_activity_own_insert on public.user_activity_events for insert with check (auth.uid()::text = user_id);

drop policy if exists auth_otp_attempts_no_client_read on public.auth_otp_attempts;
create policy auth_otp_attempts_no_client_read on public.auth_otp_attempts for select using (false);

drop policy if exists deletion_requests_own_select on public.account_deletion_requests;
create policy deletion_requests_own_select on public.account_deletion_requests for select using (user_id is not null and auth.uid()::text = user_id);

-- RLS activée également sur wedding_members et launch_contributions (politiques existantes préservées)
alter table public.wedding_members enable row level security;
alter table public.launch_contributions enable row level security;

revoke all on public.user_profiles from anon;
revoke all on public.user_activity_events from anon;
revoke all on public.auth_otp_attempts from anon, authenticated;
revoke all on public.account_deletion_requests from anon;

grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert on public.user_activity_events to authenticated;
grant select on public.account_deletion_requests to authenticated;

grant all on public.user_profiles to service_role;
grant all on public.user_activity_events to service_role;
grant all on public.auth_otp_attempts to service_role;
grant all on public.account_deletion_requests to service_role;
grant usage, select on all sequences in schema public to service_role;

commit;
