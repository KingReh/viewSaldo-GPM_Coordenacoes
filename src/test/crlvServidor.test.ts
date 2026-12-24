// @vitest-environment node
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// O Runtime Cache da Vercel sobrevive à instância da função; o Map faz esse papel.
const runtime = vi.hoisted(() => ({ dados: new Map<string, unknown>(), fora: false }));
vi.mock('@vercel/functions', () => ({
  getCache: () => ({
    get: async (chave: string) => {
      if (runtime.fora) throw new Error('cache fora');
      return runtime.dados.get(chave) ?? null;
    },
    set: async (chave: string, valor: unknown) => {
      if (runtime.fora) throw new Error('cache fora');
      runtime.dados.set(chave, structuredClone(valor));
    },
  }),
}));

const ID_A = 'idFicticioDocumentoAAAAAAAAAAAAA1';
const ID_B = 'idFicticioDocumentoBBBBBBBBBBBBB2';
const link = (id: string) => `https://drive.google.com/file/d/${id}/view?usp=drive_link`;
const planilha = (...linhas: string[]) => [
  'CONTROLE,,,,', 'INFORMAÇÕES DOS DOCUMENTOS POR PLACA,,,,', 'PLACA,GERENCIA,STATUS CRLV,ANEXO CRLV,ANEXO CSV', ...linhas,
].join('\r\n');
const PADRAO = planilha(`ABC1D23,GPM,2026,${link(ID_A)},`, 'SEM0L00,GPM,2026,,', `ANO0V00,OUTRA,,${link(ID_B)},`);

let csv: () => Response | Promise<Response>;
let drive: () => Response | Promise<Response>;
const chamadas: string[] = [];
const naPlanilha = () => chamadas.filter((u) => u.includes('docs.google.com')).length;

/** Cada chamada recarrega os módulos quando `fria`: é uma instância nova, sem memória. */
async function consultar(placa: string | null, fria = false) {
  if (fria) vi.resetModules();
  const { GET } = await import('../../api/crlv/index');
  const r = await GET(new Request(`https://painel.test/api/crlv${placa === null ? '' : `?placa=${encodeURIComponent(placa)}`}`));
  return { status: r.status, corpo: await r.json(), headers: r.headers };
}
async function baixar(consulta: string) {
  const { GET } = await import('../../api/crlv/arquivo');
  return GET(new Request(`https://painel.test/api/crlv/arquivo?${consulta}`));
}
const passar = (minutos: number) => vi.setSystemTime(Date.now() + minutos * 60_000);

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T12:00:00Z') });
  runtime.dados.clear();
  runtime.fora = false;
  chamadas.length = 0;
  csv = () => new Response(PADRAO);
  drive = () => new Response('%PDF-1.7 conteudo');
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    chamadas.push(String(url));
    return String(url).startsWith('https://docs.google.com/') ? csv() : drive();
  }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('GET /api/crlv', () => {
  it('acha o documento depois das linhas de título', async () => {
    const { status, corpo, headers } = await consultar('ABC1D23');
    expect(status).toBe(200);
    expect(corpo).toEqual({ placa: 'ABC1D23', disponivel: true, ano: '2026', id: ID_A, consultadoEm: '2026-12-24T12:00:00.000Z' });
    expect(headers.get('cache-control')).toContain('no-store');
  });

  it('localiza as colunas pelo nome, em qualquer ordem, com aspas e quebras de linha', async () => {
    csv = () => new Response(`INFORMAÇÕES DOS DOCUMENTOS POR PLACA,,,\nANEXO CRLV,OBS,PLACA,STATUS CRLV\n${link(ID_A)},"linha 1, com vírgula\nlinha ""2""",ABC1D23,2025\n`);
    expect((await consultar('ABC1D23')).corpo).toMatchObject({ disponivel: true, ano: '2025', id: ID_A });
  });

  it.each(['abc-1d23', ' ABC 1D23 ', 'aBc1d23'])('normaliza a placa pedida: "%s"', async (placa) => {
    expect((await consultar(placa)).corpo).toMatchObject({ placa: 'ABC1D23', id: ID_A });
  });

  it('normaliza as placas da planilha', async () => {
    csv = () => new Response(planilha(` abc-1d23 ,GPM,2026,${link(ID_A)},`));
    expect((await consultar('ABC1D23')).corpo).toMatchObject({ disponivel: true });
  });

  it.each(['ZZZ9Z99', 'SEM0L00'])('placa inexistente ou sem link não é erro: %s', async (placa) => {
    const { status, corpo } = await consultar(placa);
    expect(status).toBe(200);
    expect(corpo).toMatchObject({ placa, disponivel: false });
    expect(corpo).not.toHaveProperty('id');
  });

  it('ano vazio vem nulo, e a gerência não filtra', async () => {
    expect((await consultar('ANO0V00')).corpo).toMatchObject({ disponivel: true, ano: null, id: ID_B });
  });

  it.each([null, '', 'ABC', 'ABC1D234', '<script>'])('placa inválida é 400: %s', async (placa) => {
    expect((await consultar(placa)).status).toBe(400);
    expect(chamadas).toHaveLength(0);
  });

  it.each([
    [`https://drive.google.com/open?id=${ID_A}`, true],
    [`https://drive.google.com/uc?export=download&id=${ID_A}`, true],
    [`https://drive.google.com/file/u/0/d/${ID_A}/view`, true],
    [`https://exemplo.test/file/d/${ID_A}/view`, false],
    [`https://drive.google.com.exemplo.test/file/d/${ID_A}/view`, false],
    [`http://drive.google.com/file/d/${ID_A}/view`, false],
    ['https://drive.google.com/file/d/curto/view', false],
    ['pendente', false],
  ])('só aceita id de link do Google Drive: %s', async (endereco, disponivel) => {
    csv = () => new Response(planilha(`ABC1D23,GPM,2026,${endereco},`));
    expect((await consultar('ABC1D23')).corpo.disponivel).toBe(disponivel);
  });
});

