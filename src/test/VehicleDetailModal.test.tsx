import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VehicleWithDetails } from '@/types/vehicle';

const fonte = vi.hoisted(() => ({ buscar: vi.fn(), frota: [] as unknown[] }));
vi.mock('@/lib/abastecimentos', async (original) => ({
  ...(await original<typeof import('@/lib/abastecimentos')>()), buscarAbastecimentos: fonte.buscar,
}));
vi.mock('@/hooks/useVehicles', () => ({ useVehicles: () => ({ allVehicles: fonte.frota }) }));
vi.mock('@/hooks/useCoordinations', () => ({ useCoordinations: () => ({ data: [] }) }));
vi.mock('@/hooks/useVehicleMaintenance', () => ({ useVehicleMaintenance: () => ({ records: [] }) }));
vi.mock('@/components/frota/MaintenanceModal', () => ({ MaintenanceModal: () => null }));

import { VehicleDetailModal } from '@/components/frota/VehicleDetailModal';

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

const veiculo = (plate: string) => ({
  plate, balance: '500,00', model: 'Strada', manufacturer: 'Fiat', fleet_type: 'Locado', fuel_type: 'FLEX', image_url: null, coordination: null,
}) as unknown as VehicleWithDetails;

function montar(inicial: VehicleWithDetails | null) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tela = (v: VehicleWithDetails | null) => (
    <QueryClientProvider client={cliente}><VehicleDetailModal vehicle={v} open={!!v} onOpenChange={() => {}} /></QueryClientProvider>
  );
  const { rerender } = render(tela(inicial));
  return (v: VehicleWithDetails | null) => rerender(tela(v));
}

describe('VehicleDetailModal', () => {
  beforeEach(() => {
    fonte.frota = [];
    fonte.buscar.mockReset().mockResolvedValue({
      compras: [], eventos: [], coordenacaoPorPlaca: {}, revisoes: {}, coleta: { ultimoSucessoEm: null, pendentes: 0 },
    });
  });

  it('mostra os abastecimentos antes das especificações', () => {
    montar(veiculo('ABC1D23'));
    const secao = screen.getByText('Consumo e abastecimentos');
    expect(secao.compareDocumentPosition(screen.getByText('Especificações')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('falha nos abastecimentos não derruba o resto', async () => {
    fonte.buscar.mockRejectedValue(new Error('fora do ar'));
    montar(veiculo('ABC1D23'));
    expect(await screen.findByText('Não foi possível carregar os abastecimentos')).toBeInTheDocument();
    for (const texto of ['ABC1D23', 'Locado', 'Abrir GPM Manutenção']) expect(screen.getByText(texto)).toBeInTheDocument();
  });

  it('trocar de veículo volta a 30 dias e lê a nova placa', async () => {
    const trocar = montar(veiculo('ABC1D23'));
    fireEvent.click(screen.getByRole('button', { name: '7 dias' }));
    trocar(veiculo('XYZ9Z99'));
    expect(screen.getByRole('button', { name: '30 dias' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(fonte.buscar).toHaveBeenLastCalledWith(expect.any(Date), 'XYZ9Z99'));
  });

  it('com o detalhe aberto, o saldo acompanha a frota', () => {
    const atualizar = montar(veiculo('ABC1D23'));
    expect(screen.getByText(/500,00/)).toBeInTheDocument();
    fonte.frota = [{ ...veiculo('ABC1D23'), balance: '320,00' }];
    atualizar(veiculo('ABC1D23'));
    expect(screen.getByText(/320,00/)).toBeInTheDocument();
  });

  it('fechado não lê nada', () => {
    montar(null);
    expect(fonte.buscar).not.toHaveBeenCalled();
  });
});
