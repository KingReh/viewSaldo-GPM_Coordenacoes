import { describe, expect, it } from 'vitest';
import { emSilencio, planejar } from '../../supabase/functions/gpm-notificar/regras.ts';
import type { Config, Estado, Estorno, Notificacao, Plano } from '../../supabase/functions/gpm-notificar/tipos.ts';

const AGORA = new Date('2026-12-23T15:00:00Z');
const haMs = (ms: number) => new Date(AGORA.getTime() - ms).toISOString();
const MIN = 60_000;
const HORA = 60 * MIN;

const config = (extra: Partial<Config> = {}): Config => ({
  modo: 'ativo', modo_desde: haMs(72 * HORA), aparelhos_teste: [], silencio_de: '22:00:00', silencio_ate: '06:00:00', ...extra,
});
const estado = (extra: Partial<Estado> = {}): Estado => ({
  pendentes: [], estornos: [], revisoes: {}, aparelhos: [{ inscricao_id: 'todos', coordenacoes: [] }],
  coordenacoes: { SUL1: 'sul', SUL2: 'sul', SUL3: 'sul', GPM1: 'gpm', GPM2: 'gpm' }, ...extra,
});
const compra = (id: number, placa: string, tipo: 'abastecimento' | 'estorno' = 'abastecimento', idade = MIN): Notificacao => ({
  id, tipo, chave: String(1000 + id), criado_em: haMs(MIN),
  payload: { placa, valor: 300, litros: 40, combustivel: 'DIESEL', posto: 'X', cidade: 'Y', data_hora: haMs(idade) },
});
const recarga = (id: number, placa: string, idade = 5 * MIN, extra: { conferir?: boolean; valor?: number; saldo?: number } = {}): Notificacao => ({
  id, tipo: 'recarga', chave: String(id), criado_em: haMs(idade),
  payload: { placa, valor: 100, saldo: 200, em: haMs(idade), conferir: false, ...extra },
});
const estornoDe = (id: number, extra: Partial<Estorno> = {}): Estorno => ({
  id, chave: String(1000 + id), placa: 'SUL1', valor: 100, data_hora: haMs(3 * HORA), criado_em: haMs(2 * MIN), usado: false, ...extra,
});
const titulosDe = (plano: Plano, aparelho: string) =>
  plano.envios.filter((e) => e.destinatarios.includes(aparelho)).map((e) => e.mensagem.titulo);
const motivoDe = (plano: Plano, id: number) => plano.resolvidas.find((r) => r.id === id)?.motivo;

describe('emSilencio', () => {
  it.each([['2026-12-24T00:59:00Z', false], ['2026-12-24T01:00:00Z', true], ['2026-12-24T08:59:00Z', true], ['2026-12-24T09:00:00Z', false]])(
    '%s → %s', (instante, esperado) => expect(emSilencio(new Date(instante), config())).toBe(esperado));
});

describe('filtro', () => {
  const pendentes = [compra(1, 'SUL1'), compra(2, 'GPM1'), compra(3, 'SEMCOORD')];

  it('cada aparelho recebe só as coordenações marcadas nele', () => {
    const plano = planejar(estado({
      pendentes,
      aparelhos: [
        { inscricao_id: 'sul', coordenacoes: ['sul'] }, { inscricao_id: 'duas', coordenacoes: ['sul', 'gpm'] },
        { inscricao_id: 'todos', coordenacoes: [] }, { inscricao_id: 'excluida', coordenacoes: ['nao-existe'] },
      ],
    }), config(), AGORA);
    const placas = (a: string) => titulosDe(plano, a).map((t) => t.split(' ')[0]);
    expect(placas('sul')).toEqual(['SUL1']);
    expect(placas('duas')).toEqual(['SUL1', 'GPM1']);
    expect(placas('todos')).toEqual(['SUL1', 'GPM1', 'SEMCOORD']);
    expect(placas('excluida')).toEqual([]);
    expect(plano.envios).toHaveLength(3);
  });

  it('modo teste só alcança os aparelhos de teste, com o filtro deles', () => {
    const plano = planejar(estado({
      pendentes, aparelhos: [{ inscricao_id: 'sul', coordenacoes: ['sul'] }, { inscricao_id: 'todos', coordenacoes: [] }],
    }), config({ modo: 'teste', aparelhos_teste: ['sul'] }), AGORA);
    expect(plano.envios.map((e) => e.destinatarios)).toEqual([['sul']]);
    expect(motivoDe(plano, 1)).toBeNull();
    expect(motivoDe(plano, 2)).toBe('nenhum aparelho acompanha');
  });
});

