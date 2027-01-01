import fs from 'node:fs';

function fsExists(p) { try { return fs.existsSync(p); } catch { return false; } }
function fsStat(p) { try { return fs.statSync(p); } catch { return null; } }
import path from 'node:path';
import { setCors, handleOptions } from './_helpers.js';
import { requireAdmin } from './_auth.js';

// Diagnostic technique réservé à l’administration (authentification serveur obligatoire).
export default async function handler(req, res) {
  setCors(res);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const candidates = [
      path.resolve(process.cwd(), 'public/videos/manifest.json'),
      '/var/task/public/videos/manifest.json',
      path.resolve(process.cwd(), 'dist/videos/manifest.json'),
    ];
    const manifestPath = candidates.find((p) => fsExists(p));
    if (!manifestPath) return res.status(200).json({ mode: 'unknown', files: [], error: 'Manifeste non trouvé sur le serveur.' });

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const baseDir = path.dirname(path.dirname(manifestPath)); // dossier racine public
    const files = (manifest.videos || []).slice(0, 3).map((v, i) => {
      const localName = `hero-${i + 1}.mp4`;
      const localPath = path.join(baseDir, 'videos', localName);
      const posterPath = path.join(baseDir, 'images', `hero-poster-${i + 1}.jpg`);
      let diskPresent = false;
      let diskSizeBytes = null;
      const st = fsStat(localPath);
      if (st) { diskPresent = true; diskSizeBytes = st.size; }
      return {
        order: i + 1,
        label: v.label || v.originalName,
        originalName: v.originalName,
        localFile: `/videos/${localName}`,
        expectedBytes: v.expectedBytes,
        manifestVerifiedBytes: v.verifiedBytes || null,
        sha256Recorded: Boolean(v.sha256),
        diskPresent,
        diskSizeBytes,
        poster: `/images/hero-poster-${i + 1}.jpg`,
        posterPresent: fsExists(posterPath) || Boolean(manifest.localFilesVerified && v.poster),
        title: v.title,
        subtitle: v.subtitle,
      };
    });

    return res.status(200).json({
      mode: manifest.mode,
      localFilesAvailable: Boolean(manifest.localFilesAvailable),
      localFilesVerified: Boolean(manifest.localFilesVerified),
      expectedTotalBytes: manifest.expectedTotalBytes || 7750540,
      verifiedTotalBytes: manifest.verifiedTotalBytes || null,
      files,
      installCommandExample: 'node scripts/install-hero-videos.mjs "/chemin/wedding-attire-muse - 97c3dea366.mp4" "/chemin/wedding-portrait-photographer - 2b406b5311.mp4" "/chemin/wedding-ceremony-vows - e1d3d95a48.mp4"',
      downloadCommandExample: 'node scripts/install-hero-videos.mjs --download',
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Erreur lecture diagnostic vidéo.' });
  }
}
