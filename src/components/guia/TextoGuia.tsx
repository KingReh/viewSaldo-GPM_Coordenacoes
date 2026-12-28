import { Fragment } from 'react';
import { cn } from '@/lib/utils';

/** Texto de uma linha, com **negrito**. */
export function Rico({ children }: { children: string }) {
  return (
    <>
      {children.split('**').map((parte, i) => (i % 2
        ? <strong key={i} className="font-semibold text-foreground">{parte}</strong>
        : <Fragment key={i}>{parte}</Fragment>))}
    </>
  );
}

/** Parágrafos separados por linha em branco; linhas iniciadas por "- " formam uma lista. */
export function TextoGuia({ texto, className }: { texto: string; className?: string }) {
  return (
    <div className={cn('space-y-4 text-sm leading-6 text-foreground/90 sm:text-base', className)}>
      {texto.trim().split(/\n\s*\n/).map((bloco, i) => {
        const linhas = bloco.trim().split('\n');
        return linhas[0].startsWith('- ') ? (
          <ul key={i} className="list-disc space-y-2 pl-6 marker:text-muted-foreground">
            {linhas.map((l) => <li key={l}><Rico>{l.replace(/^- /, '')}</Rico></li>)}
          </ul>
        ) : <p key={i}><Rico>{linhas.join(' ')}</Rico></p>;
      })}
    </div>
  );
}
