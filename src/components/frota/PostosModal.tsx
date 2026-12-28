import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Fuel, Loader2, LocateFixed, Navigation, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { dataHoraCurta, decimal, reais } from '@/lib/formato';
import { linkRota, type Ponto } from '@/lib/mapa';
import {
  buscarComprasDosPostos, combustiveisDisponiveis, DIAS_PRECO, postosPorPreco, type OrdemPostos, type PostoPreco,
} from '@/lib/postos';
import { cn } from '@/lib/utils';

const botao = (ativo: boolean) => cn(
  'h-10 px-4 rounded-xl border text-xs sm:text-sm font-medium whitespace-nowrap transition-colors inline-flex items-center justify-center gap-2',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  ativo ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-border hover:text-foreground',
);

function falhaDaLocalizacao(codigo?: number): string {
  if (codigo === 1) return 'Permita o acesso à localização no navegador para ver os postos mais perto.';
  return 'Não foi possível obter sua localização. Tente de novo.';
}

function Posto({ posto: p, maisBarato }: { posto: PostoPreco; maisBarato: boolean }) {
  return (
    <li className="py-4 flex items-center gap-4 min-w-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground break-words">{p.nome}</p>
        <p className="text-xs text-muted-foreground break-words">{p.regiao || p.endereco || 'Endereço não informado'}</p>
        <p className="text-xs text-muted-foreground">
          {p.distanciaKm !== null && <span className="text-foreground">{decimal(p.distanciaKm)} km · </span>}
          Preço de {dataHoraCurta(p.em)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-mono font-semibold text-foreground whitespace-nowrap">{reais(p.preco)}</p>
        {maisBarato && <p className="text-xs text-primary whitespace-nowrap">Menor preço</p>}
      </div>
      {p.ponto && (
        <Button asChild variant="outline" className="h-10 w-10 shrink-0 p-0">
          <a href={linkRota(p.ponto)} target="_blank" rel="noopener noreferrer" aria-label={`Rota até ${p.nome}`}>
            <Navigation className="h-4 w-4" aria-hidden />
          </a>
        </Button>
      )}
    </li>
  );
}

function Conteudo() {
  const { data: compras, isError, isLoading, refetch } = useQuery({
    queryKey: ['gpm-postos'],
    queryFn: () => buscarComprasDosPostos(new Date()),
  });
  const [preferido, setPreferido] = useLocalStorage<string | null>('postos-combustivel', null);
  const [ordem, setOrdem] = useState<OrdemPostos>('preco');
  const [aqui, setAqui] = useState<Ponto | null>(null);
  const [localizando, setLocalizando] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);

  const combustiveis = useMemo(() => combustiveisDisponiveis(compras ?? []), [compras]);
  const combustivel = preferido && combustiveis.includes(preferido) ? preferido : combustiveis[0];
  const postos = useMemo(
    () => (combustivel ? postosPorPreco(compras ?? [], combustivel, ordem, aqui) : []),
    [compras, combustivel, ordem, aqui],
  );
  const menor = Math.min(...postos.map((p) => p.preco));

  const ordenarPorDistancia = () => {
    setFalha(null);
    if (!navigator.geolocation) return setFalha(falhaDaLocalizacao());
    setLocalizando(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setAqui({ lat: coords.latitude, lng: coords.longitude });
        setOrdem('distancia');
        setLocalizando(false);
      },
      (erro) => {
        setFalha(falhaDaLocalizacao(erro.code));
        setLocalizando(false);
      },
      { timeout: 15_000, maximumAge: 60_000 },
    );
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4" role="status" aria-label="Carregando postos">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
    );
  }
  if (isError && !compras) {
    return (
      <div role="alert" className="p-8 flex flex-col items-center gap-4 text-center text-sm text-muted-foreground">
        Não foi possível carregar os postos
        <Button className="h-10" onClick={() => refetch()}>Tentar de novo</Button>
      </div>
    );
  }
  if (!combustivel) {
    return <p className="p-8 text-center text-sm text-muted-foreground">Nenhum abastecimento nos últimos {DIAS_PRECO} dias</p>;
  }

  return (
    <>
      <div className="p-4 space-y-4 border-b border-border/20">
        <div role="group" aria-label="Combustível" data-guia="postos-combustivel" className="flex flex-wrap gap-2">
          {combustiveis.map((c) => (
            <button key={c} type="button" aria-pressed={c === combustivel} onClick={() => setPreferido(c)} className={botao(c === combustivel)}>{c}</button>
          ))}
        </div>
        <div role="group" aria-label="Ordenar por" data-guia="postos-ordem" className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={ordem === 'preco'} onClick={() => setOrdem('preco')} className={cn(botao(ordem === 'preco'), 'px-2')}>
            <Tag className="h-4 w-4 shrink-0" aria-hidden /> Menor preço
          </button>
          <button type="button" aria-pressed={ordem === 'distancia'} disabled={localizando} onClick={ordenarPorDistancia}
            className={cn(botao(ordem === 'distancia'), 'px-2')}>
            {localizando ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : <LocateFixed className="h-4 w-4 shrink-0" aria-hidden />}
            {localizando ? 'Localizando…' : 'Mais perto'}
          </button>
        </div>
        {falha && <p role="alert" className="text-xs text-foreground">{falha}</p>}
      </div>
      <ul aria-label="Postos" data-guia="postos-lista" className="flex-1 min-h-0 overflow-y-auto custom-scrollbar-thin px-4 divide-y divide-border">
        {postos.map((p) => <Posto key={p.chave} posto={p} maisBarato={p.preco === menor} />)}
      </ul>
      <p className="p-4 text-xs text-muted-foreground border-t border-border/20">
        Preço por litro da última compra da frota em cada posto, nos últimos {DIAS_PRECO} dias; pode ter mudado.
        {aqui && ' Distância em linha reta.'}
      </p>
    </>
  );
}

/** Postos já usados pela frota, do mais barato ou do mais próximo. A localização não sai do aparelho. */
export function PostosModal({ open, onOpenChange }: { open: boolean; onOpenChange: (aberto: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 p-0 w-[calc(100%-1rem)] max-w-lg max-h-[calc(100dvh-4rem)] rounded-lg overflow-hidden">
        <div className="p-4 pr-16 border-b border-border/20">
          <DialogTitle className="flex items-center gap-2 leading-6">
            <Fuel className="h-4 w-4 shrink-0 text-primary" aria-hidden /> Onde abastecer
          </DialogTitle>
          <DialogDescription className="sr-only">Postos já usados pela frota, por preço ou distância</DialogDescription>
        </div>
        <Conteudo />
      </DialogContent>
    </Dialog>
  );
}
