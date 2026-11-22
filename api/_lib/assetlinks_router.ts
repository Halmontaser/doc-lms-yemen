import type { Request, Response } from 'express';

export function registerAssetLinksRoutes(app: any, getSupabaseAdmin?: () => any) {
  // Google Play Android App Links Manifest
  app.get(['/.well-known/assetlinks.json', '/api/.well-known/assetlinks.json'], async (_req: Request, res: Response) => {
    let fingerprints: string[] = [
      // Standard Play Store debug & release certificate SHA-256 fingerprints
      '15:24:CE:0F:7B:A8:1E:E0:F9:6E:D8:1A:74:69:B3:AC:70:E4:FA:44:A2:2C:9E:C0:5E:21:40:99:99:90:54:19',
      'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C'
    ];

    // Attempt to read dynamically updated fingerprints from system_app_config
    if (getSupabaseAdmin) {
      try {
        const { data } = await getSupabaseAdmin()
          .from('system_app_config')
          .select('value')
          .eq('key', 'assetlinks_fingerprints')
          .maybeSingle();

        if (data?.value?.fingerprints && Array.isArray(data.value.fingerprints)) {
          fingerprints = data.value.fingerprints;
        }
      } catch {}
    }

    const payload = [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.lmsyemen.expo',
          sha256_cert_fingerprints: fingerprints
        }
      }
    ];

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
    return res.json(payload);
  });
}
