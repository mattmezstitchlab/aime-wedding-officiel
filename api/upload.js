import supabase from './db-client.js';
import { guardAppDataRequest } from './_launchServer.js';
import { setCors, handleOptions } from './_helpers.js';

export const config = {
  api: { bodyParser: { sizeLimit: '6mb' } },
};

export default async function handler(req, res) {
  setCors(res);
  if (handleOptions(req, res)) return;
  if (!(await guardAppDataRequest(req, res, 'workspaces'))) return;

  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { fileName, fileBase64, contentType } = req.body || {};
    if (!fileName || !fileBase64 || !contentType) {
      return res.status(400).json({ error: 'Fichier incomplet.' });
    }
    if (!String(contentType).startsWith('image/')) {
      return res.status(400).json({ error: 'Seules les images sont acceptées.' });
    }
    const buffer = Buffer.from(fileBase64, 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image trop volumineuse après optimisation (maximum 4 Mo).' });
    }
    const safeName = String(fileName)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
    const path = `${Date.now()}-${safeName}`;
    const { data, error } = await supabase.storage
      .from('album-photos')
      .upload(path, buffer, { contentType, upsert: false });
    if (error) throw error;

    const { data: urlData } = supabase.storage.from('album-photos').getPublicUrl(data.path);
    return res.status(200).json({ url: urlData.publicUrl, path: data.path });
  } catch (err) {
    console.error('upload API error:', err);
    res.status(500).json({ error: err.message || 'Erreur lors de l’envoi' });
  }
}
