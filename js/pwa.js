// PWA: registra o service worker e controla o botão "Instalar".
const $btn = document.getElementById('btn-instalar');
let promptInstalar = null;

window.addEventListener('beforeinstallprompt', (ev) => {
  ev.preventDefault();               // guarda o convite para usar no botão
  promptInstalar = ev;
  if ($btn) $btn.hidden = false;
});

if ($btn) {
  $btn.addEventListener('click', async () => {
    if (!promptInstalar) return;
    promptInstalar.prompt();
    await promptInstalar.userChoice.catch(() => {});
    promptInstalar = null;
    $btn.hidden = true;
  });
}
window.addEventListener('appinstalled', () => { promptInstalar = null; if ($btn) $btn.hidden = true; });

// Service worker só funciona em HTTPS (ou localhost)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const registrar = () => navigator.serviceWorker.register('./sw.js').catch(() => { /* PWA é opcional */ });
  if (document.readyState === 'complete') registrar();
  else window.addEventListener('load', registrar);
}
