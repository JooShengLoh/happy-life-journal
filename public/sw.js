const CACHE='happy-life-cloud-v7';
const ROOT=new URL('./',self.registration.scope).href;
const INDEX=new URL('./index.html',ROOT).href;
const ASSETS=['./moments.webp','./styles.css','./app.js','./cloud-sync.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
// A navigation response must not retain a followed redirect (Cloudflare canonicalizes index.html to /).
function navigationResponse(response){return new Response(response.body,{status:response.status,statusText:response.statusText,headers:response.headers})}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const response=await fetch(new Request(ROOT,{cache:'reload'}));
  if(!response.ok)throw new Error('App shell unavailable');
  const shell=navigationResponse(response);
  await cache.addAll(ASSETS.map(a=>new Request(new URL(a,ROOT),{cache:'reload'})));
  await cache.put(ROOT,shell.clone());
  await cache.put(INDEX,shell);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys()){if((k.startsWith('happy-life-offline-')||k.startsWith('happy-life-cloud-'))&&k!==CACHE)await caches.delete(k)}
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
  if(event.request.mode==='navigate'){
    event.respondWith((async()=>{
      const c=await caches.open(CACHE);
      const cached=await c.match(ROOT)||await c.match(INDEX);
      if(cached&&cached.ok)return navigationResponse(cached);
      const response=await fetch(new Request(ROOT,{cache:'no-store'}));
      if(response.ok){const shell=navigationResponse(response);await c.put(ROOT,shell.clone());return shell}
      return response;
    })());
    return;
  }
  event.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(event.request,{ignoreSearch:true})||fetch(event.request)})());
});

