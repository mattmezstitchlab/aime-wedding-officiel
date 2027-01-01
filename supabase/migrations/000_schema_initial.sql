-- Migration 000 — Schéma initial complet AIME® (reconstruction sur un NOUVEAU projet Supabase vierge)
-- À exécuter en premier (avant 001_launch_public.sql, 002 et 003).
-- Idempotente : CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS. Aucune suppression de données.

begin;

create table if not exists public.workspaces (
  slug text primary key,
  mode text not null default 'wedding' check (mode in ('wedding', 'universal')),
  name text not null,
  subtitle text not null default '',
  event_date text not null default '',
  location text not null default '',
  headcount integer not null default 80,
  budget_total numeric not null default 0,
  owner_name text not null default '',
  currency text not null default 'EUR',
  profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.budget_items (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  category text not null default '',
  label text not null,
  planned numeric not null default 0,
  committed numeric not null default 0,
  paid numeric not null default 0,
  quantity numeric not null default 1,
  unit_cost numeric not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  name text not null,
  role text not null default 'Invité',
  group_name text not null default '',
  email text not null default '',
  phone text not null default '',
  attendance text not null default 'pending' check (attendance in ('confirmed', 'pending', 'declined')),
  dietary text not null default '',
  accessibility_needs text not null default '',
  plus_one boolean not null default false,
  table_number integer not null default 1,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  title text not null,
  due_date text not null default '',
  category text not null default 'Organisation',
  owner text not null default '',
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  linked_app text,
  created_at timestamptz not null default now()
);

create table if not exists public.vendors (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  name text not null,
  category text not null default '',
  budget_category text,
  contact_name text not null default '',
  email text not null default '',
  phone text not null default '',
  quoted_amount numeric not null default 0,
  status text not null default 'shortlist' check (status in ('shortlist', 'contacted', 'booked')),
  notes text not null default '',
  next_action text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.loan_scenarios (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  name text not null default '',
  principal numeric not null default 0,
  down_payment numeric not null default 0,
  annual_rate numeric not null default 0,
  duration_months integer not null default 24,
  deferral_months integer not null default 0,
  monthly_income numeric not null default 0,
  insurance_monthly numeric not null default 0,
  monthly_payment numeric not null default 0,
  total_interest numeric not null default 0,
  total_cost numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.propagation_events (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  source_app text not null default 'Bureau',
  field_key text,
  field_label text,
  old_value text,
  new_value text,
  affected_apps jsonb not null default '[]'::jsonb,
  summary text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.aime_messages (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  role text not null check (role in ('user', 'aime')),
  content text not null,
  context_label text not null default '',
  actions jsonb not null default '[]'::jsonb,
  meta jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.media (
  id serial primary key,
  workspace_slug text not null references public.workspaces(slug) on delete cascade,
  url text not null,
  caption text not null default '',
  uploader_name text not null default '',
  created_at timestamptz not null default now()
);

-- Index de recherche par espace (toutes les requêtes serveur filtrent par workspace_slug)
create index if not exists idx_budget_items_ws on public.budget_items (workspace_slug);
create index if not exists idx_contacts_ws on public.contacts (workspace_slug);
create index if not exists idx_tasks_ws on public.tasks (workspace_slug, due_date);
create index if not exists idx_vendors_ws on public.vendors (workspace_slug);
create index if not exists idx_loan_scenarios_ws on public.loan_scenarios (workspace_slug, created_at desc);
create index if not exists idx_propagation_events_ws on public.propagation_events (workspace_slug, created_at desc);
create index if not exists idx_aime_messages_ws on public.aime_messages (workspace_slug, created_at desc);
create index if not exists idx_media_ws on public.media (workspace_slug, created_at desc);

-- Sécurité par défaut : RLS activée, aucune lecture/écriture directe par clé publique anon.
-- Tous les accès passent par api/*.js (clé service role côté serveur + contrôle d’appartenance et de rôle).
alter table public.workspaces enable row level security;
alter table public.budget_items enable row level security;
alter table public.contacts enable row level security;
alter table public.tasks enable row level security;
alter table public.vendors enable row level security;
alter table public.loan_scenarios enable row level security;
alter table public.propagation_events enable row level security;
alter table public.aime_messages enable row level security;
alter table public.media enable row level security;

revoke all on public.workspaces from anon, authenticated;
revoke all on public.budget_items from anon, authenticated;
revoke all on public.contacts from anon, authenticated;
revoke all on public.tasks from anon, authenticated;
revoke all on public.vendors from anon, authenticated;
revoke all on public.loan_scenarios from anon, authenticated;
revoke all on public.propagation_events from anon, authenticated;
revoke all on public.aime_messages from anon, authenticated;
revoke all on public.media from anon, authenticated;

grant all on public.workspaces to service_role;
grant all on public.budget_items to service_role;
grant all on public.contacts to service_role;
grant all on public.tasks to service_role;
grant all on public.vendors to service_role;
grant all on public.loan_scenarios to service_role;
grant all on public.propagation_events to service_role;
grant all on public.aime_messages to service_role;
grant all on public.media to service_role;

grant usage, select on all sequences in schema public to service_role;

commit;
