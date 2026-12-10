// Painel do administrador: ?admin=<admin_key>
import { LS_KEY } from './config.js';
import { adminEstado, adicionarNome, removerPessoa, realizarSorteio } from './api.js';
import {
  $app, UUID_RE, esc, msgErro, toast, copiar, loading, telaErro,
  baseUrl, linkDe, setSubtitulo
} from './utils.js';

let adminKey = null;
let estado = { sorteado: false, participantes: [] };
let ocupado = false;

const lerLS = () => { try { return localStorage.getItem(LS_KEY); } catch { return null; } };
const gravarLS = (v) => { try { localStorage.setItem(LS_KEY, v); } catch { /* ignora */ } };

export async function iniciarAdmin(params) {
  setSubtitulo('Painel do administrador');

  const urlKey = params.get('admin');
  if (urlKey && UUID_RE.test(urlKey)) {
    adminKey = urlKey;
  } else {
    const salva = lerLS();
    adminKey = (salva && UUID_RE.test(salva)) ? salva : crypto.randomUUID();
  }
  gravarLS(adminKey);
  history.replaceState(null, '', `?admin=${adminKey}`);

  $app.addEventListener('click', onClick);
  await chamar(() => adminEstado(adminKey), true);
}

// Executa uma RPC que devolve o estado do admin e re-renderiza a tela
async function chamar(fn, primeira = false) {
  if (ocupado) return false;
  ocupado = true;
  if (primeira) loading(); else travar(true);
  try {
    const { data, error } = await fn();
    if (error) throw error;
    estado = data;
    render();
    return true;
  } catch (e) {
    if (primeira) {
      telaErro(msgErro(e));
    } else {
      travar(false);
      toast(msgErro(e), true);
    }
    return false;
  } finally {
    ocupado = false;
  }
}

function travar(v) {
  $app.querySelectorAll('button, input').forEach((el) => { el.disabled = v; });
}

function render() {
  const ps = estado.participantes || [];
  const sorteado = !!estado.sorteado;
  const link = `${baseUrl()}?admin=${adminKey}`;

  let html = '<div class="card">';
  if (!sorteado) {
    html += `
      <h2>Participantes (${ps.length})</h2>
      <form id="form-add" class="row" autocomplete="off">
        <input type="text" id="nome" maxlength="60" placeholder="Nome do participante" required>
        <button type="submit">Adicionar</button>
      </form>`;
  } else {
    html += `<h2>Sorteio realizado ✅</h2>
      <p class="hint" style="margin-top:0">Envie a cada pessoa o link individual dela. Ninguém, nem você, vê quem tirou quem — evite abrir os links dos outros.</p>`;
  }

  if (ps.length === 0) {
    html += '<p class="empty">Nenhum participante ainda. Adicione o primeiro nome acima.</p>';
  } else {
    html += '<ul>';
    for (const p of ps) {
      if (!sorteado) {
        html += `<li class="p"><div class="p-top">
            <span class="p-nome">${esc(p.nome)}</span>
            <button class="icon" data-act="remover" data-id="${esc(p.id)}" title="Remover" aria-label="Remover ${esc(p.nome)}">✕</button>
          </div></li>`;
      } else {
        html += `<li class="p">
          <div class="p-top">
            <span class="p-nome">${esc(p.nome)}</span>
            <span class="badge ${p.visualizado ? 'yes' : 'no'}">${p.visualizado ? 'Visualizado' : 'Não abriu'}</span>
          </div>
          <div class="p-actions">
            <button class="ghost sm" data-act="copiar" data-token="${esc(p.token)}">📋 Copiar Link</button>
            <button class="wa sm" data-act="whats" data-token="${esc(p.token)}" data-nome="${esc(p.nome)}">WhatsApp</button>
          </div></li>`;
      }
    }
    html += '</ul>';
  }

  if (!sorteado) {
    if (ps.length >= 3) {
      html += `<div class="actions-bottom"><button class="red" data-act="sortear">🎲 Realizar Sorteio</button></div>
               <p class="hint">Depois do sorteio não será possível adicionar nem remover participantes.</p>`;
    } else {
      html += `<p class="hint">Adicione pelo menos 3 participantes para liberar o sorteio.</p>`;
    }
  } else {
    html += `<div class="actions-bottom"><button class="ghost" data-act="atualizar">🔄 Atualizar status</button></div>`;
  }
  html += '</div>';

  html += `<div class="sep"></div><div class="card">
    <h2>Seu link de administrador</h2>
    <p class="hint" style="margin-top:0">Guarde este link: é o único jeito de voltar a este painel (ele também fica salvo neste navegador).</p>
    <div class="actions-bottom">
      <button class="ghost" data-act="copiar-admin" data-link="${esc(link)}">🔑 Copiar link do painel</button>
      <button class="ghost" data-act="novo">➕ Iniciar um novo sorteio</button>
    </div></div>`;

  $app.innerHTML = html;

  const form = document.getElementById('form-add');
  if (form) {
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nome = document.getElementById('nome').value.trim();
      if (!nome) return;
      await chamar(() => adicionarNome(adminKey, nome));
      const inp = document.getElementById('nome');
      if (inp) inp.focus();
    });
  }
}

// Delegação de eventos dos botões
async function onClick(ev) {
  const btn = ev.target.closest('button[data-act]');
  if (!btn || ocupado) return;
  const act = btn.dataset.act;

  try {
    if (act === 'remover') {
      await chamar(() => removerPessoa(adminKey, btn.dataset.id));
    } else if (act === 'sortear') {
      if (!confirm('Realizar o sorteio agora? Depois disso a lista não poderá ser alterada.')) return;
      const ok = await chamar(() => realizarSorteio(adminKey));
      if (ok) toast('Sorteio realizado! 🎉');
    } else if (act === 'atualizar') {
      await chamar(() => adminEstado(adminKey));
      toast('Status atualizado');
    } else if (act === 'copiar') {
      await copiar(linkDe(btn.dataset.token));
      toast('Link copiado para a área de transferência ✔');
    } else if (act === 'copiar-admin') {
      await copiar(btn.dataset.link);
      toast('Link do painel copiado ✔');
    } else if (act === 'whats') {
      const texto = `🎄 Oi, ${btn.dataset.nome}! Seu link do Amigo Oculto está aqui. Abra para descobrir quem você tirou (e não conte a ninguém 🤫):\n${linkDe(btn.dataset.token)}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    } else if (act === 'novo') {
      if (!confirm('Iniciar um novo sorteio? Guarde antes o link do painel atual se quiser voltar a ele.')) return;
      adminKey = crypto.randomUUID();
      gravarLS(adminKey);
      history.replaceState(null, '', `?admin=${adminKey}`);
      await chamar(() => adminEstado(adminKey), true);
    }
  } catch {
    toast('Não foi possível copiar. Copie manualmente.', true);
  }
}
