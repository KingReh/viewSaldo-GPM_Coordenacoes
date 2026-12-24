import { describe, expect, it } from 'vitest';
import {
  ajustes, atencao, diasDeSaldo, porChave, porCombustivel, porDia, porPosto, recarregado, rendimento, totais, ultimaRecarga,
  type Abastecimento, type EventoSaldo,
} from '@/lib/consumo';
import { criarPeriodo } from '@/lib/periodo';

let id = 0;
const compra = (extra: Partial<Abastecimento> = {}): Abastecimento => ({
  id: ++id, placa: 'AAA1A11', data_hora: '2026-12-20T12:00:00Z', posto: 'POSTO X', cidade: 'RECIFE', endereco: null, bairro: null, uf: null, lat: null, lng: null, combustivel: 'DIESEL S10',
  litros: 50, valor: 300, preco_litro: 6, km: null, km_anterior: null, condutor: null, cartao_numero: null, ...extra,
});
const evento = (saldo_anterior: number, saldo: number, em = '2026-12-20T12:02:00Z', placa = 'AAA1A11'): EventoSaldo =>
  ({ id: ++id, placa, em, saldo_anterior, saldo });
const agora = new Date('2026-12-23T12:00:00Z');

describe('totais', () => {
  it('soma consumo e litros e pondera o preço médio', () => {
    const t = totais([compra(), compra({ valor: 100, litros: 10 })]);
    expect(t).toMatchObject({ consumo: 400, litros: 60, compras: 2 });
    expect(t.precoMedio).toBeCloseTo(6.667, 3);
  });

  it('não inventa preço sem compras', () => {
    expect(totais([])).toEqual({ consumo: 0, litros: 0, precoMedio: null, compras: 0 });
  });

  it('compra sem litros conta no consumo, não no preço', () => {
    const t = totais([compra(), compra({ valor: 90, litros: null })]);
    expect(t.consumo).toBe(390);
    expect(t.precoMedio).toBe(6);
  });
});

it('recarregado soma só os aumentos', () => {
  expect(recarregado([evento(100, 400), evento(400, 100)])).toBe(300);
});

describe('porDia', () => {
  it('conta a compra no dia de Recife e mostra dias sem movimento, até hoje', () => {
    const dias = porDia([compra({ data_hora: '2026-12-22T01:00:00Z' })], [evento(0, 80, '2026-12-23T11:00:00Z')],
      criarPeriodo('7d', agora), agora);
    expect(dias).toHaveLength(7);
    expect(dias.find((d) => d.dia === '2026-12-21')).toEqual({ dia: '2026-12-21', consumo: 300, recarregado: 0 });
    expect(dias.find((d) => d.dia === '2026-12-22')).toEqual({ dia: '2026-12-22', consumo: 0, recarregado: 0 });
    expect(dias[6]).toEqual({ dia: '2026-12-23', consumo: 0, recarregado: 80 });
  });
});

describe('agrupamentos', () => {
  it('ordena por consumo', () => {
    const g = porChave([compra({ placa: 'B' }), compra({ placa: 'C' }), compra({ placa: 'C' })], (x) => ({ nome: x.placa }));
    expect(g).toEqual([
      { nome: 'C', consumo: 600, litros: 100, compras: 2 },
      { nome: 'B', consumo: 300, litros: 50, compras: 1 },
    ]);
  });

  it('separa o mesmo posto por combustível', () => {
    const g = porPosto([compra(), compra({ combustivel: 'GASOLINA', valor: 70, litros: 10 })]);
    expect(g).toEqual([
      { nome: 'POSTO X', combustivel: 'DIESEL S10', consumo: 300, compras: 1, precoMedio: 6 },
      { nome: 'POSTO X', combustivel: 'GASOLINA', consumo: 70, compras: 1, precoMedio: 7 },
    ]);
  });

  it('calcula o preço de cada combustível', () => {
    expect(porCombustivel([compra(), compra({ posto: 'OUTRO', valor: 350 })])).toEqual([
      { nome: 'DIESEL S10', combustivel: 'DIESEL S10', consumo: 650, compras: 2, precoMedio: 6.5 },
    ]);
  });
});

describe('rendimento', () => {
  it('ignora hodômetro absurdo, ausente e equipamentos', () => {
    const r = rendimento([
      compra({ km: 1500, km_anterior: 1000, litros: 50 }),
      compra({ km: 14500, km_anterior: 1500, litros: 1 }),
      compra({ km: null, km_anterior: 1500 }),
      compra({ placa: 'GER0003', km: 500, km_anterior: 0, litros: 50 }),
      compra({ placa: 'MAQ0005', km: 600, km_anterior: 100, litros: 50 }),
    ]);
    expect(r).toEqual([{ placa: 'AAA1A11', kmPorLitro: 10, km: 500, litros: 50 }]);
  });
});

