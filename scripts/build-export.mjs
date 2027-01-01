#!/usr/bin/env node
// Construit l’archive aime-launch-export.zip — racine ZIP À PLAT (package.json, package-lock.json, .env.example, src/, dist/, public/, api/, functions/, supabase/, scripts/ directement à la racine de l’archive).
// Aucun dossier englobant caché : en extrayant le ZIP dans un dossier vide, `npm ci` et `npm run build` se lancent directement à la racine extraite.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const outZip = path.join(root, 'aime-launch-export.zip');
const stageRoot = '/tmp/aime-export-flat-stage';
const pkgDir = path.join(stageRoot, 'pkg');

fs.rmSync(stageRoot, { recursive: true, force: true });
fs.mkdirSync(pkgDir, { recursive: true });

const copyDirs = ['api', 'functions', 'src', 'public', 'supabase', 'scripts', 'docs', '.github', 'dist'];
const copyFiles = [
  'package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json',
  'vite.config.ts', 'middleware.js', 'wrangler.toml', 'README.md', '.env.example', '.gitignore', '.gitattributes', '.node-version',
];

for (const d of copyDirs) {
  const src = path.join(root, d);
  if (!fs.existsSync(src)) throw new Error('Dossier source absent : ' + d);
  fs.cpSync(src, path.join(pkgDir, d), { recursive: true });
}
for (const f of copyFiles) {
  const src = path.join(root, f);
  if (!fs.existsSync(src)) throw new Error('Fichier source requis absent : ' + f);
  fs.copyFileSync(src, path.join(pkgDir, f));
}

// Sécurité : exclure tout fichier d’environnement réel / local et éviter l’imbrication de l’archive dans elle-même
fs.rmSync(path.join(pkgDir, 'public', 'downloads'), { recursive: true, force: true });
fs.rmSync(path.join(pkgDir, 'dist', 'downloads'), { recursive: true, force: true });
fs.rmSync(path.join(pkgDir, 'scripts', '__pycache__'), { recursive: true, force: true });
for (const dir of [pkgDir, path.join(pkgDir, 'scripts'), path.join(pkgDir, 'api'), path.join(pkgDir, 'functions')]) {
  if (!fs.existsSync(dir)) continue;
  for (const fn of fs.readdirSync(dir)) {
    if (fn === '.env' || fn.startsWith('.env.') && fn !== '.env.example' || fn.startsWith('.dev.vars')) {
      fs.rmSync(path.join(dir, fn), { force: true });
    }
  }
}

// index.html nettoyé des scripts d’édition/enregistrement propres à l’environnement Arena
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html
  .replace(/\s*<script data-arena-recording="true">[\s\S]*?<\/script>/g, '')
  .replace(/\s*<script data-element-picker[^>]*>[\s\S]*?<\/script>/g, '');
if (html.includes('data-element-picker') || html.includes('data-arena-recording')) {
  throw new Error('Échec nettoyage index.html des scripts Arena');
}
fs.writeFileSync(path.join(pkgDir, 'index.html'), html);

// S’assurer que package.json / package-lock.json dans l’archive ont le nom propre
const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
pkgJson.name = 'aime-wedding-officiel';
fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify(pkgJson, null, 2) + '\n');
const plPath = path.join(pkgDir, 'package-lock.json');
const pl = JSON.parse(fs.readFileSync(plPath, 'utf8'));
pl.name = 'aime-wedding-officiel';
if (pl.packages?.['']) pl.packages[''].name = pkgJson.name;
fs.writeFileSync(plPath, JSON.stringify(pl, null, 2) + '\n');

// vercel.json propre pour le dépôt GitHub (sans bloc env spécifique à un environnement d’édition, sans secret)
fs.writeFileSync(path.join(pkgDir, 'vercel.json'), JSON.stringify({
  framework: 'vite',
  installCommand: 'npm ci --ignore-scripts',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: ['/bureau', '/bureau/', '/admin', '/connexion', '/confidentialite', '/conditions', '/espace-personnel', '/cadran', '/disponibilites'].map((src) => ({ source: src, destination: '/index.html' })),
  headers: [{ source: '/cadran', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }],
}, null, 2) + '\n');

