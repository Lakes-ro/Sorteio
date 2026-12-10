// Blocos de resultado reutilizados (brinde/telão, números, grupos).
import { esc } from '../utils.js';

export const ultimoResultado = (resultados) =>
  resultados.length ? resultados[resultados.length - 1] : null;

export function destaqueVencedores(res) {
  if (!res) return '';
  const venc = res.dados.vencedores || [];
  return `
    <div class="destaque">
      <div class="destaque-tit">🏆 Rodada ${res.rodada}</div>
      <div class="chips">${venc.map((v) => `<span class="chip chip-big">${esc(v.rotulo)}</span>`).join('')}</div>
    </div>`;
}

export function historicoVencedores(resultados) {
  if (resultados.length < 1) return '';
  const linhas = [...resultados].reverse().map((r) => `
    <li><strong>Rodada ${r.rodada}</strong>
      <span class="chips">${(r.dados.vencedores || []).map((v) => `<span class="chip">${esc(v.rotulo)}</span>`).join('')}</span>
    </li>`).join('');
  return `<div class="card"><h2>Histórico de rodadas</h2><ul class="hist">${linhas}</ul></div>`;
}
