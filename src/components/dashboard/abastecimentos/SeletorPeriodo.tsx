import { cn } from '@/lib/utils';
import { PERIODOS, type PeriodoId } from '@/lib/periodo';

export function SeletorPeriodo({ valor, onChange }: { valor: PeriodoId; onChange: (id: PeriodoId) => void }) {
  return (
    <div role="group" aria-label="Período" data-guia="periodo" className="grid grid-cols-2 sm:flex gap-2">
      {PERIODOS.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={valor === p.id}
          onClick={() => onChange(p.id)}
          className={cn(
            'h-10 px-4 rounded-xl border text-sm font-medium whitespace-nowrap transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            valor === p.id
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-card text-muted-foreground border-border hover:text-foreground',
          )}
        >
          {p.rotulo}
        </button>
      ))}
    </div>
  );
}
