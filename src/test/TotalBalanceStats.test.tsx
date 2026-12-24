import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TotalBalanceStats } from '@/components/frota/TotalBalanceStats';
import type { VehicleWithDetails } from '@/types/vehicle';

const veiculo = (plate: string, balance: string, coordenacao: string | null) => ({
  plate, balance, coordination: coordenacao && { id: coordenacao, name: coordenacao, color: '#ffffff' },
}) as unknown as VehicleWithDetails;

describe('TotalBalanceStats', () => {
  it('não mostra o bloco de coordenações quando nenhum veículo listado tem uma', () => {
    render(<TotalBalanceStats vehicles={[veiculo('AAA0001', '300,00', null)]} totalFleetBalance={1000} />);
    expect(screen.queryByText('Saldo por Coordenação')).not.toBeInTheDocument();
    expect(screen.getByText('Veículo listado')).toBeInTheDocument();
  });

  it('soma por coordenação e concorda com a quantidade', () => {
    render(
      <TotalBalanceStats totalFleetBalance={1000}
        vehicles={[veiculo('AAA0001', '100,00', 'SUL'), veiculo('AAA0002', '50,50', 'SUL')]} />,
    );
    expect(screen.getByText('1 Coordenação')).toBeInTheDocument();
    expect(screen.getByText('2 Veículos')).toBeInTheDocument();
    expect(screen.getAllByText(/150,50/)).toHaveLength(2);
  });
});
