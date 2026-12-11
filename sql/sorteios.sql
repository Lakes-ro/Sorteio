-- =====================================================================
-- SISTEMA UNIVERSAL DE SORTEIOS - SQL isolado (Supabase compartilhado)
--
-- Cria SOMENTE:
--   * schema   sorteios                         (privado, fora da API)
--   * tabelas  sorteios.espacos / eventos / itens_evento / resultados_sorteio
--   * funções  public.sz_*                      (prefixo "sz_" evita conflitos)
--
-- Não altera nem remove nada de outros projetos. Não mexe no schema
-- "amigo_oculto" do projeto anterior. É idempotente (pode rodar de novo).
-- =====================================================================

-- 1) SCHEMA PRIVADO -----------------------------------------------------
create schema if not exists sorteios;
revoke all on schema sorteios from public, anon, authenticated;

-- 2) TABELAS ------------------------------------------------------------
create table if not exists sorteios.espacos (
  chave      text primary key
             check (chave ~ '^[A-Z0-9][A-Z0-9-]{4,38}[A-Z0-9]$'),
  created_at timestamptz not null default now()
);

create table if not exists sorteios.eventos (
  id            uuid primary key default gen_random_uuid(),
  admin_key     uuid not null unique default gen_random_uuid(),
  workspace_key text references sorteios.espacos(chave) on delete set null,
  titulo        text not null check (char_length(btrim(titulo)) between 1 and 80),
  modo          text not null check (modo in ('AMIGO_OCULTO','BRINDE_LISTA','TELAO','NUMEROS','GRUPOS')),
  config        jsonb not null default '{}'::jsonb,
  status        text not null default 'RASCUNHO' check (status in ('RASCUNHO','SORTEADO')),
  created_at    timestamptz not null default now()
);
create index if not exists eventos_workspace_idx on sorteios.eventos (workspace_key, created_at desc);

create table if not exists sorteios.itens_evento (
  id                 uuid primary key default gen_random_uuid(),
  seq                bigint generated always as identity,   -- mantém a ordem de cadastro
  evento_id          uuid not null references sorteios.eventos(id) on delete cascade,
  rotulo             text not null check (char_length(btrim(rotulo)) between 1 and 80),
  token              uuid not null unique default gen_random_uuid(),
  amigo_oculto_id    uuid references sorteios.itens_evento(id) on delete set null,
  visualizado        boolean not null default false,
  sorteado_na_rodada int,
  created_at         timestamptz not null default now()
);
create index if not exists itens_evento_evento_idx on sorteios.itens_evento (evento_id, seq);

create table if not exists sorteios.resultados_sorteio (
  id         uuid primary key default gen_random_uuid(),
  evento_id  uuid not null references sorteios.eventos(id) on delete cascade,
  rodada     int not null,
  dados      jsonb not null,
  created_at timestamptz not null default now(),
  unique (evento_id, rodada)
);

-- 3) RLS LIGADO EM TODAS, SEM NENHUMA POLÍTICA, SEM GRANTS ---------------
alter table sorteios.espacos             enable row level security;
alter table sorteios.eventos             enable row level security;
alter table sorteios.itens_evento        enable row level security;
alter table sorteios.resultados_sorteio  enable row level security;

revoke all on table sorteios.espacos             from public, anon, authenticated;
revoke all on table sorteios.eventos             from public, anon, authenticated;
revoke all on table sorteios.itens_evento        from public, anon, authenticated;
revoke all on table sorteios.resultados_sorteio  from public, anon, authenticated;

-- 4) FUNÇÕES AUXILIARES (privadas, no schema sorteios) ------------------
create or replace function sorteios.cfg_int(
  p_cfg jsonb, p_key text, p_def int, p_min int, p_max int
) returns int
language plpgsql immutable set search_path = ''
as $$
declare v text := p_cfg ->> p_key;
begin
  if v is null or btrim(v) = '' then return p_def; end if;
  if v !~ '^-?[0-9]{1,9}$' then raise exception 'config_invalida'; end if;
  if v::int < p_min or v::int > p_max then raise exception 'config_invalida'; end if;
  return v::int;
end;
$$;

create or replace function sorteios.cfg_bool(
  p_cfg jsonb, p_key text, p_def boolean
) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare v text := p_cfg ->> p_key;
begin
  if v is null then return p_def; end if;
  if v in ('true', 'false') then return v::boolean; end if;
  raise exception 'config_invalida';
