// Modo: Telão / Auditório (projeção ao vivo)
import { esc, toast, inteiro } from '../utils.js';
import { editorItens, listaItens, botaoLimpar } from '../componentes/itens.js';
import { ultimoResultado, destaqueVencedores, historicoVencedores } from '../componentes/resultados.js';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const DURACAO_SUSPENSE = 3200; // ms de rolagem antes de revelar

export default {
  id: 'TELAO',
  nome: 'Modo Telão / Auditório',
  icone: '🖥️',
  descricao: 'Tela cheia, letras gigantes e suspense antes de revelar o vencedor.',
  comItens: true,

  render({ estado, ui }) {
    const { itens, resultados } = estado;
    const cfg = ui.cfg;
    const excluir = cfg.excluir_sorteados !== false;

    return `
      <div class="card">
        <h2>Configurar rodada</h2>
        <div class="grid2">
          <label class="campo">Vencedores por rodada
            <input type="number" min="1" max="100" data-cfg="quantidade" value="${esc(cfg.quantidade ?? 1)}"></label>
          <label class="check"><input type="checkbox" data-cfg="excluir_sorteados" ${excluir ? 'checked' : ''}>
            Excluir automaticamente os já sorteados</label>
        </div>
        <div class="actions">
          <button class="block" data-act="abrir-telao" ${itens.length ? '' : 'disabled'}>🖥️ Abrir telão</button>
        </div>
        <p class="hint">No telão, pressione <kbd>Espaço</kbd> para sortear. Use o botão de tela cheia para projetar.</p>
      </div>

      ${destaqueVencedores(ultimoResultado(resultados))}

      <div class="card">
        <div class="card-head"><h2>Lista (${itens.length})</h2>${botaoLimpar(itens)}</div>
        ${editorItens({ placeholder: 'Nome ou item' })}
        ${listaItens(itens, {
          extra: (it) => it.sorteado_na_rodada ? `<span class="badge ok">Rodada ${it.sorteado_na_rodada}</span>` : ''
        })}
      </div>

      ${historicoVencedores(resultados)}`;
  },

  async onClick(act, btn, ctx) {
    if (act === 'abrir-telao') abrirTelao(ctx);
  }
};

// ---------------------------------------------------------------------
// Overlay do telão. O resultado vem SEMPRE do banco; a rolagem de nomes
// é só efeito visual.
// ---------------------------------------------------------------------
function abrirTelao(ctx) {
  if (document.getElementById('telao')) return;

  const el = document.createElement('div');
  el.id = 'telao';
  el.className = 'telao';
  el.innerHTML = `
    <div class="telao-top">
      <span class="telao-titulo">${esc(ctx.estado.evento.titulo)}</span>
      <span class="telao-acoes">
        <button type="button" data-t="full">⛶ Tela cheia</button>
        <button type="button" data-t="fechar">✕ Fechar</button>
      </span>
    </div>
    <div class="telao-palco" id="telao-palco"></div>
    <div class="telao-base">
      <button type="button" class="telao-sortear" data-t="sortear">🎲 Sortear <kbd>Espaço</kbd></button>
    </div>`;
  document.body.appendChild(el);
  document.body.classList.add('no-scroll');

  const $palco = el.querySelector('#telao-palco');
  let girando = false;

  const dica = () => {
    const q = inteiro(ctx.ui.cfg.quantidade) || 1;
    $palco.innerHTML = `<div class="telao-dica">Pressione <kbd>Espaço</kbd> para sortear<br><small>${q} por rodada</small></div>`;
  };
  dica();

  async function sortear() {
    if (girando) return;
    girando = true;
    el.querySelector('.telao-sortear').disabled = true;

    const cfg = {
      quantidade: inteiro(ctx.ui.cfg.quantidade),
      excluir_sorteados: ctx.ui.cfg.excluir_sorteados !== false
    };
    const excluir = cfg.excluir_sorteados;
    const pool = ctx.estado.itens
      .filter((i) => !excluir || !i.sorteado_na_rodada)
      .map((i) => i.rotulo);

    const req = ctx.sortear(cfg);            // resultado real, decidido no PostgreSQL
    const t0 = performance.now();
    let delay = 60;
    while (pool.length && performance.now() - t0 < DURACAO_SUSPENSE) {
      $palco.innerHTML = `<div class="telao-girando">${esc(pool[Math.floor(Math.random() * pool.length)])}</div>`;
      await esperar(delay);
      delay = Math.min(delay * 1.12, 380);
    }
    const ok = await req;

    if (!ok) {
      dica();
    } else {
      const rs = ctx.estado.resultados;
      const ultimo = rs[rs.length - 1];
      const venc = ultimo.dados.vencedores || [];
      $palco.innerHTML = `
        <div class="telao-rodada">Rodada ${ultimo.rodada}</div>
        <div class="telao-vencedores ${venc.length === 1 ? 'unico' : ''}">
          ${venc.map((v) => `<div class="telao-vencedor">${esc(v.rotulo)}</div>`).join('')}
        </div>`;
    }
    girando = false;
    const b = el.querySelector('.telao-sortear');
    if (b) { b.disabled = false; b.blur(); }
  }

  async function alternarTelaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch { toast('Seu navegador não permitiu tela cheia.', true); }
  }

  function fechar() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    el.remove();
    document.body.classList.remove('no-scroll');
  }

  function onKeyDown(ev) {
    if (ev.code === 'Space') {
      ev.preventDefault();
      if (!ev.repeat) sortear();
    } else if (ev.key === 'Escape' && !document.fullscreenElement) {
      fechar();
    }
  }
  // evita que o Espaço "clique" num botão focado ao soltar a tecla
  function onKeyUp(ev) { if (ev.code === 'Space') ev.preventDefault(); }

  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-t]');
    if (!b) return;
    if (b.dataset.t === 'sortear') sortear();
    else if (b.dataset.t === 'full') alternarTelaCheia();
    else if (b.dataset.t === 'fechar') fechar();
    b.blur();
  });
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
}
