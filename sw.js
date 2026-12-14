const C = 'nc-v37';
const PUSH_URL = '';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.allSettled(['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/peerjs.min.js', '/fonte-jakarta-400.woff2', '/fonte-jakarta-500.woff2', '/fonte-jakarta-600.woff2', '/fonte-jakarta-700.woff2', '/fonte-jakarta-800.woff2', '/fonte-bricolage-700.woff2', '/fonte-bricolage-800.woff2'].map(u => c.add(u)))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'nc-log').map(x => caches.delete(x)))).then(() => clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, { cache:'no-cache' }).then(x => { const c = x.clone(); caches.open(C).then(h => h.put(r, c)); return x; })
    .catch(() => caches.match(r).then(m => m || caches.match('/index.html'))));
});
self.addEventListener('notificationclick', e => {
  const n = e.notification, d = n.data || {}, acao = e.action;
  n.close();
  e.waitUntil(clients.matchAll({ type:'window', includeUncontrolled:true }).then(l => {
    const msg = { acao, sala:d.sala, room:d.room };
    if (l[0]) { l[0].postMessage(msg); return l[0].focus(); }
    return clients.openWindow(d.room ? '/?p=' + d.room : '/');
  }));
});

// push de verdade: chega mesmo com o app fechado
const hash32 = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
const log = async o => { try { const c = await caches.open('nc-log'); await c.put('/log', new Response(JSON.stringify({ ...o, v:C, t:Date.now() }))); } catch {} };
self.addEventListener('push', e => e.waitUntil((async () => {
  await log({ ev:'push chegou' });
  const abertas = await clients.matchAll({ type:'window', includeUncontrolled:true });
  if (abertas.some(c => c.visibilityState === 'visible')) return log({ ev:'push chegou, mas o app estava na tela (nao mostra)' });   // o app está na tela: ele mesmo avisa
  let ev = {};
  try { if (e.data) ev = e.data.json() || {}; } catch {}
  if (!ev.tipo) try {   // veio vazio: pergunta ao servidor o que aconteceu
    const s = await self.registration.pushManager.getSubscription();
    if (s && /^https:\/\//.test(PUSH_URL)) { const r = await fetch(PUSH_URL + '/ev?k=' + await hash32(s.endpoint)); if (r.ok) ev = await r.json(); }
  } catch {}
  const nome = String(ev.nome || '').slice(0, 30) || 'Alguém';
  try {
  if (ev.tipo === 'call') {
    await self.registration.showNotification('Ligação no sSschat', { body:nome + ' está te ligando', tag:'ligacao', renotify:true, requireInteraction:true, vibrate:[450, 200, 450, 200, 450], icon:'icon-192.png', badge:'icon-192.png', data:{ room:ev.room }, actions:[{ action:'atender', title:'Atender' }] });
    return log({ ev:'mostrou ligacao' });
  }
  await self.registration.showNotification(ev.tipo === 'test' ? 'sSschat' : nome, { body:ev.tipo === 'test' ? 'Os avisos com o app fechado estão funcionando!' : 'te mandou mensagem', tag:'nc-push', renotify:true, vibrate:[200, 100, 200], icon:'icon-192.png', badge:'icon-192.png', data:{ room:ev.room } });
  await log({ ev:'mostrou aviso' });
  } catch (err) { await log({ ev:'ERRO ao mostrar: ' + (err && err.message) }); }
})()));
