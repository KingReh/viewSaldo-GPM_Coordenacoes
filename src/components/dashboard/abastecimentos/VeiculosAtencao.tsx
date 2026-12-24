import { AlertTriangle } from 'lucide-react';
import type { Atencao } from '@/lib/consumo';
import { dataHoraCurta, reais } from '@/lib/formato';
import { Bloco } from './Bloco';

function previsao({ saldo, diasRestantes }: Atencao): string {
  if (saldo <= 0) return 'Sem saldo';
  if (diasRestantes === null) return 'Sem estimativa';
  if (diasRestantes === 0) return 'Acaba hoje';
  return `≈ ${diasRestantes} ${diasRestantes === 1 ? 'dia' : 'dias'}`;
}

export function VeiculosAtencao({ itens }: { itens: Atencao[] }) {
  return (
    <Bloco titulo="Precisam de atenção" vazio={itens.length === 0 && 'Nenhum veículo abaixo de R$ 100'}
      dica="Veículos com menos de R$ 100. A previsão usa o consumo dos últimos 30 dias e exige ao menos 3 compras.">
      <ul className="max-h-72 overflow-y-auto custom-scrollbar-thin divide-y divide-border pr-2">
        {itens.map((v) => (
          <li key={v.placa} className="py-2 flex items-center gap-2 min-w-0">
            <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0"
              style={{ color: v.saldo <= 0 ? 'hsl(var(--balance-low))' : 'hsl(var(--balance-medium))' }} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-mono text-foreground">{v.placa}</p>
              <p className="text-xs text-muted-foreground truncate">
                {v.ultimaRecarga ? `Recarga em ${dataHoraCurta(v.ultimaRecarga)}` : 'Sem recarga recente'}
              </p>
            </div>
            <div className="text-right whitespace-nowrap">
              <p className="text-sm font-mono text-foreground">{reais(v.saldo)}</p>
              <p className="text-xs text-muted-foreground">{previsao(v)}</p>
            </div>
          </li>
        ))}
      </ul>
    </Bloco>
  );
}
