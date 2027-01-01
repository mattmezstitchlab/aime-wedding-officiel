import supabase from './db-client.js';
import {
  DEFAULT_DATES,
  DEFAULT_LAUNCH_FEATURES,
  SAFE_FALLBACK_FEATURES,
  computeLaunchState,
} from '../src/lib/launchShared.js';
import { getRequestIdentity, verifySupabaseUser, getBearerToken, isAdminTokenValid } from './_auth.js';

export const DEMO_WORKSPACE_SLUGS = ['mariage-camille-leo', 'studio-lumiere'];
const TABLE_ROLE_FEATURES = {
  budget_items: 'budget',
  contacts: 'guests',
  tasks: 'tasks',
  vendors: 'vendors',
  loan_scenarios: 'budget',
  media: 'media',
  workspaces: 'workspace',
};

export function isDemoSlug(slug) {
  return DEMO_WORKSPACE_SLUGS.includes(String(slug || ''));
}

export function isDemoWorkspaceRow(row) {
  if (!row) return false;
  if (isDemoSlug(row.slug)) return true;
  return row?.profile?.is_demo === true;
}

export function getDefaultLaunchSettings(ready = false) {
  return {
    features: { ...(ready ? DEFAULT_LAUNCH_FEATURES : SAFE_FALLBACK_FEATURES) },
    dates: { ...DEFAULT_DATES },
    signups_verified: false,
    signups_note: 'Inscription et connexion non activées : fonctionnement réel non vérifié en production.',
    phase_override: 'auto',
    configurationReady: ready,
  };
}

export async function loadLaunchSettings() {
  try {
    const { data, error } = await supabase.from('launch_settings').select('*').eq('key', 'public').maybeSingle();
    if (error || !data) {
      if (error) console.warn('launch_settings fallback:', error.message);
      return getDefaultLaunchSettings(false);
    }
    return { ...data, configurationReady: true };
  } catch (err) {
    console.warn('launch_settings load error:', err?.message);
    return getDefaultLaunchSettings(false);
  }
}

export async function getServerLaunchState(nowMs = Date.now()) {
  const settings = await loadLaunchSettings();
  const state = computeLaunchState(settings, nowMs);
  return { settings, state };
}

export async function isDemoWorkspaceSlug(slug) {
  if (isDemoSlug(slug)) return true;
  try {
    const { data } = await supabase.from('workspaces').select('slug, profile').eq('slug', slug).maybeSingle();
    return isDemoWorkspaceRow(data) || !data;
  } catch {
    return isDemoSlug(slug);
  }
}

// Contrôle d’accès serveur sur les espaces : démo isolée sous drapeau demo, espaces réels sous authentification.
const ROLE_WRITE_ALL = new Set(['owner', 'editor']);

export async function getMemberRole(user, workspaceSlug) {
  if (!user || !user.id) return null;
  try {
    const { data } = await supabase
      .from('wedding_members')
      .select('role')
      .eq('workspace_slug', workspaceSlug)
      .eq('user_id', String(user.id))
      .maybeSingle();
    if (data?.role) return data.role;
  } catch {
    // Table absente : repli sur created_by ci-dessous
  }
  try {
    const { data: ws } = await supabase.from('workspaces').select('profile').eq('slug', workspaceSlug).maybeSingle();
    if (ws?.profile?.created_by && String(ws.profile.created_by) === String(user.id)) return 'owner';
  } catch {
    return null;
  }
  return null;
}

export function roleCanWrite(role, roleFeature) {
  if (!role) return false;
  if (ROLE_WRITE_ALL.has(role)) return true;
  if (role === 'vendor') return ['tasks', 'vendors'].includes(roleFeature || '');
  return false; // viewer = lecture seule
}

