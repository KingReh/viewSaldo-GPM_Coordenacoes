import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (payload: { new: Record<string, unknown> }) => void;

const banco = vi.hoisted(() => ({
  saldo: 100,
  falha: false,
  coleta: '',
  ouvintes: {} as Record<string, (payload: { new: Record<string, unknown> }) => void>,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => {
  const linhas: Record<string, () => unknown[]> = {
    neo_disponiveis: () => [
      { placa: 'AAA1A11', marca: 'FIAT', modelo: 'MOBI', frota: 'LOCADO', combustivel: 'GASOLINA', saldo: banco.saldo },
      { placa: 'BBB2B22', marca: 'FIAT', modelo: 'MOBI', frota: 'LOCADO', combustivel: 'GASOLINA', saldo: 1500 },
    ],
    vehicles: () => [{
      id: 'v1', plate: 'AAA1A11', coordination_id: 'c1', fuel_type: null, description: null,
      coordinations: { id: 'c1', name: 'CMA SUL', color: '#000', font_color: '#fff', order_index: 1 },
    }],
    vehicle_images: () => [],
  };
  const from = (tabela: string) => {
    const resposta = () => (banco.falha
      ? { data: null, error: new Error('fora do ar') }
      : { data: linhas[tabela]?.() ?? null, error: null });
    const consulta = {
      select: () => consulta, eq: () => consulta, order: () => consulta,
      maybeSingle: async () => ({ data: { ultimo_sucesso_em: banco.coleta }, error: null }),
      then: (ok: (r: unknown) => unknown) => Promise.resolve(resposta()).then(ok),
    };
    return consulta;
  };
  const canal = {
    on: (_: string, filtro: { table: string }, ouvinte: Handler) => { banco.ouvintes[filtro.table] = ouvinte; return canal; },
    subscribe: () => canal,
  };
  return { isSupabaseConfigured: true, supabase: { from, channel: () => canal, removeChannel: vi.fn() } };
});

import { toast } from 'sonner';
import { useVehicles } from '@/hooks/useVehicles';

function montar(aoAtualizar = vi.fn()) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useVehicles({ enableRealtime: true, onRealtimeUpdate: aoAtualizar }), { wrapper });
  return { result, aoAtualizar };
}

describe('useVehicles', () => {
  beforeEach(() => {
    banco.saldo = 100;
    banco.falha = false;
    banco.coleta = new Date().toISOString();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('separa a frota dos indefinidos, soma tudo e não avisa na primeira carga', async () => {
    const { result, aoAtualizar } = montar();
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.undefinedVehicles.map(v => v.plate)).toEqual(['BBB2B22']);
    expect(result.current.totalFleetBalance).toBe(1600);
    expect(aoAtualizar).not.toHaveBeenCalled();
  });

  it('avisa uma vez quando há recarga', async () => {
    const { result, aoAtualizar } = montar();
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    banco.saldo = 400;
    act(() => { banco.ouvintes.neo_disponiveis({ new: {} }); banco.ouvintes.neo_disponiveis({ new: {} }); });
    await waitFor(() => expect(result.current.data[0].balance).toBe('400,00'), { timeout: 3000 });
    expect(aoAtualizar).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('abastecimento atualiza o saldo sem avisar', async () => {
    const { result, aoAtualizar } = montar();
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    banco.saldo = 40;
    act(() => banco.ouvintes.neo_disponiveis({ new: {} }));
    await waitFor(() => expect(result.current.data[0].balance).toBe('40,00'), { timeout: 3000 });
    expect(aoAtualizar).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('coleta sem mudança de saldo só avança o horário', async () => {
    const { result, aoAtualizar } = montar();
    await waitFor(() => expect(result.current.lastUpdated).not.toBeNull());
    const seguinte = new Date(Date.now() + 60_000).toISOString();
    act(() => banco.ouvintes.neo_coleta({ new: { ultimo_sucesso_em: seguinte } }));
    await waitFor(() => expect(result.current.lastUpdated?.toISOString()).toBe(seguinte));
    expect(aoAtualizar).not.toHaveBeenCalled();
  });

  it('numa falha avisa o erro e não mostra saldo fictício', async () => {
    banco.falha = true;
    const { result } = montar();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toEqual([]);
    expect(result.current.undefinedVehicles).toEqual([]);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('depois de uma falha tenta de novo sozinho em 30 segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    banco.falha = true;
    const { result } = montar();
    await waitFor(() => expect(result.current.isError).toBe(true));
    banco.falha = false;
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(toast.dismiss).toHaveBeenCalledWith('fleet-error');
  });

  it('acusa saldos desatualizados e volta ao normal quando a coleta retorna', async () => {
    banco.coleta = new Date(Date.now() - 11 * 60_000).toISOString();
    const { result } = montar();
    await waitFor(() => expect(result.current.isOutdated).toBe(true));
    banco.coleta = new Date().toISOString();
    act(() => banco.ouvintes.neo_coleta({ new: { ultimo_sucesso_em: banco.coleta } }));
    await waitFor(() => expect(result.current.isOutdated).toBe(false));
  });

  it('diz a causa e desde quando os dados pararam, e acompanha a mudança', async () => {
    const parada = new Date(Date.now() - 11 * 60_000).toISOString();
    banco.coleta = parada;
    const { result } = montar();
    await waitFor(() => expect(result.current.interrupcao?.causa).toBe('interna'));
    const avisar = (erro: string | null, ultimo_sucesso_em = parada) => act(() => banco.ouvintes.neo_coleta({
      new: { ultimo_sucesso_em, verificado_em: new Date().toISOString(), erro },
    }));
    avisar('veículos: HTTP 504');
    await waitFor(() => expect(result.current.interrupcao).toEqual({ causa: 'neo', desde: new Date(parada) }));
    banco.coleta = new Date().toISOString();
    avisar(null, banco.coleta);
    await waitFor(() => expect(result.current.interrupcao).toBeNull());
  });

  it('acusa atraso com a tela parada, só pela passagem do tempo', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result } = montar();
    await waitFor(() => expect(result.current.lastUpdated).not.toBeNull());
    expect(result.current.isOutdated).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(11 * 60_000));
    expect(result.current.isOutdated).toBe(true);
  });
});
