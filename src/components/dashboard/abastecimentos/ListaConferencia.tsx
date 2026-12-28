import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DadosAbastecimento } from '@/lib/abastecimentos';
import { TIPOS_MOTIVO, type Conferencia, type TipoMotivo } from '@/lib/conferencia';
import { dataHoraCurta, reais } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { Bloco } from './Bloco';
import { DetalheAbastecimento } from './DetalheAbastecimento';

const PASSO = 10;

interface ListaConferenciaProps {
  itens: Conferencia[];
  coordenacaoPorPlaca: DadosAbastecimento['coordenacaoPorPlaca'];
}

export function ListaConferencia({ itens, coordenacaoPorPlaca }: ListaConferenciaProps) {
  const [escolhido, setEscolhido] = useState<TipoMotivo | null>(null);
  const [limite, setLimite] = useState(PASSO);
  const [abertoId, setAbertoId] = useState<number | null>(null);

  const tipos = TIPOS_MOTIVO.map((t) => ({ ...t, total: itens.filter((i) => i.motivos.some((m) => m.tipo === t.id)).length }))
    .filter((t) => t.total > 0);
  // Ao mudar a coordenação, o tipo escolhido pode deixar de existir: volta a mostrar todos.
  const tipo = tipos.some((t) => t.id === escolhido) ? escolhido : null;
  const filtrados = tipo ? itens.filter((i) => i.motivos.some((m) => m.tipo === tipo)) : itens;
  const visiveis = filtrados.slice(0, limite);
  const restantes = filtrados.length - visiveis.length;
  const opcoes: { id: TipoMotivo | null; rotulo: string; total: number }[] = [{ id: null, rotulo: 'Todos', total: itens.length }, ...tipos];

  return (
    <Bloco titulo="Para conferir" vazio={itens.length === 0 && 'Nenhum abastecimento fora do padrão no período'}
      dica="Indícios, não prova de irregularidade: hodômetro incoerente, segunda compra em até 6 horas, rendimento abaixo de 70% do normal do veículo ou preço mais de 10% acima do usual na frota.">
      <div role="group" aria-label="Motivo" data-guia="conferir-motivos" className="flex flex-wrap gap-2 mb-4">
        {opcoes.map((o) => (
          <button
            key={o.id ?? 'todos'}
            type="button"
            aria-pressed={tipo === o.id}
            onClick={() => { setEscolhido(o.id); setLimite(PASSO); }}
            className={cn(
              'h-10 px-4 rounded-xl border text-xs sm:text-sm font-medium whitespace-nowrap transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              tipo === o.id
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card text-muted-foreground border-border hover:text-foreground',
            )}
          >
            {o.rotulo} <span className="font-mono">{o.total}</span>
          </button>
        ))}
      </div>
      <ul className="divide-y divide-border" data-guia="conferir-lista">
        {visiveis.map(({ compra: c, motivos }) => {
          const aberto = c.id === abertoId;
          return (
            <li key={c.id} className="min-w-0">
              <button
                type="button"
                aria-expanded={aberto}
                onClick={() => setAbertoId(aberto ? null : c.id)}
                className="w-full py-4 flex items-start gap-2 text-left rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronDown aria-hidden="true" className={cn('h-4 w-4 mt-0.5 shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-180')} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2 text-sm font-mono text-foreground">
                    <span className="font-semibold">{c.placa}</span>
                    <span className="whitespace-nowrap">{c.valor === null ? '—' : reais(c.valor)}</span>
                  </span>
                  <span className="block text-xs text-muted-foreground break-words">
                    {dataHoraCurta(c.data_hora)} · {coordenacaoPorPlaca[c.placa]?.nome ?? 'Sem coordenação'}
                  </span>
                  {motivos.map((m) => (
                    <span key={m.tipo} className="mt-2 block text-sm text-foreground break-words">{m.texto}</span>
                  ))}
                </span>
              </button>
              {aberto && <div className="pb-4"><DetalheAbastecimento compra={c} /></div>}
            </li>
          );
        })}
      </ul>
      {restantes > 0 && (
        <Button variant="outline" className="mt-4 h-10 w-full" onClick={() => setLimite((l) => l + PASSO)}>
          Mostrar mais {Math.min(PASSO, restantes)}
        </Button>
      )}
    </Bloco>
  );
}
