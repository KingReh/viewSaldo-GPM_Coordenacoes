import { describe, it, expect } from 'vitest';
import { causaDaInterrupcao, coletaAtrasada, formatarSaldo, houveRecarga, montarFrota, type VeiculoCadastro, type VeiculoNeo } from '@/lib/neoFleet';
import { parseBalance } from '@/lib/balance';

const neo = (campos: Partial<VeiculoNeo> = {}): VeiculoNeo => ({
  placa: 'ABC1D23', marca: 'FIAT', modelo: 'MOBI', frota: 'LOCADO', combustivel: 'GASOLINA', ano: '2026/2027', saldo: 300.01, ...campos,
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
      vehicle_id: 'v1', coordination: coordenacao, image_url: 'foto.png', fuel_type: 'MULTIFUEL', description: 'Apoio', year: '2026/2027',
    });
  });

  it('mantém veículo sem cadastro como indefinido, com o combustível da Neo', () => {
    const [v] = montarFrota([neo({ placa: 'RZO6C72' })], [cadastro()], []);
    expect(v).toMatchObject({ plate: 'RZO6C72', coordination: null, vehicle_id: null, fuel_type: 'GASOLINA' });
  });
});

describe('houveRecarga', () => {
  const frota = (saldo: number | null, extra: Partial<VeiculoNeo> = {}) => montarFrota([neo({ saldo, ...extra })], [], []);

  it('acusa aumento de saldo', () => {
    expect(houveRecarga(frota(100), frota(300))).toBe(true);
    expect(houveRecarga(frota(0), frota(1187.2))).toBe(true);
  });

  it('ignora abastecimento', () => {
    expect(houveRecarga(frota(1187.2), frota(900))).toBe(false);
  });

  it('ignora mudança que não é de saldo', () => {
    expect(houveRecarga(frota(100), frota(100, { modelo: 'ARGO' }))).toBe(false);
  });

  it('ignora entrada e saída de veículo e saldo antes desconhecido', () => {
    expect(houveRecarga([], frota(100))).toBe(false);
    expect(houveRecarga(frota(100), [])).toBe(false);
    expect(houveRecarga(frota(null), frota(100))).toBe(false);
  });
});

describe('coletaAtrasada', () => {
  const agora = Date.parse('2026-12-23T12:00:00Z');

  it('só acusa atraso acima de 10 minutos', () => {
    expect(coletaAtrasada(new Date('2026-12-23T11:50:00Z'), agora)).toBe(false);
    expect(coletaAtrasada(new Date('2026-12-23T11:49:59Z'), agora)).toBe(true);
  });

  it('não acusa atraso sem saber a hora da coleta', () => {
    expect(coletaAtrasada(null, agora)).toBe(false);
  });
});

describe('causaDaInterrupcao', () => {
  const agora = Date.parse('2026-12-26T16:30:00Z');
  const causa = (erro: string | null, verificadoEm: string | null = '2026-12-26T16:29:00Z') =>
    causaDaInterrupcao({ ultimoSucessoEm: '2026-12-26T14:03:00Z', verificadoEm, erro }, agora);

  it('a Neo não respondeu, ou respondeu com falha dela', () => {
    for (const e of ['veículos: HTTP 504', 'veículos: HTTP 500', 'veículos: TimeoutError: Signal timed out.',
      'veículos: TypeError: error sending request', 'abastecimentos de PCA-5320: resposta não é JSON']) {
      expect(causa(e)).toBe('neo');
    }
  });

  it('a Neo recusou por excesso de consultas', () => {
    expect(causa('veículos: limite de requisições da API atingido')).toBe('limite');
  });

  it('não culpa a Neo por falha nossa, desconhecida ou por coletor parado', () => {
    for (const e of ['erro interno (TypeError): x', 'erro interno (Error): banco: ler veículos: HTTP 503', 'veículos: HTTP 401',
      'SISATEC_CODIGO ou SISATEC_KEY ausente', null]) {
      expect(causa(e)).toBe('interna');
    }
    expect(causa('veículos: HTTP 504', '2026-12-26T16:19:00Z')).toBe('interna');
    expect(causa('veículos: HTTP 504', null)).toBe('interna');
  });
});
