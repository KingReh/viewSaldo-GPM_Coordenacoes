import { describe, expect, it } from 'vitest';
import { conferencia, mediana } from '@/lib/conferencia';
import type { Abastecimento } from '@/lib/consumo';

let id = 0;
const compra = (extra: Partial<Abastecimento> = {}): Abastecimento => ({
  id: ++id, placa: 'AAA1A11', data_hora: '2026-12-20T12:00:00Z', posto: 'POSTO X', cidade: 'RECIFE', endereco: null, bairro: null,
  uf: null, lat: null, lng: null, combustivel: 'GASOLINA', litros: 40, valor: 240, preco_litro: 6, km: 1400, km_anterior: 1000,
  condutor: null, cartao_numero: null, ...extra,
});
const motivos = (compras: Abastecimento[]) => conferencia(compras).map((c) => [c.compra.id, ...c.motivos.map((m) => m.texto)]);
const tipos = (compras: Abastecimento[]) => conferencia(compras).flatMap((c) => c.motivos.map((m) => m.tipo));

it('mediana com quantidade par e ímpar', () => {
  expect(mediana([3, 1, 2])).toBe(2);
  expect(mediana([4, 1, 2, 3])).toBe(2.5);
});

it('compra normal e dados ausentes não são apontados', () => {
  expect(conferencia([])).toEqual([]);
  expect(conferencia([compra()])).toEqual([]);
  expect(conferencia([compra({ km: null, km_anterior: null, litros: null, preco_litro: null, combustivel: null })])).toEqual([]);
});

describe('hodômetro', () => {
  it.each([
    [{ km: 900 }, 'Hodômetro voltou de 1.000 para 900 km'],
    [{ km: 1000 }, 'Hodômetro não avançou desde a compra anterior'],
    [{ km: 1005 }, 'Hodômetro avançou só 5 km para 40,0 L'],
    [{ km: 9000 }, 'Hodômetro saltou 8.000 km para 40,0 L'],
  ])('%o', (extra, texto) => {
    const c = compra(extra);
    expect(motivos([c])).toEqual([[c.id, texto]]);
  });

  it('completar o tanque em seguida não acusa o hodômetro', () => {
    expect(tipos([compra(), compra({ data_hora: '2026-12-20T12:10:00Z', km: 1400, km_anterior: 1400 })])).toEqual(['proximas']);
  });

  it('máquinas e geradores ficam fora', () => {
    expect(conferencia([compra({ placa: 'MAQ0001', km: 5 }), compra({ placa: 'MAQ0001', km: 5 })])).toEqual([]);
  });
});

describe('compras próximas', () => {
  const par = (depois: string, extra: Partial<Abastecimento> = {}) => tipos([compra(), compra({ data_hora: depois, ...extra })]);
  it('aponta até 6 horas, e só a segunda', () => {
    const segunda = compra({ data_hora: '2026-12-20T13:16:00Z' });
    expect(motivos([segunda, compra()])).toEqual([[segunda.id, 'Segunda compra em 1 h 16 min']]);
    expect(par('2026-12-20T18:00:00Z')).toEqual(['proximas']);
    expect(par('2026-12-20T18:01:00Z')).toEqual([]);
  });
  it('ignora outro veículo, outro combustível e GNV', () => {
    expect(par('2026-12-20T13:00:00Z', { placa: 'BBB2B22' })).toEqual([]);
    expect(par('2026-12-20T13:00:00Z', { combustivel: 'GNV' })).toEqual([]);
    expect(tipos([compra({ combustivel: 'GNV' }), compra({ combustivel: 'GNV', data_hora: '2026-12-20T13:00:00Z' })])).toEqual([]);
  });
});

describe('rendimento', () => {
  const serie = (rendimentos: number[], extra: (i: number) => Partial<Abastecimento> = () => ({})) =>
    rendimentos.map((r, i) => compra({ data_hora: `2026-12-${String(i + 1).padStart(2, '0')}T12:00:00Z`, km: 1000 + r * 40, ...extra(i) }));

  it('aponta uma vez a queda sustentada', () => {
    const s = serie([10, 10, 10, 10, 10, 10, 4, 4, 4]);
    expect(motivos(s)).toEqual([[s[7].id, 'Rendimento de 6,0 km/l nas últimas 3 compras; o normal é 10,0']]);
  });
  it('uma compra ruim isolada não basta', () => {
    expect(conferencia(serie([10, 10, 10, 10, 4, 10, 10]))).toEqual([]);
  });
  it('não avalia com poucas leituras nem com combustíveis misturados', () => {
    expect(conferencia(serie([10, 10, 3, 3, 3]))).toEqual([]);
    expect(conferencia(serie([10, 10, 10, 10, 10, 10, 4, 4, 4], (i) => ({ combustivel: i % 2 ? 'GNV' : 'ALCOOL' })))).toEqual([]);
  });
});

describe('preço', () => {
  const frota = (n: number, extra: Partial<Abastecimento> = {}) => Array.from({ length: n }, (_, i) => compra({ placa: `FRO000${i}`, ...extra }));
  it('aponta mais de 10% acima do usual, também em equipamento', () => {
    const cara = compra({ placa: 'MAQ0001', preco_litro: 7.2 });
    expect(motivos([...frota(5), cara])).toEqual([[cara.id, expect.stringMatching(/^R\$\s7,20\/L, 20% acima do usual na frota \(R\$\s6,00\)$/)]]);
    expect(conferencia([...frota(5), compra({ placa: 'BBB2B22', preco_litro: 6.5 })])).toEqual([]);
  });
  it('compara só com o mesmo combustível e época', () => {
    const cara = { placa: 'BBB2B22', preco_litro: 7.2 };
    expect(conferencia([...frota(5, { combustivel: 'ALCOOL' }), compra(cara)])).toEqual([]);
    expect(conferencia([...frota(5, { data_hora: '2026-11-20T12:00:00Z' }), compra(cara)])).toEqual([]);
  });
});
