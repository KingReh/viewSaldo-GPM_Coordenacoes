import { describe, expect, it } from 'vitest';
import { calcularVariacoes, lerValor, problemaDaSolicitacao, type Solicitacao } from '@/lib/transferencia';

const SALDOS = { AAA: 100, BBB: 50 };
const base: Solicitacao = { querTransferir: true, querSaldo: false, transferencias: [], pedidos: [] };
const t = (fromPlate: string, toPlate: string, value: string) => ({ fromPlate, toPlate, value });
const problema = (s: Partial<Solicitacao>) => problemaDaSolicitacao({ ...base, ...s }, SALDOS);

describe('lerValor', () => {
  it.each([
    ['150', 150], ['150,50', 150.5], ['150.50', 150.5], ['150.5', 150.5], ['1.500', 1500], ['1.500,00', 1500],
    ['1.234.567,89', 1234567.89], ['R$ 20,00', 20], ['', 0], ['abc', 0],
  ])('%s vale %d', (texto, valor) => expect(lerValor(texto)).toBe(valor));
});

describe('solicitação', () => {
  it('aceita dentro do saldo, até o último centavo', () => {
    expect(problema({ transferencias: [t('AAA', 'BBB', '100,00')] })).toBeNull();
  });

  it('recusa acima do saldo, qualquer que seja a ordem de preenchimento', () => {
    expect(problema({ transferencias: [t('AAA', 'BBB', '150,00')] })).toContain('AAA');
  });

  it('soma as saídas do mesmo veículo', () => {
    expect(problema({ transferencias: [t('AAA', 'BBB', '60'), t('AAA', 'BBB', '60')] })).toContain('AAA');
  });

  it('pedido de saldo desmarcado não cobre a transferência', () => {
    const pedidos = [{ plate: 'AAA', value: '100' }];
    const transferencias = [t('AAA', 'BBB', '150')];
    expect(problema({ transferencias, pedidos, querSaldo: true })).toBeNull();
    expect(problema({ transferencias, pedidos, querSaldo: false })).toContain('AAA');
    expect(calcularVariacoes({ ...base, pedidos })).toEqual({});
  });

  it('linha pela metade não some da mensagem em silêncio', () => {
    expect(problema({ transferencias: [t('AAA', 'BBB', '10'), t('BBB', '', '')] })).toContain('incompleta');
    expect(problema({ transferencias: [t('AAA', 'BBB', '10'), t('', '', '')] })).toBeNull();
  });

  it('origem igual ao destino e formulário vazio não passam', () => {
    expect(problema({ transferencias: [t('AAA', 'AAA', '10')] })).not.toBeNull();
    expect(problema({ transferencias: [t('', '', '')] })).not.toBeNull();
    expect(problema({ querTransferir: false })).not.toBeNull();
  });
});
