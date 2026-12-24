-- Avisos de abastecimento, recarga e estorno, por coordenação.
-- Desenho: docs/superpowers/specs/2026-12-23-notificacoes-push-design.md
--
-- O banco é compartilhado com o Frota Sul GPM e o Gestão Frota GPM: isto só ACRESCENTA objetos gpm_*. Os únicos gatilhos
-- ficam em gpm_abastecimentos, que é deste site; gpm_saldo_eventos, do Gestão Frota, é apenas lida.

-- Bloqueio curto, para criar os gatilhos: se o coletor estiver gravando, é melhor falhar do que fazê-lo esperar.
set lock_timeout = '3s';

-- Uma linha por navegador inscrito na OneSignal, com o seletor de coordenações dele. Lista vazia: toda a frota.
create table public.gpm_push_aparelhos (
  inscricao_id uuid primary key,
  coordenacoes uuid[] not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  registrado_em timestamptz not null default now()
);

-- Uma linha por operação. chave: o id da compra ou, na recarga, o do evento de saldo.
create table public.gpm_notificacoes (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('abastecimento', 'recarga', 'estorno')),
  chave text not null,
  payload jsonb not null,
  criado_em timestamptz not null default now(),
  resolvida_em timestamptz,
  motivo text,                    -- por que saiu da fila sem envio
  unique (tipo, chave)
);
create index gpm_notificacoes_pendentes_idx on public.gpm_notificacoes (id) where resolvida_em is null;

-- Uma linha por mensagem. Texto, destinatários e chave são gravados antes da chamada e não mudam entre tentativas.
create table public.gpm_notificacao_envios (
  id bigint generated always as identity primary key,
  chave_idempotencia uuid not null unique default gen_random_uuid(),
  tipo text not null check (tipo in ('abastecimento', 'recarga', 'estorno')),
  notificacoes bigint[] not null,
  destinatarios uuid[] not null,
  mensagem jsonb not null,
  expira_em timestamptz,
  situacao text not null check (situacao in ('pendente', 'simulado', 'aceito', 'rejeitado', 'falha')),
  tentativas smallint not null default 0,
  ultima_tentativa_em timestamptz,
  proxima_tentativa_em timestamptz,
  onesignal_id text,
  erro text,
  criado_em timestamptz not null default now()
);
create index gpm_notificacao_envios_pendentes_idx on public.gpm_notificacao_envios (id) where situacao = 'pendente';
create index gpm_notificacao_envios_tentativa_idx on public.gpm_notificacao_envios (ultima_tentativa_em);

create table public.gpm_notificacao_config (
  id smallint primary key default 1 check (id = 1),
  modo text not null default 'silencioso' check (modo in ('silencioso', 'teste', 'ativo')),
  modo_desde timestamptz not null default now(),
  aparelhos_teste uuid[] not null default '{}',
  silencio_de time not null default '22:00',
  silencio_ate time not null default '06:00',
  ultimo_evento_saldo bigint not null,
  executando_ate timestamptz
);
insert into public.gpm_notificacao_config (ultimo_evento_saldo)
select coalesce(max(id), 0) from public.gpm_saldo_eventos;

alter table public.gpm_push_aparelhos enable row level security;
alter table public.gpm_notificacoes enable row level security;
alter table public.gpm_notificacao_envios enable row level security;
alter table public.gpm_notificacao_config enable row level security;
revoke all on public.gpm_push_aparelhos, public.gpm_notificacoes, public.gpm_notificacao_envios, public.gpm_notificacao_config
  from anon, authenticated;
grant all on public.gpm_push_aparelhos, public.gpm_notificacoes, public.gpm_notificacao_envios, public.gpm_notificacao_config
  to service_role;

