import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(), 
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        devOptions: {
          enabled: true
        },
        manifest: {
          name: 'المنهج التفاعلي الذكي | Smart Interactive Curriculum',
          short_name: 'Nexus LMS',
          description: 'منصة تعليمية تفاعلية متكاملة',
          theme_color: '#0a1628',
          background_color: '#F8FAFC',
          display: 'standalone',
          icons: [
            {
              src: '/logo.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any maskable'
            },
            {
              src: '/logo.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10 MB
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpeg,jpg,json}'],
          runtimeCaching: [
            {
              urlPattern: /^\/static-courses\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'static-courses-cache',
                expiration: {
                  maxEntries: 1000,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 365 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'images-cache',
                expiration: {
                  maxEntries: 500,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            }
          ]
        }
      })
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL),
      'process.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY),
      'process.env.SUPABASE_KEY': JSON.stringify(env.SUPABASE_KEY || env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY),
      'process.env.VITE_R2_PUBLIC_URL': JSON.stringify(env.VITE_R2_PUBLIC_URL || env.R2_PUBLIC_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev'),
      'process.env.VITE_R2_CLASSROOM_BUCKET_URL': JSON.stringify(env.VITE_R2_CLASSROOM_BUCKET_URL || 'https://pub-cbd581fe2d9b4424a5d3855a7a5d13a2.r2.dev'),
      'process.env.VITE_R2_IMAGE_BUCKET_URL': JSON.stringify(env.VITE_R2_IMAGE_BUCKET_URL || 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev'),
      'process.env.VITE_R2_HTML_BUCKET_URL': JSON.stringify(env.VITE_R2_HTML_BUCKET_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev'),
      'window.VITE_R2_PUBLIC_URL': JSON.stringify(env.VITE_R2_PUBLIC_URL || env.R2_PUBLIC_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev'),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@courseviewer': path.resolve(__dirname, 'vendor/courseviewer'),
        '@openmaic/viewer': path.resolve(__dirname, 'vendor/openmaic/viewer/index.js'),
        '@openmaic/dsl': path.resolve(__dirname, 'vendor/openmaic/dsl/index.js'),
        '@openmaic/renderer': path.resolve(__dirname, 'vendor/openmaic/renderer/index.js'),
      },
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
                return 'vendor-react';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('motion')) {
                return 'vendor-motion';
              }
              if (id.includes('@supabase')) {
                return 'vendor-supabase';
              }
            }
          },
        },
        onwarn(warning, defaultHandler) {
          if (warning.code === 'SOURCEMAP_ERROR') return;
          defaultHandler(warning);
        }
      }
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      allowedHosts: process.env.VITE_ALLOWED_HOST ? [process.env.VITE_ALLOWED_HOST] : undefined,
      proxy: {
        '/api/courses2': {
          target: 'http://localhost:5173',
          changeOrigin: true,
        },
        '/api/printed-pages': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/api/classrooms': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  };
});
