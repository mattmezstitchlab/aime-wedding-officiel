import { readCockpit, saveCockpit } from './_cockpit.js';
import supabase from './db-client.js';
import { setCors, handleOptions } from './_helpers.js';
import {
  FEATURE_KEYS,
  computeLaunchState,
} from '../src/lib/launchShared.js';
import { requireAdmin, isAdminTokenConfigured } from './_auth.js';
import { loadLaunchSettings } from './_launchServer.js';

const STATUS_VALUES = new Set(['pending', 'reviewed', 'approved', 'published', 'rejected', 'archived']);
const PRIORITY_VALUES = new Set(['low', 'normal', 'high']);
const RELEASE_KINDS = new Set(['feature', 'improvement', 'in-development', 'journal']);
const RELEASE_STATUS = new Set(['available', 'in-development', 'shipped']);
const OVERRIDE_VALUES = new Set(['auto', '1', '2', '3']);

function publicSettingsView(settings, state) {
  return {
    settings: {
      features: settings.features,
      dates: settings.dates,
      signups_verified: settings.signups_verified === true,
      signups_note: settings.signups_note || '',
      phase_override: settings.phase_override || 'auto',
      updated_at: settings.updated_at || null,
      updated_by: settings.updated_by || '',
      configurationReady: settings.configurationReady !== false,
    },
    state,
  };
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;

  // Contrôle serveur systématique avant tout accès ou mutation.
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      const rawSettings = await loadLaunchSettings();
      const nowMs = Date.now();
      const state = computeLaunchState(rawSettings, nowMs);

      const statusCounts = {};
      const statuses = ['pending', 'reviewed', 'approved', 'published', 'rejected', 'archived'];
      const countResults = await Promise.all([
        supabase.from('launch_contributions').select('id', { count: 'exact', head: true }),
        ...statuses.map((s) => supabase.from('launch_contributions').select('id', { count: 'exact', head: true }).eq('status', s)),
      ]);
      const totalCount = Number(countResults[0].count || 0);
      statuses.forEach((s, i) => { statusCounts[s] = Number(countResults[i + 1].count || 0); });

      const [{ data: contributions, error: cErr }, { data: releases, error: rErr }] = await Promise.all([
        supabase.from('launch_contributions').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('launch_releases').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false }).limit(200),
      ]);
      if (cErr) throw cErr;
      if (rErr) throw rErr;

      return res.status(200).json({
        ok: true,
        admin: { kind: admin.kind, label: admin.label },
        cockpit: await readCockpit(),
        diagnostics: {
          serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
          adminTokenConfigured: isAdminTokenConfigured(),
          authSignupLiveVerifiedHere: false,
        },
        ...publicSettingsView(rawSettings, state),
        contributions: contributions || [],
        counts: { total: totalCount, byStatus: statusCounts },
        releases: releases || [],
      });
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const action = String(b.action || '');
      if (action === 'save_cockpit') {
        if (!b.config || typeof b.config !== 'object' || Array.isArray(b.config)) return res.status(400).json({error:'Configuration requise.'});
        const cockpit = await saveCockpit(b.config, admin.by);
        return res.status(200).json({ok:true,cockpit,message:'Réglages du cockpit publiés.'});
      }
      const current = await loadLaunchSettings();

      if (action === 'update_settings') {
        const nextFeatures = { ...current.features };
        if (b.features && typeof b.features === 'object') {
          for (const k of FEATURE_KEYS) {
            if (b.features[k] !== undefined) nextFeatures[k] = Boolean(b.features[k]);
          }
        }

        let nextSignupsVerified = current.signups_verified === true;
        let nextSignupsNote = String(b.signups_note ?? current.signups_note ?? '').trim().slice(0, 300);
        if (b.signups_verified !== undefined) nextSignupsVerified = Boolean(b.signups_verified);

        // Sécurité serveur : l’inscription/connexion ne peut être activée sans vérification déclarée ET note explicite.
        if (nextFeatures.signups && (!nextSignupsVerified || nextSignupsNote.length < 10)) {
          return res.status(400).json({
            error: 'Activation des inscriptions/connexion refusée : confirmez la vérification réelle (signups_verified) et indiquez une note de vérification précise (10 caractères minimum).',
            code: 'SIGNUP_VERIFICATION_REQUIRED',
          });
        }

        let nextOverride = current.phase_override || 'auto';
        if (b.phase_override !== undefined) {
          if (!OVERRIDE_VALUES.has(String(b.phase_override))) {
            return res.status(400).json({ error: 'Valeur phase_override invalide (attendu auto, 1, 2 ou 3).' });
          }
          nextOverride = String(b.phase_override);
        }

        const updateRow = {
          features: nextFeatures,
          signups_verified: nextSignupsVerified,
          signups_note: nextSignupsNote,
          phase_override: nextOverride,
          updated_at: new Date().toISOString(),
          updated_by: String(admin.by || 'admin').slice(0, 120),
        };

        const { data, error } = await supabase
          .from('launch_settings')
          .update(updateRow)
          .eq('key', 'public')
          .select()
          .single();
        if (error) throw error;

        const merged = { ...data, configurationReady: true };
        return res.status(200).json({
          ok: true,
          ...publicSettingsView(merged, computeLaunchState(merged)),
          message: 'Configuration enregistrée et appliquée côté serveur.',
        });
      }

      if (action === 'moderate_contribution') {
        const id = Number(b.id);
        if (!id) return res.status(400).json({ error: 'Identifiant de retour requis.' });
        const { data: existing, error: readErr } = await supabase
          .from('launch_contributions')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (readErr) throw readErr;
        if (!existing) return res.status(404).json({ error: 'Contribution introuvable.' });

        let status = b.status !== undefined ? String(b.status) : existing.status;
        if (!STATUS_VALUES.has(status)) return res.status(400).json({ error: 'Statut de modération invalide.' });
        const priority = b.priority !== undefined ? String(b.priority) : existing.priority;
        if (!PRIORITY_VALUES.has(priority)) return res.status(400).json({ error: 'Priorité invalide.' });

        const adminNote = String(b.admin_note ?? existing.admin_note ?? '').slice(0, 2000);
        const publicSummary = String(b.public_summary ?? existing.public_summary ?? '').trim().slice(0, 2000);
        let isPublic = b.is_public !== undefined ? Boolean(b.is_public) : Boolean(existing.is_public);

        // Un signalement n’est JAMAIS publié publiquement.
        if (existing.kind === 'signalement') {
          isPublic = false;
          if (status === 'published') status = 'approved';
        }

        if (isPublic || status === 'published') {
          if (!existing.consent_public) {
            return res.status(400).json({ error: 'Publication refusée : l’auteur n’a pas coché le consentement de publication.' });
          }
          if (publicSummary.length < 3) {
            return res.status(400).json({ error: 'Publication refusée : renseignez un résumé public modéré (le message brut n’est pas publié).' });
          }
          if (status === 'pending' || status === 'rejected') status = 'published';
          isPublic = true;
        }

        const patch = {
          status,
          priority,
          admin_note: adminNote,
          public_summary: publicSummary,
          is_public: isPublic,
          moderated_at: new Date().toISOString(),
          moderated_by: String(admin.by || 'admin').slice(0, 120),
        };

        const { data, error } = await supabase
          .from('launch_contributions')
          .update(patch)
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;

        return res.status(200).json({ ok: true, contribution: data, message: 'Modération enregistrée. Les données de retour sont conservées.' });
      }

      if (action === 'save_release') {
        const title = String(b.title || '').trim();
        if (title.length < 3 || title.length > 180) return res.status(400).json({ error: 'Le titre de l’entrée doit contenir entre 3 et 180 caractères.' });
        const kind = RELEASE_KINDS.has(b.kind) ? b.kind : 'journal';
        const status = RELEASE_STATUS.has(b.status) ? b.status : (kind === 'in-development' ? 'in-development' : 'available');
        let published = Boolean(b.published);

        const { settings: freshSettings } = { settings: current };
        const st = computeLaunchState(freshSettings).features.releases;
        if (published && !st) {
          return res.status(400).json({
            error: 'Publication des nouveautés désactivée dans la configuration serveur : enregistrez en brouillon ou réactivez « Publication des nouveautés ».',
            code: 'FEATURE_DISABLED',
            feature: 'releases',
          });
        }

        const row = {
          version: String(b.version || '').slice(0, 40),
          title,
          summary: String(b.summary || '').slice(0, 4000),
          kind,
          status,
          published,
          sort_order: Number.isFinite(Number(b.sort_order)) ? Number(b.sort_order) : 10,
          published_at: published ? (b.published_at || new Date().toISOString()) : null,
        };

        const query = b.id
          ? supabase.from('launch_releases').update(row).eq('id', Number(b.id)).select().single()
          : supabase.from('launch_releases').insert(row).select().single();
        const { data, error } = await query;
        if (error) throw error;
        return res.status(201).json({ ok: true, release: data, message: published ? 'Avancée publiée dans le journal public.' : 'Entrée enregistrée en brouillon (non publique).' });
      }

      return res.status(400).json({ error: 'Action administrateur inconnue.' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('launch-admin API error:', err);
    return res.status(500).json({ error: err?.message || 'Erreur serveur administration.' });
  }
}
