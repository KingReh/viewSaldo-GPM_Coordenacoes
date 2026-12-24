import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { VehicleWithDetails } from '@/types/vehicle';

vi.mock('@/hooks/useGestorFrota', () => ({ useGestorFrota: () => ({ data: { name: 'Gestor', telefone: '', email: '' } }) }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));
import { TransferRequestModal } from '@/components/frota/TransferRequestModal';

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
const veiculo = (plate: string, balance: string) => ({ plate, balance, coordination: null }) as unknown as VehicleWithDetails;

describe('TransferRequestModal', () => {
  it('valor digitado antes da origem também respeita o saldo', () => {
    render(<TransferRequestModal open onOpenChange={() => {}} coordinations={[]} selectedCoordinations={[]}
      vehicles={[veiculo('AAA1A11', '100,00'), veiculo('BBB2B22', '50,00')]} />);
    fireEvent.change(screen.getByPlaceholderText('Digite seu nome'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByLabelText('Transferência entre veículos'));
    const valor = screen.getByPlaceholderText('0,00');
    const [origem, destino] = screen.getAllByRole('combobox');
    const proximo = screen.getByRole('button', { name: /Próximo/ });

    fireEvent.change(valor, { target: { value: '150,00' } });
    fireEvent.change(origem, { target: { value: 'AAA1A11' } });
    fireEvent.change(destino, { target: { value: 'BBB2B22' } });
    expect(proximo).toBeDisabled();
    expect(screen.getByText(/AAA1A11 ficaria com saldo negativo/)).toBeInTheDocument();

    fireEvent.change(valor, { target: { value: '80.50' } });
    expect(proximo).toBeEnabled();
    fireEvent.click(proximo);
    expect(screen.getByDisplayValue(/\(AAA1A11 = 80,50\) para BBB2B22/)).toBeInTheDocument();
  });
});
