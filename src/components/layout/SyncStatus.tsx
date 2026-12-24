import { AlertTriangle, Clock, RefreshCw } from 'lucide-react';
import { format, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface SyncStatusProps {
  isSynced?: boolean;
  /** A Neo está há tempo demais sem responder: o saldo na tela pode não ser o atual. */
  isOutdated?: boolean;
  lastUpdated?: Date | null;
}

function formatLastUpdated(date: Date): string {
  if (isToday(date)) return `Atualizado às ${format(date, 'HH:mm', { locale: ptBR })}`;
  const pattern = window.innerWidth < 768 ? "EEE - dd/MM/yy 'às' HH:mm" : "EEEE - dd/MM/yyyy 'às' HH:mm";
  const formatted = format(date, pattern, { locale: ptBR });
  return `Atualizado ${formatted.charAt(0).toUpperCase()}${formatted.slice(1)}`;
}

export function SyncStatus({ isSynced = true, isOutdated = false, lastUpdated }: SyncStatusProps) {
  const label = isOutdated ? 'SALDOS DESATUALIZADOS' : isSynced ? 'VOCÊ ESTÁ ONLINE' : 'SINCRONIZANDO...';
  const compactLabel = isOutdated ? 'DESATUALIZADO' : isSynced ? 'ONLINE' : 'SINCRONIZANDO...';
  const isHealthy = isSynced && !isOutdated;
  const Icon = isOutdated ? AlertTriangle : RefreshCw;

  return (
    <div className="flex flex-col items-end">
      {/* Desktop: Full Status */}
      <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground">
        <Icon
          className={cn(
            'w-3 h-3',
            isHealthy ? 'text-emerald-500' : 'text-amber-500',
            !isSynced && !isOutdated && 'animate-spin'
          )}
        />
        <span
          className={cn(
            'font-mono uppercase tracking-wider text-[10px]',
            isHealthy ? 'text-emerald-500/80' : 'text-amber-500/80'
          )}
        >
          {label}
        </span>
      </div>

      {/* Mobile: Compact Status Indicator */}
      <div className="md:hidden flex items-center gap-1 mb-0.5">
        <div
          className={cn(
            'w-1.5 h-1.5 rounded-full',
            isHealthy
              ? 'bg-emerald-500 shadow-[0_0_5px_theme(colors.emerald.500)]'
              : 'bg-amber-500 animate-pulse'
          )}
        />
        <span className="text-[9px] font-mono text-muted-foreground uppercase">{compactLabel}</span>
      </div>

      {lastUpdated && (
        <div className="flex items-center gap-1 text-[9px] md:text-[10px] text-muted-foreground/60">
          <Clock className="w-2 md:w-2.5 h-2 md:h-2.5" />
          <span className="whitespace-nowrap">{formatLastUpdated(lastUpdated)}</span>
        </div>
      )}
    </div>
  );
}
