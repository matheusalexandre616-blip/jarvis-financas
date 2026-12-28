/* Jarvis Finance · service worker: abre sem internet e mostra notificações.
   Estratégia: rede primeiro (para sempre pegar a versão nova), cópia em cache como reserva offline. */
'use strict';
const VERSAO = 'jarvis-v8-0';
const ARQUIVOS = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'js/tema.js', 'js/util.js', 'js/categorias.js', 'js/store.js', 'js/calc.js', 'js/planos.js',
  'js/analista.js', 'js/inteligencia.js', 'js/operacoes.js', 'js/anexos.js', 'js/relatorios.js', 'js/exportar.js',
  'js/ui.js', 'js/charts.js', 'js/festa.js', 'js/ferramentas.js', 'js/ia.js', 'js/notif.js',
  'js/nuvem.js', 'js/voz.js', 'js/forms.js', 'js/views/visao.js', 'js/views/lancamentos.js', 'js/views/calendario.js',
  'js/views/contas.js', 'js/views/plan.js', 'js/views/recorrentes.js', 'js/views/relatorios.js', 'js/views/inteligencia.js', 'js/views/jarvis.js',
  'js/views/conta.js', 'js/app.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const fonte = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !fonte) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) { const copia = res.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});

/* Toque na notificação: abre (ou traz para frente) o Jarvis na seção indicada */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const secao = (e.notification.data && e.notification.data.ir) || '';
  const alvo = new URL('./' + (secao ? '#ir=' + secao : ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
    for (const c of lista) { if ('focus' in c) { c.postMessage({ tipo: 'ir', secao }); return c.focus(); } }
    return self.clients.openWindow(alvo);
  }));
});

/* Web Push (servidor): pronto para quando houver um backend que envie lembretes com o app fechado */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (er) { d = { corpo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Jarvis', {
    body: d.corpo || '', tag: d.tag || undefined, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { ir: d.ir || '' }
  }));
});
