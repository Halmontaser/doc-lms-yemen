import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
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
          start_url: '/',
          scope: '/',
          theme_color: '#0a1628',
          background_color: '#020617',
          display: 'standalone',
          orientation: 'portrait',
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
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10 MB limit
          // Precache ONLY the core app shell
          globPatterns: [
            '**/*.{js,css,ico,svg,woff2}',
            'index.html',
          ],
          globIgnores: [
            'courses/**',
            'static-courses/**',
            '**/classrooms/**',
            '**/*.map',
            '**/*.json'
          ],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              // On-demand Course HTML lessons (StaleWhileRevalidate)
              urlPattern: /^\/courses\/.*\.html$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'courses-html-cache',
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Course asset files (CacheFirst)
              urlPattern: /^\/courses\/.*\/assets\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'courses-assets-cache',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Interactive Classrooms API / Cloudflare Pages Player (StaleWhileRevalidate)
              urlPattern: /^\/api\/classrooms\/.*|^https:\/\/.*\.pages\.dev\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'classrooms-player-cache',
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Cache course CSV cache with StaleWhileRevalidate for instant load + background update
              urlPattern: /^\/courses_data\.csv$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'courses-csv-cache',
                expiration: {
                  maxEntries: 1,
                  maxAgeSeconds: 60 * 60 * 24 * 7, // 7 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Cache static course JSONs on-demand when requested
              urlPattern: /^\/static-courses\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'static-courses-cache',
                expiration: {
                  maxEntries: 500,
                  maxAgeSeconds: 60 * 60 * 24 * 60, // 60 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // R2 Cloudflare Image and Media Assets
              urlPattern: /^https:\/\/.*\.r2\.dev\/.*\.(webp|png|jpg|jpeg|svg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'r2-images-cache',
                expiration: {
                  maxEntries: 600,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // General App Images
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
            },
            {
              // Google Fonts & Web Font Assets (CacheFirst)
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              // Supabase REST Queries - NetworkFirst with 4s timeout & 7-day cache for offline resilience
              urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/.*/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'supabase-api-cache',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 7, // 7 days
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
      'process.env.VITE_WORKER_URL': JSON.stringify(env.VITE_WORKER_URL || 'https://lesson-viewer.abduh-merzah.workers.dev'),
      'process.env.VITE_CLOUDFLARE_PAGES_URL': JSON.stringify(env.VITE_CLOUDFLARE_PAGES_URL || 'https://courseviewer.lms-yemen.com'),
      'window.VITE_R2_PUBLIC_URL': JSON.stringify(env.VITE_R2_PUBLIC_URL || env.R2_PUBLIC_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev'),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
              if (id.includes('motion') || id.includes('framer-motion')) {
                return 'vendor-motion';
              }
              if (id.includes('@supabase')) {
                return 'vendor-supabase';
              }
              if (id.includes('shiki')) {
                return 'vendor-shiki';
              }
              if (id.includes('echarts') || id.includes('zrender')) {
                return 'vendor-charts';
              }
              if (id.includes('mathjax') || id.includes('katex')) {
                return 'vendor-math';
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
        '/api/course-v2': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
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
