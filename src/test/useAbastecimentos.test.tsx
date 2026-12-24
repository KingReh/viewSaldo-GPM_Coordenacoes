import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DadosAbastecimento } from '@/lib/abastecimentos';
import type { Abastecimento } from '@/lib/consumo';
import { criarPeriodo, type PeriodoId } from '@/lib/periodo';
import type { VehicleWithDetails } from '@/types/vehicle';

const fonte = vi.hoisted(() => ({
  buscar: vi.fn(),
  frota: { allVehicles: [] as unknown[], isSuccess: true, isError: false, isLoading: false },
}));
vi.mock('@/hooks/useVehicles', () => ({ useVehicles: () => fonte.frota }));
vi.mock('@/lib/abastecimentos', async (original) => ({
  ...(await original<typeof import('@/lib/abastecimentos')>()), buscarAbastecimentos: fonte.buscar,
}));

import { montarPainel, useAbastecimentos } from '@/hooks/useAbastecimentos';
import { useDashboardData } from '@/hooks/useDashboardData';
import { lerTudo } from '@/lib/abastecimentos';

const AGORA = new Date('2026-12-23T12:00:00Z');
const compra = (id: number, placa: string, extra: Partial<Abastecimento> = {}): Abastecimento => ({
  id, placa, data_hora: '2026-12-20T12:00:00Z', posto: 'X', cidade: null, endereco: null, bairro: null, uf: null, lat: null, lng: null, combustivel: 'GASOLINA', litros: 50, valor: 300,
  preco_litro: 6, km: null, km_anterior: null, condutor: null, cartao_numero: null, ...extra,
});
const sul = { id: 'c1', nome: 'CMA SUL', cor: '#111' };
const dados = (extra: Partial<DadosAbastecimento> = {}): DadosAbastecimento => ({
  compras: [compra(1, 'NAFROTA'), compra(2, 'SAIU'), compra(3, 'SEMCAD'), compra(4, 'OUTRA')],
  eventos: [],
  coordenacaoPorPlaca: { NAFROTA: sul, SAIU: sul, OUTRA: { id: 'c2', nome: 'CMA NORTE', cor: '#222' } },
  revisoes: { NAFROTA: '2026-12-23T11:50:00Z', SJE0D77: '2026-12-23T11:50:00Z' },
  coleta: { ultimoSucessoEm: '2026-12-23T11:59:00Z', pendentes: 0 },
  ...extra,
});
const veiculo = (plate: string, balance: string, year: string | null = null) => ({
  plate, balance, year, model: null, manufacturer: null, fleet_type: null, coordination: plate === 'NAFROTA' ? { id: 'c1' } : null,
}) as unknown as VehicleWithDetails;
const montar = (d = dados(), filtro: string[] = [], veiculos = [veiculo('NAFROTA', '1.050,00'), veiculo('SEMCAD', '20,00')]) =>
  montarPainel(d, veiculos, filtro, criarPeriodo('mes', AGORA), AGORA);

describe('lerTudo', () => {
  it('busca todas as páginas', async () => {
    const faixas: number[][] = [];
    const linhas = await lerTudo(async (de, ate) => {
      faixas.push([de, ate]);
      return { data: Array.from({ length: de === 0 ? 1000 : 5 }, (_, i) => de + i), error: null };
    });
    expect(linhas).toHaveLength(1005);
    expect(faixas).toEqual([[0, 999], [1000, 1999]]);
  });

  it('repassa o erro', async () => {
    await expect(lerTudo(async () => ({ data: null, error: new Error('fora do ar') }))).rejects.toThrow('fora do ar');
  });
});

