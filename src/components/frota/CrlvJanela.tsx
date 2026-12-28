import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { ExternalLink, Loader2, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { baixarPdf, modoDeCompartilhar, posicaoAmpliada, urlDrive, urlImagem, urlPrevia, type Crlv } from '@/lib/crlv';
import { cn } from '@/lib/utils';

const LIMITE_MS = 12_000;

/** Janela do CRLV, sobre os detalhes do veículo. */
export function CrlvJanela({ crlv, onVoltar }: { crlv: Crlv; onVoltar: () => void }) {
  return (
    <DialogContent className="flex flex-col gap-0 p-0 w-[calc(100%-1rem)] max-w-3xl h-[calc(100dvh-4rem)] rounded-lg overflow-hidden glass-panel border-border/40 bg-card">
      <div className="flex items-center gap-2 p-4 pr-16 border-b border-border/20">
        <DialogTitle className="flex items-center gap-2 min-w-0 leading-6">
          CRLV <span className="font-mono text-primary truncate">{crlv.placa}</span>
        </DialogTitle>
        {crlv.ano && (
          <span className="rounded-md border border-border/40 bg-muted/20 px-2 text-xs leading-6 font-semibold text-muted-foreground">
            <span className="sr-only">Ano </span>{crlv.ano}
          </span>
        )}
        <DialogDescription className="sr-only">Documento do veículo {crlv.placa}</DialogDescription>
      </div>
      <Documento crlv={crlv} />
      <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 p-4 bg-surface-overlay border-t border-border/20" data-guia="crlv-acoes">
        <Compartilhar crlv={crlv} />
        <Button variant="outline" className="px-2 sm:px-4 text-xs sm:text-sm border-border/40" onClick={onVoltar}>
          Voltar aos detalhes
        </Button>
        <LinkDrive id={crlv.id} />
      </div>
    </DialogContent>
  );
}

function LinkDrive({ id }: { id: string }) {
  return (
    <Button asChild variant="outline" className="px-2 sm:px-4 text-xs sm:text-sm border-border/40">
      <a href={urlDrive(id)} target="_blank" rel="noopener noreferrer">
        Abrir no Drive
        <ExternalLink className="opacity-70" aria-hidden />
      </a>
    </Button>
  );
}

type Etapa = 'imagem' | 'previa' | 'falha';

function Documento({ crlv }: { crlv: Crlv }) {
  const [etapa, setEtapa] = useState<Etapa>('imagem');
  const [carregado, setCarregado] = useState(false);
  const [ampliacao, setAmpliacao] = useState<ReturnType<typeof posicaoAmpliada> | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const imagemRef = useRef<HTMLImageElement>(null);

  const ir = (proxima: Etapa) => {
    setCarregado(false);
    setAmpliacao(null);
    setEtapa(proxima);
  };

  useEffect(() => {
    if (carregado || etapa === 'falha') return;
    const relogio = setTimeout(() => setEtapa('falha'), LIMITE_MS);
    return () => clearTimeout(relogio);
  }, [etapa, carregado]);

  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    area.scrollLeft = ampliacao?.rolagem.left ?? 0;
    area.scrollTop = ampliacao?.rolagem.top ?? 0;
  }, [ampliacao]);

  const alternar = (e: MouseEvent) => {
    const imagem = imagemRef.current;
    if (ampliacao || !imagem || !areaRef.current) return setAmpliacao(null);
    const pagina = { width: imagem.naturalWidth || 1, height: imagem.naturalHeight || 1 };
    // detail 0 é acionamento pelo teclado ou leitor de tela, sem ponto tocado.
    const ponto = e.detail === 0 ? null : { x: e.clientX, y: e.clientY };
    setAmpliacao(posicaoAmpliada(areaRef.current.getBoundingClientRect(), pagina, ponto));
  };

  return (
    <div className="relative flex-1 min-h-0 bg-muted/20" aria-busy={!carregado && etapa !== 'falha'}>
      {etapa === 'imagem' && (
        <div ref={areaRef} className={cn('absolute inset-0 flex custom-scrollbar-thin', ampliacao ? 'overflow-auto' : 'overflow-hidden')}>
          <button
            type="button"
            aria-label={ampliacao ? 'Reduzir documento' : 'Ampliar documento'}
            disabled={!carregado}
            onClick={alternar}
            className={cn(
              'block m-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              ampliacao ? 'shrink-0 cursor-zoom-out' : 'h-full w-full cursor-zoom-in',
            )}
          >
            <img
              ref={imagemRef}
              src={urlImagem(crlv.id)}
              alt={`CRLV do veículo ${crlv.placa}`}
              referrerPolicy="no-referrer"
              draggable={false}
              onLoad={() => setCarregado(true)}
              // Sem internet, a visualização do Drive mostraria só a página de erro do navegador.
              onError={() => ir(navigator.onLine === false ? 'falha' : 'previa')}
              className={cn(!carregado && 'opacity-0', ampliacao ? 'block max-w-none h-auto' : 'h-full w-full object-contain')}
              style={ampliacao ? { width: ampliacao.largura } : undefined}
            />
          </button>
        </div>
      )}

      {etapa === 'previa' && (
        <iframe
          src={urlPrevia(crlv.id)}
          title={`CRLV do veículo ${crlv.placa}`}
          referrerPolicy="no-referrer"
          onLoad={() => setCarregado(true)}
          className="absolute inset-0 h-full w-full border-0"
        />
      )}

      {etapa === 'falha' ? (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 text-center">
          <p className="max-w-sm text-sm text-muted-foreground">
            O documento está demorando para abrir. Verifique sua internet e tente de novo, ou abra direto no Drive.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button className="text-xs sm:text-sm" onClick={() => ir('imagem')}>Tentar de novo</Button>
            <LinkDrive id={crlv.id} />
          </div>
        </div>
      ) : !carregado && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando documento…
        </div>
      )}
    </div>
  );
}

