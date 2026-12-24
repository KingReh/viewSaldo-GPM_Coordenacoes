import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DadosAbastecimento } from '@/lib/abastecimentos';
import type { PeriodoId } from '@/lib/periodo';
import type { VehicleWithDetails } from '@/types/vehicle';

const fonte = vi.hoisted(() => ({ buscar: vi.fn() }));
vi.mock('@/lib/abastecimentos', async (original) => ({
  ...(await original<typeof import('@/lib/abastecimentos')>()), buscarAbastecimentos: fonte.buscar,
}));

import { useAbastecimentosVeiculo } from '@/hooks/useAbastecimentosVeiculo';

const horasAtras = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const compra = (id: number) => ({
  id, placa: 'ABC1D23', data_hora: horasAtras(24 * id), posto: 'X', cidade: null, endereco: null, bairro: null, uf: null, lat: null, lng: null, combustivel: 'DIESEL', litros: 50, valor: 300,
  preco_litro: 6, km: null, km_anterior: null, condutor: null, cartao_numero: null,
});
const dados = (extra: Partial<DadosAbastecimento> = {}): DadosAbastecimento => ({
  compras: [1, 2, 3].map(compra),
  eventos: [{ id: 1, placa: 'ABC1D23', em: horasAtras(48), saldo_anterior: 0, saldo: 400 }],
  coordenacaoPorPlaca: {}, revisoes: { ABC1D23: horasAtras(0) }, coleta: { ultimoSucessoEm: horasAtras(0), pendentes: 0 }, ...extra,
});
const veiculo = { plate: 'ABC1D23', balance: '3.000,00', coordination: null } as unknown as VehicleWithDetails;

function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  const hook = renderHook(({ id }: { id: PeriodoId }) => useAbastecimentosVeiculo(veiculo, id),
    { wrapper, initialProps: { id: '30d' as PeriodoId } });
  return { ...hook, cliente };
}

describe('useAbastecimentosVeiculo', () => {
  beforeEach(() => { fonte.buscar.mockReset().mockResolvedValue(dados()); });

  it('lê só a placa e calcula previsão e última recarga', async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.detalhe).not.toBeNull());
    expect(fonte.buscar).toHaveBeenCalledWith(expect.any(Date), 'ABC1D23');
    expect(result.current.detalhe).toMatchObject({ diasRestantes: 100, carregado: true, ultimaRecarga: { valor: 400 } });
    expect(result.current.detalhe!.painel.totais.consumo).toBe(900);
  });

  it('trocar o período não consulta de novo', async () => {
    const { result, rerender } = montar();
    await waitFor(() => expect(result.current.detalhe).not.toBeNull());
    rerender({ id: '7d' });
    expect(result.current.detalhe!.painel.periodo.id).toBe('7d');
    expect(fonte.buscar).toHaveBeenCalledTimes(1);
  });

  it('distingue veículo ainda não consultado na Neo', async () => {
    fonte.buscar.mockResolvedValue(dados({ compras: [], revisoes: {} }));
    const { result } = montar();
    await waitFor(() => expect(result.current.detalhe).not.toBeNull());
    expect(result.current.detalhe!.carregado).toBe(false);
  });

  it('falha inicial é erro; falha ao reler mantém os dados', async () => {
    fonte.buscar.mockRejectedValueOnce(new Error('fora do ar'));
    const { result, cliente } = montar();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.detalhe).toBeNull();

    await act(() => cliente.refetchQueries());
    await waitFor(() => expect(result.current.detalhe).not.toBeNull());
    fonte.buscar.mockRejectedValue(new Error('fora do ar'));
    await act(() => cliente.refetchQueries());
    expect(result.current.detalhe).not.toBeNull();
    expect(result.current.isError).toBe(false);
  });
});
