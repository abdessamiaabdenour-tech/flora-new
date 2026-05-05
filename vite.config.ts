import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';
import { resolve } from 'path';
import { viteStaticCopy } from 'vite-plugin-static-copy';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    legacy({
      targets: ['defaults', 'Safari >= 12', 'iOS >= 12', 'Chrome >= 64'],
      additionalLegacyPolyfills: ['regenerator-runtime/runtime'],
    }),
    viteStaticCopy({
      targets: [
        {
          src: 'public/.htaccess',
          dest: '.',
        },
      ],
    }),
  ],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        product: resolve(__dirname, 'product.html'),
        admin: resolve(__dirname, 'admin.html'),
        tracking: resolve(__dirname, 'tracking.html'),
        loginflora: resolve(__dirname, 'loginflora.html'),
      },
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'ui-vendor': ['lucide-react', 'framer-motion'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'editor-vendor': ['react-quill'],
        }
      }
    },
    chunkSizeWarningLimit: 1000,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
  },
  server: {
    proxy: {
      // Proxy ZR Express API requests to avoid CORS issues
      '/zr-api': {
        target: 'https://api.zrexpress.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/zr-api/, '/api'),
        secure: true,
      },
    },
  },
});