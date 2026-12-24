-- Abastecimentos de toda a frota, para o Dashboard.
--
-- O banco é compartilhado com o Frota Sul GPM e o Gestão Frota GPM: isto só ACRESCENTA objetos gpm_*.
-- As tabelas neo_* não servem para isto: nelas, cada placa entra no painel e nos avisos do Frota Sul.

create table public.gpm_abastecimentos (
  id bigint primary key,
  placa text not null,
  data_hora timestamptz not null,
  posto text, endereco text, bairro text, cidade text, uf text,
  lat numeric, lng numeric,
  combustivel text, litros numeric, valor numeric, preco_litro numeric,
  km integer, km_anterior integer,
  condutor text, cartao_final text, cartao_numero text, tipo_venda text,
  criado_em timestamptz not null default now()
);
create index gpm_abastecimentos_data_hora_idx on public.gpm_abastecimentos (data_hora desc);
create index gpm_abastecimentos_placa_data_hora_idx on public.gpm_abastecimentos (placa, data_hora desc);

-- Controle do coletor, uma linha por placa. Não é público.
create table public.gpm_abastecimento_placas (
  placa text primary key,
  placa_api text,               -- como a API a devolve (as antigas têm hífen)
  carga_em timestamptz,         -- nulo: aguarda a carga inicial
  revisado_em timestamptz,
  erro text,
  proxima_tentativa_em timestamptz
);

create table public.gpm_abastecimento_coleta (
  id smallint primary key default 1 check (id = 1),
  ok boolean,
  verificado_em timestamptz,
  ultimo_sucesso_em timestamptz,
  erro text,
  executando_ate timestamptz,
  placas_pendentes integer
);
insert into public.gpm_abastecimento_coleta (id) values (1);

alter table public.gpm_abastecimentos enable row level security;
alter table public.gpm_abastecimento_placas enable row level security;
alter table public.gpm_abastecimento_coleta enable row level security;

-- Condutor e cartão ficam legíveis com a chave pública por decisão do responsável (23/12/2026).
create policy gpm_abastecimentos_leitura on public.gpm_abastecimentos for select to anon, authenticated using (true);
create policy gpm_abastecimento_coleta_leitura on public.gpm_abastecimento_coleta for select to anon, authenticated using (true);

revoke all on public.gpm_abastecimentos, public.gpm_abastecimento_placas, public.gpm_abastecimento_coleta from anon, authenticated;
grant select on public.gpm_abastecimentos, public.gpm_abastecimento_coleta to anon, authenticated;
grant all on public.gpm_abastecimentos, public.gpm_abastecimento_placas, public.gpm_abastecimento_coleta to service_role;

-- Só o agendamento conhece o segredo: a chave pública não basta para gastar o limite de chamadas da Neo.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'gpm_abastecimentos_segredo') then
    perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text,
      'gpm_abastecimentos_segredo', 'Segredo do agendamento gpm-coletar-abastecimentos');
  end if;
end
$$;

create function public.gpm_conferir_segredo(p_segredo text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from vault.decrypted_secrets
    where name = 'gpm_abastecimentos_segredo' and decrypted_secret = p_segredo)
$$;
revoke execute on function public.gpm_conferir_segredo(text) from public, anon, authenticated;
grant execute on function public.gpm_conferir_segredo(text) to service_role;

create function public.gpm_acionar_abastecimentos() returns bigint
language sql
set search_path = ''
as $$
  select net.http_post(
    url := 'https://xsavrqjqiqohqxcnrjes.supabase.co/functions/v1/gpm-coletar-abastecimentos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gpm-segredo',
      (select decrypted_secret from vault.decrypted_secrets where name = 'gpm_abastecimentos_segredo')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
$$;
revoke execute on function public.gpm_acionar_abastecimentos() from public, anon, authenticated, service_role;

-- Para desfazer (depois de desligar o agendamento):
--   drop function public.gpm_acionar_abastecimentos();
--   drop function public.gpm_conferir_segredo(text);
--   drop table public.gpm_abastecimentos, public.gpm_abastecimento_placas, public.gpm_abastecimento_coleta;
--   delete from vault.secrets where name = 'gpm_abastecimentos_segredo';
