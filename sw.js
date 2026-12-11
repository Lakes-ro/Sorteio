// Service Worker do Sorteios (PWA)
// - App shell em cache: abre mesmo sem internet (os sorteios em si exigem conexão).
// - Arquivos do site: rede primeiro, cache como reserva (deploys novos chegam na hora).
// - Supabase (API): NUNCA vai para o cache — resultados são sempre do banco.
// Ao publicar uma versão nova, aumente VERSAO para limpar caches antigos.
const VERSAO = 'v1';
const CACHE_SHELL = `sorteios-shell-${VERSAO}`;
const CACHE_CDN = `sorteios-cdn-${VERSAO}`;

const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/style.css', './css/telao.css',
  './js/app.js', './js/pwa.js', './js/config.js', './js/api.js', './js/utils.js', './js/espaco.js',
  './js/home.js', './js/admin.js', './js/participante.js',
  './js/index.js', './js/amigo.js', './js/brinde.js', './js/telao.js', './js/numeros.js', './js/grupos.js',
  './js/itens.js', './js/resultados.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
const INDEX = new URL('./index.html', self.location).href;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_SHELL)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))   // um arquivo faltando não derruba a instalação
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => ![CACHE_SHELL, CACHE_CDN].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname.endsWith('.supabase.co')) return;            // API: sempre rede, sem cache

  if (url.origin === self.location.origin) {
    e.respondWith(req.mode === 'navigate' ? navegacao(req) : redePrimeiro(req));
  } else if (url.hostname === 'esm.sh') {
    e.respondWith(cacheEAtualiza(req));                          // SDK do Supabase
  }
});

// Páginas (?admin=…, ?t=…): todas usam o mesmo index.html
async function navegacao(req) {
  const cache = await caches.open(CACHE_SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(INDEX, res.clone());
    return res;
  } catch {
    return (await cache.match(INDEX)) || Response.error();
  }
}

async function redePrimeiro(req) {
  const cache = await caches.open(CACHE_SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) || Response.error();
  }
}

async function cacheEAtualiza(req) {
  const cache = await caches.open(CACHE_CDN);
  const guardado = await cache.match(req);
  const rede = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
  return guardado || (await rede) || Response.error();
}
