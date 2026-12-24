import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinkAviso } from '@/lib/linkAviso';

const mundo = vi.hoisted(() => ({ frota: { allVehicles: [] as { plate: string }[], isSuccess: true }, erro: vi.fn() }));
vi.mock('@/hooks/useVehicles', () => ({ useVehicles: () => mundo.frota }));
vi.mock('sonner', () => ({ toast: { error: mundo.erro } }));
vi.mock('@/components/frota/VehicleDetailModal', () => ({
  VehicleDetailModal: ({ vehicle, open, aviso, onOpenChange }: {
    vehicle: { plate: string } | null; open: boolean; aviso?: LinkAviso; onOpenChange: (o: boolean) => void;
  }) => (open && vehicle ? <button onClick={() => onOpenChange(false)}>{vehicle.plate} {JSON.stringify(aviso)}</button> : null),
}));

import { VeiculoDoAviso } from '@/components/frota/VeiculoDoAviso';
import { lerLinkAviso } from '@/lib/linkAviso';

function Endereco() {
  return <output>{useLocation().search}|{useNavigationType()}</output>;
}
const abrir = (busca: string) => render(
  <MemoryRouter initialEntries={[`/${busca}`]}><VeiculoDoAviso /><Endereco /></MemoryRouter>);

describe('lerLinkAviso', () => {
  const ler = (busca: string) => lerLinkAviso(new URLSearchParams(busca));
  it('lê o endereço do aviso e ignora o que não reconhece', () => {
    expect(ler('placa=RZO3G50&abastecimento=14418')).toEqual({ placa: 'RZO3G50', abastecimentoId: 14418, cancelado: false });
    expect(ler('placa=RZO3G50&abastecimento=14418&cancelado=1')).toMatchObject({ cancelado: true });
    expect(ler('placa=rzo3g50&abastecimento=abc')).toEqual({ placa: 'RZO3G50', abastecimentoId: null, cancelado: false });
    expect(ler('abastecimento=1')).toBeNull();
  });
});

describe('VeiculoDoAviso', () => {
  beforeEach(() => {
    mundo.frota = { allVehicles: [{ plate: 'AAA1A11' }, { plate: 'RZO3G50' }], isSuccess: true };
    mundo.erro.mockReset();
  });

  it('abre o veículo do endereço e, ao fechar, limpa o endereço sem criar histórico', () => {
    abrir('?placa=RZO3G50&abastecimento=14418&outro=1');
    fireEvent.click(screen.getByRole('button', { name: /RZO3G50 .*14418/ }));
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('?outro=1|REPLACE');
  });

  it('sem placa no endereço, não faz nada', () => {
    abrir('');
    expect(screen.queryByRole('button')).toBeNull();
    expect(mundo.erro).not.toHaveBeenCalled();
  });

  it('espera a frota carregar antes de dizer que o veículo não existe', async () => {
    mundo.frota = { allVehicles: [], isSuccess: false };
    const { rerender } = abrir('?placa=XXX0X00');
    expect(mundo.erro).not.toHaveBeenCalled();
    mundo.frota = { allVehicles: [{ plate: 'AAA1A11' }], isSuccess: true };
    rerender(<MemoryRouter initialEntries={['/?placa=XXX0X00']}><VeiculoDoAviso /><Endereco /></MemoryRouter>);
    await waitFor(() => expect(mundo.erro).toHaveBeenCalledWith('Veículo XXX0X00 não encontrado na frota'));
    expect(mundo.erro).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('|REPLACE');
  });
});
