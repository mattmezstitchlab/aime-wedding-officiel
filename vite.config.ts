import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Retire des fichiers HTML compilés les scripts d’édition et d’enregistrement propres à Arena
// (même si la plateforme réinjecte des balises dans index.html à la racine).
function stripArenaScripts(): Plugin {
  return {
    name: 'strip-arena-scripts',
    transformIndexHtml(html) {
      return html
        .replace(/\s*<script data-arena-recording="true">[\s\S]*?<\/script>/g, '')
        .replace(/\s*<script data-element-picker[^>]*>[\s\S]*?<\/script>/g, '');
    },
  };
}

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const plugins = [react(), tailwindcss(), stripArenaScripts()];
  // Tags d’inspection source réservés au développement — jamais dans la version de production.
  if (mode === 'development') {
    try {
      // @ts-ignore — fichier optionnel propre à l’environnement local
      const m = await import('./.vite-source-tags.js');
      if (m?.sourceTags) plugins.push(m.sourceTags());
    } catch {}
  }

  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_']);
  const processEnvDefines: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value);
  }

  return {
    plugins,
    server: { host: true, allowedHosts: true as const },
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
  };
})
