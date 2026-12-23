import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { sentryVitePlugin } from '@sentry/vite-plugin';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const mathjaxPkgPath = path.resolve(__dirname, 'node_modules/mathjax-full/package.json');
const mathjaxVersion = fs.existsSync(mathjaxPkgPath)
  ? JSON.parse(fs.readFileSync(mathjaxPkgPath, 'utf8')).version || '3.2.1'
  : '3.2.1';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    base: mode === 'mobile' ? './' : '/',
    plugins: [
      {
        name: 'course-path-rewrite',
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url && req.url.startsWith('/course/')) {
              req.url = req.url.replace(/^\/course\//, '/courses/');
            }
            next();
          });
        }
      },
      react(), 
      tailwindcss(),
      {
        name: 'exclude-courses-from-mobile-build',
        closeBundle() {
          if (mode === 'mobile' || env.VITE_APP_EDITION === 'mobile_client') {
            const distCourses = path.resolve(__dirname, 'dist/courses');
            if (fs.existsSync(distCourses)) {
              fs.rmSync(distCourses, { recursive: true, force: true });
              console.log('[Mobile Build] Stripped dist/courses from mobile bundle (~200MB saved)');
            }
            // Strip any heavy APKs or binaries copied from public
            const distApk = path.resolve(__dirname, 'dist/lms-yemen-expo.apk');
            if (fs.existsSync(distApk)) {
              fs.rmSync(distApk, { force: true });
              console.log('[Mobile Build] Stripped dist/lms-yemen-expo.apk from mobile bundle (~58MB saved)');
            }
          }
        }
      },
      VitePWA({
        registerType: 'autoUpdate',
        devOptions: {
          enabled: true
        },
        manifest: {
          name: 'المدرسة الرقمية الذكية | Smart Digital School',
          short_name: 'Nexus LMS',
          description: 'منصة تعليمية تفاعلية متكاملة',
          start_url: '/',
          scope: '/',
          theme_color: '#0a1628',
          background_color: '#020617',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
          orientation: 'portrait',
          dir: 'rtl',
          lang: 'ar',
          categories: ['education', 'books'],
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
          // Precache ONLY the core app shell for lightning-fast cold launch
          globPatterns: [
            'index.html',
            'manifest.webmanifest',
            'assets/index-*.{js,css}',
            'assets/vendor-react-*.js',
            'assets/vendor-icons-*.js',
            'assets/vendor-utils-*.js',
            'assets/workbox-window*.js',
            '*.{png,svg,ico,gif}',
          ],
          globIgnores: [
            'courses/**',
            'static-courses/**',
            '**/classrooms/**',
            '**/*.map',
            '**/*.json',
          ],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              // Lazy-loaded routes and code-split chunks (StaleWhileRevalidate)
              urlPattern: /\/assets\/.*\.js$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'app-dynamic-chunks-cache',
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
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
              urlPattern: /^\/api\/classrooms\/.*|^https:\/\/.*\.pages\.dev\/.*|^https:\/\/courseviewer\.lms-yemen\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'classrooms-player-cache',
                expiration: {
                  maxEntries: 100,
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
              // R2 Cloudflare Image and Media Assets (WebP pages, diagrams, audio voiceovers, JSON manifests)
              urlPattern: /^https:\/\/.*\.r2\.dev\/.*\.(webp|png|jpg|jpeg|svg|mp3|m4a|wav|json)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'r2-images-cache',
                expiration: {
                  maxEntries: 1200,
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
      'window.__CONTENT_SIGNING_MODE__': JSON.stringify(env.CONTENT_SIGNING_MODE || 'off'),
      'PACKAGE_VERSION': JSON.stringify(mathjaxVersion),
    },
    optimizeDeps: {
      esbuildOptions: {
        define: {
          PACKAGE_VERSION: JSON.stringify(mathjaxVersion),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    esbuild: (mode === 'production' || mode === 'mobile') ? { drop: ['console', 'debugger'] } : undefined,
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalized = id.replace(/\\/g, '/');
            if (normalized.includes('/node_modules/')) {
              // 1. Icons - must precede react check
              if (normalized.includes('/node_modules/lucide-react/')) {
                return 'vendor-icons';
              }
              // 2. React Core & Routing
              if (
                normalized.includes('/node_modules/react/') || 
                normalized.includes('/node_modules/react-dom/') || 
                normalized.includes('/node_modules/react-router/') || 
                normalized.includes('/node_modules/react-router-dom/')
              ) {
                return 'vendor-react';
              }
              // 3. Animation Engine
              if (normalized.includes('/node_modules/motion/') || normalized.includes('/node_modules/framer-motion/')) {
                // Renamed from 'vendor-motion' to bust a stale Cloudflare CDN cache entry (HTML served for that asset URL)
                return 'vendor-motion2';
              }
              // 4. Supabase Client
              if (normalized.includes('/node_modules/@supabase/')) {
                return 'vendor-supabase';
              }
              // 5. Code Syntax & Math Rendering
              if (normalized.includes('/node_modules/shiki/')) {
                return 'vendor-shiki';
              }
              if (normalized.includes('/node_modules/mathjax') || normalized.includes('/node_modules/katex/')) {
                return 'vendor-math';
              }
              // 6. Data Visualization & Charts
              if (normalized.includes('/node_modules/echarts/') || normalized.includes('/node_modules/zrender/')) {
                return 'vendor-charts';
              }
              // 7. Generative AI SDK
              if (normalized.includes('/node_modules/@google/genai/')) {
                return 'vendor-genai';
              }
              // 8. Heavy Utilities (Canvas, Confetti, Zip)
              if (normalized.includes('/node_modules/html2canvas-pro/') || normalized.includes('/node_modules/html-to-image/')) {
                return 'vendor-canvas';
              }
              if (normalized.includes('/node_modules/jszip/')) {
                return 'vendor-zip';
              }
              if (normalized.includes('/node_modules/canvas-confetti/')) {
                return 'vendor-confetti';
              }
              // 9. Class utilities & colors
              if (
                normalized.includes('/node_modules/clsx/') || 
                normalized.includes('/node_modules/tailwind-merge/') || 
                normalized.includes('/node_modules/tinycolor2/')
              ) {
                return 'vendor-utils';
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
        '/api/moe-supervision': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/api/deeptutor': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/api/ai': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
        '/api/question-bank': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  };
});
