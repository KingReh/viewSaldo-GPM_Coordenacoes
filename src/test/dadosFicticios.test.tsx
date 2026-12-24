import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Resposta = { data: unknown; error: unknown };
const banco = vi.hoisted(() => ({ resposta: { data: [], error: null } as { data: unknown; error: unknown } }));
vi.mock('@/integrations/supabase/client', () => {
  const consulta: Record<string, unknown> = {};
  for (const m of ['select', 'order', 'limit', 'insert', 'update', 'delete', 'eq', 'maybeSingle']) consulta[m] = () => consulta;
  consulta.then = (ok: (r: Resposta) => unknown, falha: (e: unknown) => unknown) => Promise.resolve(banco.resposta).then(ok, falha);
  return { isSupabaseConfigured: true, supabase: { from: () => consulta } };
});

import { useCoordinations } from '@/hooks/useCoordinations';
import { useGestorFrota } from '@/hooks/useGestorFrota';
import { useVehicleMaintenance } from '@/hooks/useVehicleMaintenance';

function montar<T>(hook: () => T) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  return renderHook(hook, { wrapper }).result;
}
const FALHA = { data: null, error: { code: '500', message: 'fora do ar' } };
const nova = { plate: 'AAA1A11', requested_date: '2026-12-24', identified_problems: 'Freio' };

describe('com o banco configurado, nada fictício passa por real', () => {
  beforeEach(() => { banco.resposta = { data: [], error: null }; });

  it('sem veículo em manutenção, a lista fica vazia', async () => {
    const r = montar(useVehicleMaintenance);
    await waitFor(() => expect(r.current.isLoading).toBe(false));
    expect(r.current.records).toEqual([]);
    expect(r.current.isError).toBe(false);
  });

  it('falha ao ler a manutenção é acusada', async () => {
    banco.resposta = FALHA;
    const r = montar(useVehicleMaintenance);
    await waitFor(() => expect(r.current.isError).toBe(true));
    expect(r.current.records).toEqual([]);
  });

  it('gravação recusada pelo banco não é dada como feita', async () => {
    const r = montar(useVehicleMaintenance);
    await waitFor(() => expect(r.current.isLoading).toBe(false));
    banco.resposta = FALHA;
    await act(async () => {
      await expect(r.current.add(nova)).rejects.toBeTruthy();
      await expect(r.current.update({ id: 'x', identified_problems: 'Motor' })).rejects.toBeTruthy();
      await expect(r.current.remove('x')).rejects.toBeTruthy();
    });
  });

  it('alterar um registro que já saiu da lista é erro', async () => {
    const r = montar(useVehicleMaintenance);
    await waitFor(() => expect(r.current.isLoading).toBe(false));
    await act(async () => { await expect(r.current.update({ id: 'x', workshop_entry_date: null })).rejects.toBeTruthy(); });
  });

  it('falha não inventa coordenações nem gestor', async () => {
    banco.resposta = FALHA;
    const coordenacoes = montar(useCoordinations);
    const gestor = montar(useGestorFrota);
    await waitFor(() => expect(coordenacoes.current.isError && gestor.current.isError).toBe(true));
    expect(coordenacoes.current.data).toBeUndefined();
    expect(gestor.current.data).toBeUndefined();
  });

  it('sem gestor cadastrado, não há gestor', async () => {
    banco.resposta = { data: null, error: null };
    const gestor = montar(useGestorFrota);
    await waitFor(() => expect(gestor.current.isSuccess).toBe(true));
    expect(gestor.current.data).toBeNull();
  });
});
