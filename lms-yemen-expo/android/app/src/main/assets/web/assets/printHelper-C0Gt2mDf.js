import{i as A,w as T,P as h,t as y}from"./index-CRR72Xql.js";const w=1500,M=1e3,E=30,L=3e4,_=800,x=24*1024,R=96,I=24*1024;function C(t){return String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function k(t){if(!t)return"";const e=t.trim();if(!e||e.startsWith("data:")||e.startsWith("blob:")||e.startsWith("http://")||e.startsWith("https://"))return e;if(e.startsWith("file:///")){const n=e.match(/file:\/\/\/(?:android_asset\/web\/)?(.+)$/i);if(n&&n[1])return`${h}/${n[1].replace(/^\/+/,"")}`}const o=y(e);if(o.startsWith("http://")||o.startsWith("https://")||o.startsWith("data:"))return o;const d=o.replace(/^\.\//,"").replace(/^\/+/,"");return`${h}/${d}`}function N(){return new Promise(t=>{typeof window<"u"&&typeof window.requestAnimationFrame=="function"?window.requestAnimationFrame(()=>t()):setTimeout(t,16)})}async function S(t){if(typeof document>"u")return null;const e=document.getElementById(t);if(e)return e;const o=Date.now();for(let d=0;d<E&&!(Date.now()-o>=M);d++){await N();const n=document.getElementById(t);if(n)return n}return document.getElementById(t)}async function W(t){var o;const e=[];try{const d=(o=document==null?void 0:document.fonts)==null?void 0:o.ready;d&&typeof d.then=="function"&&e.push(Promise.race([d.then(()=>{}).catch(()=>{}),new Promise(n=>setTimeout(n,w))]))}catch{}try{const n=Array.from(t.querySelectorAll("img")||[]).filter(a=>a&&a.complete===!1);if(n.length>0){const a=Promise.all(n.map(r=>new Promise(c=>{if(typeof r.addEventListener!="function"){c();return}const s=()=>{var l,i;(l=r.removeEventListener)==null||l.call(r,"load",s),(i=r.removeEventListener)==null||i.call(r,"error",s),c()};r.addEventListener("load",s,{once:!0}),r.addEventListener("error",s,{once:!0})}))).then(()=>{});e.push(Promise.race([a,new Promise(r=>setTimeout(r,w))]))}}catch{}e.length>0&&await Promise.all(e)}async function v(t){if(typeof document>"u"||typeof Image>"u"||typeof URL>"u"||typeof URL.createObjectURL!="function")return null;const e=URL.createObjectURL(t);try{const o=await new Promise(i=>{const p=new Image;p.onload=()=>i(p),p.onerror=()=>i(null),p.src=e});if(!o||!o.naturalWidth||!o.naturalHeight)return null;const d=Math.min(1,R/Math.max(o.naturalWidth,o.naturalHeight)),n=Math.max(1,Math.round(o.naturalWidth*d)),a=Math.max(1,Math.round(o.naturalHeight*d)),r=document.createElement("canvas");r.width=n,r.height=a;const c=r.getContext("2d");if(!c)return null;c.drawImage(o,0,0,n,a);const s=r.toDataURL("image/webp",.86);if(s&&s.startsWith("data:image/webp")&&s.length<=x)return s;const l=r.toDataURL("image/png");return l&&l.length<=x*2?l:null}catch{return null}finally{try{URL.revokeObjectURL(e)}catch{}}}async function U(t){var c,s;const e=k(t);if(!t||t.startsWith("data:")||t.startsWith("blob:"))return t;if(!(t.startsWith("/")||t.startsWith("./")||e.startsWith(h))||typeof fetch!="function")return e;const n=typeof window<"u"&&((c=window.location)==null?void 0:c.protocol)==="file:"?t.startsWith("./")?t:t.startsWith("/")?`.${t}`:y(t):y(t);if(!n)return e;const a=typeof AbortController<"u"?new AbortController:null,r=a?setTimeout(()=>a.abort(),_):null;try{const l=await fetch(n,a?{signal:a.signal}:void 0);if(!l||!l.ok)return e;const i=(((s=l.headers)==null?void 0:s.get("content-type"))||"").toLowerCase();if(t.toLowerCase().endsWith(".svg")||i.includes("svg")){const p=await l.text();return p&&p.includes("<svg")?p.length<=x?`data:image/svg+xml;charset=utf-8,${encodeURIComponent(p)}`:await v(new Blob([p],{type:"image/svg+xml;charset=utf-8"}))||e:e}if(typeof l.arrayBuffer=="function"&&typeof btoa=="function"){const p=await l.arrayBuffer(),f=new Uint8Array(p),g=i||(t.toLowerCase().endsWith(".png")?"image/png":"application/octet-stream");if(f.length>x)return await v(new Blob([f],{type:g}))||e;let b="";const u=32768;for(let m=0;m<f.length;m+=u)b+=String.fromCharCode(...f.subarray(m,m+u));return`data:${g};base64,${btoa(b)}`}}catch{}finally{r&&clearTimeout(r)}return e}const z=`
@page { size: A4; margin: 12mm; }
html, body { direction: rtl; font-family: 'Cairo', 'Tajawal', 'Noto Sans Arabic', 'Amiri', Arial, sans-serif; color: #020617; background: #ffffff; }
.hidden { display: none; }
.block { display: block; }
.inline-block { display: inline-block; }
.flex { display: flex; }
.inline-flex { display: inline-flex; }
.flex-col { flex-direction: column; }
.flex-row { flex-direction: row; }
.flex-wrap { flex-wrap: wrap; }
.flex-1 { flex: 1 1 0%; }
.shrink-0 { flex-shrink: 0; }
.items-center { align-items: center; }
.items-start { align-items: flex-start; }
.justify-between { justify-content: space-between; }
.justify-center { justify-content: center; }
.grid { display: grid; }
.grid-cols-1 { grid-template-columns: repeat(1, minmax(0, 1fr)); }
.grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.static { position: static; }
.relative { position: relative; }
.absolute { position: absolute; }
.inset-0 { inset: 0; }
.z-0 { z-index: 0; }
.overflow-hidden { overflow: hidden; }
.overflow-visible { overflow: visible; }
.pointer-events-none { pointer-events: none; }
.select-none { user-select: none; }
.mx-auto { margin-left: auto; margin-right: auto; }
.m-auto { margin: auto; }
.my-0\\.5 { margin-top: 2px; margin-bottom: 2px; }
.my-1\\.5 { margin-top: 6px; margin-bottom: 6px; }
.my-2 { margin-top: 8px; margin-bottom: 8px; }
.mt-0\\.5 { margin-top: 2px; }
.mt-1 { margin-top: 4px; }
.mt-2 { margin-top: 8px; }
.mt-auto { margin-top: auto; }
.mb-0\\.5 { margin-bottom: 2px; }
.mb-1 { margin-bottom: 4px; }
.mb-1\\.5 { margin-bottom: 6px; }
.p-0 { padding: 0; }
.p-1 { padding: 4px; }
.p-1\\.5 { padding: 6px; }
.p-2 { padding: 8px; }
.p-2\\.5 { padding: 10px; }
.p-3 { padding: 12px; }
.p-4 { padding: 16px; }
.p-6 { padding: 24px; }
.px-0\\.5 { padding-left: 2px; padding-right: 2px; }
.px-1 { padding-left: 4px; padding-right: 4px; }
.px-1\\.5 { padding-left: 6px; padding-right: 6px; }
.px-2 { padding-left: 8px; padding-right: 8px; }
.px-3 { padding-left: 12px; padding-right: 12px; }
.py-0\\.5 { padding-top: 2px; padding-bottom: 2px; }
.py-1 { padding-top: 4px; padding-bottom: 4px; }
.py-1\\.5 { padding-top: 6px; padding-bottom: 6px; }
.py-2 { padding-top: 8px; padding-bottom: 8px; }
.pt-0\\.5 { padding-top: 2px; }
.pt-1 { padding-top: 4px; }
.pt-1\\.5 { padding-top: 6px; }
.pt-2 { padding-top: 8px; }
.pt-6 { padding-top: 24px; }
.pb-0\\.5 { padding-bottom: 2px; }
.pb-1 { padding-bottom: 4px; }
.pb-2 { padding-bottom: 8px; }
.pb-3 { padding-bottom: 12px; }
.pr-1 { padding-right: 4px; }
.pr-1\\.5 { padding-right: 6px; }
.pr-2 { padding-right: 8px; }
.pr-4 { padding-right: 16px; }
.gap-0\\.5 { gap: 2px; }
.gap-1 { gap: 4px; }
.gap-1\\.5 { gap: 6px; }
.gap-2 { gap: 8px; }
.gap-2\\.5 { gap: 10px; }
.gap-3 { gap: 12px; }
.gap-4 { gap: 16px; }
.gap-6 { gap: 24px; }
.space-y-0\\.5 > * + * { margin-top: 2px; }
.space-y-1 > * + * { margin-top: 4px; }
.space-y-1\\.5 > * + * { margin-top: 6px; }
.space-y-2 > * + * { margin-top: 8px; }
.space-y-3 > * + * { margin-top: 12px; }
.space-y-4 > * + * { margin-top: 16px; }
.w-full { width: 100%; }
.w-auto { width: auto; }
.w-1\\/4 { width: 25%; }
.w-1\\/3 { width: 33.3333%; }
.w-1\\/2 { width: 50%; }
.w-3\\.5 { width: 14px; }
.w-4 { width: 16px; }
.w-9 { width: 36px; }
.w-10 { width: 40px; }
.w-20 { width: 80px; }
.w-24 { width: 96px; }
.w-28 { width: 112px; }
.w-64 { width: 256px; }
.w-80 { width: 320px; }
.max-w-\\[210mm\\] { max-width: 210mm; }
.max-w-\\[60px\\] { max-width: 60px; }
.min-h-\\[45px\\] { min-height: 45px; }
.min-h-\\[272mm\\] { min-height: 272mm; }
.h-3\\.5 { height: 14px; }
.h-4 { height: 16px; }
.h-9 { height: 36px; }
.h-64 { height: 256px; }
.h-80 { height: 320px; }
.font-serif { font-family: 'Amiri', 'Cairo', 'Tajawal', Georgia, serif; }
.font-sans { font-family: 'Cairo', 'Tajawal', 'Noto Sans Arabic', Arial, sans-serif; }
.font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.font-medium { font-weight: 500; }
.font-semibold { font-weight: 600; }
.font-bold { font-weight: 700; }
.font-black { font-weight: 900; }
.italic { font-style: italic; }
.text-right { text-align: right; }
.text-center { text-align: center; }
.text-left { text-align: left; }
.leading-tight { line-height: 1.25; }
.leading-snug { line-height: 1.375; }
.leading-relaxed { line-height: 1.625; }
.leading-3 { line-height: 12px; }
.tracking-wide { letter-spacing: 0.025em; }
.tracking-wider { letter-spacing: 0.05em; }
.text-\\[8\\.5px\\] { font-size: 8.5px; }
.text-\\[9px\\] { font-size: 9px; }
.text-\\[9\\.5px\\] { font-size: 9.5px; }
.text-\\[10px\\] { font-size: 10px; }
.text-\\[11px\\] { font-size: 11px; }
.text-xs { font-size: 12px; line-height: 16px; }
.text-sm { font-size: 14px; line-height: 20px; }
.text-base { font-size: 16px; line-height: 24px; }
.text-lg { font-size: 18px; line-height: 26px; }
.list-decimal { list-style-type: decimal; }
.list-disc { list-style-type: disc; }
.list-inside { list-style-position: inside; }
.bg-white { background-color: #ffffff; }
.bg-slate-50 { background-color: #f8fafc; }
.bg-slate-50\\/60 { background-color: rgba(248, 250, 252, 0.6); }
.bg-slate-100 { background-color: #f1f5f9; }
.bg-emerald-50 { background-color: #ecfdf5; }
.bg-emerald-50\\/40 { background-color: rgba(236, 253, 245, 0.4); }
.bg-emerald-50\\/60 { background-color: rgba(236, 253, 245, 0.6); }
.bg-amber-50 { background-color: #fffbeb; }
.bg-cyan-50 { background-color: #ecfeff; }
.text-black { color: #000000; }
.text-slate-950 { color: #020617; }
.text-slate-900 { color: #0f172a; }
.text-slate-800 { color: #1e293b; }
.text-slate-700 { color: #334155; }
.text-slate-600 { color: #475569; }
.text-slate-500 { color: #64748b; }
.text-slate-400 { color: #94a3b8; }
.text-emerald-950 { color: #022c22; }
.text-emerald-900 { color: #064e3b; }
.text-emerald-800 { color: #065f46; }
.text-emerald-700 { color: #047857; }
.text-blue-600 { color: #2563eb; }
.text-red-700 { color: #b91c1c; }
.text-amber-700 { color: #b45309; }
.border { border-width: 1px; border-style: solid; }
.border-2 { border-width: 2px; border-style: solid; }
.border-t { border-top-width: 1px; border-top-style: solid; }
.border-t-2 { border-top-width: 2px; border-top-style: solid; }
.border-b { border-bottom-width: 1px; border-bottom-style: solid; }
.border-b-2 { border-bottom-width: 2px; border-bottom-style: solid; }
.border-l { border-left-width: 1px; border-left-style: solid; }
.border-r { border-right-width: 1px; border-right-style: solid; }
.border-y { border-top-width: 1px; border-bottom-width: 1px; border-top-style: solid; border-bottom-style: solid; }
.border-dashed { border-style: dashed; }
.border-collapse { border-collapse: collapse; }
.border-slate-950 { border-color: #020617; }
.border-slate-900 { border-color: #0f172a; }
.border-slate-800 { border-color: #1e293b; }
.border-slate-700 { border-color: #334155; }
.border-slate-400 { border-color: #94a3b8; }
.border-slate-300 { border-color: #cbd5e1; }
.border-slate-200 { border-color: #e2e8f0; }
.border-emerald-950 { border-color: #022c22; }
.border-emerald-900\\/30 { border-color: rgba(6, 78, 59, 0.3); }
.border-emerald-900\\/40 { border-color: rgba(6, 78, 59, 0.4); }
.border-emerald-800\\/80 { border-color: rgba(6, 95, 70, 0.8); }
.rounded { border-radius: 4px; }
.rounded-none { border-radius: 0; }
.rounded-lg { border-radius: 8px; }
.rounded-xl { border-radius: 12px; }
.rounded-2xl { border-radius: 16px; }
.rounded-full { border-radius: 9999px; }
.shadow-none { box-shadow: none; }
.shadow-xs { box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05); }
.divide-y > * + * { border-top: 1px solid #e2e8f0; }
.opacity-\\[0\\.035\\] { opacity: 0.035; }
.-rotate-12 { transform: rotate(-12deg); }
.grayscale { filter: grayscale(100%); }
.object-contain { object-fit: contain; }
.break-inside-avoid { page-break-inside: avoid; break-inside: avoid; }
.break-after-page { page-break-after: always; break-after: page; }
.page-break-before { page-break-before: always; break-before: page; }
`;function O(t){var n;if(typeof document>"u"||t<=0)return"";const e=[];let o=0;const d=a=>{a&&(o+a.length+1>t||(e.push(a),o+=a.length+1))};try{const a=Array.from(document.styleSheets||[]);for(const r of a)try{if(!(r!=null&&r.cssRules))continue;for(let c=0;c<r.cssRules.length;c++){const s=((n=r.cssRules[c])==null?void 0:n.cssText)||"";if(!s)continue;const l=s.startsWith("@media print"),i=s.includes(".moe-")||s.includes("#moe-printable");(l||i)&&d(s)}}catch{}}catch{}return e.join(`
`)}function j(){const t=z.trim(),e=Math.max(0,I-t.length-16),o=O(e);return o?`${t}
${o}`:t}const $=`
@page {
  size: A4 portrait;
  margin: 6mm 8mm;
}
*, *::before, *::after {
  box-sizing: border-box;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
html, body {
  margin: 0 !important;
  padding: 0 !important;
  background: #ffffff !important;
  color: #0f172a !important;
  direction: rtl;
  font-family: 'Cairo', 'Tajawal', 'Noto Sans Arabic', 'Amiri', Arial, sans-serif;
}
.no-print, .print\\:hidden {
  display: none !important;
}
.hidden.print\\:block, [id^="moe-printable"] {
  display: block !important;
  position: static !important;
  width: 100% !important;
  max-width: 100% !important;
  background: #ffffff !important;
  color: #020617 !important;
  overflow: visible !important;
}
.moe-page-container {
  min-height: 272mm !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: space-between !important;
  background: #ffffff !important;
}
.moe-question-block {
  page-break-inside: avoid !important;
  break-inside: avoid !important;
}
.moe-printable-footer {
  margin-top: auto !important;
  page-break-inside: avoid !important;
  break-inside: avoid !important;
}
table {
  width: 100%;
  border-collapse: collapse;
}
img {
  max-width: 100%;
}
`;async function F(t,e){var a,r,c,s;const o=t.cloneNode(!0);try{(a=o.classList)==null||a.remove("hidden"),o.style&&(o.style.display="block",o.style.position="static")}catch{}try{const l=Array.from(o.querySelectorAll(".no-print, .print\\:hidden")||[]);for(const i of l)(r=i.remove)==null||r.call(i)}catch{}try{const l=Array.from(o.querySelectorAll("img")||[]),i=new Map;await Promise.all(l.map(async p=>{var u,m;const f=(u=p.getAttribute)==null?void 0:u.call(p,"src");if(!f)return;let g=i.get(f);g||(g=U(f),i.set(f,g));const b=await g;b&&((m=p.setAttribute)==null||m.call(p,"src",b))}))}catch{}try{const l=Array.from(o.querySelectorAll("link")||[]);for(const i of l){const p=(c=i.getAttribute)==null?void 0:c.call(i,"href");p&&((s=i.setAttribute)==null||s.call(i,"href",k(p)))}}catch{}const d=j();return`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${C(e||"وثيقة وزارة التربية والتعليم")}</title>
  <style>${d}</style>
  <style>${$}</style>
</head>
<body dir="rtl">
  ${o.outerHTML}
</body>
</html>`}async function q({elementId:t,title:e,bodyClass:o,onBeforePrint:d,onAfterPrint:n}){var l;if(typeof document>"u"||typeof window>"u")return!1;const a=await S(t);if(!a)return!1;if(await W(a),A()){d==null||d();const i=await F(a,e),p=T(i,e);return n==null||n(),p}o&&((l=document.body)!=null&&l.classList)&&document.body.classList.add(o);let r=!1,c=null;const s=()=>{var i;r||(r=!0,c!==null&&(clearTimeout(c),c=null),typeof window.removeEventListener=="function"&&window.removeEventListener("afterprint",s),o&&((i=document.body)!=null&&i.classList)&&document.body.classList.remove(o),n==null||n())};typeof window.addEventListener=="function"&&window.addEventListener("afterprint",s,{once:!0}),c=setTimeout(s,L);try{return d==null||d(),typeof window.print=="function"&&window.print(),!0}catch{return s(),!1}}export{q as p};
