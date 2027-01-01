#!/usr/bin/env node
// Vérifie une archive aime-launch-export.zip (fichier effectivement remis ou téléchargé — racine ZIP à plat).
// Usage : node scripts/verify-export.mjs [chemin.zip] [--require-videos]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const requireVideos = args.includes('--require-videos');
const zipArg = args.find((a) => !a.startsWith('--')) || 'aime-launch-export.zip';
const zipPath = path.resolve(zipArg);

if (!fs.existsSync(zipPath)) {
  console.error('Archive absente :', zipPath);
  process.exit(1);
}
const stat = fs.statSync(zipPath);
const hash = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');

const pyCheck = `
import zipfile, json, sys, re, hashlib
zp = sys.argv[1]
with zipfile.ZipFile(zp) as z:
    bad = z.testzip()
    if bad is not None:
        print(json.dumps({"fatal": "CRC corrompu sur " + bad})); sys.exit(0)
    names = set(z.namelist())
    required = [
        'package.json', 'package-lock.json', '.env.example', '.gitignore', '.gitattributes', '.node-version',
        'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json', 'vite.config.ts', 'index.html', 'vercel.json',
        'scripts/build-export.mjs', 'scripts/verify-export.mjs', 'scripts/verify-server-security.mjs',
        'scripts/install-hero-videos.mjs', 'scripts/fetch-hero-videos.mjs',
        'api/db-client.js', 'api/db-wake.js', 'api/auth-otp.js', 'api/personal-profile.js', 'api/feedback.js',
        'api/hero-videos-status.js', 'api/workspaces.js', 'api/launch.js', 'api/launch-admin.js',
        'api/personal-workspaces.js', 'api/cadran-access.js', 'api/contacts.js', 'api/tasks.js', 'api/budget-items.js',
        'api/vendors.js', 'api/loan-scenarios.js', 'api/media.js', 'api/aime.js', 'api/upload.js', 'api/workspace.js',
        'functions/api/[[path]].js', 'functions/_middleware.js', 'middleware.js', 'wrangler.toml',
        'supabase/migrations/000_schema_initial.sql', 'supabase/migrations/001_launch_public.sql',
        'supabase/migrations/002_existing_tables_rls.sql', 'supabase/migrations/003_wedding_members_and_auth.sql',
        'supabase/migrations/004_user_profiles_auth_feedback.sql', 'supabase/migrations/005_enable_rls_and_lock_privileges.sql',
        'scripts/verify-live-rls.mjs', '.github/workflows/deploy-cloudflare-pages.yml',
        '.github/workflows/ci-build.yml',
        'public/fonts/outfit-latin.woff2', 'dist/fonts/outfit-latin.woff2',
        'public/images/hero-wedding.webp', 'public/images/universal-team.webp', 'public/images/device-float.webp',
        'public/images/intergenerational.webp', 'public/images/album-bouquet.jpg', 'public/images/album-cake.jpg',
        'public/images/album-rings.jpg', 'public/images/album-table.jpg',
        'public/images/os-wallpaper.jpg', 'dist/images/os-wallpaper.jpg',
        'public/images/hero-poster-1.jpg', 'public/images/hero-poster-2.jpg', 'public/images/hero-poster-3.jpg',
        'dist/images/hero-poster-1.jpg', 'dist/images/hero-poster-2.jpg', 'dist/images/hero-poster-3.jpg',
        'public/videos/manifest.json', 'dist/index.html', 'dist/_redirects',
        'README.md', 'docs/DEPLOIEMENT-CLOUDFLARE-PRODUCTION.md', 'docs/RAPPORT-FINALISATION-PRODUCTION.md', 'docs/LIVRAISON-FINALE-VERIFICATIONS.md',
    ]
    missing = [r for r in required if r not in names]
    env_files = [n for n in names if n.split('/')[-1] == '.env' or n.split('/')[-1].startswith('.env.') and n.split('/')[-1] != '.env.example' or n.split('/')[-1].startswith('.dev.vars') or 'node_modules/' in n]
    zips_inside = [n for n in names if n.endswith('.zip')]
    env_ex = z.read('.env.example').decode('utf-8', 'ignore')
    real_urls = re.findall(r'https://(?!VOTRE-PROJET\\.supabase\\.co)[a-z0-9]{20}\\.supabase\\.co', env_ex)
    real_key_leak = ('eyJhbGciOiJIUzI1NiIs' in env_ex) or ('sb_secret_' in env_ex) or bool(real_urls)
    arena_bad = []
    dist_html = z.read('dist/index.html').decode('utf-8', 'ignore')
    for k in ('data-arena-recording', 'data-element-picker', 'rrweb', 'data-source-loc'):
        if k in dist_html: arena_bad.append(k)
    for n in names:
        if n.startswith('dist/assets/') and n.endswith('.js'):
            t = z.read(n).decode('utf-8', 'ignore')
            for k in ('data-arena-recording', 'data-element-picker', 'data-source-loc'):
                if k in t: arena_bad.append(n + ':' + k)
            if 'SUPABASE_SERVICE_ROLE_KEY=' in t and 'sk-' in t: arena_bad.append('service-role-value:' + n)
    lock_ok = False
    try:
        l = json.loads(z.read('package-lock.json'))
        p = json.loads(z.read('package.json'))
        lock_ok = isinstance(l, dict) and 'packages' in l and l.get('packages', {}).get('', {}).get('name') == p.get('name')
    except Exception:
        lock_ok = False
    # 3 posters distincts vérifiés par hash SHA-256 dans le ZIP
    poster_bytes = [z.read(f'public/images/hero-poster-{i}.jpg') for i in (1,2,3)] if all(f'public/images/hero-poster-{i}.jpg' in names for i in (1,2,3)) else []
    posters_distinct = len(poster_bytes) == 3 and all(len(b) > 1000 and b[0] == 255 and b[1] == 216 for b in poster_bytes) and len({hashlib.sha256(b).hexdigest() for b in poster_bytes}) == 3
    posters_in_dist = all(f'dist/images/hero-poster-{i}.jpg' in names for i in (1,2,3))
    # Adapter couvre les 18 routes publiques
    adapter_txt = z.read('functions/api/[[path]].js').decode('utf-8') if 'functions/api/[[path]].js' in names else ''
    public_routes = ['aime','auth-otp','budget-items','cadran-access','contacts','feedback','hero-videos-status','launch','launch-admin','loan-scenarios','media','personal-profile','personal-workspaces','tasks','upload','vendors','workspace','workspaces']
    adapter_missing = [r for r in public_routes if ("'%s':" % r) not in adapter_txt]
    hero_files = [f'public/videos/hero-{i}.mp4' for i in (1,2,3)]
    hero_present = [h for h in hero_files if h in names]
    hero_bytes = sum(len(z.read(h)) for h in hero_present)
    hero_sizes_match = all(len(z.read(f'public/videos/hero-{i+1}.mp4')) == expected for i, expected in enumerate([2571980, 2552433, 2626127])) if len(hero_present) == 3 else False
    manifest_json = json.loads(z.read('public/videos/manifest.json')) if 'public/videos/manifest.json' in names else {}
    local_ready_slides = [v for v in manifest_json.get('videos', []) if v.get('localReady')]
    emb_ok = True
    for v in local_ready_slides:
        lf = str(v.get('localFile', '')).lstrip('/')  # ex. videos/hero-2.mp4
        zp_pub = 'public/' + lf
        zp_dist = 'dist/' + lf
        if zp_pub not in names or zp_dist not in names:
            emb_ok = False
            continue
        b_pub = z.read(zp_pub)
        b_dist = z.read(zp_dist)
        if len(b_pub) != int(v.get('verifiedBytes', -1)) or b_pub != b_dist or hashlib.sha256(b_pub).hexdigest() != v.get('sha256'):
            emb_ok = False
        poster = str(v.get('poster', '')).lstrip('/')
        if not poster or ('public/' + poster) not in names or ('dist/' + poster) not in names:
            emb_ok = False
    src_tsx = [n for n in names if n.startswith('src/') and (n.endswith('.tsx') or n.endswith('.ts') or n.endswith('.css'))]
    docs = [n for n in names if n.startswith('docs/') and n.endswith('.md')]
    gitignore_txt = z.read('.gitignore').decode('utf-8') if '.gitignore' in names else ''
    print(json.dumps({
        "fatal": None, "missing": missing, "env_files": env_files, "zips_inside": zips_inside,
        "real_key_leak": real_key_leak, "arena_bad": arena_bad[:5], "lockfile_ok": lock_ok,
        "fallbackPostersDistinct": posters_distinct and posters_in_dist,
        "adapterMissingRoutes": adapter_missing,
        "gitignoreProtectsSecrets": ('.env' in gitignore_txt and '.dev.vars' in gitignore_txt and '!.env.example' in gitignore_txt),
        "entries": len(names), "src_count": len(src_tsx), "docs_count": len(docs),
        "heroMp4Included": len(hero_present), "heroMp4Bytes": hero_bytes,
        "embeddedVerifiedMp4Count": len(local_ready_slides), "embeddedVerifiedMp4Ok": bool(local_ready_slides) and emb_ok,
        "originalVideosComplete": len(hero_present) == 3 and hero_sizes_match and hero_bytes == 7750540,
    }))
`;
const info = JSON.parse(execFileSync('python3', ['-c', pyCheck, zipPath], { encoding: 'utf8' }).trim());
const codeOk = !info.fatal
  && info.missing.length === 0
  && info.env_files.length === 0
  && info.zips_inside.length === 0
  && !info.real_key_leak
  && info.arena_bad.length === 0
  && info.lockfile_ok
  && info.fallbackPostersDistinct
  && (info.embeddedVerifiedMp4Count === 0 || info.embeddedVerifiedMp4Ok)
  && info.adapterMissingRoutes.length === 0
  && info.gitignoreProtectsSecrets
  && info.src_count >= 40
  && stat.size >= 1_500_000;
const ok = codeOk && (!requireVideos || info.originalVideosComplete);
const report = {
  file: zipPath, sizeBytes: stat.size, sha256: hash,
  codeArchiveComplete: codeOk, fallbackPostersDistinct: info.fallbackPostersDistinct,
  adapterMissingRoutes: info.adapterMissingRoutes, originalVideosComplete: info.originalVideosComplete,
  heroMp4Included: info.heroMp4Included, embeddedVerifiedMp4Count: info.embeddedVerifiedMp4Count, embeddedVerifiedMp4Ok: info.embeddedVerifiedMp4Ok, requireVideos, ok, ...info,
};
console.log(JSON.stringify(report, null, 2));
process.exit(ok ? 0 : 1);
