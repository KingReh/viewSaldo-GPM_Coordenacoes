-- Aciona gpm-notificar a cada minuto. Aplicar só depois de publicar a função. O modo inicial é 'silencioso': nada é enviado.
-- Usa o segredo do coletor de abastecimentos, conhecido só pelos agendamentos deste site.
create function public.gpm_acionar_notificacoes() returns bigint
language sql
set search_path = ''
as $$
  select net.http_post(
    url := 'https://xsavrqjqiqohqxcnrjes.supabase.co/functions/v1/gpm-notificar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gpm-segredo',
      (select decrypted_secret from vault.decrypted_secrets where name = 'gpm_abastecimentos_segredo')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
$$;
revoke execute on function public.gpm_acionar_notificacoes() from public, anon, authenticated, service_role;

select cron.schedule('gpm-notificar', '* * * * *', $$select public.gpm_acionar_notificacoes()$$);

-- Histórico de 90 dias. O que ainda está pendente nunca é apagado.
select cron.schedule('gpm-limpar-notificacoes', '57 3 * * *', $$
  delete from public.gpm_notificacoes where resolvida_em < now() - interval '90 days';
  delete from public.gpm_notificacao_envios where situacao <> 'pendente' and criado_em < now() - interval '90 days';
  delete from public.gpm_push_aparelhos where not ativo and registrado_em < now() - interval '90 days';
$$);

-- Para desfazer:
--   select cron.unschedule('gpm-notificar');
--   select cron.unschedule('gpm-limpar-notificacoes');
--   drop function public.gpm_acionar_notificacoes();