describe('cache da planilha', () => {
  it('por 5 minutos não relê, nem em instância nova', async () => {
    await consultar('ABC1D23');
    passar(4);
    await consultar('ANO0V00');
    await consultar('ABC1D23', true);
    expect(naPlanilha()).toBe(1);
  });

  it('consultas simultâneas dividem a mesma leitura', async () => {
    await Promise.all([consultar('ABC1D23'), consultar('ANO0V00')]);
    expect(naPlanilha()).toBe(1);
  });

  it('veículo acrescentado e link trocado aparecem depois de 5 minutos', async () => {
    await consultar('ABC1D23');
    csv = () => new Response(planilha(`ABC1D23,GPM,2027,${link(ID_B)},`, `NOV0A00,GPM,2026,${link(ID_A)},`));
    passar(6);
    expect((await consultar('ABC1D23')).corpo).toMatchObject({ ano: '2027', id: ID_B });
    expect((await consultar('NOV0A00')).corpo).toMatchObject({ disponivel: true, id: ID_A });
  });

  const falhas: [string, () => Response | Promise<Response>][] = [
    ['fora do ar', () => Promise.reject(new Error('segredo interno'))],
    ['erro 500', () => new Response('x', { status: 500 })],
    ['página HTML', () => new Response('<!doctype html><html>PLACA, ANEXO CRLV</html>')],
    ['vazia', () => new Response('')],
    ['sem o cabeçalho', () => new Response(`PLACA,LINK\nABC1D23,${link(ID_B)}`)],
    ['só com o cabeçalho', () => new Response(planilha())],
  ];

  it.each(falhas)('planilha %s, sem cópia: 503, nunca "sem documento"', async (_nome, falha) => {
    csv = falha;
    const { status, corpo } = await consultar('ABC1D23');
    expect(status).toBe(503);
    expect(corpo).not.toHaveProperty('disponivel');
    expect(JSON.stringify(corpo)).not.toContain('segredo');
    expect(console.error).toHaveBeenCalled();
  });

  it.each(falhas)('planilha %s: usa a última cópia, mesmo em instância nova', async (_nome, falha) => {
    await consultar('ABC1D23');
    csv = falha;
    passar(60);
    const { status, corpo } = await consultar('ABC1D23', true);
    expect(status).toBe(200);
    expect(corpo).toMatchObject({ id: ID_A, consultadoEm: '2026-12-24T12:00:00.000Z' });
  });

  it('com a planilha fora do ar, não espera o Google a cada consulta, mas volta a tentar', async () => {
    await consultar('ABC1D23');
    csv = () => new Response('', { status: 500 });
    passar(6);
    await consultar('ABC1D23');
    await consultar('ABC1D23');
    expect(naPlanilha()).toBe(2);
    csv = () => new Response(planilha(`ABC1D23,GPM,2027,${link(ID_B)},`));
    passar(1);
    expect((await consultar('ABC1D23')).corpo).toMatchObject({ id: ID_B });
  });

  it('sem o Runtime Cache, continua funcionando', async () => {
    runtime.fora = true;
    expect((await consultar('ABC1D23')).corpo).toMatchObject({ id: ID_A });
  });
});