// Contrôle d’accès serveur sur les espaces : démo isolée sous drapeau demo, espaces réels par mariage et par rôle.
export async function authorizeWorkspaceAccess(req, res, workspaceRowOrSlug, opts = {}) {
  let row = workspaceRowOrSlug && typeof workspaceRowOrSlug === 'object' ? workspaceRowOrSlug : null;
  const slug = row ? row.slug : String(workspaceRowOrSlug || '');
  if (!row && slug && !isDemoSlug(slug)) {
    try {
      const { data } = await supabase.from('workspaces').select('slug, profile').eq('slug', slug).maybeSingle();
      row = data;
    } catch {
      row = null;
    }
  }
  if (!row) row = { slug, profile: {} };
  const demo = opts.treatAsDemo !== undefined ? Boolean(opts.treatAsDemo) : isDemoWorkspaceRow(row);

  const { state } = await getServerLaunchState();
  const identity = await getRequestIdentity(req);
  const isWrite = opts.isWrite !== undefined ? Boolean(opts.isWrite) : opts.action === 'write';

  if (demo) {
    const demoFlag = opts.demoFlag || (opts.feature === 'demoOrInvitations' ? 'demoOrInvitations' : 'demo');
    const ok = demoFlag === 'demoOrInvitations'
      ? (state.features.demo || state.features.invitations)
      : Boolean(state.features.demo);
    if (!ok) {
      res.status(403).json({
        error: 'La démonstration serveur est actuellement désactivée par l’administrateur.',
        code: 'FEATURE_DISABLED',
        feature: 'demo',
      });
      return false;
    }
    return true;
  }

  // Espace non démo = données réelles : RSVP public optionnel UNIQUEMENT si invitations activé.
  const isPublicRsvp = opts.allowPublicRsvp && String(req.headers?.['x-rsvp-public'] || req.headers?.['X-RSVP-Public'] || '') === '1';
  if (isPublicRsvp) {
    if (!state.features.invitations) {
      res.status(403).json({
        error: 'Les réponses aux invitations sont actuellement désactivées côté serveur.',
        code: 'FEATURE_DISABLED',
        feature: 'invitations',
      });
      return false;
    }
    return true;
  }

  if (!identity) {
    res.status(401).json({
      error: 'Authentification requise pour accéder à cet espace non démo.',
      code: 'AUTH_REQUIRED',
    });
    return false;
  }

  // Jeton administrateur serveur : supervision autorisée (tracée).
  if (identity.kind === 'admin-token') return true;

  // Utilisateur Supabase : permissions isolées par mariage et par rôle.
  const role = await getMemberRole(identity.user, slug);
  if (!role) {
    res.status(403).json({ error: 'Accès refusé : vous n’êtes pas membre de ce mariage.', code: 'NOT_WEDDING_MEMBER' });
    return false;
  }
  if (isWrite && !roleCanWrite(role, opts.roleFeature || opts.feature || 'workspace')) {
    res.status(403).json({ error: 'Votre rôle ne permet pas cette modification sur ce mariage.', code: 'ROLE_FORBIDDEN', role });
    return false;
  }
  if (opts.flagFeature && isWrite && !state.features[opts.flagFeature]) {
    res.status(403).json({ error: 'Cette fonction est actuellement désactivée par la configuration serveur.', code: 'FEATURE_DISABLED', feature: opts.flagFeature });
    return false;
  }
  return true;
}

// Garde commune pour les routes CRUD attachées à un espace (budget, tâches, prestataires, etc.).
export async function guardAppDataRequest(req, res, tableName, opts = {}) {
  const method = String(req.method || 'GET').toUpperCase();
  const isWrite = method !== 'GET' && method !== 'HEAD';
  const rawId = req.body?.id !== undefined && req.body?.id !== null ? req.body.id : (req.query?.id || null);
  let slug = '';

  if (rawId !== null && rawId !== '') {
    // Un identifiant de ligne appartient TOUJOURS à son vrai workspace en base — jamais au slug envoyé par le client.
    try {
      const { data, error } = await supabase.from(tableName).select('workspace_slug').eq('id', rawId).maybeSingle();
      if (error) throw error;
      if (!data?.workspace_slug) {
        res.status(404).json({ error: 'Ressource introuvable.' });
        return false;
      }
      slug = data.workspace_slug;
    } catch {
      res.status(500).json({ error: 'Vérification d’appartenance impossible.' });
      return false;
    }
  } else {
    slug = String(isWrite ? (req.body?.workspace_slug || req.query?.workspace_slug || '') : (req.query?.workspace_slug || '')).trim();
    if (!slug) {
      res.status(400).json({ error: 'Paramètre workspace_slug requis : listes globales non autorisées.', code: 'WORKSPACE_REQUIRED' });
      return false;
    }
  }

  // Contraindre la requête métier au slug effectivement autorisé (anti-contournement inter-mariages).
  if (req.query && typeof req.query === 'object') req.query.workspace_slug = slug;
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    if (method === 'POST') {
      req.body.workspace_slug = slug;
      if (Array.isArray(req.body.items)) {
        req.body.items = req.body.items.map((it) => ({ ...(it && typeof it === 'object' ? it : {}), workspace_slug: slug }));
      }
    } else {
      delete req.body.workspace_slug;
    }
  }

  return authorizeWorkspaceAccess(req, res, slug, {
    action: isWrite ? 'write' : 'read',
    isWrite,
    demoFlag: opts.demoFlag || 'demo',
    roleFeature: opts.roleFeature || opts.feature || TABLE_ROLE_FEATURES[tableName] || 'workspace',
  });
}

export { verifySupabaseUser, getBearerToken, isAdminTokenValid };
