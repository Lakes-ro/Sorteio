// Camada de acesso ao Supabase: o frontend só conversa via RPC (SECURITY DEFINER).
// Funções com prefixo "sz_" para não conflitar com outros projetos no mesmo Supabase.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });

async function rpc(nome, args) {
  const { data, error } = await sb.rpc(nome, args);
  if (error) throw error;
  return data;
}

export const vincularOuListarEspaco = (chave, adminKey = null) =>
  rpc('sz_vincular_ou_listar_espaco', { p_workspace_key: chave, p_admin_key_opcional: adminKey });

export const criarEvento = (titulo, modo, config = {}, chave = null) =>
  rpc('sz_criar_evento', { p_titulo: titulo, p_modo: modo, p_config: config, p_workspace_key: chave });

export const obterEstadoAdmin = (adminKey) =>
  rpc('sz_obter_estado_admin', { p_admin_key: adminKey });

// acao: 'adicionar' | 'lote' | 'remover' | 'limpar'
export const gerenciarItens = (adminKey, acao, { rotulo = null, lote = null, itemId = null } = {}) =>
  rpc('sz_gerenciar_itens', {
    p_admin_key: adminKey, p_acao: acao, p_rotulo: rotulo, p_lista_lote: lote, p_item_id: itemId
  });

export const executarSorteio = (adminKey, configRodada = {}) =>
  rpc('sz_executar_sorteio', { p_admin_key: adminKey, p_config_rodada: configRodada });

export const revelarAmigo = (token) =>
  rpc('sz_revelar_amigo', { p_token: token });