-- O painel não tem login: esta função é a única porta dele. Não devolve nada sobre ninguém.
create function public.gpm_registrar_aparelho(p_inscricao uuid, p_coordenacoes uuid[], p_ativo boolean default true) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_inscricao is null or p_coordenacoes is null or p_ativo is null
     or cardinality(p_coordenacoes) > 50 or array_position(p_coordenacoes, null) is not null then
    raise exception 'registro inválido';
  end if;

  -- Coordenação que não existe mais é mantida: retirá-la poderia esvaziar a lista, e lista vazia é toda a frota.
  update public.gpm_push_aparelhos
     set coordenacoes = p_coordenacoes, ativo = p_ativo, registrado_em = now()
   where inscricao_id = p_inscricao;
  if found or not p_ativo then return; end if;

  if (select count(*) from public.gpm_push_aparelhos) >= 500 then
    raise exception 'limite de aparelhos atingido';
  end if;
  insert into public.gpm_push_aparelhos (inscricao_id, coordenacoes) values (p_inscricao, p_coordenacoes)
  on conflict (inscricao_id) do update set coordenacoes = excluded.coordenacoes, ativo = true, registrado_em = now();
end
$$;
revoke execute on function public.gpm_registrar_aparelho(uuid, uuid[], boolean) from public;
grant execute on function public.gpm_registrar_aparelho(uuid, uuid[], boolean) to anon, authenticated;

-- Os gatilhos engolem qualquer erro: um aviso perdido é melhor do que uma coleta parada.
create function public.gpm_avisar_abastecimento() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Sem carga_em, é o histórico da placa chegando, e não novidade.
  if new.data_hora >= now() - interval '24 hours'
     and exists (select 1 from public.gpm_abastecimento_placas where placa = new.placa and carga_em is not null) then
    insert into public.gpm_notificacoes (tipo, chave, payload)
    values ('abastecimento', new.id::text, jsonb_build_object('placa', new.placa, 'valor', new.valor, 'litros', new.litros,
      'combustivel', new.combustivel, 'posto', new.posto, 'cidade', new.cidade, 'data_hora', new.data_hora))
    on conflict (tipo, chave) do nothing;
  end if;
  return null;
exception when others then
  raise warning 'gpm_avisar_abastecimento: %', sqlerrm;
  return null;
end
$$;

create function public.gpm_avisar_estorno() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- O coletor apaga o que sumiu da Neo, uma placa por vez. Muitas linhas juntas são limpeza.
  if (select count(*) from removidas) <= 5 then
    insert into public.gpm_notificacoes (tipo, chave, payload)
    select 'estorno', r.id::text, jsonb_build_object('placa', r.placa, 'valor', r.valor, 'litros', r.litros,
      'combustivel', r.combustivel, 'posto', r.posto, 'cidade', r.cidade, 'data_hora', r.data_hora)
    from removidas r
    where r.data_hora >= now() - interval '7 days'
    on conflict (tipo, chave) do nothing;
  end if;
  return null;
exception when others then
  raise warning 'gpm_avisar_estorno: %', sqlerrm;
  return null;
end
$$;
revoke execute on function public.gpm_avisar_abastecimento(), public.gpm_avisar_estorno() from public, anon, authenticated, service_role;

create trigger gpm_abastecimentos_aviso after insert on public.gpm_abastecimentos
  for each row execute function public.gpm_avisar_abastecimento();
create trigger gpm_abastecimentos_estorno after delete on public.gpm_abastecimentos
  referencing old table as removidas for each statement execute function public.gpm_avisar_estorno();

-- Leva os aumentos de saldo à fila. compra_id: a compra de mesmo valor que o aumento pode estar devolvendo, ainda na
-- lista ou já estornada.
create function public.gpm_colher_recargas() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_de bigint;
  v_ate bigint;
