// FP Loans: keeps the app screens for offline use and shows reminders. Never stores client data.
const CACHE = 'fploans-v3';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './favicon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fploans-v') && x !== CACHE).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!old) return net.catch(() => c.match('./index.html'));
    net.catch(() => {});      // weak signal: after 2.5 seconds open the saved screens instead of waiting
    return Promise.race([net, new Promise(r => setTimeout(() => r(old.clone()), 2500))]).catch(() => old);
  })());
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let list = [];
  const c = await caches.open('fploansauth');
  try {
    const a = await (await c.match('./auth')).json();
    const r = await (await fetch(a.url, { method: 'POST', body: JSON.stringify({ token: a.token, action: 'dueNow' }) })).json();
    if (!r.ok) throw new Error(r.error);
    const o = await c.match('./seen'), seen = o ? await o.json() : [];
    list = r.data.filter(x => !seen.includes(x.k));
    await c.put('./seen', new Response(JSON.stringify(seen.concat(list.map(x => x.k)).slice(-40))));
  } catch (err) {}
  if (!list.length) list = [{ k: 'due', t: 'FP Loans', b: 'You have follow-ups to check' }];
  await Promise.all(list.map(x => self.registration.showNotification(x.t, { body: x.b, tag: x.k, renotify: true, requireInteraction: true, vibrate: [300, 150, 300], icon: 'icon-192.png', badge: 'favicon.png' })));
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => { const w = (await clients.matchAll({ type: 'window', includeUncontrolled: true })).find(x => x.url.startsWith(self.registration.scope)); await (w ? w.focus() : clients.openWindow(self.registration.scope)); })()); });
