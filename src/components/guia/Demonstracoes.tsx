import type { ReactNode } from 'react';
import { ArrowRight, Grid, LayoutList, Menu, MonitorPlay, type LucideIcon } from 'lucide-react';
import { BalanceIndicator } from '@/components/frota/BalanceIndicator';
import { SyncStatus } from '@/components/layout/SyncStatus';
import type { DemoId } from '@/guia/tipos';
import { SimularManutencao, SimularTransferencia } from './Simulacoes';

function Quadro({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <figure className="rounded-xl border border-border bg-muted/20 p-4">
      <figcaption className="mb-4 text-sm font-semibold text-foreground">{titulo}</figcaption>
      {children}
    </figure>
  );
}

const PARTES = [
  ['Cabeçalho', 'situação dos dados, tema, guia e Dashboard'],
  ['Filtro', 'escolhe as coordenações'],
  ['Somatório', 'soma dos saldos'],
  ['Barra de controle', 'abas, visualização, ordem, envio e busca'],
  ['Lista', 'os veículos com seus saldos'],
  ['Acesso Rápido', 'menu com as outras ferramentas'],
];

function MapaInicio() {
  const n = (i: number) => (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i}</span>
  );
  const faixa = 'flex items-center rounded-lg border border-border bg-card px-2';
  return (
    <Quadro titulo="As partes da página inicial">
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-8">
        <div aria-hidden className="relative flex flex-col gap-2 rounded-xl border border-border bg-background p-2">
          <div className={`${faixa} h-8`}>{n(1)}</div>
          <div className={`${faixa} mx-auto h-8 w-2/3`}>{n(2)}</div>
          <div className={`${faixa} h-16`}>{n(3)}</div>
          <div className={`${faixa} h-8`}>{n(4)}</div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={`${faixa} h-12`}>{i === 0 && n(5)}</div>)}
          </div>
          <div className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
            <Menu className="h-4 w-4" />
            <span className="absolute -left-4 -top-2 rounded-full ring-2 ring-background">{n(6)}</span>
          </div>
        </div>
        <ol className="space-y-2 text-sm">
          {PARTES.map(([nome, uso], i) => (
            <li key={nome} className="flex items-start gap-2">
              {n(i + 1)}
              <span className="leading-6 text-muted-foreground"><strong className="font-semibold text-foreground">{nome}</strong>: {uso}</span>
            </li>
          ))}
        </ol>
      </div>
    </Quadro>
  );
}

const Linhas = ({ itens }: { itens: [ReactNode, string][] }) => (
  <ul className="space-y-4">
    {itens.map(([exemplo, texto]) => (
      <li key={texto} className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <span className="flex w-36 shrink-0 justify-start">{exemplo}</span>
        <span className="min-w-0 flex-1 basis-40">{texto}</span>
      </li>
    ))}
  </ul>
);

const CoresSaldo = () => (
  <Quadro titulo="O que a cor do saldo indica">
    <Linhas itens={[
      [<BalanceIndicator balance="R$ 350,00" />, 'Verde: R$ 200 ou mais.'],
      [<BalanceIndicator balance="R$ 150,00" />, 'Amarelo: de R$ 100 a R$ 199,99.'],
      [<BalanceIndicator balance="R$ 40,00" />, 'Vermelho: menos de R$ 100. É hora de pedir saldo.'],
    ]} />
  </Quadro>
);

function SituacaoDados() {
  const hora = new Date();
  hora.setHours(9, 30, 0, 0);
  return (
    <Quadro titulo="As três situações, como aparecem na barra de navegação">
      <ul className="space-y-4 text-sm text-muted-foreground">
        {([
          [{ isSynced: true }, 'Pode confiar no saldo da tela.'],
          [{ isSynced: false }, 'Espere alguns segundos.'],
          [{ isSynced: true, isOutdated: true }, 'O saldo pode ter mudado. Leia a faixa amarela da página.'],
        ] as const).map(([situacao, texto]) => (
          <li key={texto} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="flex w-28 shrink-0 md:w-44"><SyncStatus {...situacao} lastUpdated={hora} /></span>
            <span className="min-w-0 flex-1 basis-40">{texto}</span>
          </li>
        ))}
      </ul>
    </Quadro>
  );
}

function Visualizacoes() {
  const modos: [LucideIcon, string, string][] = [
    [LayoutList, 'Tabela', 'uma linha por veículo. Boa para comparar muitos de uma vez.'],
    [Grid, 'Cards', 'um quadro por veículo, com foto e saldo.'],
    [MonitorPlay, 'Carrossel', 'um veículo em destaque por vez. Deslize para o lado ou use as setas.'],
  ];
  return (
    <Quadro titulo="Os três ícones">
      <ul className="space-y-4 text-sm">
        {modos.map(([Icone, nome, texto]) => (
          <li key={nome} className="flex items-center gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Icone aria-hidden className="h-4 w-4" /></span>
            <span className="text-muted-foreground"><strong className="font-semibold text-foreground">{nome}</strong>: {texto}</span>
          </li>
        ))}
      </ul>
    </Quadro>
  );
}

function Fluxo({ titulo, etapas }: { titulo: string; etapas: [string, string][] }) {
  return (
    <Quadro titulo={titulo}>
      <ol className="flex flex-col gap-2 md:flex-row md:items-stretch">
        {etapas.map(([nome, texto], i) => (
          <li key={nome} className="flex flex-col items-center gap-2 md:flex-1 md:flex-row">
            <div className="h-full w-full rounded-lg border border-border bg-card p-2 text-center">
              <p className="text-sm font-semibold text-foreground">{nome}</p>
              <p className="text-xs text-muted-foreground">{texto}</p>
            </div>
            {i < etapas.length - 1 && <ArrowRight aria-hidden className="h-4 w-4 shrink-0 rotate-90 text-muted-foreground md:rotate-0" />}
          </li>
        ))}
      </ol>
    </Quadro>
  );
}

const DEMOS: Record<DemoId, () => JSX.Element> = {
  'mapa-inicio': MapaInicio,
  'cores-saldo': CoresSaldo,
  'situacao-dados': SituacaoDados,
  visualizacoes: Visualizacoes,
  'fluxo-manutencao': () => (
    <Fluxo titulo="O caminho de um veículo na manutenção" etapas={[
      ['Solicitação', 'o veículo entra na lista'],
      ['Atendimento GAD', 'a GAD atende o pedido'],
      ['Entrada na oficina', 'o tempo parado começa a contar'],
      ['Retorno', 'o registro sai da lista'],
    ]} />
  ),
  'fluxo-transferencia': () => (
    <Fluxo titulo="O caminho do pedido" etapas={[
      ['Formulário', 'você informa placas e valores'],
      ['Prévia', 'você revisa a mensagem'],
      ['WhatsApp ou e-mail', 'você confirma o envio'],
      ['Gestor', 'ele faz a transferência na NEO'],
    ]} />
  ),
  'simular-manutencao': SimularManutencao,
  'simular-transferencia': SimularTransferencia,
};

export function Demonstracao({ id }: { id: DemoId }) {
  const Demo = DEMOS[id];
  return <Demo />;
}
