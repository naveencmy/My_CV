import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Inlines emitted CSS assets directly into index.html during production builds
 * to eliminate render-blocking stylesheet network requests on initial paint.
 */
function inlineBuiltCssPlugin() {
  return {
    name: 'inline-built-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || typeof htmlAsset.source !== 'string') return;

      let html = htmlAsset.source;
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (!fileName.endsWith('.css') || asset.type !== 'asset') continue;

        const escapedPath = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkRe = new RegExp(
          `<link\\b[^>]*href=["']/?${escapedPath}["'][^>]*>\\s*`,
          'i'
        );
        if (linkRe.test(html)) {
          const css = String(asset.source).trim();
          html = html.replace(linkRe, `<style>${css}</style>\n  `);
          delete bundle[fileName];
        }
      }
      htmlAsset.source = html;
    },
  };
}

export default defineConfig({
  plugins: [react(), inlineBuiltCssPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true,
    allowedHosts: [
      'poncho-wispy-hardy.ngrok-free.dev',
      '.ngrok-free.dev',
      '.ngrok-free.app',
      '.ngrok.io',
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('preload-helper') ||
            id.includes('commonjsHelpers') ||
            id.includes('/node_modules/react/') ||
            id.includes('\\node_modules\\react\\') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('\\node_modules\\react-dom\\') ||
            id.includes('/node_modules/scheduler/') ||
            id.includes('\\node_modules\\scheduler\\')
          ) {
            return 'react-vendor';
          }
          if (
            id.includes('/node_modules/three/') ||
            id.includes('\\node_modules\\three\\') ||
            id.includes('/node_modules/@react-three/') ||
            id.includes('\\node_modules\\@react-three\\')
          ) {
            return 'three';
          }
          if (
            id.includes('/node_modules/framer-motion/') ||
            id.includes('\\node_modules\\framer-motion\\') ||
            id.includes('/node_modules/lenis/') ||
            id.includes('\\node_modules\\lenis\\')
          ) {
            return 'motion';
          }
          return undefined;
        },
      },
    },
  },
});
