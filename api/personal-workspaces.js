import supabase from './db-client.js';
import { setCors, handleOptions } from './_helpers.js';
import { getBearerToken, verifySupabaseUser } from './_auth.js';
import { isDemoWorkspaceRow } from './_launchServer.js';

// Liste UNIQUEMENT les mariages auxquels l’utilisateur authentifié appartient (créateur ou membre de wedding_members), avec son rôle.
export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const user = await verifySupabaseUser(getBearerToken(req));
  if (!user) return res.status(401).json({ error: 'Session utilisateur requise.', code: 'AUTH_REQUIRED' });

  try {
    const { data: memberships, error: mErr } = await supabase
      .from('wedding_members')
      .select('workspace_slug, role')
      .eq('user_id', String(user.id));
    if (mErr) throw mErr;

    const { data: owned, error: wErr } = await supabase
      .from('workspaces')
      .select('*')
      .eq('profile->>created_by', String(user.id));
    if (wErr) throw wErr;

    const slugs = new Set((memberships || []).map((m) => m.workspace_slug));
    for (const w of owned || []) slugs.add(w.slug);
    const slugList = Array.from(slugs);
    if (slugList.length === 0) return res.status(200).json({ memberships: [], user: { id: user.id, email: user.email } });

    const { data: wsRows, error: allErr } = await supabase.from('workspaces').select('*').in('slug', slugList);
    if (allErr) throw allErr;

    const roleBySlug = new Map((memberships || []).map((m) => [m.workspace_slug, m.role]));
    const result = (wsRows || [])
      .filter((w) => !isDemoWorkspaceRow(w))
      .map((w) => ({ workspace: w, role: roleBySlug.get(w.slug) || (w.profile?.created_by === String(user.id) ? 'owner' : 'viewer') }));

    return res.status(200).json({ memberships: result, user: { id: user.id, email: user.email } });
  } catch (err) {
    console.error('personal-workspaces error:', err);
    return res.status(500).json({ error: err?.message || 'Erreur chargement espaces personnels' });
  }
}
