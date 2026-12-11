// Painel do administrador: ?admin=<admin_key>
// Esqueleto genérico; o conteúdo específico vem do módulo do modo (amigo.js, brinde.js, telao.js, numeros.js, grupos.js).
import * as api from './api.js';
import { iniciarEspaco, getChave } from './espaco.js';
import { MODOS } from './index.js';
import {
  $app, UUID_RE, ERROS, esc, msgErro, toast, copiar, loading, telaErro, linkAdmin, setTitulo
} from './utils.js';

let adminKey = null;
let estado = null;
let ocupado = false;
const ui = { cfg: {} };   // valores digitados nos formulários de configuração

// Contexto entregue aos módulos de modo (sempre reflete o estado atual)
const ctx = {
  get adminKey() { return adminKey; },
  get estado() { return estado; },
  ui,
  executar,
  sortear: async (cfg) => !!(await executar(() => api.executarSorteio(adminKey, cfg)))
};

export async function iniciarAdmin(chaveAdmin) {
  if (!UUID_RE.test(chaveAdmin)) return telaErro(ERROS.evento_nao_encontrado);
  adminKey = chaveAdmin;
  loading();
  try {
    estado = await api.obterEstadoAdmin(adminKey);
  } catch (e) {
    return telaErro(msgErro(e));
  }
  ui.cfg = { ...(estado.evento.config || {}) };
  setTitulo(estado.evento.titulo);

  // Meu Espaço: ao entrar/trocar de espaço, o evento atual é vinculado a ele
  iniciarEspaco({
    adminKey,
    aoMudar: (chave) => {
      if (chave) { estado.evento.workspace_key = chave; render(); }
    }
  });
  // Evento sem espaço + espaço ativo neste dispositivo → vincula automaticamente
  const chave = getChave();
  if (chave && !estado.evento.workspace_key) {
    api.vincularOuListarEspaco(chave, adminKey)
      .then(() => { estado.evento.workspace_key = chave; render(); })
      .catch(() => { /* vínculo é conveniência: ignora falha */ });
  }

  $app.addEventListener('click', onClick);
  $app.addEventListener('submit', onSubmit);
  $app.addEventListener('input', onInput);
  render();
}

// Executa uma chamada que devolve o estado, atualiza a tela e devolve os dados (ou null)
async function executar(fn) {
  if (ocupado) return null;
  ocupado = true;
  travar(true);
  try {
    const data = await fn();
    estado = data;
    render();
    return data;
  } catch (e) {
    travar(false);
    toast(msgErro(e), true);
    return null;
  } finally {
    ocupado = false;
  }
}

function travar(v) {
  $app.querySelectorAll('button, input, textarea').forEach((el) => { el.disabled = v; });
}

function render() {
  const { evento } = estado;
  const modo = MODOS[evento.modo];
  const link = linkAdmin(adminKey);

  $app.innerHTML = `
    <div class="card evt-head">
      <div>
        <span class="badge modo">${modo.icone} ${esc(modo.nome)}</span>
        <h1>${esc(evento.titulo)}</h1>
      </div>
      <span class="badge ${evento.status === 'SORTEADO' ? 'ok' : 'no'}">${evento.status === 'SORTEADO' ? 'Sorteado' : 'Rascunho'}</span>
    </div>

    ${modo.render({ estado, ui, adminKey })}

    <div class="card">
      <h2>Link de administração</h2>
      <p class="hint" style="margin-top:0">Guarde este link: é o único jeito de voltar a este evento. <strong>Não compartilhe</strong> com os participantes.</p>
      <div class="actions"><button class="ghost block" data-act="copiar-admin">🔑 Copiar link do painel</button></div>
      <p class="hint">${evento.workspace_key
        ? `Salvo no espaço <code>${esc(evento.workspace_key)}</code>.`
        : 'Este evento não está em nenhum espaço. Use “Meu Espaço” (topo) para guardá-lo na nuvem.'}</p>
    </div>`;
  $app.dataset.link = link;
}

// ---------- eventos ----------
async function onClick(ev) {
  const btn = ev.target.closest('[data-act]');
  if (!btn || ocupado) return;
  const act = btn.dataset.act;
  const modo = MODOS[estado.evento.modo];

  try {
    if (act === 'remover') {
      await executar(() => api.gerenciarItens(adminKey, 'remover', { itemId: btn.dataset.id }));
    } else if (act === 'limpar') {
      if (!confirm('Remover todos os itens da lista?')) return;
      await executar(() => api.gerenciarItens(adminKey, 'limpar'));
    } else if (act === 'copiar-admin') {
      await copiar($app.dataset.link);
      toast('Link do painel copiado ✔');
    } else if (modo.onClick) {
      await modo.onClick(act, btn, ctx);
    }
  } catch (e) {
    toast(e && e.message === 'copy_failed' ? 'Não foi possível copiar. Copie manualmente.' : msgErro(e), true);
  }
}

async function onSubmit(ev) {
  const form = ev.target.closest('form[data-form]');
  if (!form) return;
  ev.preventDefault();
  if (ocupado) return;

  if (form.dataset.form === 'item') {
    const rotulo = form.elements.rotulo.value.trim();
    if (!rotulo) return;
    const ok = await executar(() => api.gerenciarItens(adminKey, 'adicionar', { rotulo }));
    if (ok) $app.querySelector('form[data-form=item] input')?.focus();
  } else if (form.dataset.form === 'lote') {
    const lote = form.elements.lote.value;
    if (!lote.trim()) return;
    const antes = estado.itens.length;
    const d = await executar(() => api.gerenciarItens(adminKey, 'lote', { lote }));
    if (d) {
      const novos = d.itens.length - antes;
      toast(d.ignorados > 0
        ? `${novos} adicionados, ${d.ignorados} ignorados (duplicados ou limite).`
        : `${novos} adicionados ✔`);
    }
  }
}

// Guarda os valores digitados nos campos de configuração (data-cfg="chave")
function onInput(ev) {
  const el = ev.target;
  const k = el.dataset && el.dataset.cfg;
  if (!k) return;
  ui.cfg[k] = el.type === 'checkbox' ? el.checked : el.value;
}