end;
$$;

-- Estado do evento para o administrador. NUNCA expõe amigo_oculto_id.
-- O token só aparece no AMIGO_OCULTO depois de sorteado.
create or replace function sorteios.estado_admin(p_evento_id uuid)
returns jsonb
language sql set search_path = ''
as $$
  select jsonb_build_object(
    'evento', jsonb_build_object(
      'titulo', e.titulo, 'modo', e.modo, 'config', e.config,
      'status', e.status, 'workspace_key', e.workspace_key, 'created_at', e.created_at),
    'itens', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'rotulo', i.rotulo, 'visualizado', i.visualizado,
               'sorteado_na_rodada', i.sorteado_na_rodada,
               'token', case when e.modo = 'AMIGO_OCULTO' and e.status = 'SORTEADO'
                             then i.token else null end
             ) order by i.seq)
      from sorteios.itens_evento i where i.evento_id = e.id), '[]'::jsonb),
    'resultados', coalesce((
      select jsonb_agg(jsonb_build_object(
               'rodada', r.rodada, 'dados', r.dados, 'created_at', r.created_at
             ) order by r.rodada)
      from sorteios.resultados_sorteio r where r.evento_id = e.id), '[]'::jsonb)
  )
  from sorteios.eventos e where e.id = p_evento_id;
$$;

revoke all on function sorteios.cfg_int(jsonb, text, int, int, int) from public;
revoke all on function sorteios.cfg_bool(jsonb, text, boolean)      from public;
revoke all on function sorteios.estado_admin(uuid)                  from public;

-- 5) RPC: sz_vincular_ou_listar_espaco ----------------------------------
create or replace function public.sz_vincular_ou_listar_espaco(
  p_workspace_key       text,
  p_admin_key_opcional  uuid default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_key text := upper(regexp_replace(coalesce(p_workspace_key, ''), '\s', '', 'g'));
begin
  if v_key !~ '^[A-Z0-9][A-Z0-9-]{4,38}[A-Z0-9]$' then
    raise exception 'chave_espaco_invalida';
  end if;

  insert into sorteios.espacos (chave) values (v_key) on conflict do nothing;

  if p_admin_key_opcional is not null then
    update sorteios.eventos set workspace_key = v_key
     where admin_key = p_admin_key_opcional;
  end if;

  return jsonb_build_object(
    'chave', v_key,
    'eventos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'admin_key', e.admin_key, 'titulo', e.titulo, 'modo', e.modo,
               'status', e.status, 'created_at', e.created_at,
               'total_itens', (select count(*) from sorteios.itens_evento i where i.evento_id = e.id)
             ) order by e.created_at desc)
      from sorteios.eventos e where e.workspace_key = v_key), '[]'::jsonb)
  );
end;
$$;

