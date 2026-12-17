import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    define: { __BAGABAY_CLIENT__: 'true' },
    plugins: [
      react(),
      tailwindcss(),
      // Fail the build if a server module or private CRM implementation
      // would be included in a public browser chunk.
      {
        name: 'check-browser-boundaries',
        apply: 'build',
        generateBundle(_, bundle) {
          for (const entry of Object.values(bundle)) {
            if (entry.type !== 'chunk') continue;
            for (const id of entry.moduleIds) {
              const file = path.relative(import.meta.dirname, id).replaceAll('\\', '/');
              if (/^(?:server\.ts$|server\/|worker\/)/.test(file)) this.error('Server module in browser build: ' + file);
              if (/^src\/(?:admin\/.*\.tsx?$|components\/Admin(?:CrmView|ProductModal)\.tsx$)/.test(file)
                && !/^assets\/AdminCrmView-[\w-]+\.js$/.test(entry.fileName)) this.error('Private CRM module in public build: ' + file);
            }
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {
              recursive: true,
              filter: source => {
                const file = path.relative(srcAssets, source);
                return !file || file === 'images' || /^images[/\\][\w-]+\.(?:jpe?g|png|webp|avif)$/i.test(file);
              },
            });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      sourcemap: false,
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
