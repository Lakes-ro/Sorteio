// Tela do participante: ?t=<token>
import { revelarAmigo } from './api.js';
import { $app, UUID_RE, ERROS, esc, msgErro, loading, telaErro, setSubtitulo } from './utils.js';

export async function viewParticipante(token) {
  setSubtitulo('Seu amigo oculto está esperando por você');
  loading();
  if (!UUID_RE.test(token)) return telaErro(ERROS.link_invalido);

  try {
    const { data, error } = await revelarAmigo(token);
    if (error) throw error;
    $app.innerHTML = `
      <div class="card center">
        <div class="gift">🎁</div>
        <h2>Olá, ${esc(data.nome)}!</h2>
        <p class="reveal-label">Seu amigo oculto é:</p>
        <div class="reveal-name">${esc(data.amigo)}</div>
        <div class="warn">🤫 Segredo! Não conte a ninguém quem você tirou. Este link já foi marcado como visualizado.</div>
      </div>`;
  } catch (e) {
    telaErro(msgErro(e));
  }
}