describe('abastecimentos e estornos', () => {
  it('o abastecimento vale 24 horas', () => {
    const plano = planejar(estado({ pendentes: [compra(1, 'SUL1', 'abastecimento', 23 * HORA), compra(2, 'SUL2', 'abastecimento', 24 * HORA + MIN)] }),
      config(), AGORA);
    expect(plano.envios.map((e) => e.notificacoes)).toEqual([[1]]);
    expect(plano.envios[0].expira_em).toBe(haMs(-HORA));
    expect(motivoDe(plano, 2)).toBe('mais de 24 horas');
  });

  it('compra cancelada antes do aviso: sai só o estorno', () => {
    const estorno = { ...compra(2, 'SUL1', 'estorno'), chave: '1001' } as Notificacao;
    const plano = planejar(estado({ pendentes: [compra(1, 'SUL1'), estorno], estornos: [estornoDe(2, { chave: '1001', valor: 300 })] }), config(), AGORA);
    expect(titulosDe(plano, 'todos')).toEqual(['Abastecimento cancelado — SUL1']);
    expect(plano.envios[0].expira_em).toBeNull();
    expect(motivoDe(plano, 1)).toBe('cancelado antes do aviso');
  });

  it('o que veio antes da ativação não sai', () => {
    const plano = planejar(estado({ pendentes: [compra(1, 'SUL1')] }), config({ modo_desde: haMs(0) }), AGORA);
    expect(plano.envios).toEqual([]);
    expect(motivoDe(plano, 1)).toBe('anterior à ativação');
  });
});

describe('recargas', () => {
  it('a que aconteceu antes da ativação não sai, mesmo colhida depois', () => {
    const atrasada = { ...recarga(1, 'SUL1', 72 * HORA), criado_em: haMs(0) } as Notificacao;
    const plano = planejar(estado({ pendentes: [atrasada] }), config({ modo_desde: haMs(MIN) }), AGORA);
    expect(plano).toEqual({ envios: [], resolvidas: [{ id: 1, motivo: 'anterior à ativação' }] });
  });

  it('esperam 3 minutos e levam junto as mais novas', () => {
    expect(planejar(estado({ pendentes: [recarga(1, 'SUL1', 3 * MIN - 1000)] }), config(), AGORA)).toEqual({ envios: [], resolvidas: [] });
    const plano = planejar(estado({ pendentes: [recarga(1, 'SUL1', 3 * MIN), recarga(2, 'SUL2', MIN)] }), config(), AGORA);
    expect(titulosDe(plano, 'todos')).toEqual(['SUL1 recebeu R$ 100,00 da gestão', 'SUL2 recebeu R$ 100,00 da gestão']);
  });

  it('o lote conta só os cartões que o aparelho acompanha', () => {
    const plano = planejar(estado({
      pendentes: ['SUL1', 'SUL2', 'SUL3', 'GPM1', 'GPM2'].map((p, i) => recarga(i + 1, p)),
      aparelhos: [
        { inscricao_id: 'a', coordenacoes: [] }, { inscricao_id: 'a2', coordenacoes: ['sul', 'gpm'] }, { inscricao_id: 'b', coordenacoes: ['gpm'] },
      ],
    }), config(), AGORA);
    expect(titulosDe(plano, 'a')).toEqual(['5 cartões recarregados:']);
    expect(titulosDe(plano, 'b')).toEqual(['GPM1 recebeu R$ 100,00 da gestão', 'GPM2 recebeu R$ 100,00 da gestão']);
    expect(plano.envios).toHaveLength(3);
    expect(plano.envios[0]).toMatchObject({ destinatarios: ['a', 'a2'], notificacoes: [1, 2, 3, 4, 5], tipo: 'recarga', expira_em: null });
    expect(plano.resolvidas).toHaveLength(5);
  });

  it('o mesmo cartão recarregado várias vezes conta uma vez, com a soma e o último saldo', () => {
    const plano = planejar(estado({ pendentes: [
      recarga(1, 'SUL1', 5 * MIN, { valor: 100, saldo: 100 }), recarga(2, 'SUL1', 4 * MIN, { valor: 50, saldo: 150 }),
      recarga(3, 'SUL1', 3 * MIN, { valor: 0.1, saldo: 150.1 }),
    ] }), config(), AGORA);
    expect(plano.envios).toHaveLength(1);
    expect(plano.envios[0].notificacoes).toEqual([1, 2, 3]);
    expect(plano.envios[0].mensagem).toMatchObject({ titulo: 'SUL1 recebeu R$ 150,10 da gestão', corpo: 'Saldo atual: R$ 150,10' });
  });

  it('sem aparelho interessado, sai da fila sem envio', () => {
    const plano = planejar(estado({ pendentes: [recarga(1, 'GPM1')], aparelhos: [{ inscricao_id: 'a', coordenacoes: ['sul'] }] }), config(), AGORA);
    expect(plano).toEqual({ envios: [], resolvidas: [{ id: 1, motivo: 'nenhum aparelho acompanha' }] });
  });
});

