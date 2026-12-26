import { useState } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import type { CausaInterrupcao, Interrupcao } from '@/lib/neoFleet';
import { cn } from '@/lib/utils';

interface Texto {
  titulo: string;
  desde: string;
  paragrafos: string[];
  /** Frase em destaque que abre o parágrafo seguinte. */
  destaque?: string;
  orientacao: string;
  encerramento: string;
}

const TEXTOS: Record<CausaInterrupcao, Texto> = {
  neo: {
    titulo: 'A NEO está temporariamente indisponível',
    desde: 'Parada desde',
    paragrafos: [
      'Os saldos e abastecimentos são coletados automaticamente do sistema da NEO a cada minuto. Como a plataforma está fora do ar, não estamos conseguindo obter atualizações confiáveis dessas informações.',
      'Isso significa que os dados exibidos podem estar desatualizados e não refletir as movimentações realizadas após a interrupção do serviço.',
    ],
    destaque: 'Não é necessário realizar nenhuma ação.',
    orientacao: 'O sistema continuará tentando restabelecer a comunicação com a NEO automaticamente, a cada minuto. Não é preciso recarregar a página nem registrar uma reclamação junto à GPM.',
    encerramento: 'Assim que a NEO voltar a operar normalmente e a coleta de dados for restabelecida, este aviso desaparecerá automaticamente.',
  },
  limite: {
    titulo: 'A NEO está limitando as consultas',
    desde: 'Sem atualização desde',
    paragrafos: [
      'O sistema da NEO recusou novas consultas por excesso de acessos. Os saldos e abastecimentos exibidos podem estar desatualizados.',
    ],
    destaque: 'Não é necessário realizar nenhuma ação.',
    orientacao: 'O sistema continuará tentando automaticamente. Não é preciso recarregar a página.',
    encerramento: 'Este aviso desaparecerá assim que a coleta de dados for restabelecida.',
  },
  interna: {
    titulo: 'Atualização dos saldos interrompida',
    desde: 'Sem atualização desde',
    paragrafos: [
      'Não estamos conseguindo atualizar os saldos e abastecimentos. Os dados exibidos podem estar desatualizados.',
    ],
    orientacao: 'Verifique sua conexão com a internet. Se ela estiver funcionando e este aviso continuar, avise a GPM.',
    encerramento: 'Este aviso desaparecerá assim que a coleta de dados for restabelecida.',
  },
};

function formatarInicio(desde: Date): string {
  const hora = desde.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (desde.toDateString() === new Date().toDateString()) return hora;
  return `${desde.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora}`;
}

/** Explica por que os saldos pararam de atualizar. Pode ser recolhida, mas só some quando a coleta volta. */
export function AvisoColeta({ interrupcao }: { interrupcao: Interrupcao | null }) {
  // No celular o texto aberto empurraria os saldos para fora da tela.
  const [aberto, setAberto] = useState(() => window.innerWidth >= 768);
  if (!interrupcao) return null;
  const texto = TEXTOS[interrupcao.causa];

  return (
    <Collapsible
      open={aberto}
      onOpenChange={setAberto}
      className="w-full rounded-xl border border-[hsl(var(--balance-medium)/0.25)] bg-[hsl(var(--balance-medium)/0.12)] px-4 py-2 text-sm text-foreground"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle aria-hidden className="h-6 w-6 shrink-0 text-[hsl(var(--balance-medium))]" />
        <div role="status" className="min-w-0 flex-1">
          <p className="font-semibold">{texto.titulo}</p>
          <p className="text-muted-foreground">{`${texto.desde} ${formatarInicio(interrupcao.desde)}`}</p>
        </div>
        <CollapsibleTrigger
          aria-label={aberto ? 'Recolher detalhes' : 'Mostrar detalhes'}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[hsl(var(--balance-medium)/0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform', aberto && 'rotate-180')} />
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="max-w-[88ch] space-y-2 pb-2 pt-2 sm:pl-8">
        {texto.paragrafos.map(p => <p key={p}>{p}</p>)}
        <p>
          {texto.destaque && <><strong className="font-semibold">{texto.destaque}</strong>{' '}</>}
          {texto.orientacao}
        </p>
        <p>{texto.encerramento}</p>
      </CollapsibleContent>
    </Collapsible>
  );
}
