import { AlertTriangle, CircleDollarSign, Droplets, Fuel, Info, Receipt, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { StatCard } from '@/components/dashboard/StatCard';
import { Skeleton } from '@/components/ui/skeleton';
import type { PainelAbastecimentos as Painel } from '@/hooks/useAbastecimentos';
import { decimal, reais, reaisCurto } from '@/lib/formato';
import type { GrupoPreco } from '@/lib/consumo';
import type { PeriodoId } from '@/lib/periodo';
import { ConsumoDiarioChart } from './ConsumoDiarioChart';
import { ListaAbastecimentos } from './ListaAbastecimentos';
import { ListaAjustes } from './ListaAjustes';
import { RankingChart } from './RankingChart';
import { SeletorPeriodo } from './SeletorPeriodo';
import { VeiculosAtencao } from './VeiculosAtencao';

interface PainelAbastecimentosProps {
  painel: Painel | null;
  isLoading: boolean;
  isError: boolean;
  porAno: { name: string; count: number }[];
  periodoId: PeriodoId;
  onPeriodo: (id: PeriodoId) => void;
}

/** O registro das mudanças de saldo começou neste dia (Recife). */
const INICIO_SALDOS = Date.parse('2026-11-26T00:00:00-03:00');

const compras = (n: number) => `${n} ${n === 1 ? 'compra' : 'compras'}`;
const preco = (g: GrupoPreco) => (g.precoMedio === null ? 'sem preço' : `${reais(g.precoMedio)}/L`);

function Aviso({ alerta, children }: { alerta?: boolean; children: ReactNode }) {
  const Icone = alerta ? AlertTriangle : Info;
  return (
    <div role={alerta ? 'alert' : 'status'} className="glass-panel rounded-xl p-4 flex items-start gap-2 text-sm text-foreground">
      <Icone aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground"
        style={alerta ? { color: 'hsl(var(--balance-low))' } : undefined} />
      <span>{children}</span>
    </div>
  );
}

function Conteudo({ painel, porAno }: { painel: Painel; porAno: PainelAbastecimentosProps['porAno'] }) {
  const { totais } = painel;
  return (
    <>
      {painel.desatualizado && <Aviso alerta>Abastecimentos desatualizados</Aviso>}
      {painel.atrasados > 0 && !painel.desatualizado && (
        <Aviso alerta>
          {`${painel.atrasados} ${painel.atrasados === 1 ? 'veículo' : 'veículos'} sem atualização há mais de 2 horas: os números podem estar incompletos`}
        </Aviso>
      )}
      {painel.pendentes > 0 && (
        <Aviso>
          {`Histórico em carregamento: ${painel.pendentes === 1 ? 'falta 1 veículo' : `faltam ${painel.pendentes} veículos`}`}
        </Aviso>
      )}
      {painel.periodo.inicio.getTime() < INICIO_SALDOS && <Aviso>Recargas e ajustes disponíveis desde 26/11/2026</Aviso>}

      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 sm:gap-4">
        <StatCard compact label="Saldo total" value={reaisCurto(painel.saldoTotal)} icon={Wallet} tooltip="Saldo disponível agora, somando os veículos." />
        <StatCard compact label="Consumo" value={reaisCurto(totais.consumo)} icon={Receipt} accentColor="#3987e5"
          tooltip={`Soma das compras do período: ${compras(totais.compras)}.`} />
        <StatCard compact label="Litros" value={decimal(totais.litros, 0)} icon={Droplets} accentColor="#3987e5" tooltip="Litros abastecidos no período." />
        <StatCard compact label="Preço médio/L" value={totais.precoMedio === null ? '—' : reais(totais.precoMedio)} icon={Fuel}
          tooltip="Valor total dividido pelos litros, com todos os combustíveis." />
        <StatCard compact label="Recarregado" value={reaisCurto(painel.recarregado)} icon={CircleDollarSign} accentColor="#199e70"
          tooltip="Créditos recebidos no período, incluindo os que depois foram retirados." />
        <StatCard compact label="Saldo baixo" value={painel.saldoBaixo} icon={AlertTriangle} accentColor="hsl(var(--balance-low))"
          tooltip="Veículos com menos de R$ 100 agora." />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ConsumoDiarioChart dados={painel.porDia} className="lg:col-span-2" />
        <VeiculosAtencao itens={painel.atencao} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <RankingChart titulo="Consumo por coordenação" formatar={reais}
          dados={painel.porCoordenacao.map((g) => ({ nome: g.nome, valor: g.consumo, cor: g.cor, detalhe: `${decimal(g.litros, 0)} L · ${compras(g.compras)}` }))} />
        <RankingChart titulo="Maiores consumidores" formatar={reais}
          dados={painel.porVeiculo.map((g) => ({
            nome: g.nome, valor: g.consumo, detalhe: `${painel.coordenacaoPorPlaca[g.nome]?.nome ?? 'Sem coordenação'} · ${compras(g.compras)}`,
          }))} />
        <RankingChart titulo="Postos" formatar={reais}
          dados={painel.porPosto.map((g) => ({ nome: g.nome, valor: g.consumo, detalhe: `${g.combustivel} · ${preco(g)} · ${compras(g.compras)}` }))} />
        <RankingChart titulo="Preço médio por combustível" formatar={(v) => `${reais(v)}/L`}
          dados={painel.porCombustivel.flatMap((g) => (g.precoMedio === null ? [] : [{ nome: g.nome, valor: g.precoMedio, detalhe: compras(g.compras) }]))} />
        <RankingChart titulo="Rendimento" formatar={(v) => `${decimal(v)} km/l`} vazio="Sem leituras de hodômetro no período"
          dica="Só trechos com hodômetro coerente (de 1 a 60 km/l). Máquinas e geradores ficam fora."
          dados={painel.rendimento.map((r) => ({ nome: r.placa, valor: r.kmPorLitro, detalhe: `${decimal(r.km, 0)} km · ${decimal(r.litros, 0)} L` }))} />
        <RankingChart titulo="Frota por ano" limite={Infinity} formatar={(v) => String(v)} vazio="Nenhum veículo"
          dados={porAno.map((a) => ({ nome: a.name, valor: a.count }))} />
      </div>

      <ListaAbastecimentos key={painel.periodo.id} compras={painel.compras} />
      <ListaAjustes itens={painel.ajustes} />
    </>
  );
}

export function PainelAbastecimentos({ painel, isLoading, isError, porAno, periodoId, onPeriodo }: PainelAbastecimentosProps) {
  return (
    <section aria-label="Abastecimentos" className="space-y-4">
      <SeletorPeriodo valor={periodoId} onChange={onPeriodo} />
      {isError && <Aviso alerta>Não foi possível carregar os abastecimentos</Aviso>}
      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      )}
      {painel && <Conteudo painel={painel} porAno={porAno} />}
    </section>
  );
}
