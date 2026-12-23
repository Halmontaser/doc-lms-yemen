/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'katex' {
  export interface KatexOptions {
    displayMode?: boolean;
    throwOnError?: boolean;
    strict?: boolean | 'ignore' | 'warn' | 'error';
    trust?: boolean;
    maxSize?: number;
    maxExpand?: number;
  }
  const katex: {
    renderToString(tex: string, options?: KatexOptions): string;
  };
  export default katex;
}
declare module 'katex/dist/katex.min.css';
