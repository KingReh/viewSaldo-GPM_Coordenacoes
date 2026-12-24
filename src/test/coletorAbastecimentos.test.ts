import { describe, expect, it, vi } from 'vitest';
import { executar } from '../../supabase/functions/gpm-coletar-abastecimentos/coleta.ts';
import { criarCliente, ErroNeo } from '../../supabase/functions/gpm-coletar-abastecimentos/neo.ts';
import { abastecimento, ErroDados } from '../../supabase/functions/gpm-coletar-abastecimentos/normalizar.ts';
import { diferencas, escolherPlacas, inicioDaJanela, juntarConferencias } from '../../supabase/functions/gpm-coletar-abastecimentos/regras.ts';
import type {
  Abastecimento, Bruto, Controle, Queda, Repositorio,
} from '../../supabase/functions/gpm-coletar-abastecimentos/tipos.ts';

const AGORA = new Date('2026-12-23T12:00:00Z');
const haMin = (min: number) => new Date(AGORA.getTime() - min * 60_000).toISOString();
const controle = (placa: string, revisado: string | null, extra: Partial<Controle> = {}): Controle => ({
  placa, placa_api: placa, carga_em: revisado, revisado_em: revisado, erro: null, proxima_tentativa_em: null, ...extra,
});
const bruto = (id: number, extra: Bruto = {}): Bruto => ({
  codAbastecimento: String(id), placa: 'AAA1A11', data: '22/12/2026', hora: '10:00:00', posto: 'POSTO X', valor: '300,00',
  quantidadeLitros: '50,00', valorLitro: '6,00', kmAtual: '1500', kmAnterior: '1000', combustivel: 'DIESEL S10',
  condutor: 'JOSE DA SILVA', numeroCartao: '1234 5678', ...extra,
});

describe('escolherPlacas', () => {
  it('queda recente vem antes da carga e do rodízio', () => {
    const c = [controle('A', haMin(1)), controle('C', haMin(120)), controle('D', haMin(60))];
    expect(escolherPlacas(['D', 'C', 'B', 'A'], c, [{ placa: 'A', em: haMin(3) }], AGORA)).toEqual(['A', 'B', 'C']);
  });

  it('só uma carga e uma do rodízio por execução', () => {
    const c = [controle('C', haMin(120)), controle('D', haMin(60))];
    expect(escolherPlacas(['B', 'C', 'D', 'E'], c, [], AGORA)).toEqual(['B', 'C']);
  });

  it('nunca passa de três placas', () => {
    const c = ['A', 'B', 'C', 'D'].map((p) => controle(p, haMin(20)));
    const quedas = ['A', 'B', 'C', 'D'].map((placa) => ({ placa, em: haMin(3) }));
    expect(escolherPlacas(['A', 'B', 'C', 'D'], c, quedas, AGORA)).toEqual(['A', 'B', 'C']);
  });

  it('queda já conferida não repete', () => {
    const quedas = [{ placa: 'A', em: haMin(10) }];
    const antiga = controle('Z', haMin(500));
    expect(escolherPlacas(['A', 'Z'], [controle('A', haMin(3)), antiga], quedas, AGORA)).toEqual(['Z']);
    expect(escolherPlacas(['A', 'Z'], [controle('A', haMin(5)), antiga], quedas, AGORA)).toEqual(['A', 'Z']);
  });

  it('placa em espera fica fora', () => {
    const espera = { proxima_tentativa_em: haMin(-5) };
    const c = [controle('A', null, espera), controle('B', haMin(90), espera)];
    expect(escolherPlacas(['A', 'B'], c, [{ placa: 'B', em: haMin(1) }], AGORA)).toEqual([]);
  });

  it('placa fora de neo_disponiveis não é consultada', () => {
    expect(escolherPlacas(['A'], [controle('A', haMin(9)), controle('X', haMin(900))], [{ placa: 'X', em: haMin(1) }], AGORA))
      .toEqual(['A']);
  });
});

describe('juntarConferencias', () => {
  it('fica com o instante mais recente de cada placa', () => {
    const juntas = juntarConferencias(
      [{ placa: 'A', em: haMin(9) }, { placa: 'B', em: haMin(1) }],
      [{ placa: 'A', em: haMin(2) }, { placa: 'B', em: haMin(5) }, { placa: 'C', em: haMin(3) }]);
    expect(juntas).toEqual([{ placa: 'A', em: haMin(2) }, { placa: 'B', em: haMin(1) }, { placa: 'C', em: haMin(3) }]);
  });
});

