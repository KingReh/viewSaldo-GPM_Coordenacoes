import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { InfoTooltip } from '@/components/ui/InfoTooltip';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  accentColor?: string;
  delay?: number;
  tooltip?: string;
  /** Valor menor, para quantias em reais caberem em telas estreitas. */
  compact?: boolean;
}

export function StatCard({ label, value, icon: Icon, accentColor, delay = 0, tooltip, compact }: StatCardProps) {
  return (
    <div
      className="glass-panel rounded-2xl p-4 md:p-6 relative overflow-hidden animate-in fade-in slide-in-from-bottom-2"
      style={{ animationDelay: `${delay}ms`, animationFillMode: 'backwards' }}
    >
      {/* Accent border */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ backgroundColor: accentColor || 'hsl(var(--primary))' }}
      />

      {/* Background icon */}
      <Icon className="absolute right-3 bottom-3 w-12 h-12 text-white/[0.04]" strokeWidth={1.5} />

      <div className="relative z-10 flex items-center justify-between sm:justify-start gap-2 mb-2">
        <p className="text-[10px] uppercase tracking-wider sm:tracking-[0.15em] text-muted-foreground font-medium">
          {label}
        </p>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      <p className={cn('font-mono font-bold text-foreground leading-none', compact ? 'text-lg sm:text-xl' : 'text-2xl md:text-3xl')}>
        {typeof value === 'number' ? value.toLocaleString('pt-BR') : value}
      </p>
    </div>
  );
}
