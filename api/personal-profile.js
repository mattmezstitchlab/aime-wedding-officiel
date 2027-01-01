import supabase from './db-client.js';
import { setCors, handleOptions } from './_helpers.js';
import { getServerLaunchState } from './_launchServer.js';

const DEMO_SLUGS = new Set(['mariage-camille-leo', 'studio-lumiere']);
const CHILD_TABLES = ['budget_items', 'contacts', 'tasks', 'vendors', 'loan_scenarios', 'propagation_events', 'media', 'aime_messages'];

async function getVerifiedUser(req, res) {
  const token = String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    res.status(401).json({ error: 'Session Supabase requise (en-tête Authorization Bearer manquant).' });
    return null;
  }
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: 'Session invalide ou expirée. Reconnectez-vous par lien magique ou code.' });
    return null;
  }
  return data.user;
}

async function findOwnedPersonalSlug(user, profile) {
  if (profile?.personal_slug && !DEMO_SLUGS.has(profile.personal_slug)) {
    const { data: ws } = await supabase.from('workspaces').select('slug, profile').eq('slug', profile.personal_slug).maybeSingle();
    if (ws && (ws.profile?.created_by === user.id || ws.profile?.is_demo !== true)) {
      const { data: mem } = await supabase.from('wedding_members').select('role').eq('workspace_slug', ws.slug).eq('user_id', user.id).eq('role', 'owner').maybeSingle();
      if (mem || ws.profile?.created_by === user.id) return ws.slug;
    }
  }
  // Chercher un mariage existant où l’utilisateur est owner
  const { data: memberships } = await supabase
    .from('wedding_members')
    .select('workspace_slug, role')
    .eq('user_id', user.id)
    .eq('role', 'owner');
  if (Array.isArray(memberships) && memberships.length > 0) {
    const nonDemo = memberships.map((m) => m.workspace_slug).find((s) => !DEMO_SLUGS.has(s));
    if (nonDemo) return nonDemo;
  }
  // Ou workspace créé par l’utilisateur (colonne profile.created_by)
  const { data: byCreator } = await supabase
    .from('workspaces')
    .select('slug')
    .eq('profile->>created_by', user.id)
    .limit(5);
  if (Array.isArray(byCreator)) {
    const s = byCreator.map((w) => w.slug).find((x) => !DEMO_SLUGS.has(x));
    if (s) return s;
  }
  return null;
}

