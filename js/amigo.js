// Modo: Amigo Oculto / Secreto
import { esc, toast, copiar, linkParticipante } from '../utils.js';
import { obterEstadoAdmin } from '../api.js';
import { editorItens, listaItens, botaoLimpar } from '../componentes/itens.js';

export default {
  id: 'AMIGO_OCULTO',
  nome: 'Amigo Oculto / Secreto',
  icone: '🎅',
  descricao: 'Cada pessoa recebe um link secreto que revela quem ela tirou.',
  comItens: true,

  render({ estado }) {
    const { evento, itens } = estado;
    const sorteado = evento.status === 'SORTEADO';

    if (!sorteado) {
      return `
        <div class="card">
          <div class="card-head"><h2>Participantes (${itens.length})</h2>${botaoLimpar(itens)}</div>
          ${editorItens({ placeholder: 'Nome do participante' })}
          ${listaItens(itens, { vazio: 'Nenhum participante ainda. Adicione o primeiro nome acima.' })}
          ${itens.length >= 3
            ? `<div class="actions"><button class="danger block" data-act="sortear">🎲 Realizar sorteio</button></div>
               <p class="hint">Depois do sorteio não será possível adicionar nem remover participantes.</p>`
            : `<p class="hint">Adicione pelo menos 3 participantes para liberar o sorteio.</p>`}
        </div>`;
    }

    const linhas = itens.map((it) => `
      <li class="item item-col">
        <div class="item-lin">
          <span class="item-nome">${esc(it.rotulo)}</span>
          <span class="badge ${it.visualizado ? 'ok' : 'no'}">${it.visualizado ? 'Visualizado' : 'Não abriu'}</span>
        </div>
        <div class="row-wrap">
          <button class="ghost sm" data-act="copiar-link" data-token="${esc(it.token)}">📋 Copiar link</button>
          <button class="wa sm" data-act="whats" data-token="${esc(it.token)}" data-nome="${esc(it.rotulo)}">WhatsApp</button>
        </div>
      </li>`).join('');

    return `
      <div class="card">
        <div class="card-head"><h2>Sorteio realizado ✅</h2></div>
        <p class="hint" style="margin-top:0">Envie a cada pessoa o link individual dela. Nem você vê quem tirou quem — evite abrir os links dos outros.</p>
        <ul class="itens">${linhas}</ul>
        <div class="actions"><button class="ghost block" data-act="atualizar">🔄 Atualizar status</button></div>
      </div>`;
  },

  async onClick(act, btn, ctx) {
    if (act === 'sortear') {
      if (!confirm('Realizar o sorteio agora? Depois disso a lista não poderá ser alterada.')) return;
      const ok = await ctx.sortear({});
      if (ok) toast('Sorteio realizado! 🎉');
    } else if (act === 'atualizar') {
      await ctx.executar(() => obterEstadoAdmin(ctx.adminKey));
      toast('Status atualizado');
    } else if (act === 'copiar-link') {
      await copiar(linkParticipante(btn.dataset.token));
      toast('Link copiado ✔');
    } else if (act === 'whats') {
      const texto = `🎄 Oi, ${btn.dataset.nome}! Este é o seu link do Amigo Oculto. Abra para descobrir quem você tirou (e não conte a ninguém 🤫):\n${linkParticipante(btn.dataset.token)}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    }
  }
};
