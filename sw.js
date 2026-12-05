// Guarda la app para que abra rápido; los datos de TradingView siempre se piden en vivo.
const C='mesa-trading-v4';const APP=['./','index.html','manifest.webmanifest','engine.js','icon.svg','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(APP)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});

// Avisos propios de la app: los envía el vigilante de GitHub con Web Push.
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data?e.data.text():''}}
 e.waitUntil(self.registration.showNotification(d.title||'Mesa de trading',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag,data:{url:d.url||'./#senales'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL((e.notification.data&&e.notification.data.url)||'./#senales',self.registration.scope).href;
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{const w=ws[0];if(w)return w.focus().then(c=>c&&c.navigate?c.navigate(url).catch(()=>c):c);return self.clients.openWindow(url)}))});
