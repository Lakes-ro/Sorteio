// Utilidades compartilhadas: escape XSS, toast, clipboard, erros, URLs.

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const $app = document.getElementById('app');
const $toast = document.getElementById('toast');

// Escapa texto antes de inserir no DOM (proteção contra XSS)
export const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]
));

export const ERROS = {
  evento_nao_encontrado: 'Evento não encontrado. Confira o link de administração.',
  link_invalido: 'Este link é inválido ou o sorteio ainda não foi realizado.',
  sorteio_ja_realizado: 'O sorteio já foi realizado. A lista não pode mais ser alterada.',
  minimo_3_participantes: 'São necessários pelo menos 3 participantes.',
  nome_duplicado: 'Esse nome já está na lista.',
  nome_vazio: 'Digite um nome.',
  nome_muito_longo: 'O texto pode ter no máximo 80 caracteres.',
  limite_itens: 'Limite de 500 itens por evento atingido.',
  lista_muito_grande: 'A lista colada é grande demais.',
  modo_sem_itens: 'Este tipo de sorteio não usa lista de nomes.',
  sem_itens_elegiveis: 'Não há itens disponíveis para sortear (adicione itens ou desmarque “excluir já sorteados”).',
  numeros_esgotados: 'Todos os números do intervalo já foram sorteados.',
  itens_insuficientes: 'Há menos itens do que grupos. Adicione mais nomes ou reduza os grupos.',
  config_invalida: 'Configuração inválida. Confira os valores informados.',
  titulo_invalido: 'Informe um título de até 80 caracteres.',
  modo_invalido: 'Tipo de sorteio inválido.',
  chave_espaco_invalida: 'Código de espaço inválido. Use de 6 a 40 letras, números e hífens.'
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
  toastTimer = setTimeout(() => { $toast.className = ''; }, 2800);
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
  $app.innerHTML = `<div class="card center"><div class="big">😕</div><h2>Ops!</h2><p class="hint">${esc(msg)}</p><p><a class="btn ghost" href="./">Voltar ao início</a></p></div>`;
};

export const baseUrl = () => location.origin + location.pathname;
export const linkAdmin = (adminKey) => `${baseUrl()}?admin=${adminKey}`;
export const linkParticipante = (token) => `${baseUrl()}?t=${token}`;
export const setTitulo = (t) => { document.title = t ? `${t} · Sorteios` : 'Sorteios'; };

// Converte o valor de um input em inteiro (ou undefined, que o JSON omite)
export const inteiro = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : undefined;
};
