import type { ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';

export function Aviso({ alerta, children }: { alerta?: boolean; children: ReactNode }) {
  const Icone = alerta ? AlertTriangle : Info;
  return (
    <div role={alerta ? 'alert' : 'status'} className="glass-panel rounded-xl p-4 flex items-start gap-2 text-sm text-foreground">
      <Icone aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground"
        style={alerta ? { color: 'hsl(var(--balance-low))' } : undefined} />
      <span>{children}</span>
    </div>
  );
}