-- 6) RPC: sz_criar_evento -----------------------------------------------
create or replace function public.sz_criar_evento(
  p_titulo        text,
  p_modo          text,
  p_config        jsonb default '{}'::jsonb,
  p_workspace_key text  default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_titulo text  := btrim(coalesce(p_titulo, ''));
  v_cfg    jsonb := coalesce(p_config, '{}'::jsonb);
  v_key    text  := nullif(upper(regexp_replace(coalesce(p_workspace_key, ''), '\s', '', 'g')), '');
  v_admin  uuid;
begin
  if v_titulo = '' or char_length(v_titulo) > 80 then
    raise exception 'titulo_invalido';
  end if;
  if p_modo is null or p_modo not in ('AMIGO_OCULTO','BRINDE_LISTA','TELAO','NUMEROS','GRUPOS') then
    raise exception 'modo_invalido';
  end if;
  if jsonb_typeof(v_cfg) <> 'object' or char_length(v_cfg::text) > 2000 then
    raise exception 'config_invalida';
  end if;

  if v_key is not null then
    if v_key !~ '^[A-Z0-9][A-Z0-9-]{4,38}[A-Z0-9]$' then
      raise exception 'chave_espaco_invalida';
    end if;
    insert into sorteios.espacos (chave) values (v_key) on conflict do nothing;
  end if;

  insert into sorteios.eventos (workspace_key, titulo, modo, config)
  values (v_key, v_titulo, p_modo, v_cfg)
  returning admin_key into v_admin;

  return jsonb_build_object('admin_key', v_admin);
end;
$$;

-- 7) RPC: sz_obter_estado_admin -----------------------------------------
create or replace function public.sz_obter_estado_admin(p_admin_key uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  select id into v_id from sorteios.eventos where admin_key = p_admin_key;
  if v_id is null then raise exception 'evento_nao_encontrado'; end if;
  return sorteios.estado_admin(v_id);
end;
$$;

-- 8) RPC: sz_gerenciar_itens --------------------------------------------
-- p_acao: 'adicionar' | 'lote' | 'remover' | 'limpar'
create or replace function public.sz_gerenciar_itens(
  p_admin_key  uuid,
  p_acao       text,
  p_rotulo     text default null,
  p_lista_lote text default null,
  p_item_id    uuid default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ev     sorteios.eventos%rowtype;
  v_total  int;
  v_rot    text;
  v_ins    int := 0;
  v_validas int := 0;
  v_ign    int := 0;
begin
  select * into v_ev from sorteios.eventos where admin_key = p_admin_key for update;
  if not found then raise exception 'evento_nao_encontrado'; end if;

  if v_ev.modo = 'NUMEROS' then raise exception 'modo_sem_itens'; end if;
  if v_ev.modo = 'AMIGO_OCULTO' and v_ev.status = 'SORTEADO' then
    raise exception 'sorteio_ja_realizado';
  end if;

  select count(*) into v_total from sorteios.itens_evento where evento_id = v_ev.id;

  if p_acao = 'adicionar' then
    v_rot := btrim(coalesce(p_rotulo, ''));
    if v_rot = '' then raise exception 'nome_vazio'; end if;
    if char_length(v_rot) > 80 then raise exception 'nome_muito_longo'; end if;
    if v_total >= 500 then raise exception 'limite_itens'; end if;
    if v_ev.modo = 'AMIGO_OCULTO' and exists (
         select 1 from sorteios.itens_evento
          where evento_id = v_ev.id and lower(rotulo) = lower(v_rot)) then
      raise exception 'nome_duplicado';
    end if;
    insert into sorteios.itens_evento (evento_id, rotulo) values (v_ev.id, v_rot);

  elsif p_acao = 'lote' then
    if char_length(coalesce(p_lista_lote, '')) > 30000 then
      raise exception 'lista_muito_grande';
    end if;
    if v_total >= 500 then raise exception 'limite_itens'; end if;

    with linhas as (
      select btrim(l.t) as rot, l.n
      from regexp_split_to_table(coalesce(p_lista_lote, ''), E'\r?\n') with ordinality as l(t, n)
    ), validas as (
      select left(rot, 80) as rot, n from linhas where rot <> ''
    ), ranqueadas as (
      select rot, n,
             row_number() over (partition by lower(rot) order by n) as dup
      from validas
    ), novas as (
      select r.rot, r.n from ranqueadas r
      where (v_ev.modo <> 'AMIGO_OCULTO'
             or (r.dup = 1 and not exists (
                   select 1 from sorteios.itens_evento i
                    where i.evento_id = v_ev.id and lower(i.rotulo) = lower(r.rot))))
      order by r.n
      limit greatest(0, 500 - v_total)
    ), ins as (
      insert into sorteios.itens_evento (evento_id, rotulo)
      select v_ev.id, rot from novas order by n
      returning 1
    )
    select (select count(*) from ins), (select count(*) from validas)
      into v_ins, v_validas;
    v_ign := v_validas - v_ins;

  elsif p_acao = 'remover' then
    delete from sorteios.itens_evento where id = p_item_id and evento_id = v_ev.id;

  elsif p_acao = 'limpar' then
    delete from sorteios.itens_evento where evento_id = v_ev.id;

  else
    raise exception 'acao_invalida';
  end if;

  return sorteios.estado_admin(v_ev.id) || jsonb_build_object('ignorados', v_ign);
end;
$$;

-- 9) RPC: sz_executar_sorteio -------------------------------------------
-- Toda a lógica de sorteio roda aqui dentro do PostgreSQL.
create or replace function public.sz_executar_sorteio(
  p_admin_key      uuid,
  p_config_rodada  jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ev      sorteios.eventos%rowtype;
  v_in      jsonb := coalesce(p_config_rodada, '{}'::jsonb);
  v_cfg     jsonb;
  v_total   int;
  v_rodada  int;
  v_qtd     int;
  v_excl    boolean;
  v_min     int;
  v_max     int;
  v_nrep    boolean;
  v_ng      int;
  v_venc    jsonb;
  v_nums    jsonb;
  v_grupos  jsonb;
  v_usados  int[];
  v_dados   jsonb;
  v_salvar  jsonb := '{}'::jsonb;
begin
  select * into v_ev from sorteios.eventos where admin_key = p_admin_key for update;
  if not found then raise exception 'evento_nao_encontrado'; end if;

  if jsonb_typeof(v_in) <> 'object' or char_length(v_in::text) > 2000 then
    raise exception 'config_invalida';
  end if;
  v_cfg := v_ev.config || v_in;

  select coalesce(max(rodada), 0) + 1 into v_rodada
    from sorteios.resultados_sorteio where evento_id = v_ev.id;
  select count(*) into v_total from sorteios.itens_evento where evento_id = v_ev.id;

  if v_ev.modo = 'AMIGO_OCULTO' then
    if v_ev.status = 'SORTEADO' then raise exception 'sorteio_ja_realizado'; end if;
    if v_total < 3 then raise exception 'minimo_3_participantes'; end if;

    -- ciclo único fechado: cada um tira o próximo; o último tira o primeiro
    with embaralhado as (
      select id, row_number() over (order by random()) as rn
        from sorteios.itens_evento where evento_id = v_ev.id
    ), ciclo as (
      select id,
             coalesce(lead(id) over (order by rn),
                      first_value(id) over (order by rn)) as amigo_id
        from embaralhado
    )
    update sorteios.itens_evento s
       set amigo_oculto_id = c.amigo_id
      from ciclo c
     where s.id = c.id;

    -- o resultado guardado NÃO contém quem tirou quem
    v_dados := jsonb_build_object('tipo', 'AMIGO_OCULTO', 'participantes', v_total);

  elsif v_ev.modo in ('BRINDE_LISTA', 'TELAO') then
    v_qtd  := sorteios.cfg_int(v_cfg, 'quantidade', 1, 1, 100);
    v_excl := sorteios.cfg_bool(v_cfg, 'excluir_sorteados', true);

    with elegiveis as (
      select id, rotulo
        from sorteios.itens_evento
       where evento_id = v_ev.id
         and (not v_excl or sorteado_na_rodada is null)
    ), ordenados as (
      select id, rotulo, row_number() over (order by random()) as rn from elegiveis
    ), escolhidos as (
      select id, rotulo, rn from ordenados where rn <= v_qtd
    ), marcados as (
      update sorteios.itens_evento i
         set sorteado_na_rodada = v_rodada
        from escolhidos e
       where i.id = e.id
      returning i.id
    )
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'rotulo', rotulo) order by rn), '[]'::jsonb)
      into v_venc
      from escolhidos;

    if jsonb_array_length(v_venc) = 0 then raise exception 'sem_itens_elegiveis'; end if;

    v_dados  := jsonb_build_object('tipo', v_ev.modo, 'vencedores', v_venc,
                                   'quantidade', v_qtd, 'excluir_sorteados', v_excl);
    v_salvar := jsonb_build_object('quantidade', v_qtd, 'excluir_sorteados', v_excl);

  elsif v_ev.modo = 'NUMEROS' then
    v_min  := sorteios.cfg_int(v_cfg, 'minimo', 1, -1000000, 1000000);
    v_max  := sorteios.cfg_int(v_cfg, 'maximo', 100, -1000000, 1000000);
    v_qtd  := sorteios.cfg_int(v_cfg, 'quantidade', 1, 1, 100);
    v_nrep := sorteios.cfg_bool(v_cfg, 'nao_repetir', true);
    if v_min > v_max or (v_max - v_min) >= 1000000 then
      raise exception 'config_invalida';
    end if;

    v_usados := '{}'::int[];
    if v_nrep then
      select coalesce(array_agg(x::int), '{}'::int[]) into v_usados
        from sorteios.resultados_sorteio r,
             lateral jsonb_array_elements_text(r.dados -> 'numeros') as x
       where r.evento_id = v_ev.id;
    end if;

    select coalesce(jsonb_agg(n order by rn), '[]'::jsonb) into v_nums
      from (select n, row_number() over (order by random()) as rn
              from generate_series(v_min, v_max) as n
             where not (v_nrep and n = any (v_usados))) s
     where rn <= v_qtd;

    if jsonb_array_length(v_nums) = 0 then raise exception 'numeros_esgotados'; end if;

    v_dados  := jsonb_build_object('tipo', 'NUMEROS', 'numeros', v_nums,
                                   'minimo', v_min, 'maximo', v_max, 'nao_repetir', v_nrep);
    v_salvar := jsonb_build_object('minimo', v_min, 'maximo', v_max,
                                   'quantidade', v_qtd, 'nao_repetir', v_nrep);

  elsif v_ev.modo = 'GRUPOS' then
    v_ng := sorteios.cfg_int(v_cfg, 'quantidade_grupos', 2, 2, 50);
    if v_total < v_ng then raise exception 'itens_insuficientes'; end if;

    -- embaralha e distribui em rodízio: grupos com no máximo 1 de diferença
    with embaralhado as (
      select rotulo, row_number() over (order by random()) as rn
        from sorteios.itens_evento where evento_id = v_ev.id
    ), por_grupo as (
      select ((rn - 1) % v_ng) + 1 as grupo,
             jsonb_agg(rotulo order by rn) as membros
        from embaralhado
       group by 1
    )
    select jsonb_agg(jsonb_build_object('numero', grupo, 'membros', membros) order by grupo)
      into v_grupos
      from por_grupo;

    v_dados  := jsonb_build_object('tipo', 'GRUPOS', 'grupos', v_grupos, 'quantidade_grupos', v_ng);
    v_salvar := jsonb_build_object('quantidade_grupos', v_ng);
  end if;

  insert into sorteios.resultados_sorteio (evento_id, rodada, dados)
  values (v_ev.id, v_rodada, v_dados);

  update sorteios.eventos
     set status = 'SORTEADO', config = config || v_salvar
   where id = v_ev.id;

  return sorteios.estado_admin(v_ev.id) || jsonb_build_object('resultado', v_dados);
