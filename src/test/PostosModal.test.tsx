import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { PostosModal } from '@/components/frota/PostosModal';
import { buscarComprasDosPostos, type CompraPosto } from '@/lib/postos';

vi.mock('@/lib/postos', async (original) => ({ ...(await original<typeof import('@/lib/postos')>()), buscarComprasDosPostos: vi.fn() }));

const compra = (id: number, extra: Partial<CompraPosto>): CompraPosto => ({
  id, data_hora: '2026-12-20T12:00:00Z', posto: 'PERTO', endereco: null, bairro: null, cidade: 'RECIFE', uf: 'PE',
  lat: -8.05, lng: -34.9, combustivel: 'GASOLINA', preco_litro: 7, ...extra,
});
const localizar = vi.fn();
const nomes = () => within(screen.getByRole('list', { name: 'Postos' })).getAllByText(/^(PERTO|LONGE)$/).map((e) => e.textContent);

beforeEach(() => {
  localizar.mockReset();
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: localizar } });
  vi.mocked(buscarComprasDosPostos).mockResolvedValue([
    compra(1, {}), compra(2, { posto: 'LONGE', preco_litro: 6, lat: -8.5 }), compra(3, { combustivel: 'GNV', preco_litro: 4.89 }),
  ]);
});
const abrir = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PostosModal open onOpenChange={() => {}} />
  </QueryClientProvider>,
);

it('começa pelo menor preço, sem pedir a localização', async () => {
  abrir();
  await screen.findByText('LONGE');
  expect(nomes()).toEqual(['LONGE', 'PERTO']);
  expect(localizar).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'GNV' }));
  expect(nomes()).toEqual(['PERTO']);
});

it('ordena pela distância depois de localizar', async () => {
  localizar.mockImplementation((ok) => ok({ coords: { latitude: -8.05, longitude: -34.9 } }));
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Mais perto' }));
  expect(nomes()).toEqual(['PERTO', 'LONGE']);
});

it('localização negada explica e mantém a lista por preço', async () => {
  localizar.mockImplementation((_ok, falha) => falha({ code: 1 }));
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Mais perto' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Permita o acesso à localização');
  expect(nomes()).toEqual(['LONGE', 'PERTO']);
});

it('falha na leitura oferece nova tentativa', async () => {
  vi.mocked(buscarComprasDosPostos).mockRejectedValue(new Error('fora do ar'));
  abrir();
  expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
});
