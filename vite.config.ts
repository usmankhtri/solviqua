import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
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
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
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
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-icons',
                test: /node_modules[\\/]lucide-react[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-pdf',
                test: /node_modules[\\/]pdf-lib[\\/]/,
                priority: 24,
              },
              {
                name: 'catalog-p1-p3',
                test: /src[\\/]lib[\\/]phase[1-3]Catalog\.ts/,
                priority: 20,
              },
              {
                name: 'catalog-p4-p6',
                test: /src[\\/]lib[\\/]phase[4-6]Catalog\.ts/,
                priority: 20,
              },
              {
                name: 'catalog-p7-p10',
                test: /src[\\/]lib[\\/]phase(7|8|9|10)Catalog\.ts/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    server: {
      // Disable HMR WebSocket inside Cloud Run preview proxy so /@vite/client never throws WebSocket errors.
      hmr: false,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
