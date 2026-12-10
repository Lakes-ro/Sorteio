// Tela inicial: criar evento + eventos do meu espaço
import { criarEvento, vincularOuListarEspaco } from '../api.js';
import { iniciarEspaco, getChave } from '../espaco.js';
import { LISTA_MODOS, MODOS } from '../modos/index.js';
import { $app, esc, toast, msgErro, linkAdmin, setTitulo } from '../utils.js';

const fmtData = (iso) => {
  try { return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch { return ''; }
};

export async function iniciarHome() {
  setTitulo('');
  renderBase();
  iniciarEspaco({ aoMudar: (chave, eventos) => renderEventos(chave ? eventos : null) });
  await carregarEventos();
}

function renderBase() {
  const modos = LISTA_MODOS.map((m, i) => `
    <label class="modo-opt">
      <input type="radio" name="modo" value="${esc(m.id)}" ${i === 0 ? 'checked' : ''}>
      <span class="modo-card">
        <span class="modo-ico">${m.icone}</span>
        <span><strong>${esc(m.nome)}</strong><small>${esc(m.descricao)}</small></span>
      </span>
    </label>`).join('');

  $app.innerHTML = `
    <div class="card">
      <h1>Criar novo sorteio</h1>
      <p class="hint" style="margin-top:0">Sem cadastro. Você recebe um link de administração para acompanhar tudo.</p>
      <form id="form-criar" autocomplete="off">
        <label class="campo">Título do evento
          <input type="text" name="titulo" maxlength="80" placeholder="Ex.: Amigo oculto da família" required></label>
        <div class="modos">${modos}</div>
        <button type="submit" class="block">Criar sorteio</button>
      </form>
    </div>
    <div id="meus-eventos"></div>`;

  document.getElementById('form-criar').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const titulo = f.elements.titulo.value.trim();
    const modo = f.elements.modo.value;
    if (!titulo) return;
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Criando…';
    try {
      const r = await criarEvento(titulo, modo, {}, getChave());
      location.href = linkAdmin(r.admin_key);
    } catch (e) {
      toast(msgErro(e), true);
      btn.disabled = false; btn.textContent = 'Criar sorteio';
    }
  });
}

async function carregarEventos() {
  const chave = getChave();
  if (!chave) { renderEventos(null); return; }
  try {
    const d = await vincularOuListarEspaco(chave);
    renderEventos(d.eventos || []);
  } catch (e) {
    toast(msgErro(e), true);
    renderEventos(null);
  }
}

function renderEventos(eventos) {
  const $c = document.getElementById('meus-eventos');
  if (!$c) return;
  if (eventos === null) {
    $c.innerHTML = `<div class="card"><h2>🔑 Meu Espaço</h2>
      <p class="hint" style="margin-top:0">Crie um código de espaço (botão no topo) para guardar seus sorteios na nuvem e abri-los em qualquer dispositivo.</p></div>`;
    return;
  }
  if (!eventos.length) {
    $c.innerHTML = `<div class="card"><h2>Meus eventos</h2><p class="empty">Nenhum evento neste espaço ainda. Os próximos que você criar aparecerão aqui.</p></div>`;
    return;
  }
  $c.innerHTML = `<div class="card"><h2>Meus eventos (${eventos.length})</h2>
    <ul class="itens">${eventos.map((e) => {
      const m = MODOS[e.modo];
      return `<li class="item"><a class="evt-link" href="${esc(linkAdmin(e.admin_key))}">
        <span class="evt-ico">${m ? m.icone : '🎲'}</span>
        <span><strong>${esc(e.titulo)}</strong><small>${esc(m ? m.nome : e.modo)} · ${esc(fmtData(e.created_at))}</small></span>
      </a><span class="badge ${e.status === 'SORTEADO' ? 'ok' : 'no'}">${e.status === 'SORTEADO' ? 'Sorteado' : 'Rascunho'}</span></li>`;
    }).join('')}</ul></div>`;
}
