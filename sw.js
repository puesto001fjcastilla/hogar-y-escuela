// Permite abrir la app sin conexión. Con conexión, la página se pide siempre a la web para no quedarse en una versión vieja.
const CAJA='hogar-escuela-v1';
const FIJAS=['manifest.webmanifest','img/papel.webp','img/icono.webp','img/icono.png','img/icono-192.png','img/descanso.webp','img/av-mama.webp',...['hoy','estudios','casa','agenda'].map(n=>`img/cabecera-${n}.webp`),...['comenzar','lecturas','herramientas','tarde'].map(n=>`img/bloque-${n}.webp`),...['citas','comida','compra','limpieza'].map(n=>`img/vi-${n}.webp`)];
self.addEventListener('install',e=>{e.waitUntil((async()=>{
  const c=await caches.open(CAJA),r=await fetch('./',{cache:'reload'});if(!r.ok)throw Error('página');
  const h=await r.clone().text();await c.put('./',r);
  await c.addAll([...h.matchAll(/<script src="([\w-]+\.js\?v=\d+)">/g)].map(m=>m[1]));
  await Promise.allSettled(FIJAS.map(f=>c.add(f)));await self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('hogar-escuela-')&&k!==CAJA)await caches.delete(k);await self.clients.claim()})())});
const guarda=async(q,r)=>{if(r.ok){const c=await caches.open(CAJA);await c.put(q,r.clone())}return r};
async function pagina(q){
  try{return await guarda('./',await Promise.race([fetch(q),new Promise((_,no)=>setTimeout(()=>no(Error('lenta')),6000))]))}
  catch{return await(await caches.open(CAJA)).match('./')||fetch(q)}}
// Lo que lleva versión en la dirección no cambia nunca: se guarda y se tira la versión anterior.
async function fija(q){
  const c=await caches.open(CAJA),ya=await c.match(q);if(ya)return ya;
  const r=await fetch(q);if(!r.ok)return r;
  const u=new URL(q.url);if(u.searchParams.has('v'))for(const k of await c.keys()){const x=new URL(k.url);if(x.origin===u.origin&&x.pathname===u.pathname&&x.search!==u.search)await c.delete(k)}
  await c.put(q,r.clone());return r}
async function fresca(q,e){
  const ya=await(await caches.open(CAJA)).match(q),red=fetch(q).then(r=>guarda(q,r));if(!ya)return red;
  e.waitUntil(red.catch(()=>{}));return ya}
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  const base=new URL('./',self.location).pathname;
  if(u.origin===self.location.origin){
    if(!u.pathname.startsWith(base)||u.pathname.endsWith('/version.json'))return;
    if(q.mode==='navigate'){if(u.pathname===base||u.pathname===base+'index.html')e.respondWith(pagina(q))}
    else if(u.searchParams.has('v'))e.respondWith(fija(q));
    else if(/\.(webp|png|webmanifest)$/.test(u.pathname))e.respondWith(fresca(q,e))}
  else if((u.host==='www.gstatic.com'&&u.pathname.startsWith('/firebasejs/'))||u.host==='fonts.gstatic.com')e.respondWith(fija(q));
  else if(u.host==='fonts.googleapis.com')e.respondWith(fresca(q,e))});
