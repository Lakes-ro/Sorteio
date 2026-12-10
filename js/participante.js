// Tela do participante: ?t=<token> (revela o amigo oculto)
import { revelarAmigo } from '../api.js';
import { $app, UUID_RE, ERROS, esc, msgErro, loading, telaErro, setTitulo } from '../utils.js';

export async function viewParticipante(token) {
  setTitulo('Amigo Oculto');
  loading();
  if (!UUID_RE.test(token)) return telaErro(ERROS.link_invalido);

  try {
    const data = await revelarAmigo(token);
    $app.innerHTML = `
      <div class="card center">
        <div class="big">🎁</div>
        <h2>Olá, ${esc(data.nome)}!</h2>
        <p class="hint" style="margin-top:0">Seu amigo oculto é:</p>
        <div class="reveal-name">${esc(data.amigo)}</div>
        <div class="warn">🤫 Segredo! Não conte a ninguém quem você tirou. Este link já foi marcado como visualizado.</div>
      </div>`;
  } catch (e) {
    telaErro(msgErro(e));
  }
}
