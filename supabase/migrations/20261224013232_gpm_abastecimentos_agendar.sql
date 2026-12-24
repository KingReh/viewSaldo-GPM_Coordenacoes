-- Aciona o coletor de abastecimentos a cada minuto. O prefixo gpm- já é coberto pela limpeza do histórico (gpm-limpar-cron).
select cron.schedule('gpm-coletar-abastecimentos', '* * * * *', $$select public.gpm_acionar_abastecimentos()$$);

-- Para desligar (por exemplo, se neo-coletar passar a receber "limite de requisições"):
--   select cron.unschedule('gpm-coletar-abastecimentos');
