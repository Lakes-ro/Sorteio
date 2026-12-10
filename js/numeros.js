// Modo: Sorteio de Números
import { esc, toast, inteiro } from '../utils.js';

export default {
  id: 'NUMEROS',
  nome: 'Sorteio de Números',
  icone: '🔢',
  descricao: 'Sorteia números num intervalo, com opção de não repetir.',
  comItens: false,

  render({ estado, ui }) {
    const { resultados } = estado;
    const cfg = ui.cfg;
    const ultimo = resultados.length ? resultados[resultados.length - 1] : null;
    const total = resultados.reduce((s, r) => s + (r.dados.numeros || []).length, 0);

    const bolas = (nums) => nums.map((n) => `<span class="bola">${esc(n)}</span>`).join('');

    return `
      <div class="card">
        <h2>Configurar sorteio</h2>
        <div class="grid3">
          <label class="campo">Mínimo<input type="number" data-cfg="minimo" value="${esc(cfg.minimo ?? 1)}"></label>
          <label class="campo">Máximo<input type="number" data-cfg="maximo" value="${esc(cfg.maximo ?? 100)}"></label>
          <label class="campo">Quantidade<input type="number" min="1" max="100" data-cfg="quantidade" value="${esc(cfg.quantidade ?? 1)}"></label>
        </div>
        <label class="check"><input type="checkbox" data-cfg="nao_repetir" ${cfg.nao_repetir !== false ? 'checked' : ''}>
          Não repetir números já sorteados</label>
        <div class="actions"><button class="danger block" data-act="sortear">🎲 Sortear números</button></div>
      </div>

      ${ultimo ? `
        <div class="destaque">
          <div class="destaque-tit">🔢 Rodada ${ultimo.rodada} (${ultimo.dados.minimo} a ${ultimo.dados.maximo})</div>
          <div class="bolas">${bolas(ultimo.dados.numeros)}</div>
        </div>` : ''}

      ${resultados.length ? `
        <div class="card">
          <h2>Histórico (${total} números)</h2>
          <ul class="hist">${[...resultados].reverse().map((r) => `
            <li><strong>Rodada ${r.rodada}</strong> <span class="bolas bolas-sm">${bolas(r.dados.numeros)}</span></li>`).join('')}
          </ul>
        </div>` : ''}`;
  },

  async onClick(act, btn, ctx) {
    if (act !== 'sortear') return;
    const c = ctx.ui.cfg;
    const ok = await ctx.sortear({
      minimo: inteiro(c.minimo), maximo: inteiro(c.maximo),
      quantidade: inteiro(c.quantidade), nao_repetir: c.nao_repetir !== false
    });
    if (ok) toast('Números sorteados! 🔢');
  }
};