async function ensurePersonalWorkspace(user, profile) {
  const existingSlug = await findOwnedPersonalSlug(user, profile);
  if (existingSlug) {
    // S’assurer que la ligne wedding_members existe pour la gestion uniforme des droits
    await supabase.from('wedding_members').upsert(
      { workspace_slug: existingSlug, user_id: user.id, role: 'owner', email: user.email || '' },
      { onConflict: 'workspace_slug,user_id', ignoreDuplicates: true },
    );
    return existingSlug;
  }

  const baseSlug = `espace-${String(user.id).replace(/-/g, '').slice(0, 14)}`;
  let slug = baseSlug;
  const row = {
    slug,
    mode: 'wedding',
    name: 'Mon espace AIME®',
    subtitle: 'Espace personnel',
    event_date: new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10),
    location: '',
    headcount: 100,
    budget_total: 25000,
    owner_name: user.user_metadata?.display_name || String(user.email || '').split('@')[0],
    currency: 'EUR',
    profile: { is_demo: false, created_by: user.id, personalWorkspace: true },
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase.from('workspaces').insert(row).select('slug').single();
  if (error) {
    // Collision possible en création concurrente : relire par créateur
    const { data: again } = await supabase.from('workspaces').select('slug').eq('profile->>created_by', user.id).limit(1);
    if (again?.length) slug = again[0].slug;
    else {
      slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      const retry = await supabase.from('workspaces').insert({ ...row, slug }).select('slug').single();
      if (retry.error) throw new Error('Création de l’espace personnel impossible : ' + retry.error.message);
      slug = retry.data.slug;
    }
  } else if (data?.slug) {
    slug = data.slug;
  }

  await supabase.from('wedding_members').upsert(
    { workspace_slug: slug, user_id: user.id, role: 'owner', email: user.email || '' },
    { onConflict: 'workspace_slug,user_id', ignoreDuplicates: true },
  );
  return slug;
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;

  const user = await getVerifiedUser(req, res);
  if (!user) return;

  try {
    const { data: existingProfile } = await supabase.from('user_profiles').select('*').eq('user_id', user.id).maybeSingle();

    // Suppression réelle du compte et des données (action explicite confirmée)
    const wantsDelete = req.method === 'DELETE' || (req.method === 'POST' && req.body?.action === 'delete_account');
    if (wantsDelete) {
      if (req.body?.confirm !== 'SUPPRIMER') {
        return res.status(400).json({ error: 'Confirmation requise : saisissez exactement SUPPRIMER.' });
      }

      const { data: ownedRows } = await supabase
        .from('workspaces')
        .select('slug, profile')
        .eq('profile->>created_by', user.id)
        .limit(50);
      const slugsToDelete = new Set();
      (ownedRows || []).forEach((w) => {
        if (w.profile?.is_demo !== true && !DEMO_SLUGS.has(w.slug)) slugsToDelete.add(w.slug);
      });
      if (existingProfile?.personal_slug && !DEMO_SLUGS.has(existingProfile.personal_slug)) slugsToDelete.add(existingProfile.personal_slug);

      for (const slug of slugsToDelete) {
        for (const t of CHILD_TABLES) {
          await supabase.from(t).delete().eq('workspace_slug', slug);
        }
        await supabase.from('workspaces').delete().eq('slug', slug);
      }
      await supabase.from('wedding_members').delete().eq('user_id', user.id);
      await supabase.from('user_activity_events').delete().eq('user_id', user.id);
      await supabase.from('user_profiles').delete().eq('user_id', user.id);

      const { error: authDelErr } = await supabase.auth.admin.deleteUser(user.id);
      // Trace minimale de la demande traitée (table non exposée publiquement)
      await supabase.from('account_deletion_requests').insert({
        user_id: user.id,
        email: user.email || '',
        reason: 'Suppression autonome confirmée dans l’espace personnel',
        status: authDelErr ? 'auth_delete_failed' : 'completed_self',
      });

      if (authDelErr) {
        return res.status(502).json({ deleted: false, error: 'Vos données applicatives ont été supprimées, mais la suppression du compte d’authentification a échoué. Contactez l’administration pour finaliser.' });
      }
      return res.status(200).json({ deleted: true, message: 'Votre compte et vos données ont été supprimés.' });
    }

    // Verrou anti-contournement : un jeton Supabase Auth obtenu en appelant DIRECTEMENT Supabase Auth
    // (au lieu de /api/auth-otp) ne peut ni créer un profil ni créer un espace tant que signups n’est pas validé.
    // Sont autorisés uniquement les utilisateurs déjà connus (profil existant, membre invité d’un mariage, admin) ou le drapeau serveur ouvert.
    const { settings: ls, state: st } = await getServerLaunchState();
    const serverSignupsOpen = Boolean(st.features.signups && ls.signups_verified);
    if (!serverSignupsOpen) {
      let known = Boolean(existingProfile);
      if (!known) {
        try {
          const { data: mem } = await supabase.from('wedding_members').select('id').eq('user_id', user.id).limit(1);
          if (Array.isArray(mem) && mem.length > 0) known = true;
        } catch { /* fail-closed */ }
      }
      if (!known) {
        try {
          const { data: adm } = await supabase.from('launch_admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
          if (adm) known = true;
        } catch { /* table absente -> fail-closed */ }
      }
      if (!known) {
        return res.status(403).json({
          error: 'Création de nouveaux comptes et d’espaces temporairement fermée : cet e-mail n’est pas encore autorisé (vérification réelle des e-mails en attente).',
          code: 'SIGNUPS_LOCKED',
        });
      }
    }

    if (req.method === 'GET' || req.method === 'POST') {
      const personalSlug = await ensurePersonalWorkspace(user, existingProfile);
      const displayName = existingProfile?.display_name || user.user_metadata?.display_name || String(user.email || '').split('@')[0];
      const profileRow = {
        user_id: user.id,
        email: user.email || existingProfile?.email || '',
        display_name: displayName,
        preferences: existingProfile?.preferences || {},
        folders_state: existingProfile?.folders_state || {},
        personal_slug: personalSlug,
        updated_at: new Date().toISOString(),
      };
      const { data: upserted, error: pErr } = await supabase.from('user_profiles').upsert(profileRow, { onConflict: 'user_id' }).select().single();
      if (pErr) throw new Error('Sauvegarde du profil impossible : ' + pErr.message);

      // Journaliser la connexion / accès profil (historique personnel horodaté)
      await supabase.from('user_activity_events').insert({
        user_id: user.id,
        workspace_slug: personalSlug,
        kind: req.method === 'POST' ? 'profile_ensure' : 'profile_open',
        context_label: 'Espace personnel',
        detail: req.method === 'POST' ? 'Profil ouvert et vérifié' : 'Consultation de l’espace personnel',
      });

      const { data: historyRows } = await supabase
        .from('user_activity_events')
        .select('id, kind, context_label, detail, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);

      const { count: contributionsCount } = await supabase
        .from('launch_contributions')
        .select('id', { count: 'exact', head: true })
        .eq('contact_email', user.email || '');

      return res.status(200).json({
        profile: { ...upserted, created_at: existingProfile?.created_at || upserted.created_at },
        personalWorkspaceSlug: personalSlug,
        history: historyRows || [],
        contributionsCount: contributionsCount || 0,
        user: {
          id: user.id,
          email: user.email,
          emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
        },
      });
    }

    if (req.method === 'PUT') {
      const b = req.body || {};
      const displayName = b.display_name !== undefined ? String(b.display_name).trim().slice(0, 80) : (existingProfile?.display_name || '');
      const preferences = b.preferences && typeof b.preferences === 'object' && !Array.isArray(b.preferences) ? b.preferences : (existingProfile?.preferences || {});
      const foldersState = b.folders_state && typeof b.folders_state === 'object' && !Array.isArray(b.folders_state) ? b.folders_state : (existingProfile?.folders_state || {});
      if (JSON.stringify(preferences).length > 16_000 || JSON.stringify(foldersState).length > 24_000) {
        return res.status(400).json({ error: 'Préférences trop volumineuses.' });
      }
      const personalSlug = existingProfile?.personal_slug || (await ensurePersonalWorkspace(user, existingProfile));
      const row = {
        user_id: user.id,
        email: user.email || '',
        display_name: displayName,
        preferences,
        folders_state: foldersState,
        personal_slug: personalSlug,
        updated_at: new Date().toISOString(),
      };
      const { data: saved, error: uErr } = await supabase.from('user_profiles').upsert(row, { onConflict: 'user_id' }).select().single();
      if (uErr) throw new Error('Enregistrement impossible : ' + uErr.message);

      await supabase.from('user_activity_events').insert({
        user_id: user.id,
        workspace_slug: personalSlug,
        kind: 'profile_update',
        context_label: 'Profil et préférences',
        detail: 'Préférences, nom affiché et organisation des dossiers sauvegardés',
      });
      return res.status(200).json({ profile: saved, savedAt: row.updated_at });
    }

    return res.status(405).json({ error: 'Méthode non autorisée.' });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Erreur serveur du profil personnel.' });
  }
}