describe('inicioDaJanela', () => {
  it('busca 365 dias na carga e 7 dias antes da última revisão', () => {
    expect(inicioDaJanela(undefined, AGORA)).toBe('2025-12-23');
    expect(inicioDaJanela(controle('A', haMin(5)), AGORA)).toBe('2026-12-16');
    expect(inicioDaJanela(controle('A', '2026-12-13T15:00:00Z'), AGORA)).toBe('2026-12-06');
  });
});

describe('diferencas', () => {
  const compra = abastecimento(bruto(1));

  it('ignora a mesma compra escrita em outro fuso', () => {
    expect(diferencas([{ ...compra, data_hora: '2026-12-22T13:00:00+00:00' }], [compra])).toEqual({ gravar: [], apagarIds: [] });
  });

  it('grava a corrigida e apaga a cancelada', () => {
    const corrigida = { ...compra, valor: 250 };
    expect(diferencas([compra, { ...compra, id: 2 }], [corrigida])).toEqual({ gravar: [corrigida], apagarIds: [2] });
  });

  it('recusa id repetido com conteúdo diferente', () => {
    expect(diferencas([], [compra, compra]).gravar).toHaveLength(1);
    expect(() => diferencas([], [compra, { ...compra, valor: 1 }])).toThrow(ErroDados);
  });
});

describe('abastecimento', () => {
  it('normaliza números, data, condutor e cartão', () => {
    expect(abastecimento(bruto(7, { placa: 'kii-8770', quantidadeLitros: '1.234,56', data: '09/10/2026', hora: '23:30:00', posto: 'None', kmAtual: '0' })))
      .toMatchObject({
        id: 7, placa: 'KII8770', litros: 1234.56, valor: 300, data_hora: '2026-10-09T23:30:00-03:00', posto: null, km: null,
        km_anterior: 1000, condutor: 'Jose da Silva', cartao_numero: '12345678', cartao_final: '5678',
      });
  });

  it('campo opcional inválido não derruba a compra', () => {
    expect(abastecimento(bruto(7, { latitude: 'abc', kmAtual: '99999999999', quantidadeLitros: '?', valorLitro: 'x' })))
      .toMatchObject({ id: 7, valor: 300, lat: null, km: null, litros: null, preco_litro: null });
    expect(() => abastecimento(bruto(7, { valor: 'abc' }))).toThrow(ErroDados);
  });

  it('recusa data inexistente', () => {
    expect(() => abastecimento(bruto(7, { data: '31/02/2026' }))).toThrow(ErroDados);
  });
});

