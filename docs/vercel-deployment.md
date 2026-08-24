# Vercel Deployment

The LMS repository is configured as a Vite static deployment through `vercel.json`. Once the repository is connected to a Vercel project, deployments should be configured to track the `main` branch so every merged change produces a new production deployment.

| Deployment setting | Value |
| --- | --- |
| Framework | Vite |
| Install command | `npm install --ignore-scripts` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Production branch | `main` |

## Connection Steps

In Vercel, import the `harbypeace/lms_yemen` repository, select `main` as the production branch, and retain the repository’s `vercel.json` settings. Configure the same non-secret public build values already used by the LMS as Vercel environment variables if the production project needs overrides. Never add Supabase service keys, R2 write credentials, or model API keys to the Vite client environment.

The requested Vercel integration was available but its enablement suggestion was not accepted in this session, so the repository has been prepared for continuous deployment without creating or modifying a remote Vercel project. Once the repository is linked in Vercel, its Git integration will deploy future merges from `main` automatically.
