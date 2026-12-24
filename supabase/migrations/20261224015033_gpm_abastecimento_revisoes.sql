-- O painel precisa saber quando cada placa foi revisada: sem isso, compra ainda não coletada pareceria ajuste de
-- crédito, e veículo parado passaria por atualizado. Erros e a placa na API continuam reservados.
create policy gpm_abastecimento_placas_leitura on public.gpm_abastecimento_placas for select to anon, authenticated using (true);
grant select (placa, carga_em, revisado_em) on public.gpm_abastecimento_placas to anon, authenticated;

-- Para desfazer:
--   revoke select (placa, carga_em, revisado_em) on public.gpm_abastecimento_placas from anon, authenticated;
--   drop policy gpm_abastecimento_placas_leitura on public.gpm_abastecimento_placas;
