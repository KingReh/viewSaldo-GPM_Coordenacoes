import { describe, it, expect } from 'vitest';
import { formatarSaldo, montarFrota, saldosMudaram, type VeiculoCadastro, type VeiculoNeo } from '@/lib/neoFleet';
import { parseBalance } from '@/lib/balance';

const neo = (campos: Partial<VeiculoNeo> = {}): VeiculoNeo => ({
  placa: 'ABC1D23', marca: 'FIAT', modelo: 'MOBI', frota: 'LOCADO', combustivel: 'GASOLINA', saldo: 300.01, ...campos,
});

const coordenacao = { id: 'c1', name: 'CMA SUL', color: '#000', font_color: '#fff', order_index: 1 };
const cadastro = (campos: Partial<VeiculoCadastro> = {}): VeiculoCadastro => ({
  id: 'v1', plate: 'ABC1D23', coordination_id: 'c1', fuel_type: 'MULTIFUEL', description: 'Apoio', coordinations: coordenacao, ...campos,
});

describe('formatarSaldo', () => {
  it('gera o texto que parseBalance lê de volta sem perda, inclusive acima de mil', () => {
    for (const valor of [0, 6.09, 300.01, 1187.2, 12345.67]) {
      expect(parseBalance(formatarSaldo(valor))).toBe(valor);
    }
    expect(formatarSaldo(1187.2)).toBe('1.187,20');
  });

  it('mantém saldo ausente como ausente', () => {
    expect(formatarSaldo(null)).toBeNull();
  });
});

describe('montarFrota', () => {
  it('une o saldo da Neo à coordenação e à foto do cadastro', () => {
    const [v] = montarFrota([neo()], [cadastro()], [{ vehicle_id: 'v1', image_url: 'foto.png' }]);
    expect(v).toMatchObject({
      plate: 'ABC1D23', model: 'MOBI', manufacturer: 'FIAT', fleet_type: 'LOCADO', balance: '300,01',
      vehicle_id: 'v1', coordination: coordenacao, image_url: 'foto.png', fuel_type: 'MULTIFUEL', description: 'Apoio',
    });
  });

  it('mantém veículo sem cadastro como indefinido, com o combustível da Neo', () => {
    const [v] = montarFrota([neo({ placa: 'RZO6C72' })], [cadastro()], []);
    expect(v).toMatchObject({ plate: 'RZO6C72', coordination: null, vehicle_id: null, fuel_type: 'GASOLINA' });
  });

  it('não inventa os campos que a Neo não informa', () => {
    const [v] = montarFrota([neo()], [], []);
    expect([v.current_limit, v.next_period_limit, v.used_value, v.reserved_value, v.card_number]).toEqual(Array(5).fill(null));
  });
});

describe('saldosMudaram', () => {
  const frota = (saldo: number, extra: Partial<VeiculoNeo> = {}) => montarFrota([neo({ saldo, ...extra })], [], []);

  it('acusa mudança de saldo', () => {
    expect(saldosMudaram(frota(100), frota(300))).toBe(true);
  });

  it('ignora mudança que não é de saldo', () => {
    expect(saldosMudaram(frota(100), frota(100, { modelo: 'ARGO' }))).toBe(false);
  });

  it('acusa entrada e saída de veículo', () => {
    expect(saldosMudaram([], frota(100))).toBe(true);
    expect(saldosMudaram(frota(100), [])).toBe(true);
  });
});
