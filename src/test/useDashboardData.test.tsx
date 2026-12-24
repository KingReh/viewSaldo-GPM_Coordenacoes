import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const cma = { id: 'c1', name: 'CMA SUL', color: '#123456' };
const frota = [
  { plate: 'AAA1A11', balance: '100,00', coordination: cma },
  { plate: 'BBB2B22', balance: '50,00', coordination: null },
];
vi.mock('@/hooks/useVehicles', () => ({ useVehicles: () => ({ allVehicles: frota, isLoading: false }) }));
import { useDashboardData } from '@/hooks/useDashboardData';

const SEM_FILTRO: string[] = [];
const COM_FILTRO = ['c1'];

describe('useDashboardData', () => {
  it('a soma por coordenação fecha com o total da frota', () => {
    const { result } = renderHook(() => useDashboardData(SEM_FILTRO));
    const { byCoordination, totalVehicles } = result.current;
    expect(byCoordination.reduce((s, c) => s + c.count, 0)).toBe(totalVehicles);
    expect(byCoordination.find((c) => c.name === 'Sem coordenação')?.totalBalance).toBe(50);
  });

  it('com filtro, só a coordenação escolhida', () => {
    const { result } = renderHook(() => useDashboardData(COM_FILTRO));
    expect(result.current.byCoordination.map((c) => c.name)).toEqual(['CMA SUL']);
  });
});
