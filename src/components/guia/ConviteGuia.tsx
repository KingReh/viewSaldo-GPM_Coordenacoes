import { GraduationCap, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { guia, useProgresso } from '@/guia/estado';

/** Convite do primeiro acesso. Dispensado ou aceito, não volta. */
export function ConviteGuia() {
  const { conviteDispensado } = useProgresso();
  if (conviteDispensado) return null;
  return (
    <section aria-label="Convite para o guia" className="flex w-full items-center gap-2 rounded-xl border border-border bg-card px-2 py-2 sm:px-4">
      <GraduationCap aria-hidden className="hidden h-6 w-6 shrink-0 text-muted-foreground sm:block" />
      <p className="min-w-0 flex-1 text-sm text-foreground">
        <span className="font-semibold">Primeira vez aqui?</span> O guia ensina a usar o painel passo a passo.
      </p>
      <Button asChild size="sm" className="h-11 shrink-0 px-4">
        <Link to="/guia">Abrir guia</Link>
      </Button>
      <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground" aria-label="Dispensar convite" onClick={guia.dispensarConvite}>
        <X aria-hidden className="h-4 w-4" />
      </Button>
    </section>
  );
}