end;
$$;

-- 10) RPC: sz_revelar_amigo ---------------------------------------------
create or replace function public.sz_revelar_amigo(p_token uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_id    uuid;
  v_nome  text;
  v_amigo text;
begin
  if p_token is null then raise exception 'link_invalido'; end if;

  select i.id, i.rotulo, a.rotulo
    into v_id, v_nome, v_amigo
    from sorteios.itens_evento i
    join sorteios.eventos e      on e.id = i.evento_id
                                and e.modo = 'AMIGO_OCULTO' and e.status = 'SORTEADO'
    join sorteios.itens_evento a on a.id = i.amigo_oculto_id
   where i.token = p_token;

  if v_id is null then raise exception 'link_invalido'; end if;

  update sorteios.itens_evento set visualizado = true where id = v_id;

  return jsonb_build_object('nome', v_nome, 'amigo', v_amigo);
end;
$$;

-- 11) PERMISSÕES: somente EXECUTE nas 6 funções públicas ----------------
revoke all on function public.sz_vincular_ou_listar_espaco(text, uuid)            from public;
revoke all on function public.sz_criar_evento(text, text, jsonb, text)            from public;
revoke all on function public.sz_obter_estado_admin(uuid)                         from public;
revoke all on function public.sz_gerenciar_itens(uuid, text, text, text, uuid)    from public;
revoke all on function public.sz_executar_sorteio(uuid, jsonb)                    from public;
revoke all on function public.sz_revelar_amigo(uuid)                              from public;

grant execute on function public.sz_vincular_ou_listar_espaco(text, uuid)         to anon, authenticated;
grant execute on function public.sz_criar_evento(text, text, jsonb, text)         to anon, authenticated;
grant execute on function public.sz_obter_estado_admin(uuid)                      to anon, authenticated;
grant execute on function public.sz_gerenciar_itens(uuid, text, text, text, uuid) to anon, authenticated;
grant execute on function public.sz_executar_sorteio(uuid, jsonb)                 to anon, authenticated;
grant execute on function public.sz_revelar_amigo(uuid)                           to anon, authenticated;

-- =====================================================================
-- DESINSTALAR (opcional): remove somente o que este script criou.
-- =====================================================================
-- drop function if exists public.sz_vincular_ou_listar_espaco(text, uuid);
-- drop function if exists public.sz_criar_evento(text, text, jsonb, text);
-- drop function if exists public.sz_obter_estado_admin(uuid);
-- drop function if exists public.sz_gerenciar_itens(uuid, text, text, text, uuid);
-- drop function if exists public.sz_executar_sorteio(uuid, jsonb);
-- drop function if exists public.sz_revelar_amigo(uuid);
-- drop schema if exists sorteios cascade;
