// "Meu Espaço": chave de espaço para sincronizar eventos entre dispositivos.
import { LS_ESPACO } from './config.js';
import { vincularOuListarEspaco } from './api.js';
import { esc, copiar, toast, msgErro } from './utils.js';

const CHAVE_RE = /^[A-Z0-9][A-Z0-9-]{4,38}[A-Z0-9]$/;
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 símbolos, sem I/O/0/1

const $btn = document.getElementById('btn-espaco');
const $dlg = document.getElementById('dlg-espaco');

let opcoes = { adminKey: null, aoMudar: () => {} };

// ---------- cache local ----------
export function getChave() {
  try { return localStorage.getItem(LS_ESPACO) || null; } catch { return null; }
}
function salvarChave(c) {
  try { if (c) localStorage.setItem(LS_ESPACO, c); else localStorage.removeItem(LS_ESPACO); } catch { /* ignora */ }
}

export const normalizar = (s) => String(s || '').toUpperCase().replace(/\s+/g, '');

// Ex.: RF-8X92-K4M1-Q7WD (12 caracteres aleatórios do crypto)
export function gerarChave() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const c = Array.from(bytes, (b) => ALFABETO[b % 32]);
  return `RF-${c.slice(0, 4).join('')}-${c.slice(4, 8).join('')}-${c.slice(8, 12).join('')}`;
}

// ---------- interface ----------
export function iniciarEspaco({ adminKey = null, aoMudar = () => {} } = {}) {
  opcoes = { adminKey, aoMudar };
  $btn.hidden = false;
  atualizarBotao();
  $btn.onclick = () => { renderDialog(); if (!$dlg.open) $dlg.showModal(); };

  $dlg.onclick = async (ev) => {
    if (ev.target === $dlg) { $dlg.close(); return; }
    const btn = ev.target.closest('[data-esp]');
    if (!btn) return;
    const acao = btn.dataset.esp;
    try {
      if (acao === 'fechar') $dlg.close();
      else if (acao === 'copiar') { await copiar(getChave()); toast('Código copiado ✔'); }
      else if (acao === 'gerar') await entrar(gerarChave());
      else if (acao === 'sair') { salvarChave(null); atualizarBotao(); renderDialog(); opcoes.aoMudar(null, []); toast('Você saiu do espaço neste dispositivo.'); }
    } catch (e) {
      toast(e && e.message === 'copy_failed' ? 'Não foi possível copiar.' : msgErro(e), true);
    }
  };
  $dlg.onsubmit = async (ev) => {
    ev.preventDefault();
    const val = normalizar(ev.target.elements.codigo.value);
    if (!CHAVE_RE.test(val)) { toast('Código inválido. Use de 6 a 40 letras, números e hífens.', true); return; }
    try { await entrar(val); } catch (e) { toast(msgErro(e), true); }
  };
}

function atualizarBotao() {
  const ativo = !!getChave();
  $btn.classList.toggle('ativo', ativo);
  $btn.textContent = ativo ? '🔑 Meu Espaço ●' : '🔑 Meu Espaço';
}

// Registra/entra no espaço (cria se não existir), vincula o evento atual e avisa a tela
async function entrar(chave) {
  const dados = await vincularOuListarEspaco(chave, opcoes.adminKey);
  salvarChave(dados.chave);
  atualizarBotao();
  renderDialog();
  opcoes.aoMudar(dados.chave, dados.eventos || []);
  toast(`Espaço ativo: ${dados.chave}`);
}

function renderDialog() {
  const chave = getChave();
  $dlg.innerHTML = `
    <div class="dlg-in">
      <div class="dlg-head"><h2>🔑 Meu Espaço</h2>
        <button class="icon" data-esp="fechar" aria-label="Fechar">✕</button></div>
      <p class="hint" style="margin-top:0">O código do seu espaço guarda seus sorteios na nuvem. Digite-o em outro
        celular ou computador para abrir todos os seus eventos. <strong>Quem tiver o código acessa seus eventos: guarde com cuidado.</strong></p>
      ${chave ? `
        <div class="codigo-box"><code>${esc(chave)}</code></div>
        <div class="row-wrap">
          <button class="ghost" data-esp="copiar">📋 Copiar código</button>
          <button class="ghost" data-esp="sair">Sair deste espaço</button>
        </div>
        <hr>
        <p class="hint" style="margin-top:0">Trocar para outro espaço:</p>`
      : `
        <button class="block" data-esp="gerar">✨ Gerar meu código</button>
        <p class="hint center">ou</p>
        <p class="hint" style="margin-top:0">Já tenho um código:</p>`}
      <form class="row" autocomplete="off">
        <input type="text" name="codigo" placeholder="RF-XXXX-XXXX" maxlength="45" autocapitalize="characters" required>
        <button type="submit">Entrar</button>
      </form>
    </div>`;
}
