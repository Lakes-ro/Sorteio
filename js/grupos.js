// Modo: Divisão de Grupos / Times
import { esc, toast, copiar, inteiro } from '../utils.js';
import { editorItens, listaItens, botaoLimpar } from '../componentes/itens.js';

export function textoGrupos(titulo, grupos) {
  const blocos = grupos.map((g) =>
    `*Grupo ${g.numero}*\n${g.membros.map((m) => `• ${m}`).join('\n')}`);
  return `*${titulo}*\n\n${blocos.join('\n\n')}`;
}

export default {
  id: 'GRUPOS',
  nome: 'Divisão de Grupos / Times',
  icone: '👥',
  descricao: 'Embaralha a lista e divide em grupos equilibrados.',
  comItens: true,

  render({ estado, ui }) {
    const { itens, resultados } = estado;
    const ultimo = resultados.length ? resultados[resultados.length - 1] : null;
    const n = ui.cfg.quantidade_grupos ?? 2;

    const cards = ultimo ? ultimo.dados.grupos.map((g) => `
      <div class="grupo">
        <div class="grupo-tit">Grupo ${g.numero} <small>(${g.membros.length})</small></div>
        <ul>${g.membros.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
      </div>`).join('') : '';

    return `
      <div class="card">
        <h2>Configurar divisão</h2>
        <label class="campo">Quantidade de grupos
          <input type="number" min="2" max="50" data-cfg="quantidade_grupos" value="${esc(n)}"></label>
        <div class="actions"><button class="danger block" data-act="sortear" ${itens.length >= 2 ? '' : 'disabled'}>🎲 ${ultimo ? 'Dividir novamente' : 'Dividir em grupos'}</button></div>
      </div>

      ${ultimo ? `
        <div class="card">
          <div class="card-head"><h2>Divisão nº ${ultimo.rodada}</h2>
            <button class="wa sm" data-act="copiar-grupos">📋 Copiar para WhatsApp</button></div>
          <div class="grupos">${cards}</div>
        </div>` : ''}

      <div class="card">
        <div class="card-head"><h2>Participantes (${itens.length})</h2>${botaoLimpar(itens)}</div>
        ${editorItens({ placeholder: 'Nome do participante' })}
        ${listaItens(itens)}
      </div>`;
  },

  async onClick(act, btn, ctx) {
    if (act === 'sortear') {
      const ok = await ctx.sortear({ quantidade_grupos: inteiro(ctx.ui.cfg.quantidade_grupos) });
      if (ok) toast('Grupos formados! 👥');
    } else if (act === 'copiar-grupos') {
      const rs = ctx.estado.resultados;
      const ultimo = rs[rs.length - 1];
      if (!ultimo) return;
      await copiar(textoGrupos(ctx.estado.evento.titulo, ultimo.dados.grupos));
      toast('Grupos copiados ✔ — é só colar no WhatsApp');
    }
  }
};
