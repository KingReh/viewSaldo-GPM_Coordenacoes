import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const servidor = vi.hoisted(() => ({ registrar: vi.fn() }));
vi.mock('@/lib/push', () => ({ registrarAparelho: servidor.registrar }));

import { useRegistroPush, type OneSignalSDK } from '@/hooks/useRegistroPush';
import { useUserPreferences } from '@/hooks/useUserPreferences';

const CHAVE = 'frota-gpm-preferences-v2';
const comSeletor = (...ids: string[]) => localStorage.setItem(CHAVE, JSON.stringify({ selectedCoordinations: ids }));

function criarSdk(id: string | null, optedIn = Boolean(id)) {
  const ouvintes = new Set<() => void>();
  const PushSubscription = {
    id, optedIn,
    addEventListener: (_: 'change', f: () => void) => { ouvintes.add(f); },
    removeEventListener: (_: 'change', f: () => void) => { ouvintes.delete(f); },
  };
  return {
    sdk: { User: { PushSubscription } } as OneSignalSDK,
    ouvintes,
    mudar: (novo: Partial<typeof PushSubscription>) => { Object.assign(PushSubscription, novo); ouvintes.forEach((f) => f()); },
  };
}
const passar = (ms = 1500) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('useRegistroPush', () => {
  beforeEach(() => {
    const dados = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => dados.get(k) ?? null, setItem: (k: string, v: string) => { dados.set(k, v); },
      removeItem: (k: string) => { dados.delete(k); }, clear: () => dados.clear(),
    });
    vi.useFakeTimers();
    servidor.registrar.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('registra uma vez a inscrição existente com o seletor salvo', async () => {
    comSeletor('sul');
    renderHook(() => useRegistroPush(criarSdk('id-1').sdk));
    await passar();
    expect(servidor.registrar.mock.calls).toEqual([['id-1', ['sul'], true]]);
  });

  it('espera o ID, que pode aparecer só depois da permissão', async () => {
    const { sdk, mudar } = criarSdk(null);
    renderHook(() => useRegistroPush(sdk));
    await passar();
    expect(servidor.registrar).not.toHaveBeenCalled();
    act(() => mudar({ id: 'id-2', optedIn: true }));
    await passar();
    expect(servidor.registrar.mock.calls).toEqual([['id-2', [], true]]);
  });

  it('trocas seguidas no seletor viram um registro, com a última seleção', async () => {
    const { sdk, ouvintes } = criarSdk('id-1');
    const { result } = renderHook(() => { useRegistroPush(sdk); return useUserPreferences(); });
    await passar();
    servidor.registrar.mockClear();
    act(() => result.current.toggleCoordination('sul'));
    await passar(300);
    act(() => result.current.toggleCoordination('gpm'));
    await passar();
    expect(servidor.registrar.mock.calls).toEqual([['id-1', ['sul', 'gpm'], true]]);
    act(() => result.current.clearFilters());
    await passar();
    expect(servidor.registrar).toHaveBeenLastCalledWith('id-1', [], true);
    expect(ouvintes.size).toBe(1);
  });

  it('ao sair do painel, registra na hora a troca que ainda esperava', async () => {
    const { sdk } = criarSdk('id-1');
    const { result } = renderHook(() => { useRegistroPush(sdk); return useUserPreferences(); });
    await passar();
    act(() => result.current.toggleCoordination('sul'));
    const visivel = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(servidor.registrar).toHaveBeenLastCalledWith('id-1', ['sul'], true);
    visivel.mockRestore();
    await passar();
    expect(servidor.registrar).toHaveBeenCalledTimes(2);
  });

  it('quem desativou os avisos é registrado como inativo', async () => {
    renderHook(() => useRegistroPush(criarSdk('id-1', false).sdk));
    await passar();
    expect(servidor.registrar.mock.calls).toEqual([['id-1', [], false]]);
  });

  it('depois de uma falha, tenta de novo quando a internet volta', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    servidor.registrar.mockRejectedValueOnce(new Error('sem rede'));
    renderHook(() => useRegistroPush(criarSdk('id-1').sdk));
    await passar();
    window.dispatchEvent(new Event('online'));
    await passar();
    expect(servidor.registrar).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('online'));
    await passar();
    expect(servidor.registrar).toHaveBeenCalledTimes(2);
    aviso.mockRestore();
  });

  it('depois de uma falha, tenta de novo quando o painel volta à tela', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    servidor.registrar.mockRejectedValueOnce(new Error('HTTP 503'));
    renderHook(() => useRegistroPush(criarSdk('id-1').sdk));
    await passar();
    document.dispatchEvent(new Event('visibilitychange'));
    await passar();
    expect(servidor.registrar).toHaveBeenCalledTimes(2);
    document.dispatchEvent(new Event('visibilitychange'));
    await passar();
    expect(servidor.registrar).toHaveBeenCalledTimes(2);
    aviso.mockRestore();
  });

  it('uma chamada por vez: a troca feita durante o registro sai depois dele, com a última seleção', async () => {
    let responder = () => {};
    servidor.registrar.mockImplementationOnce(() => new Promise<void>((r) => { responder = r; }));
    const { sdk } = criarSdk('id-1');
    const { result } = renderHook(() => { useRegistroPush(sdk); return useUserPreferences(); });
    await passar();
    act(() => result.current.toggleCoordination('sul'));
    await passar();
    act(() => result.current.toggleCoordination('gpm'));
    await passar();
    expect(servidor.registrar).toHaveBeenCalledTimes(1);
    await act(async () => { responder(); });
    await passar();
    expect(servidor.registrar.mock.calls).toEqual([['id-1', [], true], ['id-1', ['sul', 'gpm'], true]]);
  });
});
