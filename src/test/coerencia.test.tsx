import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ListaAbastecimentos } from '@/components/dashboard/abastecimentos/ListaAbastecimentos';
import { VehicleCarousel } from '@/components/frota/VehicleCarousel';
import { correspondeABusca } from '@/lib/busca';
import { conferencia } from '@/lib/conferencia';
import type { Abastecimento } from '@/lib/consumo';
import { diasNaOficina, tipoDeFrota } from '@/lib/manutencao';
import type { VehicleWithDetails } from '@/types/vehicle';

const embla = vi.hoisted(() => ({ paradas: [] as number[], ouvintes: {} as Record<string, Set<() => void>>, api: null as unknown }));
vi.mock('@/components/ui/carousel', async () => {
  const { useEffect } = await import('react');
  const Passa = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  embla.api = {
    scrollSnapList: () => embla.paradas,
    selectedScrollSnap: () => 0,
    scrollProgress: () => 0,
    on: (e: string, f: () => void) => { (embla.ouvintes[e] ??= new Set()).add(f); },
    off: (e: string, f: () => void) => { embla.ouvintes[e]?.delete(f); },
  };
  const Carousel = ({ setApi, children }: { setApi: (a: unknown) => void; children: React.ReactNode }) => {
    useEffect(() => setApi(embla.api), [setApi]);
    return <div>{children}</div>;
  };
  return { Carousel, CarouselContent: Passa, CarouselItem: Passa, CarouselNext: () => null, CarouselPrevious: () => null };
});
vi.mock('@/components/frota/VehicleCard', () => ({ VehicleCard: () => null }));
vi.mock('@/components/frota/VehicleDetailModal', () => ({ VehicleDetailModal: () => null }));

const frota = (n: number) => Array.from({ length: n }, (_, i) => ({ plate: `AAA${i}` }) as VehicleWithDetails);

describe('carrossel', () => {
  beforeEach(() => { embla.ouvintes = {}; });

  it('a contagem acompanha a lista filtrada', () => {
    embla.paradas = Array.from({ length: 66 }, (_, i) => i / 66);
    const { rerender } = render(<VehicleCarousel vehicles={frota(66)} />);
    expect(screen.getByText('Veículo 1 / 66')).toBeTruthy();

    embla.paradas = Array.from({ length: 20 }, (_, i) => i / 20);
    rerender(<VehicleCarousel vehicles={frota(20)} />);
    act(() => embla.ouvintes.reInit?.forEach((f) => f()));
    expect(screen.getByText('Veículo 1 / 20')).toBeTruthy();
  });

  it('ao sair, não deixa ouvintes', () => {
    embla.paradas = [0];
    render(<VehicleCarousel vehicles={frota(1)} />).unmount();
    expect(Object.values(embla.ouvintes).reduce((n, o) => n + o.size, 0)).toBe(0);
  });
});

describe('busca', () => {
  const s10 = { plate: 'RZO3G50', model: 'S-10 LT' };
  it.each(['rzo-3g50', 'RZO 3G50', 'RZO-3', '3G5', ' s-10 ', ''])('"%s" encontra', (t) => expect(correspondeABusca(s10, t)).toBe(true));
  it.each(['RZO-9', 'ONIX', '-'])('"%s" não encontra', (t) => expect(correspondeABusca({ ...s10, model: 'GOL' }, t)).toBe(false));
  it('placa cadastrada com hífen', () => {
    expect(['PCG4921', 'PCG-49'].every((t) => correspondeABusca({ plate: 'PCG-4921', model: null }, t))).toBe(true);
  });
  it('veículo sem modelo', () => expect(correspondeABusca({ plate: 'RZO3G50', model: null }, 'gol')).toBe(false));
});

describe('manutenção', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 27, 10)); });
  afterEach(() => { vi.useRealTimers(); });

  it.each([
    [null, 'Aguardando'], ['2026-12-27', '0 dias'], ['2026-12-26', '1 dia'], ['2026-12-17', '10 dias'], ['2027-01-05', '0 dias'],
  ])('entrada %s: %s', (entrada, texto) => expect(diasNaOficina(entrada)).toBe(texto));

  it.each([['PROPRIO', 'PROPRIO'], ['PROPRIA', 'PROPRIO'], ['Próprio', 'PROPRIO'], ['Locado', 'LOCADO'], [null, '']])(
    'tipo %s vale %s', (tipo, esperado) => expect(tipoDeFrota(tipo)).toBe(esperado));
});

describe('GNV em metros cúbicos', () => {
  const compra = (extra: Partial<Abastecimento>): Abastecimento => ({
    id: 1, placa: 'AAA1A11', data_hora: '2026-12-20T12:00:00Z', posto: 'POSTO X', cidade: null, endereco: null, bairro: null, uf: null,
    lat: null, lng: null, combustivel: 'GNV', litros: 12, valor: 58.68, preco_litro: 4.89, km: 1005, km_anterior: 1000, condutor: null,
    cartao_numero: null, ...extra,
  });

  it('na conferência', () => {
    expect(conferencia([compra({})])[0].motivos[0].texto).toBe('Hodômetro avançou só 5 km para 12,0 m³');
  });

  it('na lista e no detalhe, sem mudar os líquidos', () => {
    render(<ListaAbastecimentos compras={[compra({}), compra({ id: 2, combustivel: 'GASOLINA', litros: 40 })]} />);
    expect(screen.getByText('12,0 m³')).toBeTruthy();
    expect(screen.getByText('40,0 L')).toBeTruthy();
    fireEvent.click(screen.getByText('12,0 m³'));
    expect(screen.getByText('Preço por m³')).toBeTruthy();
  });
});
