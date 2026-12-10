// Modo: Sorteio de Brinde / Lista
import { esc, toast, inteiro } from '../utils.js';
import { editorItens, listaItens, botaoLimpar } from '../componentes/itens.js';
import { ultimoResultado, destaqueVencedores, historicoVencedores } from '../componentes/resultados.js';

export default {
  id: 'BRINDE_LISTA',
  nome: 'Sorteio de Brinde / Lista',
  icone: '🎁',
  descricao: 'Sorteia um ou mais vencedores de uma lista, em várias rodadas.',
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
        <div class="actions"><button class="danger block" data-act="sortear" ${itens.length ? '' : 'disabled'}>🎲 Sortear</button></div>
      </div>

      ${destaqueVencedores(ultimoResultado(resultados))}

      <div class="card">
        <div class="card-head"><h2>Lista (${itens.length})</h2>${botaoLimpar(itens)}</div>
        ${editorItens({ placeholder: 'Nome ou item' , rotuloLote: 'Colar vários nomes' })}
        ${listaItens(itens, {
          extra: (it) => it.sorteado_na_rodada ? `<span class="badge ok">Rodada ${it.sorteado_na_rodada}</span>` : ''
        })}
      </div>

      ${historicoVencedores(resultados)}`;
  },

  async onClick(act, btn, ctx) {
    if (act !== 'sortear') return;
    const ok = await ctx.sortear({
      quantidade: inteiro(ctx.ui.cfg.quantidade),
      excluir_sorteados: ctx.ui.cfg.excluir_sorteados !== false
    });
    if (ok) toast('Rodada sorteada! 🏆');
  }
};
