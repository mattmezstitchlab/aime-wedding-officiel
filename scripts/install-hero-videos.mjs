#!/usr/bin/env node
// Installation et vérification des 3 vidéos ORIGINALES du Hero dans l’ordre imposé :
//   1. Wedding Attire Muse           -> public/videos/hero-1.mp4  (2571980 octets attendus)
//   2. Wedding Portrait Photographer -> public/videos/hero-2.mp4  (2552433 octets attendus)
//   3. Wedding Ceremony Vows         -> public/videos/hero-3.mp4  (2626127 octets attendus)
// Total attendu : 7 750 540 octets.
//
// Usages :
//   node scripts/install-hero-videos.mjs /chemin/attire.mp4 /chemin/portrait.mp4 /chemin/ceremony.mp4
//   node scripts/install-hero-videos.mjs --download   (sur une machine avec accès Internet à Google Drive)
//
// Garanties :
// - Signature MP4 (ftyp) + taille exacte de chaque fichier + total exact (7 750 540 octets).
// - Extraction d’une vraie image de secours distincte par vidéo via Chromium natif (Node Playwright ou Python Playwright).
// - Mode "local" du manifeste activé UNIQUEMENT après vérification de tous les fichiers et images.
// - Échec : code retour 1, nettoyage des fichiers temporaires, manifest.json jamais modifié vers "local".

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const root = process.cwd();
const manifestPath = path.join(root, 'public', 'videos', 'manifest.json');
const videosDir = path.join(root, 'public', 'videos');
const imagesDir = path.join(root, 'public', 'images');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

const args = process.argv.slice(2);
const useDownload = args.includes('--download');
const positional = args.filter((a) => !a.startsWith('--'));

const entries = (manifest.videos || []).slice(0, 3);
const expectedBytesList = entries.map((v) => Number(v.expectedBytes));
const expectedTotal = Number(manifest.expectedTotalBytes || 7750540);

if (entries.length !== 3 || expectedBytesList.some((n) => !Number.isFinite(n) || n <= 0)) {
  console.error('manifest.json incomplet : les 3 vidéos et leurs tailles attendues sont requises.');
  process.exit(1);
}

const isMp4 = (buf) => buf && buf.length > 24 && buf.toString('latin1', 4, 8) === 'ftyp';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function fetchVideoBuffer(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const chunks = [];
    for await (const c of res.body) chunks.push(Buffer.from(c));
    return Buffer.concat(chunks);
  } finally {
    clearTimeout(timer);
  }
}

async function getBuffers() {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const entry = entries[i];
    if (useDownload) {
      const urls = [entry.downloadUrl, `https://drive.usercontent.google.com/download?id=${entry.id}&export=download`].filter(Boolean);
      let lastErr = '';
      let got = null;
      for (const u of urls) {
        try {
          const b = await fetchVideoBuffer(u);
          if (!isMp4(b)) { lastErr = 'Réponse non-MP4 (HTML ou interstitiel reçu)'; continue; }
          got = b;
          break;
        } catch (e) {
          lastErr = e instanceof Error ? e.message : String(e);
        }
      }
      if (!got) {
        throw new Error(`Téléchargement impossible de « ${entry.originalName} » : ${lastErr}. Fournissez directement les 3 fichiers : node scripts/install-hero-videos.mjs <attire.mp4> <portrait.mp4> <ceremony.mp4>`);
      }
      out.push(got);
    } else {
      const fileArg = positional[i];
      if (!fileArg) throw new Error('Fournissez les 3 chemins locaux dans l’ordre (Wedding Attire Muse, Wedding Portrait Photographer, Wedding Ceremony Vows) ou --download sur une machine connectée.');
      const fp = path.resolve(fileArg);
      if (!fs.existsSync(fp)) throw new Error(`Fichier introuvable pour la vidéo ${i + 1} : ${fp}`);
      const b = fs.readFileSync(fp);
      if (!isMp4(b)) throw new Error(`Le fichier ${fp} n’est pas un MP4 valide (signature ftyp absente).`);
      out.push(b);
    }
  }
  return out;
}

async function decodeFrameOnPage(page, pageUrl, src) {
  await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate((s) => { const v = document.getElementById('v'); v.crossOrigin = 'anonymous'; v.src = s; v.load(); }, src);
  await page.waitForFunction(() => {
    const v = document.getElementById('v');
    return v && v.readyState >= 1 && Number.isFinite(v.duration) && v.duration > 0 && v.error === null;
  }, null, { timeout: 30_000 });
  await page.evaluate(async () => {
    const v = document.getElementById('v');
    const target = Math.min(v.duration * 0.25, Math.max(0, v.duration - 0.2));
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Timeout seek vidéo')), 15_000);
      const done = () => { clearTimeout(t); v.removeEventListener('seeked', done); resolve(); };
      v.addEventListener('seeked', done);
      try { v.currentTime = target; } catch (e) { reject(e); }
    });
  });
  return page.evaluate(() => {
    const v = document.getElementById('v');
    if (v.videoWidth <= 0 || v.readyState < 2) throw new Error('Image vidéo non décodée');
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9);
  });
}

