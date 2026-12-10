// Ponto de entrada: decide qual tela mostrar conforme a URL.
//   ?t=<token>      → participante
//   ?admin=<chave>  → administrador (ou raiz, que gera uma chave nova)
import { viewParticipante } from './participante.js';
import { iniciarAdmin } from './admin.js';

const params = new URLSearchParams(location.search);

if (params.get('t')) {
  viewParticipante(params.get('t'));
} else {
  iniciarAdmin(params);
}
