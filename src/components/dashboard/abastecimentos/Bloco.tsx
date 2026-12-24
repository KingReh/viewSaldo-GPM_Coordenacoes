import type { ReactNode } from 'react';
import { InfoTooltip } from '@/components/ui/InfoTooltip';
import { cn } from '@/lib/utils';

interface BlocoProps {
  titulo: string;
  dica?: string;
  /** Quando presente, substitui o conteúdo. */
  vazio?: string | false;
  className?: string;
  children: ReactNode;
}

export function Bloco({ titulo, dica, vazio, className, children }: BlocoProps) {
  return (
    <section aria-label={titulo} data-chart-export className={cn('glass-panel rounded-2xl p-4 md:p-6 min-w-0', className)}>
      <div className="flex items-center gap-2 mb-4">
        <h3 className="text-xs uppercase tracking-[0.15em] text-muted-foreground font-medium">{titulo}</h3>
        {dica && <InfoTooltip text={dica} />}
      </div>
      {vazio ? <p className="py-8 text-center text-sm text-muted-foreground">{vazio}</p> : children}
    </section>
  );
}
