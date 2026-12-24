import type { Ajuste } from '@/lib/consumo';
import { dataHoraCurta, reais } from '@/lib/formato';
import { Bloco } from './Bloco';

export function ListaAjustes({ itens, doVeiculo }: { itens: Ajuste[]; /** Já se sabe de qual veículo são: a placa não se repete. */ doVeiculo?: boolean }) {
  return (
    <Bloco titulo="Ajustes de crédito" vazio={itens.length === 0 && 'Nenhum ajuste no período'}
      dica="Quedas de saldo sem compra correspondente: retirada ou correção de crédito. Não entram no consumo.">
      <ul className="max-h-96 overflow-y-auto custom-scrollbar-thin grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 pr-2">
        {itens.map((a) => (
          <li key={a.id} className="py-2 flex items-center justify-between gap-2 border-b border-border">
            <div>
              {!doVeiculo && <p className="text-sm font-mono text-foreground">{a.placa}</p>}
              <p className="text-xs text-muted-foreground">{dataHoraCurta(a.em)}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-mono text-foreground">− {reais(a.valor)}</p>
              <p className="text-xs text-muted-foreground">Saldo após: {reais(a.saldo)}</p>
            </div>
          </li>
        ))}
      </ul>
    </Bloco>
  );
}
