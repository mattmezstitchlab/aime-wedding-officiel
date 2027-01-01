# Schéma initial Supabase & reconstruction sur un nouveau projet

Le fichier **`supabase/migrations/000_schema_initial.sql`** permet de reconstruire intégralement le schéma applicatif sur un **nouveau projet Supabase vierge** (auparavant les migrations 001–003 ne créaient pas `workspaces`, ce qui empêchait une reconstruction de zéro).

## Ordre d’exécution (idempotent)

1. `supabase/migrations/000_schema_initial.sql` — crée `workspaces` (clé primaire `slug`), `budget_items`, `contacts`, `tasks`, `vendors`, `loan_scenarios`, `propagation_events`, `aime_messages`, `media` avec clés étrangères vers `workspaces(slug)` (`ON DELETE CASCADE`), index sur `workspace_slug`, colonnes JSONB (`profile`, `affected_apps`, `actions`, `meta`), contraintes `CHECK` sur les énumérations (`mode`, `attendance`, `status`, `priority`, `role`), valeurs par défaut (`created_at`, `updated_at`) et privilèges de sécurité (`ENABLE ROW LEVEL SECURITY`, `REVOKE` pour `anon`/`authenticated`, `GRANT ALL` au seul `service_role` côté serveur).
2. `supabase/migrations/001_launch_public.sql` — tables de lancement (`launch_settings`, `launch_contributions`, `launch_releases`, `launch_admin_users`), RLS, amorçage idempotent des paramètres sûrs (`signups: false`, `signups_verified: false`) sans contributions fictives.
3. `supabase/migrations/002_existing_tables_rls.sql` — durcissement RLS / `REVOKE` sur les tables existantes (idempotent ; sans effet de blocage car toutes les routes serveur utilisent `SUPABASE_SERVICE_ROLE_KEY`).
4. `supabase/migrations/003_wedding_members_and_auth.sql` — table `wedding_members` (`workspace_slug` FK vers `workspaces(slug)`, `user_id`, `role` dans `owner`/`editor`/`vendor`/`viewer`, unicité `(workspace_slug, user_id)`), index, RLS et politique limitant la lecture directe à ses propres lignes.

Via CLI Supabase (`npx supabase link --project-ref <ref>` puis `npx supabase db push`), ou en copiant chaque script dans l’ordre dans le **SQL Editor** du tableau de bord Supabase. Le fichier `000_seed_optionnel_dev.sql.txt` est un modèle **manuel et commenté** réservé au développement local (non exécuté automatiquement).

## Pourquoi la démonstration n’a pas besoin de ces tables

La démonstration publique (mariage fictif Camille & Gabriel) s’exécute en mémoire locale dans le navigateur (`src/lib/localDemoStore.ts`). Même sur un projet Supabase vierge sans aucune ligne, la démonstration et ses simulations fonctionnent à 100 % sans serveur et sans écrire aucune donnée.
