import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { buscarCrlv, economiaDeDados, urlImagem } from '@/lib/crlv';
import { cn } from '@/lib/utils';
import { CrlvJanela } from './CrlvJanela';

/** Botão do CRLV nos detalhes. Use com `key={placa}`: ao trocar de veículo, nada do anterior permanece. */
export function CrlvVeiculo({ placa }: { placa: string }) {
  const [aberto, setAberto] = useState(false);
  // Sem validade no navegador: o servidor já guarda a planilha por 5 minutos, e outro prazo se somaria a esse.
  const { data: crlv, isError, isFetching, refetch } = useQuery({
    queryKey: ['crlv', placa],
    queryFn: ({ signal }) => buscarCrlv(placa, signal),
    staleTime: 0,
    networkMode: 'always',
  });

  const id = crlv?.id;
  useEffect(() => {
    if (!id || economiaDeDados()) return;
    const imagem = new Image();
    imagem.referrerPolicy = 'no-referrer';
    imagem.src = urlImagem(id);
  }, [id]);

  if (crlv) {
    return (
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogTrigger asChild>
          <Button variant="outline" className="gap-2 border-border/40 transition-all" data-guia="detalhe-crlv">
            <FileText className="w-4 h-4" />
            Visualizar CRLV
          </Button>
        </DialogTrigger>
        <CrlvJanela key={crlv.id} crlv={crlv} onVoltar={() => setAberto(false)} />
      </Dialog>
    );
  }

  if (crlv === undefined && isError) {
    return (
      <Button variant="ghost" className="gap-2 text-xs text-muted-foreground" disabled={isFetching} onClick={() => refetch()}>
        <RotateCw className={cn('w-4 h-4', isFetching && 'animate-spin')} />
        CRLV não verificado. Tentar novamente
      </Button>
    );
  }

  return null;
}
