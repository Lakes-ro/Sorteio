// Utilidades compartilhadas: escape XSS, toast, clipboard, mensagens de erro, URLs.

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const $app = document.getElementById('app');
const $toast = document.getElementById('toast');

// Escapa texto antes de inserir no DOM (proteção contra XSS)
export const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]
));

export const ERROS = {
  sorteio_ja_realizado: 'O sorteio já foi realizado. Não é mais possível alterar a lista.',
  minimo_3_participantes: 'São necessários pelo menos 3 participantes.',
  nome_duplicado: 'Esse nome já está na lista.',
  nome_muito_longo: 'O nome pode ter no máximo 60 caracteres.',
  limite_participantes: 'Limite de 100 participantes atingido.',
  chave_invalida: 'Chave de administrador inválida.',
  link_invalido: 'Este link é inválido ou o sorteio ainda não foi realizado.'
};

export const msgErro = (e) => {
  const t = (e && (e.message || e.details)) || '';
  for (const k in ERROS) if (t.includes(k)) return ERROS[k];
  return 'Algo deu errado. Verifique sua conexão e tente novamente.';
};

let toastTimer;
export function toast(msg, erro = false) {
  $toast.textContent = msg;
  $toast.className = 'show' + (erro ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $toast.className = ''; }, 2600);
}

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) throw new Error('copy_failed');
  }
}

export const loading = () => {
  $app.innerHTML = '<div class="card"><div class="spinner"></div></div>';
};

export const telaErro = (msg) => {
  $app.innerHTML = `<div class="card center"><div class="gift">😕</div><h2>Ops!</h2><p class="hint">${esc(msg)}</p></div>`;
};

export const baseUrl = () => location.origin + location.pathname;
export const linkDe = (token) => `${baseUrl()}?t=${token}`;
export const setSubtitulo = (txt) => { document.getElementById('subtitulo').textContent = txt; };
