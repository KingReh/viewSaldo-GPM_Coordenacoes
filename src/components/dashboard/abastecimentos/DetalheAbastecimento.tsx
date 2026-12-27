import type { ReactNode } from 'react';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Abastecimento } from '@/lib/consumo';
import { decimal, reais, unidadeDe } from '@/lib/formato';
import { linkGoogleMaps, urlMapa } from '@/lib/mapa';

function Campo({ nome, mono, children }: { nome: string; mono?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{nome}</dt>
      <dd className={`text-sm font-medium text-foreground break-words ${mono ? 'font-mono' : ''}`}>{children ?? '—'}</dd>
    </div>
  );
}

/** Local e dados de uma compra. O mapa só é pedido ao OpenStreetMap quando este bloco é montado. */
export function DetalheAbastecimento({ compra: c }: { compra: Abastecimento }) {
  const ponto = c.lat !== null && c.lng !== null ? { lat: c.lat, lng: c.lng } : null;
  const cidade = [c.cidade, c.uf].filter(Boolean).join('/');
  const regiao = [c.bairro, cidade].filter(Boolean).join(' · ');

  return (
    <div className="flex flex-col md:flex-row gap-4 lg:gap-6 min-w-0 whitespace-normal">
      {ponto ? (
        <iframe
          title={`Mapa: ${c.posto ?? 'local do abastecimento'}`}
          src={urlMapa(ponto)}
          className="block h-48 w-full md:w-72 xl:w-80 shrink-0 rounded-lg border border-border bg-muted"
        />
      ) : (
        <p className="flex h-24 md:h-48 w-full md:w-72 xl:w-80 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
          Localização não informada
        </p>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">Local do abastecimento</p>
        <p className="text-sm font-semibold text-foreground break-words">{c.posto ?? '—'}</p>
        {c.endereco && <p className="text-xs text-muted-foreground break-words">{c.endereco}</p>}
        {regiao && <p className="text-xs text-muted-foreground break-words">{regiao}</p>}
        <dl className="mt-4 border-t border-border pt-4 grid gap-x-4 gap-y-2 grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(max(10rem,30%),1fr))]">
          <Campo nome="Condutor">{c.condutor}</Campo>
          <Campo nome="Cartão" mono>{c.cartao_numero?.replace(/(\d{4})(?=\d)/g, '$1 ')}</Campo>
          <Campo nome="Combustível">{c.combustivel}</Campo>
          <Campo nome={unidadeDe(c.combustivel) === 'L' ? 'Preço por litro' : 'Preço por m³'} mono>{c.preco_litro === null ? null : reais(c.preco_litro)}</Campo>
          <Campo nome="Odômetro" mono>{c.km === null ? null : `${decimal(c.km, 0)} km`}</Campo>
          <Campo nome="Placa" mono>{c.placa}</Campo>
        </dl>
        {ponto && (
          <Button asChild variant="outline" className="mt-4 h-10 w-full md:w-auto gap-2">
            <a href={linkGoogleMaps(ponto)} target="_blank" rel="noopener noreferrer">
              <MapPin className="h-4 w-4" />
              Abrir no Google Maps
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