describe('possível estorno', () => {
  const suspeita = (idade: number, id = 1) => recarga(id, 'SUL1', idade, { conferir: true });
  const comRevisao = (idadeRecarga: number, idadeRevisao: number) =>
    planejar(estado({ pendentes: [suspeita(idadeRecarga)], revisoes: { SUL1: haMs(idadeRevisao) } }), config(), AGORA);
  const comEstorno = (e: Partial<Estorno>, pendente = suspeita(5 * MIN)) =>
    planejar(estado({ pendentes: [pendente], estornos: [estornoDe(50, e)] }), config(), AGORA);

  it('fica pendente e fora do lote enquanto não é conferida', () => {
    const plano = planejar(estado({ pendentes: [suspeita(5 * MIN), recarga(2, 'SUL2'), recarga(3, 'SUL3')] }), config(), AGORA);
    expect(titulosDe(plano, 'todos')).toHaveLength(2);
    expect(plano.resolvidas.map((r) => r.id)).toEqual([2, 3]);
  });

  it('é descartada quando um estorno da placa tem o mesmo valor, seja qual for a compra', () => {
    expect(comEstorno({})).toEqual({ envios: [], resolvidas: [{ id: 1, motivo: 'explicada por estorno', estorno_id: 50 }] });
  });

  it('o estorno registrado antes do saldo também explica a recarga que não parecia suspeita', () => {
    expect(comEstorno({ criado_em: haMs(10 * MIN) }, recarga(1, 'SUL1')).envios).toEqual([]);
  });

  it('estorno de outra placa, outro valor, já usado ou antigo não explica', () => {
    const antigo = { data_hora: haMs(50 * HORA), criado_em: haMs(48 * HORA) };
    for (const e of [{ placa: 'SUL2' }, { valor: 100.01 }, { valor: null }, { usado: true }, antigo]) {
      expect(comEstorno(e).resolvidas).toEqual([]);
    }
  });

  it('cada estorno explica uma recarga só', () => {
    const pendentes = [recarga(1, 'SUL1', 5 * MIN), recarga(2, 'SUL1', 4 * MIN), recarga(3, 'SUL1', 3 * MIN)];
    const plano = planejar(estado({ pendentes, estornos: [estornoDe(50), estornoDe(51)] }), config(), AGORA);
    expect(plano.resolvidas).toEqual([
      { id: 1, motivo: 'explicada por estorno', estorno_id: 50 }, { id: 2, motivo: 'explicada por estorno', estorno_id: 51 },
      { id: 3, motivo: null },
    ]);
    expect(plano.envios.map((e) => e.notificacoes)).toEqual([[3]]);
  });

  it('sai quando a revisão, 6 minutos depois, ainda mostra a compra', () => {
    expect(comRevisao(8 * MIN, 2 * MIN + 1000).envios).toHaveLength(0);
    expect(comRevisao(8 * MIN, 2 * MIN).envios).toHaveLength(1);
  });

  it('sai aos 20 minutos mesmo sem resposta da Neo', () => {
    expect(comRevisao(20 * MIN - 1000, HORA).envios).toHaveLength(0);
    expect(comRevisao(20 * MIN, HORA).envios).toHaveLength(1);
  });
});