function savePosterJpeg(dataUrl, dir, i) {
  const b64 = String(dataUrl).split(',')[1];
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 1_000 || buf[0] !== 0xFF || buf[1] !== 0xD8) throw new Error(`JPEG extrait invalide pour la vidéo ${i + 1}`);
  fs.writeFileSync(path.join(dir, `hero-poster-${i + 1}.jpg`), buf);
}

const PY_EXTRACT = `
import json, sys, base64
from playwright.sync_api import sync_playwright
base_url, out_dir = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    try:
        b = p.chromium.launch(headless=True)
    except Exception:
        b = p.chromium.launch(channel="chrome", headless=True)
    for i in range(3):
        page = b.new_page()
        page.goto(base_url + '/player.html', wait_until='domcontentloaded')
        page.evaluate('(s) => { const v = document.getElementById("v"); v.crossOrigin = "anonymous"; v.src = s; v.load(); }', base_url + '/vid/' + str(i) + '.mp4')
        page.wait_for_function('() => { const v = document.getElementById("v"); return v && v.readyState >= 1 && v.duration > 0 && !v.error; }', timeout=30000)
        page.evaluate('''async () => {
            const v = document.getElementById('v');
            const target = Math.min(v.duration * 0.25, Math.max(0, v.duration - 0.2));
            await new Promise((res, rej) => {
                const t = setTimeout(() => rej(new Error('Timeout seek')), 15000);
                const d = () => { clearTimeout(t); v.removeEventListener('seeked', d); res(); };
                v.addEventListener('seeked', d);
                v.currentTime = target;
            });
        }''')
        data = page.evaluate('''() => {
            const v = document.getElementById('v');
            if (v.videoWidth <= 0 || v.readyState < 2) throw new Error('Frame non decodable');
            const c = document.createElement('canvas');
            c.width = v.videoWidth; c.height = v.videoHeight;
            c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
            return c.toDataURL('image/jpeg', 0.9);
        }''')
        raw = base64.b64decode(data.split(',')[1])
        open(out_dir + f'/hero-poster-{i+1}.jpg', 'wb').write(raw)
        page.close()
    b.close()
`;

async function extractPostersWithChromium(mp4Paths, postersDir) {
  fs.rmSync(postersDir, { recursive: true, force: true });
  fs.mkdirSync(postersDir, { recursive: true });

  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (u.pathname === '/player.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><body style="margin:0;background:#000"><video id="v" crossorigin="anonymous" muted playsinline preload="auto"></video></body></html>');
      return;
    }
    const m = u.pathname.match(/^\/vid\/(\d)\.mp4$/);
    if (!m) { res.writeHead(404); res.end(); return; }
    const fp = mp4Paths[Number(m[1])];
    if (!fp || !fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
    const stat = fs.statSync(fp);
    const range = req.headers.range;
    if (range) {
      const mm = /bytes=(\d*)-(\d*)/.exec(range);
      const start = mm && mm[1] ? Number(mm[1]) : 0;
      const end = mm && mm[2] ? Math.min(stat.size - 1, Number(mm[2])) : stat.size - 1;
      res.writeHead(206, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': String(end - start + 1) });
      fs.createReadStream(fp, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': String(stat.size) });
      fs.createReadStream(fp).pipe(res);
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const serverUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // Tentative 1 : module Node playwright installé dans le projet
    const viaNode = await extractViaNodePlaywrightClean(serverUrl, postersDir);
    if (viaNode) return;

    // Tentative 2 : Python Playwright (présent dans l’environnement) en processus asynchrone non bloquant
    await new Promise((resolve, reject) => {
      const child = spawn('python3', ['-c', PY_EXTRACT, serverUrl, postersDir], { stdio: ['ignore', 'pipe', 'pipe'] });
      let err = '';
      child.stderr.on('data', (d) => { err += String(d); });
      const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} reject(new Error('Extraction images timeout')); }, 120_000);
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0) resolve();
        else reject(new Error('Extraction Chromium (Python Playwright) échouée : ' + err.slice(-600)));
      });
    });
  } finally {
    server.close();
  }
}