describe('montarPainel', () => {
  it('veículo que saiu da frota continua no consumo da coordenação', () => {
    const p = montar(dados(), ['c1']);
    expect(p.totais.consumo).toBe(600);
    expect(p.porVeiculo.map((v) => v.nome)).toEqual(['NAFROTA', 'SAIU']);
  });

  it('placa sem cadastro só aparece sem filtro', () => {
    expect(montar().porCoordenacao.map((g) => [g.nome, g.consumo, g.cor]))
      .toEqual([['CMA SUL', 600, '#111'], ['CMA NORTE', 300, '#222'], ['Sem coordenação', 300, undefined]]);
    expect(montar(dados(), ['c1']).compras.map((c) => c.placa)).not.toContain('SEMCAD');
  });

  it('saldos respeitam o filtro', () => {
    expect(montar()).toMatchObject({ saldoTotal: 1070, saldoBaixo: 1 });
    expect(montar(dados(), ['c1'])).toMatchObject({ saldoTotal: 1050, saldoBaixo: 0, atencao: [] });
  });

  it('compra fora do período fica fora, mas ainda explica a queda', () => {
    // Compra às 23:59 de 30/11, queda à 00:01 de 01/12 (Recife).
    const p = montar(dados({
      compras: [compra(1, 'NAFROTA', { data_hora: '2026-12-01T02:59:00Z' })],
      eventos: [{ id: 1, placa: 'NAFROTA', em: '2026-12-01T03:01:00Z', saldo_anterior: 300, saldo: 0 }],
    }));
    expect(p.compras).toEqual([]);
    expect(p.ajustes).toEqual([]);
  });

  it('queda sem compra só vira ajuste depois de a placa ser revisada', () => {
    const eventos = [{ id: 1, placa: 'SJE0D77', em: '2026-12-01T12:24:00Z', saldo_anterior: 41633.49, saldo: 0 }];
    const com = (revisoes: Record<string, string>) => montar(dados({ eventos, revisoes })).ajustes.map((a) => a.valor);
    expect(com({ SJE0D77: '2026-12-23T11:50:00Z' })).toEqual([41633.49]);
    expect(com({ SJE0D77: '2026-12-01T12:20:00Z' })).toEqual([]);
    expect(com({})).toEqual([]);
  });

  it('conta veículos da frota sem revisão há mais de 2 horas', () => {
    const com = (revisoes: Record<string, string>) => montar(dados({ revisoes })).atrasados;
    expect(com({ NAFROTA: '2026-12-23T09:59:00Z', SAIU: '2026-12-01T00:00:00Z' })).toBe(1);
    expect(com({ NAFROTA: '2026-12-23T10:01:00Z' })).toBe(0);
  });

  it('acusa coleta parada há mais de 30 minutos', () => {
    const em = (ultimoSucessoEm: string) => montar(dados({ coleta: { ultimoSucessoEm, pendentes: 0 } })).desatualizado;
    expect(em('2026-12-23T11:29:00Z')).toBe(true);
    expect(em('2026-12-23T11:31:00Z')).toBe(false);
  });
});

describe('useAbastecimentos', () => {
  const render = () => {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
    return renderHook(({ id }: { id: PeriodoId }) => useAbastecimentos([], id), { wrapper, initialProps: { id: 'mes' as PeriodoId } });
  };

  beforeEach(() => {
    fonte.buscar.mockReset().mockResolvedValue(dados());
    fonte.frota = { allVehicles: [veiculo('NAFROTA', '50,00', '2026/2027')], isSuccess: true, isError: false, isLoading: false };
  });

  it('trocar o período não faz nova consulta', async () => {
    const { result, rerender } = render();
    await waitFor(() => expect(result.current.painel).not.toBeNull());
    rerender({ id: '7d' });
    expect(result.current.painel!.periodo.id).toBe('7d');
    expect(fonte.buscar).toHaveBeenCalledTimes(1);
  });

  it('erro na leitura não vira painel zerado', async () => {
    fonte.buscar.mockRejectedValue(new Error('fora do ar'));
    const { result } = render();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.painel).toBeNull();
  });

  it('falha passageira nos saldos não derruba o painel já carregado', async () => {
    fonte.frota = { ...fonte.frota, isSuccess: false, isError: true };
    const { result } = render();
    await waitFor(() => expect(result.current.painel).not.toBeNull());
    expect(result.current.isError).toBe(false);
  });

  it('sem os saldos da frota também não mostra painel', async () => {
    fonte.frota = { allVehicles: [], isSuccess: false, isError: true, isLoading: false };
    const { result } = render();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.painel).toBeNull();
  });
});

it('agrupa a frota por ano de fabricação', () => {
  fonte.frota.allVehicles = [veiculo('A', '0', '2026/2027'), veiculo('B', '0', '2014/2014'), veiculo('C', '0'), veiculo('D', '0', '2026/2026')];
  const { result } = renderHook(() => useDashboardData([]));
  expect(result.current.byYear).toEqual([{ name: '2014', count: 1 }, { name: '2026', count: 2 }, { name: 'Não informado', count: 1 }]);
});