// Vérifier la couverture complète des routes API publiques dans l’adaptateur Cloudflare
const apiFiles = fs.readdirSync(path.join(pkgDir, 'api'))
  .filter((f) => f.endsWith('.js') && !f.startsWith('_') && f !== 'db-client.js' && f !== 'db-wake.js')
  .map((f) => f.replace(/\.js$/, ''));
const adapterCode = fs.readFileSync(path.join(pkgDir, 'functions/api/[[path]].js'), 'utf8');
const missingInAdapter = apiFiles.filter((name) => !adapterCode.includes(`'${name}':`));
if (missingInAdapter.length) throw new Error('Routes API absentes de l’adaptateur Cloudflare : ' + missingInAdapter.join(', '));
console.log(`Adaptateur Cloudflare couvre les ${apiFiles.length} routes API publiques.`);

// Vérifier explicitement les 3 photographies de secours distinctes présentes dans public/ et dist/
const posterHashes = [1, 2, 3].map((i) => {
  const p1 = path.join(pkgDir, 'public/images', `hero-poster-${i}.jpg`);
  const p2 = path.join(pkgDir, 'dist/images', `hero-poster-${i}.jpg`);
  for (const p of [p1, p2]) {
    if (!fs.existsSync(p) || fs.statSync(p).size < 1000) throw new Error('Photographie de secours manquante : ' + p);
  }
  return crypto.createHash('sha256').update(fs.readFileSync(p1)).digest('hex');
});
if (new Set(posterHashes).size !== 3) throw new Error('Les 3 photographies de secours ne sont pas distinctes.');

// CHECKSUMS.sha256 sur tous les fichiers (chemins relatifs à la racine du ZIP)
const allFiles = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else allFiles.push(full);
  }
};
walk(pkgDir);
const sums = allFiles.sort().map((f) => {
  const rel = path.relative(pkgDir, f).split(path.sep).join('/');
  return `${crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')}  ${rel}`;
});
fs.writeFileSync(path.join(pkgDir, 'CHECKSUMS.sha256'), sums.join('\n') + '\n');

// ZIP déterministe à plat (entrées directement à la racine : package.json, package-lock.json, .env.example, …)
if (fs.existsSync(outZip)) fs.unlinkSync(outZip);
const py = `
import zipfile, os, sys
pkg = sys.argv[1]
out = sys.argv[2]
items = []
for base, dirs, files in os.walk(pkg):
    for fn in files:
        full = os.path.join(base, fn)
        rel = os.path.relpath(full, pkg).replace(os.sep, '/')
        items.append((rel, full))
with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for rel, full in sorted(items):
        zi = zipfile.ZipInfo(rel, date_time=(2027, 1, 1, 0, 0, 0))
        zi.compress_type = zipfile.ZIP_DEFLATED
        zi.external_attr = (0o644 & 0xFFFF) << 16
        with open(full, 'rb') as f:
            data = f.read()
        z.writestr(zi, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
`;
execFileSync('python3', ['-c', py, pkgDir, outZip]);
const stat = fs.statSync(outZip);

// Vérification bloquante de l’archive produite
execFileSync('node', [path.join(root, 'scripts', 'verify-export.mjs'), outZip], { stdio: 'inherit' });
const zipHash = crypto.createHash('sha256').update(fs.readFileSync(outZip)).digest('hex');
fs.writeFileSync(path.join(root, 'aime-launch-export.zip.sha256'), `${zipHash}  aime-launch-export.zip\n`);

// Copies téléchargeables identiques (hors staging donc jamais imbriquées)
for (const destDir of [path.join(root, 'public', 'downloads'), path.join(root, 'dist', 'downloads')]) {
  fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(outZip, path.join(destDir, 'aime-launch-export.zip'));
  fs.copyFileSync(path.join(root, 'aime-launch-export.zip.sha256'), path.join(destDir, 'aime-launch-export.zip.sha256'));
}

console.log(`Archive complète (racine ZIP à plat) générée : ${outZip} — ${stat.size} octets — ${allFiles.length + 1} fichiers`);
console.log(`SHA-256 : ${zipHash}`);
