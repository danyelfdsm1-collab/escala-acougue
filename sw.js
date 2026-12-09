// Service worker do app "Escala 5x2 do Açougue".
// Guarda os arquivos no aparelho para o app abrir sem internet.
// Ao mudar qualquer arquivo do app, aumente a versão abaixo para os celulares baixarem a nova.
const VERSAO = 'escala-acougue-v3';

const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './icones/icone-maskable-512.png',
  './icones/apple-touch-icon.png'
];

// Gerador de PDF e fontes vêm da internet; ficam guardados depois do primeiro uso.
const EXTERNOS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (ev) => {
  // 'reload' busca cada arquivo na rede, sem reaproveitar cópia antiga do navegador
  ev.waitUntil(
    caches.open(VERSAO)
      .then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Página: tenta a internet primeiro (para pegar atualização) e cai no guardado se estiver sem sinal.
  // 'no-store' ignora a cópia que o navegador guarda por até 10 min, para a versão nova chegar na hora.
  if (req.mode === 'navigate') {
    ev.respondWith(
      fetch(req.url, { cache: 'no-store', credentials: 'same-origin' })
        .then((r) => { const copia = r.clone(); caches.open(VERSAO).then((c) => c.put('./index.html', copia)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Arquivos do próprio app e externos conhecidos: usa o guardado e atualiza em segundo plano.
  if (url.origin === self.location.origin || EXTERNOS.includes(url.hostname)) {
    ev.respondWith(
      caches.open(VERSAO).then((c) =>
        c.match(req).then((guardado) => {
          const rede = fetch(req)
            .then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; })
            .catch(() => guardado);
          return guardado || rede;
        })
      )
    );
  }
});
