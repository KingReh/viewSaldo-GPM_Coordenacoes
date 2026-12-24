-- Push de saldo atualizado a partir dos dados da Neo.
--
-- Antes o aviso saía do gatilho de vehicle_data, que só disparava na importação da planilha da Ticket Log.
-- Agora sai das recargas que gpm_registrar_saldos (Gestão Frota GPM) já registra em gpm_saldo_eventos.
--
-- O banco é compartilhado com o Gestão Frota GPM e o Frota Sul GPM: isto só ACRESCENTA uma função, um
-- segredo e um agendamento. Nenhuma tabela, função, gatilho ou agendamento existente é alterado.

-- A função send-push-notification exige a chave pública do projeto. Ela é copiada para o cofre a partir
-- da função que já a usa, para não ser escrita aqui.
do $$
declare
  v_chave text := substring(
    pg_get_functiondef('public.notify_fuel_balance_update()'::regprocedure) from 'eyJ[A-Za-z0-9_.-]+');
begin
  if v_chave is null then
    raise exception 'chave pública não encontrada em notify_fuel_balance_update';
  end if;
  if not exists (select 1 from vault.secrets where name = 'gpm_anon_key') then
    perform vault.create_secret(v_chave, 'gpm_anon_key', 'Chave pública usada por gpm_notificar_saldos');
  end if;
end
$$;

create function public.gpm_notificar_saldos() returns void
language plpgsql
set search_path = ''
as $$
declare
  -- As recargas de uma leva chegam ao longo de vários minutos: avisa uma vez, quando ela termina.
  c_espera constant interval := interval '10 minutes';
  v_ultimo_push timestamptz;
  v_ultima_recarga timestamptz;
begin
  select max(triggered_at) into v_ultimo_push from public.push_notifications_log;

  -- Todo push sai depois de c_espera sem recarga; logo, o que é mais novo que (push - c_espera) ainda não
  -- foi avisado. O limite de 1 hora impede aviso de recarga antiga na ativação ou depois de uma parada.
  select max(em) into v_ultima_recarga
  from public.gpm_saldo_eventos
  where saldo > saldo_anterior
    and em > greatest(v_ultimo_push - c_espera, now() - interval '1 hour');

  if v_ultima_recarga is null or v_ultima_recarga > now() - c_espera then
    return;
  end if;

  insert into public.push_notifications_log (affected_rows, status) values (1, 'pending');

  perform net.http_post(
    url := 'https://xsavrqjqiqohqxcnrjes.supabase.co/functions/v1/send-push-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'gpm_anon_key')
    ),
    body := jsonb_build_object('event', 'fuel_balance_updated', 'timestamp', now())
  );
end
$$;

-- Só o agendamento chama: quem tem a chave pública não pode disparar o aviso por aqui.
revoke execute on function public.gpm_notificar_saldos() from public, anon, authenticated, service_role;

-- O prefixo gpm- já é coberto pela limpeza diária do histórico (gpm-limpar-cron).
select cron.schedule('gpm-notificar-saldos', '* * * * *', $$select public.gpm_notificar_saldos()$$);

-- Para desfazer:
--   select cron.unschedule('gpm-notificar-saldos');
--   drop function public.gpm_notificar_saldos();
--   delete from vault.secrets where name = 'gpm_anon_key';
