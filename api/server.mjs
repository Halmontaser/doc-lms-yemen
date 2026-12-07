// Placeholder overwritten on Vercel by `npm run build:vercel` (`esbuild api/index.ts -> api/server.mjs`)
export default function handler(_req, res) {
  res.status(503).json({ error: 'API bundle not built' });
}
