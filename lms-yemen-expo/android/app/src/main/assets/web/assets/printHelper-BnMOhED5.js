<<<<<<<< HEAD:lms-yemen-expo/android/app/src/main/assets/web/assets/printHelper-Bv8cWeQb.js
import{i as g,q as T,P as h,t as b}from"./index-C2g5UxOh.js";const w=1500,A=400,E=4,L=3e4,_=800;function M(t){return String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function v(t){if(!t)return"";const n=t.trim();if(!n||n.startsWith("data:")||n.startsWith("blob:")||n.startsWith("http://")||n.startsWith("https://"))return n;if(n.startsWith("file:///")){const i=n.match(/file:\/\/\/(?:android_asset\/web\/)?(.+)$/i);if(i&&i[1])return`${h}/${i[1].replace(/^\/+/,"")}`}const e=b(n);if(e.startsWith("http://")||e.startsWith("https://")||e.startsWith("data:"))return e;const r=e.replace(/^\.\//,"").replace(/^\/+/,"");return`${h}/${r}`}function k(){return new Promise(t=>{typeof window<"u"&&typeof window.requestAnimationFrame=="function"?window.requestAnimationFrame(()=>t()):setTimeout(t,16)})}async function N(t){if(typeof document>"u")return null;const n=document.getElementById(t);if(n)return n;const e=Date.now();for(let r=0;r<E&&!(Date.now()-e>=A);r++){await k();const i=document.getElementById(t);if(i)return i}return document.getElementById(t)}async function x(t){var e;const n=[];try{const r=(e=document==null?void 0:document.fonts)==null?void 0:e.ready;r&&typeof r.then=="function"&&n.push(Promise.race([r.then(()=>{}).catch(()=>{}),new Promise(i=>setTimeout(i,w))]))}catch{}try{const i=Array.from(t.querySelectorAll("img")||[]).filter(c=>c&&c.complete===!1);if(i.length>0){const c=Promise.all(i.map(s=>new Promise(f=>{if(typeof s.addEventListener!="function"){f();return}const l=()=>{var a,o;(a=s.removeEventListener)==null||a.call(s,"load",l),(o=s.removeEventListener)==null||o.call(s,"error",l),f()};s.addEventListener("load",l,{once:!0}),s.addEventListener("error",l,{once:!0})}))).then(()=>{});n.push(Promise.race([c,new Promise(s=>setTimeout(s,w))]))}}catch{}n.length>0&&await Promise.all(n)}async function W(t){var f,l;const n=v(t);if(!t||t.startsWith("data:")||t.startsWith("blob:"))return t;if(!(t.startsWith("/")||t.startsWith("./")||n.startsWith(h))||typeof fetch!="function")return n;const i=typeof window<"u"&&((f=window.location)==null?void 0:f.protocol)==="file:"?t.startsWith("./")?t:t.startsWith("/")?`.${t}`:b(t):b(t);if(!i)return n;const c=typeof AbortController<"u"?new AbortController:null,s=c?setTimeout(()=>c.abort(),_):null;try{const a=await fetch(i,c?{signal:c.signal}:void 0);if(!a||!a.ok)return n;const o=(((l=a.headers)==null?void 0:l.get("content-type"))||"").toLowerCase();if(t.toLowerCase().endsWith(".svg")||o.includes("svg")){const u=await a.text();return u&&u.includes("<svg")?`data:image/svg+xml;charset=utf-8,${encodeURIComponent(u)}`:n}if(typeof a.arrayBuffer=="function"&&typeof btoa=="function"){const u=await a.arrayBuffer(),d=new Uint8Array(u);let m="";const p=32768;for(let y=0;y<d.length;y+=p)m+=String.fromCharCode(...d.subarray(y,y+p));return`data:${o||(t.toLowerCase().endsWith(".png")?"image/png":"application/octet-stream")};base64,${btoa(m)}`}}catch{}finally{s&&clearTimeout(s)}return n}function I(){if(typeof document>"u")return"";const t=[];try{const n=Array.from(document.querySelectorAll("style")||[]);for(const e of n)e!=null&&e.textContent&&t.push(e.textContent)}catch{}try{const n=Array.from(document.styleSheets||[]);for(const e of n)try{if(!(e!=null&&e.cssRules))continue;const r=[];for(let i=0;i<e.cssRules.length;i++)r.push(e.cssRules[i].cssText);r.length>0&&t.push(r.join(`
========
import{i as g,q as T,P as h,t as b}from"./index-vRRjge3B.js";const w=1500,A=400,E=4,L=3e4,_=800;function M(t){return String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function v(t){if(!t)return"";const n=t.trim();if(!n||n.startsWith("data:")||n.startsWith("blob:")||n.startsWith("http://")||n.startsWith("https://"))return n;if(n.startsWith("file:///")){const i=n.match(/file:\/\/\/(?:android_asset\/web\/)?(.+)$/i);if(i&&i[1])return`${h}/${i[1].replace(/^\/+/,"")}`}const e=b(n);if(e.startsWith("http://")||e.startsWith("https://")||e.startsWith("data:"))return e;const r=e.replace(/^\.\//,"").replace(/^\/+/,"");return`${h}/${r}`}function k(){return new Promise(t=>{typeof window<"u"&&typeof window.requestAnimationFrame=="function"?window.requestAnimationFrame(()=>t()):setTimeout(t,16)})}async function N(t){if(typeof document>"u")return null;const n=document.getElementById(t);if(n)return n;const e=Date.now();for(let r=0;r<E&&!(Date.now()-e>=A);r++){await k();const i=document.getElementById(t);if(i)return i}return document.getElementById(t)}async function x(t){var e;const n=[];try{const r=(e=document==null?void 0:document.fonts)==null?void 0:e.ready;r&&typeof r.then=="function"&&n.push(Promise.race([r.then(()=>{}).catch(()=>{}),new Promise(i=>setTimeout(i,w))]))}catch{}try{const i=Array.from(t.querySelectorAll("img")||[]).filter(c=>c&&c.complete===!1);if(i.length>0){const c=Promise.all(i.map(s=>new Promise(f=>{if(typeof s.addEventListener!="function"){f();return}const l=()=>{var a,o;(a=s.removeEventListener)==null||a.call(s,"load",l),(o=s.removeEventListener)==null||o.call(s,"error",l),f()};s.addEventListener("load",l,{once:!0}),s.addEventListener("error",l,{once:!0})}))).then(()=>{});n.push(Promise.race([c,new Promise(s=>setTimeout(s,w))]))}}catch{}n.length>0&&await Promise.all(n)}async function W(t){var f,l;const n=v(t);if(!t||t.startsWith("data:")||t.startsWith("blob:"))return t;if(!(t.startsWith("/")||t.startsWith("./")||n.startsWith(h))||typeof fetch!="function")return n;const i=typeof window<"u"&&((f=window.location)==null?void 0:f.protocol)==="file:"?t.startsWith("./")?t:t.startsWith("/")?`.${t}`:b(t):b(t);if(!i)return n;const c=typeof AbortController<"u"?new AbortController:null,s=c?setTimeout(()=>c.abort(),_):null;try{const a=await fetch(i,c?{signal:c.signal}:void 0);if(!a||!a.ok)return n;const o=(((l=a.headers)==null?void 0:l.get("content-type"))||"").toLowerCase();if(t.toLowerCase().endsWith(".svg")||o.includes("svg")){const u=await a.text();return u&&u.includes("<svg")?`data:image/svg+xml;charset=utf-8,${encodeURIComponent(u)}`:n}if(typeof a.arrayBuffer=="function"&&typeof btoa=="function"){const u=await a.arrayBuffer(),d=new Uint8Array(u);let m="";const p=32768;for(let y=0;y<d.length;y+=p)m+=String.fromCharCode(...d.subarray(y,y+p));return`data:${o||(t.toLowerCase().endsWith(".png")?"image/png":"application/octet-stream")};base64,${btoa(m)}`}}catch{}finally{s&&clearTimeout(s)}return n}function I(){if(typeof document>"u")return"";const t=[];try{const n=Array.from(document.querySelectorAll("style")||[]);for(const e of n)e!=null&&e.textContent&&t.push(e.textContent)}catch{}try{const n=Array.from(document.styleSheets||[]);for(const e of n)try{if(!(e!=null&&e.cssRules))continue;const r=[];for(let i=0;i<e.cssRules.length;i++)r.push(e.cssRules[i].cssText);r.length>0&&t.push(r.join(`
>>>>>>>> origin/app-main:lms-yemen-expo/android/app/src/main/assets/web/assets/printHelper-BnMOhED5.js
`))}catch{}}catch{}return t.join(`
`)}const C=`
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
`;async function $(t,n){var c,s,f,l;const e=t.cloneNode(!0);try{(c=e.classList)==null||c.remove("hidden"),e.style&&(e.style.display="block",e.style.position="static")}catch{}try{const a=Array.from(e.querySelectorAll(".no-print, .print\\:hidden")||[]);for(const o of a)(s=o.remove)==null||s.call(o)}catch{}try{const a=Array.from(e.querySelectorAll("img")||[]);await Promise.all(a.map(async o=>{var m,p;const u=(m=o.getAttribute)==null?void 0:m.call(o,"src");if(!u)return;const d=await W(u);d&&((p=o.setAttribute)==null||p.call(o,"src",d))}))}catch{}try{const a=Array.from(e.querySelectorAll("link")||[]);for(const o of a){const u=(f=o.getAttribute)==null?void 0:f.call(o,"href");u&&((l=o.setAttribute)==null||l.call(o,"href",v(u)))}}catch{}const r=I();return`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${M(n||"وثيقة وزارة التربية والتعليم")}</title>
  <style>${r}</style>
  <style>${C}</style>
</head>
<body dir="rtl">
  ${e.outerHTML}
</body>
</html>`}async function R({elementId:t,title:n,bodyClass:e,onBeforePrint:r,onAfterPrint:i}){var a;if(typeof document>"u"||typeof window>"u")return!1;const c=await N(t);if(!c)return!1;if(await x(c),g()){r==null||r();const o=await $(c,n),u=T(o,n);return i==null||i(),u}e&&((a=document.body)!=null&&a.classList)&&document.body.classList.add(e);let s=!1,f=null;const l=()=>{var o;s||(s=!0,f!==null&&(clearTimeout(f),f=null),typeof window.removeEventListener=="function"&&window.removeEventListener("afterprint",l),e&&((o=document.body)!=null&&o.classList)&&document.body.classList.remove(e),i==null||i())};typeof window.addEventListener=="function"&&window.addEventListener("afterprint",l,{once:!0}),f=setTimeout(l,L);try{return r==null||r(),typeof window.print=="function"&&window.print(),!0}catch{return l(),!1}}export{R as p};