describe('cliente da Neo', () => {
  const montar = (respostas: ({ status: number; texto: string } | Error)[], prazo = Infinity) => {
    const urls: string[] = [];
    const dormir = vi.fn(async () => {});
    const buscar = async (url: string) => {
      urls.push(url);
      const r = respostas.shift()!;
      if (r instanceof Error) throw r;
      return r;
    };
    return { urls, dormir, cliente: criarCliente({ codigo: '99', chave: 'SEGREDO', prazo, buscar, dormir, agora: () => 1000 }) };
  };
  const pagina = (ids: number[], total: number) =>
    ({ status: 200, texto: JSON.stringify({ total_paginas: String(total), abastecimentos: ids.map((id) => bruto(id)) }) });

  it('une as páginas, com pausa entre as chamadas', async () => {
    const { cliente, urls, dormir } = montar([pagina([1], 2), pagina([2], 2)]);
    const linhas = await cliente.abastecimentos('KII-8770', '2026-12-16', '2026-12-23');
    expect(linhas.map((l) => l.codAbastecimento)).toEqual(['1', '2']);
    expect(urls[1]).toMatch(/\/12-16-2026\/12-23-2026\/1\/KII-8770\/2$/);
    expect(dormir.mock.calls).toEqual([[3000]]);
  });

  it('página sem total não encerra a leitura antes da hora', async () => {
    const semTotal = { status: 200, texto: JSON.stringify({ abastecimentos: [bruto(2)] }) };
    const { cliente } = montar([pagina([1], 3), semTotal, pagina([3], 3)]);
    expect(await cliente.abastecimentos('A', '2026-12-16', '2026-12-23')).toHaveLength(3);
  });

  it('não insiste no 429', async () => {
    const { cliente, urls } = montar([{ status: 429, texto: '' }]);
    const erro = await cliente.abastecimentos('A', '2026-12-16', '2026-12-23').catch((e) => e);
    expect(erro).toBeInstanceOf(ErroNeo);
    expect(erro.limite).toBe(true);
    expect(urls).toHaveLength(1);
  });

  it('não expõe a chave nem a URL', async () => {
    const { cliente } = montar([new Error('falha em https://ws.sisatec.com.br/api/veiculo/99/SEGREDO chave SEGREDO')]);
    const erro = await cliente.veiculos('71').catch((e) => e);
    expect(erro).toBeInstanceOf(ErroNeo);
    expect(erro.message).not.toMatch(/SEGREDO|https:\/\//);
  });

  it('não chama depois do prazo', async () => {
    const { cliente, urls } = montar([], 1000);
    await expect(cliente.veiculos('71')).rejects.toThrow('tempo da execução esgotado');
    expect(urls).toHaveLength(0);
  });
});

describe('executar', () => {
  function cenario(o: {
    placas?: string[]; controles?: Controle[]; quedas?: Queda[]; retidas?: () => Promise<Queda[]>; banco?: Abastecimento[]; veiculos?: string[];
    neo?: Record<string, () => Bruto[]>; ocupadoAte?: string | null; livre?: boolean;
  }) {
    let relogio = AGORA.getTime();
    const controles = new Map((o.controles ?? []).map((c) => [c.placa, c]));
    const gravados: Abastecimento[] = [], apagados: number[] = [], consultas: string[] = [];
    const concluir = vi.fn(async (_: Parameters<Repositorio['concluir']>[0]) => {});
    const veiculos = vi.fn(async () => (o.veiculos ?? []).map((placa_veiculo) => ({ placa_veiculo })));
    const repo: Repositorio = {
      reservar: async () => o.livre ?? true,
      neoOcupadoAte: async () => o.ocupadoAte ?? null,
      lerPlacas: async () => o.placas ?? [],
      lerControle: async () => [...controles.values()],
      lerQuedas: async () => o.quedas ?? [],
      lerRetidas: o.retidas ?? (async () => []),
      lerAbastecimentos: async (placa) => (o.banco ?? []).filter((a) => a.placa === placa),
      gravarAbastecimentos: async (g, ids) => { gravados.push(...g); apagados.push(...ids); },
      gravarControle: async (linhas) => { linhas.forEach((l) => controles.set(l.placa, l)); },
      concluir,
    };
    const cliente = {
      veiculos,
      abastecimentos: async (placaApi: string) => { consultas.push(placaApi); return o.neo?.[placaApi]?.() ?? []; },
    };
    const rodar = () => executar({
      repo, cliente, chave: 'SEGREDO', agora: () => new Date(relogio), dormir: async (ms) => { relogio += ms; },
    });
    return { rodar, controles, gravados, apagados, consultas, concluir, veiculos };
  }

  it('recarga que pode ser estorno passa à frente do rodízio', async () => {
    const m = cenario({
      placas: ['A', 'B', 'C'], controles: [controle('A', haMin(500)), controle('B', haMin(400)), controle('C', haMin(10))],
      retidas: async () => [{ placa: 'C', em: haMin(2) }],
    });
    await m.rodar();
    expect(m.consultas).toEqual(['C', 'A']);
  });

  it('falha ao ler as retidas não atrapalha a coleta', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const m = cenario({ placas: ['A'], controles: [controle('A', haMin(500))], retidas: async () => { throw new Error('tabela ausente'); } });
    expect(await m.rodar()).toMatchObject({ situacao: 'ok', placas: ['A'] });
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it('usa a placa como a API devolve', async () => {
    const c = cenario({
      placas: ['KII8770'], veiculos: ['KII-8770'],
      neo: { 'KII-8770': () => [bruto(1, { placa: 'KII-8770' }), bruto(2, { placa: 'OUTRA' })] },
    });
    expect(await c.rodar()).toMatchObject({ situacao: 'ok', placas: ['KII8770'], gravados: 1 });
    expect(c.consultas).toEqual(['KII-8770']);
    expect(c.gravados.map((g) => g.placa)).toEqual(['KII8770']);
    expect(c.controles.get('KII8770')).toMatchObject({ placa_api: 'KII-8770', erro: null });
    expect(c.controles.get('KII8770')!.carga_em).not.toBeNull();
    expect(c.concluir.mock.calls[0][0]).toMatchObject({ ok: true, erro: null, placas_pendentes: 0 });
    expect(c.concluir.mock.calls[0][0].ultimo_sucesso_em).toBeTruthy();
  });

  it('só lista os veículos quando falta placa_api', async () => {
    const c = cenario({ placas: ['A'], controles: [controle('A', haMin(60))] });
    await c.rodar();
    expect(c.veiculos).not.toHaveBeenCalled();
    expect(c.consultas).toEqual(['A']);
  });

  it('placa que a Neo não devolve espera 1 hora', async () => {
    const c = cenario({ placas: ['A'], veiculos: [] });
    await c.rodar();
    expect(c.consultas).toEqual([]);
    const linha = c.controles.get('A')!;
    expect(linha.erro).toBe('placa ausente na Neo');
    expect(Date.parse(linha.proxima_tentativa_em!) - AGORA.getTime()).toBeGreaterThanOrEqual(3_600_000);
  });

  it('falha numa placa não apaga nem grava, e as outras continuam', async () => {
    const c = cenario({
      placas: ['A', 'B'], controles: [controle('A', haMin(20)), controle('B', haMin(90))], quedas: [{ placa: 'A', em: haMin(2) }],
      banco: [{ ...abastecimento(bruto(9)), placa: 'A' }],
      neo: { A: () => { throw new ErroNeo('abastecimentos de A: HTTP 500'); }, B: () => [bruto(3, { placa: 'B' })] },
    });
    expect(await c.rodar()).toMatchObject({ situacao: 'ok', gravados: 1, apagados: 0 });
    expect(c.gravados.map((g) => g.id)).toEqual([3]);
    const a = c.controles.get('A')!;
    expect(a.erro).toContain('HTTP 500');
    expect(a.revisado_em).toBe(haMin(20));
    expect(Date.parse(a.proxima_tentativa_em!) - AGORA.getTime()).toBeGreaterThanOrEqual(600_000);
    expect(c.concluir.mock.calls[0][0]).toMatchObject({ ok: false });
  });

  it('429 encerra sem castigar as placas', async () => {
    const c = cenario({
      placas: ['A', 'B'], controles: [controle('A', haMin(20)), controle('B', haMin(90))], quedas: [{ placa: 'A', em: haMin(2) }],
      neo: { A: () => { throw new ErroNeo('limite', { limite: true }); } },
    });
    expect((await c.rodar()).situacao).toBe('erro');
    expect(c.consultas).toEqual(['A']);
    expect(c.controles.get('A')!.proxima_tentativa_em).toBeNull();
    expect(c.concluir.mock.calls[0][0].ultimo_sucesso_em).toBeUndefined();
    // Dá folga ao coletor de saldos, que divide o limite.
    expect(Date.parse(c.concluir.mock.calls[0][0].pausar_ate!) - AGORA.getTime()).toBeGreaterThanOrEqual(600_000);
  });

  it('resposta vazia de placa renomeada na Neo não apaga as compras', async () => {
    const c = cenario({
      placas: ['A'], controles: [controle('A', haMin(60), { placa_api: 'A-' })], veiculos: ['A'],
      banco: [{ ...abastecimento(bruto(9)), placa: 'A' }], neo: { A: () => [bruto(9, { placa: 'A' })] },
    });
    expect(await c.rodar()).toMatchObject({ situacao: 'ok', apagados: 0, gravados: 0 });
    expect(c.consultas).toEqual(['A-', 'A']);
    expect(c.controles.get('A')!.placa_api).toBe('A');
  });

  it('resposta vazia de placa que sumiu da Neo não apaga as compras', async () => {
    const c = cenario({
      placas: ['A'], controles: [controle('A', haMin(60))], veiculos: [], banco: [{ ...abastecimento(bruto(9)), placa: 'A' }],
    });
    await c.rodar();
    expect(c.apagados).toEqual([]);
    expect(c.controles.get('A')!.erro).toBe('placa ausente na Neo');
  });

  it('cancelamento da única compra é aceito quando a placa segue igual na Neo', async () => {
    const c = cenario({
      placas: ['A'], controles: [controle('A', haMin(60))], veiculos: ['A'], banco: [{ ...abastecimento(bruto(9)), placa: 'A' }],
    });
    await c.rodar();
    expect(c.apagados).toEqual([9]);
  });

  it('carga que estoura o prazo dá a vez a outra placa', async () => {
    const c = cenario({
      placas: ['A'], controles: [controle('A', null)],
      neo: { A: () => { throw new ErroNeo('tempo da execução esgotado', { prazo: true }); } },
    });
    await c.rodar();
    expect(c.controles.get('A')!.proxima_tentativa_em).not.toBeNull();
  });

  it('cede a vez ao coletor de saldos', async () => {
    const c = cenario({ placas: ['A'], controles: [controle('A', haMin(60))], ocupadoAte: haMin(-5) });
    expect((await c.rodar()).situacao).toBe('cedeu');
    expect(c.consultas).toEqual([]);
    expect(c.concluir).toHaveBeenCalledTimes(1);
  });

  it('não roda duas vezes ao mesmo tempo', async () => {
    const c = cenario({ placas: ['A'], livre: false });
    expect((await c.rodar()).situacao).toBe('ocupado');
    expect(c.concluir).not.toHaveBeenCalled();
  });

  it('conta as placas que aguardam a carga', async () => {
    const c = cenario({ placas: ['A', 'B', 'C'], veiculos: ['A', 'B', 'C'] });
    await c.rodar();
    expect(c.concluir.mock.calls[0][0].placas_pendentes).toBe(2);
  });
});
