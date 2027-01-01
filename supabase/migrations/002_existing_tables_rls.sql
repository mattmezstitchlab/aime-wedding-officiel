-- Migration 002 — Verrouillage RLS des tables applicatives existantes
-- PRÉREQUIS OBLIGATOIRE : toutes les routes serveur passent déjà par SUPABASE_SERVICE_ROLE_KEY
-- (api/db-client.js), qui contourne la RLS. Le navigateur ne fait aucune requête directe aux tables.
-- Faire une sauvegarde Supabase avant application. Ne supprime aucune donnée.

begin;

alter table if exists public.workspaces enable row level security;
alter table if exists public.budget_items enable row level security;
alter table if exists public.contacts enable row level security;
alter table if exists public.tasks enable row level security;
alter table if exists public.vendors enable row level security;
alter table if exists public.loan_scenarios enable row level security;
alter table if exists public.propagation_events enable row level security;
alter table if exists public.aime_messages enable row level security;
alter table if exists public.media enable row level security;

revoke all on public.workspaces from anon, authenticated;
revoke all on public.budget_items from anon, authenticated;
revoke all on public.contacts from anon, authenticated;
revoke all on public.tasks from anon, authenticated;
revoke all on public.vendors from anon, authenticated;
revoke all on public.loan_scenarios from anon, authenticated;
revoke all on public.propagation_events from anon, authenticated;
revoke all on public.aime_messages from anon, authenticated;
revoke all on public.media from anon, authenticated;

-- Aucune politique permissive anon/authenticated : tout accès lecture/écriture passe par api/*.js
-- qui vérifie les drapeaux de lancement, la session utilisateur ou l’autorisation administrateur côté serveur.
-- Supabase Auth (GoTrue) fonctionne normalement : les tables auth.* ne sont pas touchées.

commit;