function Compartilhar({ crlv }: { crlv: Crlv }) {
  const [modo, setModo] = useState(modoDeCompartilhar);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [falhou, setFalhou] = useState(false);
  const compartilhando = useRef(false);

  // O celular só abre a janela de compartilhar logo após o toque: o PDF precisa estar pronto antes dele.
  useEffect(() => {
    if (modo !== 'arquivo') return;
    const controle = new AbortController();
    baixarPdf(crlv.placa, controle.signal)
      .then((pdf) => { if (!controle.signal.aborted) setArquivo(pdf); })
      .catch(() => { if (!controle.signal.aborted) setModo('link'); });
    return () => controle.abort();
  }, [modo, crlv.placa]);

  if (!modo) return null;
  const preparando = modo === 'arquivo' && !arquivo;

  const compartilhar = async () => {
    if (compartilhando.current) return;
    compartilhando.current = true;
    setFalhou(false);
    const title = `CRLV ${crlv.placa}`;
    try {
      await navigator.share(modo === 'arquivo' && arquivo ? { title, files: [arquivo] } : { title, url: urlDrive(crlv.id) });
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setFalhou(true); // AbortError é a pessoa desistindo
    } finally {
      compartilhando.current = false;
    }
  };

  return (
    <>
      {falhou && (
        <p role="alert" className="col-span-2 self-center text-xs text-destructive sm:mr-auto">
          Não foi possível compartilhar. Tente de novo ou abra no Drive.
        </p>
      )}
      <Button className="col-span-2 sm:order-last" disabled={preparando} onClick={compartilhar}>
        {preparando ? <Loader2 className="animate-spin" aria-hidden /> : <Share2 aria-hidden />}
        {preparando ? 'Preparando PDF…' : 'Compartilhar'}
      </Button>
    </>
  );
}
