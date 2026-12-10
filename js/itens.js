// Editor e lista de itens (nomes / prêmios) compartilhados pelos modos que usam lista.
import { esc } from '../utils.js';

export function editorItens({ placeholder = 'Nome', rotuloLote = 'Colar vários nomes' } = {}) {
  return `
    <form class="row" data-form="item" autocomplete="off">
      <input type="text" name="rotulo" maxlength="80" placeholder="${esc(placeholder)}" required>
      <button type="submit">Adicionar</button>
    </form>
    <details class="lote">
      <summary>📋 ${esc(rotuloLote)}</summary>
      <form data-form="lote">
        <textarea name="lote" rows="6" placeholder="Um por linha&#10;Ana&#10;Bruno&#10;Carla"></textarea>
        <button class="ghost" type="submit">Importar lista</button>
      </form>
    </details>`;
}

// extra(item) → html opcional exibido à direita do nome (badges, botões)
export function listaItens(itens, { removivel = true, extra = null, vazio = 'Nenhum item ainda. Adicione o primeiro acima.' } = {}) {
  if (!itens.length) return `<p class="empty">${esc(vazio)}</p>`;
  const li = itens.map((it) => `
    <li class="item">
      <span class="item-nome">${esc(it.rotulo)}</span>
      <span class="item-extra">
        ${extra ? extra(it) : ''}
        ${removivel ? `<button class="icon" data-act="remover" data-id="${esc(it.id)}" title="Remover" aria-label="Remover ${esc(it.rotulo)}">✕</button>` : ''}
      </span>
    </li>`).join('');
  return `<ul class="itens">${li}</ul>`;
}

export function botaoLimpar(itens) {
  return itens.length
    ? `<button class="ghost sm" data-act="limpar">🗑 Limpar lista</button>`
    : '';
}
