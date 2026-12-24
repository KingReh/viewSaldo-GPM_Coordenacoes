import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useVehicles } from '@/hooks/useVehicles';
import { buscarAbastecimentos, type DadosAbastecimento } from '@/lib/abastecimentos';
import { parseBalance } from '@/lib/balance';
import { conferencia, type Conferencia } from '@/lib/conferencia';
import {
  ajustes, atencao, porChave, porCombustivel, porDia, porPosto, recarregado, rendimento, totais,
  type Abastecimento, type Ajuste, type Atencao, type Grupo, type GrupoPreco, type PorDia, type Rendimento, type Totais,
} from '@/lib/consumo';
import { criarPeriodo, inicioDaLeitura, type Periodo, type PeriodoId } from '@/lib/periodo';
import type { VehicleWithDetails } from '@/types/vehicle';

export interface PainelAbastecimentos {
  periodo: Periodo;
  totais: Totais;
  recarregado: number;
  saldoTotal: number;
  saldoBaixo: number;
  porDia: PorDia[];
  porCoordenacao: Grupo[];
  porVeiculo: Grupo[];
  porPosto: GrupoPreco[];
  porCombustivel: GrupoPreco[];
  rendimento: Rendimento[];
  atencao: Atencao[];
  ajustes: Ajuste[];
  /** Compras fora do padrão. O preço de referência é o de toda a frota, mesmo com filtro. */
  conferencia: Conferencia[];
  compras: Abastecimento[];
  coordenacaoPorPlaca: DadosAbastecimento['coordenacaoPorPlaca'];
  /** Veículos que ainda aguardam a primeira carga do histórico. */
  pendentes: number;
  /** Veículos da frota sem consulta bem-sucedida há mais de 2 horas; o normal é pouco mais de 1. */
  atrasados: number;
  desatualizado: boolean;
}

const MINUTO_MS = 60 * 1000;
const ATRASO_MAXIMO_MS = 30 * MINUTO_MS;
const ATRASO_VEICULO_MS = 120 * MINUTO_MS;

export function montarPainel(
  dados: DadosAbastecimento, veiculos: VehicleWithDetails[], filtro: string[], periodo: Periodo, agora: Date,
): PainelAbastecimentos {
  const { coordenacaoPorPlaca, coleta, revisoes } = dados;
  const incluida = (placa: string) => filtro.length === 0 || filtro.includes(coordenacaoPorPlaca[placa]?.id);
  const noPeriodo = (instante: string) => {
    const t = Date.parse(instante);
    return t >= periodo.inicio.getTime() && t < periodo.fim.getTime();
  };

  // A leitura vai além do período: a estimativa e a conferência das quedas precisam do que há em volta dele.
  const todasCompras = dados.compras.filter((c) => incluida(c.placa));
  const todosEventos = dados.eventos.filter((e) => incluida(e.placa));
  const compras = todasCompras.filter((c) => noPeriodo(c.data_hora));
  const eventos = todosEventos.filter((e) => noPeriodo(e.em));
  const saldos = veiculos
    .filter((v) => filtro.length === 0 || (v.coordination && filtro.includes(v.coordination.id)))
    .map((v) => ({ placa: v.plate, saldo: parseBalance(v.balance) }));

  const emAtencao = atencao(saldos, todasCompras, todosEventos, agora);

  return {
    periodo,
    totais: totais(compras),
    recarregado: recarregado(eventos),
    saldoTotal: saldos.reduce((soma, s) => soma + s.saldo, 0),
    saldoBaixo: emAtencao.length,
    porDia: porDia(compras, eventos, periodo, agora),
    porCoordenacao: porChave(compras, (c) => {
      const coordenacao = coordenacaoPorPlaca[c.placa];
      return coordenacao ? { nome: coordenacao.nome, cor: coordenacao.cor } : { nome: 'Sem coordenação' };
    }),
    porVeiculo: porChave(compras, (c) => ({ nome: c.placa })),
    porPosto: porPosto(compras),
    porCombustivel: porCombustivel(compras),
    rendimento: rendimento(compras),
    atencao: emAtencao,
    ajustes: ajustes(todosEventos, todasCompras, revisoes, agora).filter((a) => noPeriodo(a.em)),
    conferencia: conferencia(dados.compras).filter(({ compra }) => incluida(compra.placa) && noPeriodo(compra.data_hora)),
    compras,
    coordenacaoPorPlaca,
    pendentes: coleta.pendentes ?? 0,
    atrasados: saldos.filter((s) => agora.getTime() - Date.parse(revisoes[s.placa]) > ATRASO_VEICULO_MS).length,
    desatualizado: coleta.ultimoSucessoEm !== null && agora.getTime() - Date.parse(coleta.ultimoSucessoEm) > ATRASO_MAXIMO_MS,
  };
}

export function useAbastecimentos(selectedCoordinations: string[], periodoId: PeriodoId) {
  const { allVehicles, isSuccess, isError: frotaFalhou } = useVehicles();
  // Numa falha ao reler, os saldos anteriores continuam valendo.
  const frotaPronta = isSuccess || allVehicles.length > 0;
  const query = useQuery({
    queryKey: ['gpm-abastecimentos'],
    queryFn: () => buscarAbastecimentos(inicioDaLeitura(new Date())),
    staleTime: MINUTO_MS / 2,
    refetchInterval: MINUTO_MS,
  });

  // O atraso e a virada do dia aparecem pela passagem do tempo, mesmo que a leitura pare de responder.
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), MINUTO_MS);
    return () => clearInterval(relogio);
  }, []);

  const painel = useMemo(
    () => (query.data && frotaPronta
      ? montarPainel(query.data, allVehicles, selectedCoordinations, criarPeriodo(periodoId, agora), agora)
      : null),
    [query.data, frotaPronta, allVehicles, selectedCoordinations, periodoId, agora],
  );
  const isError = !painel && (query.isError || frotaFalhou);
  return { painel, isError, isLoading: !painel && !isError };
}
