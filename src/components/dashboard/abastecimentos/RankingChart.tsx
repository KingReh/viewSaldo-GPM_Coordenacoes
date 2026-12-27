import { Bloco } from './Bloco';

export interface ItemRanking {
  nome: string;
  valor: number;
  cor?: string;
  detalhe?: string;
}

interface RankingChartProps {
  titulo: string;
  dica?: string;
  vazio?: string;
  dados: ItemRanking[];
  formatar: (v: number, item: ItemRanking) => string;
  /** Quantas linhas mostrar. Séries completas, como a de anos, usam Infinity. */
  limite?: number;
}

/** Barras horizontais com o valor escrito em cada linha: dispensa eixo e cabe em qualquer largura. */
export function RankingChart({ titulo, dica, vazio = 'Nenhum abastecimento no período', dados, formatar, limite = 10 }: RankingChartProps) {
  const itens = dados.slice(0, limite);
  const maior = Math.max(...itens.map((i) => i.valor), 0);
  return (
    <Bloco titulo={titulo} dica={dica} vazio={itens.length === 0 && vazio}>
      <ol className="space-y-4">
        {itens.map((item) => (
          <li key={`${item.nome}|${item.detalhe ?? ''}`} className="min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm text-foreground truncate" title={item.nome}>{item.nome}</span>
              <span className="text-sm font-mono text-foreground whitespace-nowrap">{formatar(item.valor, item)}</span>
            </div>
            {item.detalhe && <p className="text-xs text-muted-foreground truncate">{item.detalhe}</p>}
            <div className="mt-2 h-2 rounded bg-muted overflow-hidden" aria-hidden="true">
              <div className="h-full rounded" style={{ width: `${maior > 0 ? (item.valor / maior) * 100 : 0}%`, backgroundColor: item.cor ?? '#3987e5' }} />
            </div>
          </li>
        ))}
      </ol>
      {dados.length > limite && <p className="mt-4 text-xs text-muted-foreground">{limite} maiores de {dados.length}</p>}
    </Bloco>
  );
}