async function extractViaNodePlaywrightClean(serverUrl, postersDir) {
  let pw = null;
  try { pw = await import('playwright'); } catch {
    try { pw = await import('playwright-core'); } catch { return false; }
  }
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); } catch { browser = await pw.chromium.launch({ channel: 'chrome', headless: true }); }
  try {
    for (let i = 0; i < 3; i++) {
      const page = await browser.newPage();
      const dataUrl = await decodeFrameOnPage(page, `${serverUrl}/player.html`, `${serverUrl}/vid/${i}.mp4`);
      await page.close();
      savePosterJpeg(dataUrl, postersDir, i);
    }
  } finally {
    await browser.close();
  }
  return true;
}

try {
  console.log('1/4 Lecture et vérification des tailles MP4 (1) Attire Muse, (2) Portrait Photographer, (3) Ceremony Vows…');
  const buffers = await getBuffers();

  let totalBytes = 0;
  for (let i = 0; i < 3; i++) {
    const b = buffers[i];
    if (!isMp4(b)) throw new Error(`Vidéo ${i + 1} invalide (signature MP4 absente).`);
    if (b.length !== expectedBytesList[i]) {
      throw new Error(`Taille inattendue pour « ${entries[i].originalName} » : ${b.length} octets au lieu de ${expectedBytesList[i]} octets attendus (fichier original exact requis).`);
    }
    totalBytes += b.length;
  }
  if (totalBytes !== expectedTotal) {
    throw new Error(`Total des 3 vidéos incorrect : ${totalBytes} octets au lieu de ${expectedTotal} octets attendus.`);
  }

  const tmpDir = path.join(videosDir, '.install-tmp');
  const posterTmpDir = path.join(imagesDir, '.posters-tmp');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.rmSync(posterTmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.mkdirSync(imagesDir, { recursive: true });

  try {
    const stagedMp4s = [];
    for (let i = 0; i < 3; i++) {
      const p = path.join(tmpDir, `hero-${i + 1}.mp4`);
      fs.writeFileSync(p, buffers[i]);
      stagedMp4s.push(p);
    }

    console.log('2/4 Extraction de vraies images de secours depuis les 3 MP4 via Chromium…');
    await extractPostersWithChromium(stagedMp4s, posterTmpDir);

    const posterBuffers = [];
    for (let i = 0; i < 3; i++) {
      const pp = path.join(posterTmpDir, `hero-poster-${i + 1}.jpg`);
      if (!fs.existsSync(pp)) throw new Error(`Photographie de secours manquante après extraction pour la vidéo ${i + 1}.`);
      const pb = fs.readFileSync(pp);
      if (pb.length < 1_000 || pb[0] !== 0xFF || pb[1] !== 0xD8) throw new Error(`Photographie de secours corrompue pour la vidéo ${i + 1}.`);
      posterBuffers.push(pb);
    }
    if (new Set(posterBuffers.map(sha256)).size !== 3) {
      throw new Error('Les 3 photographies extraites sont identiques : photographies de secours non distinctes.');
    }

    console.log('3/4 Copie atomique des MP4 vérifiés et des photographies extraites…');
    const sha256s = [];
    for (let i = 0; i < 3; i++) {
      fs.copyFileSync(path.join(tmpDir, `hero-${i + 1}.mp4`), path.join(videosDir, `hero-${i + 1}.mp4`));
      fs.copyFileSync(path.join(posterTmpDir, `hero-poster-${i + 1}.jpg`), path.join(imagesDir, `hero-poster-${i + 1}.jpg`));
      sha256s.push(sha256(buffers[i]));
    }

    console.log('4/4 Passage du manifeste en mode "local" après vérifications complètes…');
    const nextManifest = {
      ...manifest,
      mode: 'local',
      localFilesAvailable: true,
      localFilesVerified: true,
      verifiedAtUtc: new Date().toISOString(),
      verifiedTotalBytes: totalBytes,
      videos: manifest.videos.map((v, i) => ({
        ...v,
        localFile: `/videos/hero-${i + 1}.mp4`,
        poster: `/images/hero-poster-${i + 1}.jpg`,
        localReady: true,
        posterExtractedFromVideo: true,
        verifiedBytes: buffers[i].length,
        sha256: sha256s[i],
      })),
    };
    fs.writeFileSync(manifestPath, JSON.stringify(nextManifest, null, 2) + '\n');
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(posterTmpDir, { recursive: true, force: true });
    console.log(`SUCCÈS : 3 MP4 originaux vérifiés (${totalBytes} octets), 3 photographies distinctes extraites, mode local activé.`);
    process.exit(0);
  } catch (innerErr) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(posterTmpDir, { recursive: true, force: true });
    throw innerErr;
  }
} catch (err) {
  console.error('ÉCHEC installation vidéos :', err instanceof Error ? err.message : String(err));
  console.error('manifest.json n’a PAS été passé en mode local. Lecture publique par Google Drive non activée.');
  process.exit(1);
}
