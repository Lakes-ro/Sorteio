// Camada de acesso ao Supabase: o frontend só conversa via RPC (SECURITY DEFINER).
// As funções têm prefixo "ao_" para não conflitar com outros projetos no mesmo Supabase.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });

export const adminEstado     = (adminKey)       => sb.rpc('ao_admin_estado', { p_admin_key: adminKey });
export const adicionarNome   = (adminKey, nome) => sb.rpc('ao_admin_estado', { p_admin_key: adminKey, p_novo_nome: nome });
export const removerPessoa   = (adminKey, id)   => sb.rpc('ao_admin_estado', { p_admin_key: adminKey, p_remover_id: id });
export const realizarSorteio = (adminKey)       => sb.rpc('ao_realizar_sorteio', { p_admin_key: adminKey });
export const revelarAmigo    = (token)          => sb.rpc('ao_revelar_amigo', { p_token: token });
