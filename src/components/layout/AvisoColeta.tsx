import { useState } from 'react';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import type { CausaInterrupcao, Interrupcao } from '@/lib/neoFleet';
import { cn } from '@/lib/utils';

interface Texto {
  titulo: string;
  /** O que fazer, em uma frase: fica à vista mesmo com o aviso recolhido. */
  resumo: string;
  topicos: { pergunta: string; resposta: string }[];
}

// Lido por condutores com pouca familiaridade com o sistema: frases curtas, sem termos técnicos.
// O site só sabe que a API parou; não verifica o portal da NEO, então o texto não garante que ele funciona.
const TEXTOS: Record<CausaInterrupcao, Texto> = {
  neo: {
    titulo: 'Os saldos deste site estão desatualizados',
    resumo: 'Para saber o saldo de agora, fale com a GPM.',
    topicos: [
      {
        pergunta: 'O que aconteceu?',
        resposta: 'Este site recebe os saldos da NEO de forma automática, mas esse recebimento parou de funcionar. O saldo que você vê aqui pode não ser o de agora.',
      },
      {
        pergunta: 'Como saber o saldo certo?',
        resposta: 'Fale com a GPM. Se o portal ou o aplicativo oficial da NEO estiver funcionando, ela consulta o saldo e informa a você.',
      },
      {
        pergunta: 'A GPM ainda pode transferir combustível?',
        resposta: 'Na maioria das vezes, sim. A transferência é feita direto na NEO e não depende deste site. Se a NEO também estiver fora do ar, será preciso esperar ela voltar. Confirme com a GPM.',
      },
      {
        pergunta: 'Quando volta ao normal?',
        resposta: 'Ainda não há previsão. O site tenta de novo a cada minuto. Quando os saldos voltarem a atualizar, este aviso some sozinho. Isso significa que você já pode confiar no saldo daqui.',
      },
    ],
  },
  limite: {
    titulo: 'Os saldos deste site estão desatualizados',
    resumo: 'Você não precisa fazer nada. O site vai tentar de novo.',
    topicos: [
      {
        pergunta: 'O que aconteceu?',
        resposta: 'O site consultou a NEO muitas vezes em pouco tempo, e ela pausou novas consultas. O saldo que você vê aqui pode não ser o de agora.',
      },
      {
        pergunta: 'Quando volta ao normal?',
        resposta: 'O site tenta de novo sozinho. Quando os saldos voltarem a atualizar, este aviso some.',
      },
    ],
  },
  interna: {
    titulo: 'Os saldos deste site estão desatualizados',
    resumo: 'Verifique se a sua internet está funcionando.',
    topicos: [
      {
        pergunta: 'O que aconteceu?',
        resposta: 'O site não está conseguindo atualizar os saldos. O saldo que você vê aqui pode não ser o de agora.',
      },
      {
        pergunta: 'O que devo fazer?',
        resposta: 'Verifique a sua internet. Se ela estiver funcionando e este aviso continuar, avise a GPM. Quando os saldos voltarem a atualizar, o aviso some sozinho.',
      },
    ],
  },
};

function formatarInicio(desde: Date): string {
  const hora = desde.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (desde.toDateString() === new Date().toDateString()) return `hoje às ${hora}`;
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
      className="relative w-full rounded-xl border border-[hsl(var(--balance-medium)/0.25)] bg-[hsl(var(--balance-medium)/0.12)] text-[13px] leading-[18px] text-foreground sm:text-sm 2xl:data-[state=open]:grid 2xl:data-[state=open]:grid-cols-[auto_minmax(0,1fr)] 2xl:data-[state=open]:items-center"
    >
      <div className="relative flex min-h-12 items-center gap-2 px-2 py-2 sm:px-4 2xl:static">
        <AlertTriangle aria-hidden className="h-6 w-6 shrink-0 text-[hsl(var(--balance-medium))]" />
        <div role="status" className="min-w-0 flex-1 pr-6">
          <p className="text-balance font-semibold">{texto.titulo}</p>
          <p className="text-muted-foreground">{`Última atualização: ${formatarInicio(interrupcao.desde)}`}</p>
          <p>{texto.resumo}</p>
        </div>
        {/* Cobre a linha inteira (em telas largas, a faixa toda): o toque vale em qualquer ponto dela. */}
        <CollapsibleTrigger
          aria-label={aberto ? 'Recolher detalhes' : 'Mostrar detalhes'}
          className="absolute inset-0 flex items-center justify-end rounded-xl px-2 transition-colors hover:bg-[hsl(var(--balance-medium)/0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4"
        >
          <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', aberto && 'rotate-180')} />
        </CollapsibleTrigger>
      </div>
      {/* No computador, as perguntas ficam em duas colunas; em telas largas, ao lado do título. */}
      <CollapsibleContent className="relative 2xl:my-4 2xl:mr-12 2xl:border-l 2xl:border-[hsl(var(--balance-medium)/0.25)]">
        <dl className="grid gap-x-8 gap-y-2 px-2 pb-2 sm:gap-y-4 sm:px-4 sm:pb-4 sm:pl-12 sm:pt-2 lg:grid-cols-2 2xl:py-0 2xl:pl-8 2xl:pr-0">
          {texto.topicos.map(({ pergunta, resposta }) => (
            <div key={pergunta}>
              <dt className="font-semibold">{pergunta}</dt>
              {/* A hifenização evita vãos grandes entre as palavras do texto justificado em telas estreitas. */}
              <dd className="hyphens-auto text-justify">{resposta}</dd>
            </div>
          ))}
        </dl>
      </CollapsibleContent>
    </Collapsible>
  );
}
