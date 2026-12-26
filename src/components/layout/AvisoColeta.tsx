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

/** Explica por que os saldos pararam de atualizar. Começa recolhida e só some quando a coleta volta. */
export function AvisoColeta({ interrupcao }: { interrupcao: Interrupcao | null }) {
  const [aberto, setAberto] = useState(false);
  if (!interrupcao) return null;
  const texto = TEXTOS[interrupcao.causa];

  return (
    <Collapsible
      open={aberto}
      onOpenChange={setAberto}
      className="relative w-full rounded-xl border border-[hsl(var(--balance-medium)/0.25)] bg-[hsl(var(--balance-medium)/0.12)] text-sm text-foreground 2xl:data-[state=open]:grid 2xl:data-[state=open]:grid-cols-[auto_minmax(0,1fr)] 2xl:data-[state=open]:items-center"
    >
      <div className="relative flex min-h-12 items-center gap-2 px-2 py-2 sm:px-4 2xl:static">
        <AlertTriangle aria-hidden className="h-6 w-6 shrink-0 text-[hsl(var(--balance-medium))]" />
        <div role="status" className="min-w-0 flex-1 pr-6">
          <p className="text-balance font-semibold">{texto.titulo}</p>
          <p className="text-muted-foreground">{`${texto.desde} ${formatarInicio(interrupcao.desde)}`}</p>
        </div>
        {/* Cobre a linha inteira (em telas largas, a faixa toda): o toque vale em qualquer ponto dela. */}
        <CollapsibleTrigger
          aria-label={aberto ? 'Recolher detalhes' : 'Mostrar detalhes'}
          className="absolute inset-0 flex items-center justify-end rounded-xl px-2 transition-colors hover:bg-[hsl(var(--balance-medium)/0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4"
        >
          <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', aberto && 'rotate-180')} />
        </CollapsibleTrigger>
      </div>
      {/* No computador, o que houve e o que fazer lado a lado; em telas largas, ao lado do título. */}
      <CollapsibleContent className="relative 2xl:my-4 2xl:mr-12 2xl:border-l 2xl:border-[hsl(var(--balance-medium)/0.25)]">
        <div className="grid gap-x-8 gap-y-2 px-4 pb-4 sm:pl-12 lg:grid-cols-2 2xl:py-0 2xl:pl-8 2xl:pr-0">
          <div className="space-y-2">
            {texto.paragrafos.map(p => <p key={p}>{p}</p>)}
          </div>
          <div className="space-y-2">
            <p>
              {texto.destaque && <><strong className="font-semibold">{texto.destaque}</strong>{' '}</>}
              {texto.orientacao}
            </p>
            <p>{texto.encerramento}</p>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