describe('ajustes', () => {
  const revisoes = { AAA1A11: '2026-12-23T11:59:00Z' };

  it('compra de mesmo valor explica a queda', () => {
    expect(ajustes([evento(500, 200)], [compra()], revisoes, agora)).toEqual([]);
  });

  it('cada compra explica uma só queda, a mais próxima', () => {
    const longe = evento(800, 500, '2026-12-20T14:00:00Z');
    const perto = evento(500, 200);
    expect(ajustes([longe, perto], [compra()], revisoes, agora))
      .toEqual([{ id: longe.id, placa: 'AAA1A11', em: longe.em, valor: 300, saldo: 500 }]);
  });

  it('compra de outra placa ou de outro valor não explica', () => {
    expect(ajustes([evento(500, 200)], [compra({ placa: 'B' }), compra({ valor: 299 })], revisoes, agora)).toHaveLength(1);
  });

  it('não classifica queda recente nem placa sem carga', () => {
    expect(ajustes([evento(500, 200, '2026-12-23T11:55:00Z')], [], revisoes, agora)).toEqual([]);
    expect(ajustes([evento(500, 200)], [], {}, agora)).toEqual([]);
  });

  it('espera a placa ser revisada 6 minutos depois da queda', () => {
    const queda = [evento(500, 200)]; // 12:02
    expect(ajustes(queda, [], { AAA1A11: '2026-12-20T12:07:00Z' }, agora)).toEqual([]);
    expect(ajustes(queda, [], { AAA1A11: '2026-12-20T12:08:00Z' }, agora)).toHaveLength(1);
  });

  it('centavos de ponto flutuante não criam ajuste', () => {
    expect(ajustes([evento(300.24, 0)], [compra({ valor: 300.24 })], revisoes, agora)).toEqual([]);
    expect(ajustes([evento(1000.1, 700.09)], [compra({ valor: 300.01 })], revisoes, agora)).toEqual([]);
  });
});

describe('atencao', () => {
  const tres = [compra(), compra(), compra()];

  it('lista só abaixo de R$ 100, do menor para o maior', () => {
    const r = atencao([{ placa: 'A', saldo: 100 }, { placa: 'B', saldo: 99.99 }, { placa: 'C', saldo: 5 }], [], [], agora);
    expect(r.map((x) => x.placa)).toEqual(['C', 'B']);
  });

  it('estima os dias só com histórico suficiente', () => {
    expect(atencao([{ placa: 'AAA1A11', saldo: 60 }], tres, [], agora)[0].diasRestantes).toBe(2);
    expect(atencao([{ placa: 'AAA1A11', saldo: 60 }], tres.slice(1), [], agora)[0].diasRestantes).toBeNull();
    expect(atencao([{ placa: 'AAA1A11', saldo: 0 }], [], [], agora)[0].diasRestantes).toBe(0);
  });

  it('compras com mais de 30 dias não entram na estimativa', () => {
    const antigas = tres.map((c) => ({ ...c, data_hora: '2026-11-10T12:00:00Z' }));
    expect(atencao([{ placa: 'AAA1A11', saldo: 60 }], antigas, [], agora)[0].diasRestantes).toBeNull();
  });

  it('mostra a última recarga', () => {
    const e = [evento(0, 50, '2026-12-01T10:00:00Z'), evento(0, 50, '2026-12-10T10:00:00Z'), evento(50, 0, '2026-12-15T10:00:00Z')];
    expect(atencao([{ placa: 'AAA1A11', saldo: 0 }], [], e, agora)[0].ultimaRecarga).toBe('2026-12-10T10:00:00Z');
  });
});

describe('diasDeSaldo', () => {
  const tres = [compra(), compra(), compra()];

  it('estima também com saldo alto', () => {
    expect(diasDeSaldo(3000, tres, agora)).toBe(100);
  });

  it('não estima com menos de 3 compras em 30 dias', () => {
    expect(diasDeSaldo(3000, tres.slice(1), agora)).toBeNull();
    expect(diasDeSaldo(3000, [...tres.slice(1), compra({ data_hora: '2026-11-22T11:00:00Z' })], agora)).toBeNull();
  });

  it('saldo zerado acabou, mesmo sem compras', () => {
    expect(diasDeSaldo(0, [], agora)).toBe(0);
  });
});

describe('ultimaRecarga', () => {
  it('traz data e valor da mais recente e ignora quedas', () => {
    const e = [evento(10, 60, '2026-12-10T10:00:00Z'), evento(0, 90, '2026-12-01T10:00:00Z'), evento(60, 0, '2026-12-15T10:00:00Z')];
    expect(ultimaRecarga(e)).toEqual({ em: '2026-12-10T10:00:00Z', valor: 50 });
  });

  it('sem recarga não inventa uma', () => {
    expect(ultimaRecarga([evento(60, 0)])).toBeNull();
  });
});
