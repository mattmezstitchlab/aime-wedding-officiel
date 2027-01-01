#!/usr/bin/env node
// Point d’entrée historique conservé : délègue au script unique install-hero-videos.mjs.
// Sans argument : tente le téléchargement depuis Google Drive (--download) dans l’ordre imposé du manifeste.
// Avec arguments : attend 3 chemins locaux (Attire Muse, Portrait Photographer, Ceremony Vows).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const finalArgs = args.length ? args : ['--download'];
const r = spawnSync(process.execPath, [path.join(here, 'install-hero-videos.mjs'), ...finalArgs], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
