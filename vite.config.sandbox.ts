import baseConfig from './vite.config.ts';
import ts from 'typescript';

// Sandbox-only build config: same as vite.config.ts, but WITHOUT anything that spawns.
//  - PWA/workbox and @vitejs/plugin-react are dropped
//  - esbuild is disabled; TypeScript transpileModule does TS/TSX -> JS (jsx: react-jsx)
//  - minify/cssMinify off
function pluginName(p: any): string {
  if (!p) return '';
  if (Array.isArray(p)) return p.map((x: any) => (x && x.name) || '').join(',');
  return String(p.name || '');
}

const pwaStub = {
  name: 'sandbox-pwa-stub',
  resolveId(id: string) {
    if (id === 'virtual:pwa-register' || id === 'virtual:pwa-register/react') return '\0virtual:pwa-register';
    return null;
  },
  load(id: string) {
    if (id === '\0virtual:pwa-register') {
      return "export function registerSW(){ return async function(){}; }\nexport const useRegisterSW = () => ({ needRefresh: [false], offlineReady: [false], updateServiceWorker: async () => {} });";
    }
    return null;
  },
};

const tsTransform = {
  name: 'sandbox-ts-transform',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!/\.tsx?($|\?)/.test(id)) return null;
    const out = ts.transpileModule(code, {
      fileName: id,
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        isolatedModules: true,
        esModuleInterop: true,
        useDefineForClassFields: true,
        experimentalDecorators: true,
      },
    });
    return { code: out.outputText, map: null };
  },
};

export default async (env: any) => {
  const cfg: any = typeof baseConfig === 'function' ? await (baseConfig as any)(env) : baseConfig;
  cfg.plugins = (cfg.plugins || []).filter((p: any) => {
    const n = pluginName(p).toLowerCase();
    return !n.includes('pwa') && !n.includes('react');
  });
  cfg.esbuild = false;
  cfg.build = cfg.build || {};
  cfg.build.minify = false;
  cfg.build.cssMinify = false;
  cfg.plugins.push(pwaStub);
  cfg.plugins.push(tsTransform);
  return cfg;
};