describe('GET /api/crlv/arquivo', () => {
  it('entrega o PDF original, com tipo e nome', async () => {
    const r = await baixar('placa=abc-1d23');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('application/pdf');
    expect(r.headers.get('content-disposition')).toContain('filename="CRLV-ABC1D23.pdf"');
    expect(r.headers.get('cache-control')).toContain('no-store');
    expect(await r.text()).toBe('%PDF-1.7 conteudo');
    expect(chamadas.at(-1)).toBe(`https://drive.usercontent.google.com/download?id=${ID_A}&export=download`);
  });

  it('reconhece o PDF mesmo com o começo dividido em pedaços', async () => {
    drive = () => new Response(new ReadableStream({
      start(c) { for (const p of ['%P', 'DF', '-1.7', ' fim']) c.enqueue(new TextEncoder().encode(p)); c.close(); },
    }));
    expect(await (await baixar('placa=ABC1D23')).text()).toBe('%PDF-1.7 fim');
  });

  it('ignora id e url vindos do navegador', async () => {
    await baixar(`placa=ABC1D23&id=${ID_B}&url=https://exemplo.test`);
    expect(chamadas.at(-1)).toContain(ID_A);
    expect((await baixar(`id=${ID_B}`)).status).toBe(400);
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['HTML', () => new Response('<html>entre na sua conta</html>')],
    ['vazio', () => new Response('')],
    ['menor que a assinatura', () => new Response('%PD')],
    ['negado', () => new Response('%PDF-', { status: 403 })],
    ['fora do ar', () => Promise.reject(new Error('rede'))],
  ])('arquivo que não é PDF é 502: %s', async (_nome, resposta) => {
    drive = resposta;
    const r = await baixar('placa=ABC1D23');
    expect(r.status).toBe(502);
    expect(r.headers.get('content-type')).toContain('application/json');
  });

  it('sem documento é 404; planilha fora do ar é 503', async () => {
    expect((await baixar('placa=SEM0L00')).status).toBe(404);
    vi.resetModules();
    runtime.dados.clear();
    csv = () => new Response('', { status: 500 });
    expect((await baixar('placa=ABC1D23')).status).toBe(503);
  });
});

it('o service worker não intercepta as rotas de CRLV', () => {
  const ouvintes: Record<string, (e: unknown) => void> = {};
  const self = { location: { hostname: 'teste' }, addEventListener: (n: string, f: (e: unknown) => void) => { ouvintes[n] = f; } };
  runInNewContext(readFileSync('public/OneSignalSDKWorker.js', 'utf8'), { self, URL, console });
  const respondWith = vi.fn();
  for (const rota of ['/api/crlv?placa=ABC1D23', '/api/crlv/arquivo?placa=ABC1D23']) {
    ouvintes.fetch({ request: { url: `https://painel.test${rota}`, mode: 'cors' }, respondWith });
  }
  expect(respondWith).not.toHaveBeenCalled();
});
