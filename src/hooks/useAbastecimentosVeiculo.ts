import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { montarPainel, type PainelAbastecimentos } from '@/hooks/useAbastecimentos';
import { buscarAbastecimentos } from '@/lib/abastecimentos';
import { parseBalance } from '@/lib/balance';
import { diasDeSaldo, ultimaRecarga } from '@/lib/consumo';
import { criarPeriodo, inicioDaLeitura, type PeriodoId } from '@/lib/periodo';
import type { VehicleWithDetails } from '@/types/vehicle';

export interface DetalheAbastecimentos {
  painel: PainelAbastecimentos;
  diasRestantes: number | null;
  ultimaRecarga: { em: string; valor: number } | null;
  /** Falso enquanto a placa não teve nenhuma consulta bem-sucedida à Neo. */
  carregado: boolean;
}

const MINUTO_MS = 60 * 1000;

/** Abastecimentos de um veículo, com os mesmos cálculos do Dashboard. */
export function useAbastecimentosVeiculo(veiculo: VehicleWithDetails, periodoId: PeriodoId) {
  const placa = veiculo.plate;
  const { data, isError: falhou } = useQuery({
    queryKey: ['gpm-abastecimentos', placa],
    queryFn: () => buscarAbastecimentos(inicioDaLeitura(new Date()), placa),
    staleTime: MINUTO_MS / 2,
    refetchInterval: MINUTO_MS,
  });

  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), MINUTO_MS);
    return () => clearInterval(relogio);
  }, []);

  const detalhe = useMemo<DetalheAbastecimentos | null>(() => data ? {
    painel: montarPainel(data, [veiculo], [], criarPeriodo(periodoId, agora), agora),
    diasRestantes: diasDeSaldo(parseBalance(veiculo.balance), data.compras, agora),
    ultimaRecarga: ultimaRecarga(data.eventos),
    carregado: placa in data.revisoes,
  } : null, [data, veiculo, placa, periodoId, agora]);

  const isError = !detalhe && falhou;
  return { detalhe, isError, isLoading: !detalhe && !isError };
}
