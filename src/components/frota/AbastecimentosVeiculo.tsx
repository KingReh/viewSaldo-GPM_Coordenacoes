import { useState } from 'react';
import { CircleDollarSign, Droplets, Fuel, Gauge, Hourglass, Receipt } from 'lucide-react';
import { Aviso } from '@/components/dashboard/abastecimentos/Aviso';
import { ConsumoDiarioChart } from '@/components/dashboard/abastecimentos/ConsumoDiarioChart';
import { ListaAbastecimentos } from '@/components/dashboard/abastecimentos/ListaAbastecimentos';
import { ListaAjustes } from '@/components/dashboard/abastecimentos/ListaAjustes';
import { SeletorPeriodo } from '@/components/dashboard/abastecimentos/SeletorPeriodo';
import { StatCard } from '@/components/dashboard/StatCard';
import { Skeleton } from '@/components/ui/skeleton';
import { useAbastecimentosVeiculo, type DetalheAbastecimentos } from '@/hooks/useAbastecimentosVeiculo';
import { ehEquipamento } from '@/lib/consumo';
import { dataHoraCurta, decimal, previsaoSaldo, reais, reaisCurto } from '@/lib/formato';
import type { LinkAviso } from '@/lib/linkAviso';
import { INICIO_SALDOS, type PeriodoId } from '@/lib/periodo';
import { cn } from '@/lib/utils';
import type { VehicleWithDetails } from '@/types/vehicle';

/** Todo aviso é de compra recente: está neste período. */
const PERIODO_INICIAL: PeriodoId = '30d';

interface AbastecimentosVeiculoProps {
  veiculo: VehicleWithDetails;
  /** Oculta também o que permitiria deduzir o saldo: previsão, recargas e ajustes. */
  ocultarSaldo: boolean;
  /** A compra a destacar, quando a tela foi aberta por um aviso push. */
  aviso?: LinkAviso;
}

function Conteudo({ detalhe, veiculo, ocultarSaldo, aviso }: AbastecimentosVeiculoProps & { detalhe: DetalheAbastecimentos }) {
  const { painel, diasRestantes, ultimaRecarga } = detalhe;
  if (!detalhe.carregado) return <Aviso>O histórico deste veículo ainda não foi carregado</Aviso>;

  const { totais, rendimento: [rendimento] } = painel;
  const equipamento = ehEquipamento(veiculo.plate);
  const porDia = ocultarSaldo ? painel.porDia.map((d) => ({ ...d, recarregado: 0 })) : painel.porDia;

  const destaqueId = aviso?.abastecimentoId ?? undefined;
  const sumiu = destaqueId !== undefined && !aviso?.cancelado && painel.periodo.id === PERIODO_INICIAL
    && !painel.compras.some((c) => c.id === destaqueId);

  return (
    <>
      {aviso?.cancelado && <Aviso>Este abastecimento foi cancelado e o saldo voltou ao cartão</Aviso>}
      {sumiu && <Aviso>Este abastecimento não está mais na lista</Aviso>}
      {painel.desatualizado && <Aviso alerta>Abastecimentos desatualizados</Aviso>}
      {painel.atrasados > 0 && !painel.desatualizado && (
        <Aviso alerta>Veículo sem atualização há mais de 2 horas: os números podem estar incompletos</Aviso>
      )}
      {!ocultarSaldo && painel.periodo.inicio.getTime() < INICIO_SALDOS && (
        <Aviso>Recargas e ajustes disponíveis desde 26/11/2026</Aviso>
      )}

      <div className={cn('grid grid-cols-2 gap-2', equipamento ? 'md:grid-cols-3' : 'md:grid-cols-4')}>
        <StatCard compact label="Consumo" value={reaisCurto(totais.consumo)} icon={Receipt} accentColor="#3987e5"
          tooltip="Soma das compras do período." />
        <StatCard compact label="Litros" value={decimal(totais.litros, 0)} icon={Droplets} accentColor="#3987e5" />
        <StatCard compact label="Preço médio/L" value={totais.precoMedio === null ? '—' : reais(totais.precoMedio)} icon={Fuel}
          tooltip="Valor total dividido pelos litros." />
        {!equipamento && (
          <StatCard compact label="Rendimento" value={rendimento ? `${decimal(rendimento.kmPorLitro)} km/l` : '—'} icon={Gauge}
            tooltip="Só trechos com hodômetro coerente (de 1 a 60 km/l)." />
        )}
      </div>

      {!ocultarSaldo && (
        <dl className="glass-panel rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <Hourglass aria-hidden="true" className="w-4 h-4 shrink-0 text-primary" />
            <dt className="text-xs text-muted-foreground">Previsão de saldo</dt>
            <dd className="ml-auto sm:ml-0 text-sm font-mono text-foreground">{previsaoSaldo(painel.saldoTotal, diasRestantes)}</dd>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <CircleDollarSign aria-hidden="true" className="w-4 h-4 shrink-0 text-primary" />
            <dt className="text-xs text-muted-foreground">Última recarga</dt>
            <dd className="ml-auto sm:ml-0 text-sm font-mono text-foreground text-right">
              {ultimaRecarga ? `${dataHoraCurta(ultimaRecarga.em)} · ${reais(ultimaRecarga.valor)}` : 'Sem recarga recente'}
            </dd>
          </div>
        </dl>
      )}

      <ConsumoDiarioChart dados={porDia} />
      <ListaAbastecimentos key={painel.periodo.id} compras={painel.compras} doVeiculo destaqueId={destaqueId} />
      {!ocultarSaldo && painel.ajustes.length > 0 && <ListaAjustes itens={painel.ajustes} doVeiculo />}
    </>
  );
}

export function AbastecimentosVeiculo({ veiculo, ocultarSaldo, aviso }: AbastecimentosVeiculoProps) {
  const [periodoId, setPeriodoId] = useState<PeriodoId>(PERIODO_INICIAL);
  const { detalhe, isLoading, isError } = useAbastecimentosVeiculo(veiculo, periodoId);

  return (
    <div className="space-y-4 min-w-0" data-guia="detalhe-consumo">
      <h4 className="text-xs font-bold uppercase tracking-widest text-primary flex items-center gap-2">
        <Fuel aria-hidden="true" className="w-3 h-3" /> Consumo e abastecimentos
      </h4>
      <SeletorPeriodo valor={periodoId} onChange={setPeriodoId} />
      {isError && <Aviso alerta>Não foi possível carregar os abastecimentos</Aviso>}
      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      )}
      {detalhe && <Conteudo detalhe={detalhe} veiculo={veiculo} ocultarSaldo={ocultarSaldo} aviso={aviso} />}
    </div>
  );
}
