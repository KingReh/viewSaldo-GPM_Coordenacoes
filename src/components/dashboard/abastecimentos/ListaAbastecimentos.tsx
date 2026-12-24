import { useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Abastecimento } from '@/lib/consumo';
import { dataHoraCurta, decimal, reais } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { Bloco } from './Bloco';

const PASSO = 20;
const DESTAQUE = 'rounded-lg bg-primary/10 px-2 ring-1 ring-inset ring-primary';
const valorDe = (c: Abastecimento) => (c.valor === null ? '—' : reais(c.valor));
const litrosDe = (c: Abastecimento) => (c.litros === null ? '—' : `${decimal(c.litros)} L`);
const precoDe = (c: Abastecimento) => (c.preco_litro === null ? '—' : reais(c.preco_litro));
const kmDe = (c: Abastecimento) => (c.km === null ? '—' : decimal(c.km, 0));
const titulo = 'text-xs text-muted-foreground font-medium whitespace-nowrap px-2';

interface ListaAbastecimentosProps {
  compras: Abastecimento[];
  /** Lista de um só veículo: troca placa e combustível por preço por litro e km. */
  doVeiculo?: boolean;
  /** Compra a destacar: a lista abre até ela e rola a tela. */
  destaqueId?: number;
}

export function ListaAbastecimentos({ compras, doVeiculo, destaqueId }: ListaAbastecimentosProps) {
  const [limite, setLimite] = useState(() => {
    const posicao = compras.findIndex((c) => c.id === destaqueId);
    return Math.max(1, Math.ceil((posicao + 1) / PASSO)) * PASSO;
  });
  const rolarAte = useCallback((linha: HTMLElement | null) => linha?.scrollIntoView({ block: 'center' }), []);
  const destacar = (c: Abastecimento) => (c.id === destaqueId ? { ref: rolarAte, 'aria-current': true as const } : {});
  const isMobile = useIsMobile();
  const visiveis = compras.slice(0, limite);
  const restantes = compras.length - visiveis.length;

  return (
    <Bloco titulo={doVeiculo ? 'Abastecimentos' : 'Últimos abastecimentos'} vazio={compras.length === 0 && 'Nenhum abastecimento no período'}>
      {isMobile ? (
        <ul className="divide-y divide-border">
          {visiveis.map((c) => (
            <li key={c.id} {...destacar(c)} className={cn('py-4 min-w-0', c.id === destaqueId ? DESTAQUE : 'first:pt-0')}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-mono font-semibold text-foreground">{doVeiculo ? dataHoraCurta(c.data_hora) : c.placa}</span>
                <span className="text-sm font-mono text-foreground">{valorDe(c)}</span>
              </div>
              <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                {doVeiculo
                  ? <span className="whitespace-nowrap"><span>{precoDe(c)}</span>/L · <span>{kmDe(c)}</span> km</span>
                  : <span>{dataHoraCurta(c.data_hora)}</span>}
                <span className="whitespace-nowrap">{litrosDe(c)} · {c.combustivel ?? '—'}</span>
              </div>
              <p className="mt-2 text-xs text-foreground break-words">{c.posto ?? '—'}</p>
              <div className="flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground">
                <span className="break-words min-w-0">{c.condutor ?? '—'}</span>
                <span className="font-mono">{c.cartao_numero ?? '—'}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto custom-scrollbar-thin">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={titulo}>Data</TableHead>
                {!doVeiculo && <TableHead className={titulo}>Placa</TableHead>}
                <TableHead className={`${titulo} text-right`}>Valor</TableHead>
                <TableHead className={`${titulo} text-right`}>Litros</TableHead>
                {doVeiculo ? (
                  <>
                    <TableHead className={`${titulo} text-right`}>Preço/L</TableHead>
                    <TableHead className={`${titulo} text-right`}>Km</TableHead>
                  </>
                ) : <TableHead className={`${titulo} hidden lg:table-cell`}>Combustível</TableHead>}
                <TableHead className={titulo}>Posto</TableHead>
                <TableHead className={titulo}>Condutor</TableHead>
                <TableHead className={titulo}>Cartão</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((c) => (
                <TableRow key={c.id} {...destacar(c)} className={cn('text-xs xl:text-sm', c.id === destaqueId && DESTAQUE)}>
                  <TableCell className="p-2 font-mono whitespace-nowrap">{dataHoraCurta(c.data_hora)}</TableCell>
                  {!doVeiculo && <TableCell className="p-2 font-mono whitespace-nowrap">{c.placa}</TableCell>}
                  <TableCell className="p-2 font-mono whitespace-nowrap text-right">{valorDe(c)}</TableCell>
                  <TableCell className="p-2 font-mono whitespace-nowrap text-right">{litrosDe(c)}</TableCell>
                  {doVeiculo ? (
                    <>
                      <TableCell className="p-2 font-mono whitespace-nowrap text-right">{precoDe(c)}</TableCell>
                      <TableCell className="p-2 font-mono whitespace-nowrap text-right">{kmDe(c)}</TableCell>
                    </>
                  ) : <TableCell className="p-2 whitespace-nowrap hidden lg:table-cell">{c.combustivel ?? '—'}</TableCell>}
                  <TableCell className="p-2">{c.posto ?? '—'}</TableCell>
                  <TableCell className="p-2">{c.condutor ?? '—'}</TableCell>
                  <TableCell className="p-2 font-mono whitespace-nowrap">{c.cartao_numero ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {restantes > 0 && (
        <Button variant="outline" className="mt-4 h-10 w-full" onClick={() => setLimite((l) => l + PASSO)}>
          Mostrar mais {Math.min(PASSO, restantes)}
        </Button>
      )}
    </Bloco>
  );
}
