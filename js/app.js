// Ponto de entrada: escolhe a tela conforme a URL.
//   ?t=<token>      → participante (revela o amigo oculto)
//   ?admin=<chave>  → painel do administrador do evento
//   (sem parâmetros)→ início: criar sorteio + meus eventos
import { viewParticipante } from './views/participante.js';
import { iniciarAdmin } from './views/admin.js';
import { iniciarHome } from './views/home.js';

const params = new URLSearchParams(location.search);

if (params.get('t')) viewParticipante(params.get('t'));
else if (params.get('admin')) iniciarAdmin(params.get('admin'));
else iniciarHome();