begin
  select ultimo_evento_saldo into v_de from public.gpm_notificacao_config where id = 1 for update;
  select max(id) into v_ate from public.gpm_saldo_eventos where id > v_de;
  if v_ate is null then return; end if;

  insert into public.gpm_notificacoes (tipo, chave, payload)
  select 'recarga', e.id::text, jsonb_build_object('placa', e.placa, 'valor', e.saldo - e.saldo_anterior, 'saldo', e.saldo,
    'em', e.em, 'compra_id', coalesce(
      (select a.id from public.gpm_abastecimentos a
        where a.placa = e.placa and a.valor = e.saldo - e.saldo_anterior
          and a.data_hora between e.em - interval '24 hours' and e.em
        order by a.data_hora desc limit 1),
      (select n.chave::bigint from public.gpm_notificacoes n
        where n.tipo = 'estorno' and n.criado_em >= e.em - interval '24 hours'
          and n.payload ->> 'placa' = e.placa and (n.payload ->> 'valor')::numeric = e.saldo - e.saldo_anterior
          and not exists (select 1 from public.gpm_notificacoes r
            where r.tipo = 'recarga' and r.payload ->> 'compra_id' = n.chave)
        order by n.id desc limit 1)))
  from public.gpm_saldo_eventos e
  where e.id > v_de and e.id <= v_ate and e.saldo > e.saldo_anterior
  order by e.id
  on conflict (tipo, chave) do nothing;

  update public.gpm_notificacao_config set ultimo_evento_saldo = v_ate where id = 1;
end
$$;
revoke execute on function public.gpm_colher_recargas() from public, anon, authenticated;
grant execute on function public.gpm_colher_recargas() to service_role;

-- p_plano: { envios: [...], resolvidas: [{ id, motivo }] }. Tudo ou nada.
create function public.gpm_gravar_plano(p_plano jsonb, p_simulado boolean) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.gpm_notificacao_envios (tipo, notificacoes, destinatarios, mensagem, expira_em, situacao)
  select e.tipo, e.notificacoes, e.destinatarios, e.mensagem, e.expira_em, case when p_simulado then 'simulado' else 'pendente' end
  from jsonb_to_recordset(p_plano -> 'envios')
    as e(tipo text, notificacoes bigint[], destinatarios uuid[], mensagem jsonb, expira_em timestamptz)
  where not exists (select 1 from public.gpm_notificacoes n where n.id = any (e.notificacoes) and n.resolvida_em is not null);

  update public.gpm_notificacoes n
     set resolvida_em = now(), motivo = r.motivo
    from jsonb_to_recordset(p_plano -> 'resolvidas') as r(id bigint, motivo text)
   where n.id = r.id and n.resolvida_em is null;
end
$$;
revoke execute on function public.gpm_gravar_plano(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.gpm_gravar_plano(jsonb, boolean) to service_role;

-- Só o administrador do banco: 'silencioso' simula, 'teste' envia aos aparelhos indicados, 'ativo' envia a todos.
create function public.gpm_definir_modo_avisos(p_modo text, p_aparelhos uuid[] default '{}') returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_modo = 'teste' and coalesce(cardinality(p_aparelhos), 0) = 0 then
    raise exception 'o modo teste exige ao menos um aparelho';
  end if;
  update public.gpm_notificacao_config
     set modo = p_modo, modo_desde = clock_timestamp(), aparelhos_teste = coalesce(p_aparelhos, '{}')
   where id = 1;
  update public.gpm_notificacao_envios set situacao = 'rejeitado', erro = 'modo alterado' where situacao = 'pendente';
end
$$;
revoke execute on function public.gpm_definir_modo_avisos(text, uuid[]) from public, anon, authenticated, service_role;

reset lock_timeout;

-- Para desfazer (depois de desligar os agendamentos):
--   drop trigger gpm_abastecimentos_aviso on public.gpm_abastecimentos;
--   drop trigger gpm_abastecimentos_estorno on public.gpm_abastecimentos;
--   drop function public.gpm_avisar_abastecimento(), public.gpm_avisar_estorno(), public.gpm_colher_recargas(),
--     public.gpm_gravar_plano(jsonb, boolean), public.gpm_definir_modo_avisos(text, uuid[]),
--     public.gpm_registrar_aparelho(uuid, uuid[], boolean);
--   drop table public.gpm_notificacao_envios, public.gpm_notificacoes, public.gpm_notificacao_config, public.gpm_push_aparelhos;
