// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { executar } from '../../supabase/functions/gpm-notificar/envio.ts';
import { criarCliente } from '../../supabase/functions/gpm-notificar/onesignal.ts';
import type {
  Config, Desfecho, Entrega, Envio, Estado, Plano, Repositorio,
} from '../../supabase/functions/gpm-notificar/tipos.ts';

const AGORA = new Date('2026-12-23T15:00:00Z');
const MIN = 60_000;
const daqui = (ms: number) => new Date(AGORA.getTime() + ms).toISOString();
const envio = (id: number, extra: Partial<Envio> = {}): Envio => ({
  id, chave_idempotencia: `chave-${id}`, tentativas: 0, tipo: 'recarga', notificacoes: [id], destinatarios: ['a'],
  mensagem: { titulo: `T${id}`, corpo: 'C', url: 'https://frotagpm.vercel.app/', topico: 'gpm-recarga' }, expira_em: null, ...extra,
});

describe('cliente da OneSignal', () => {
  const comResposta = (status: number, corpo: unknown, headers: Record<string, string> = {}) => {
    const buscar = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(corpo), { status, headers }));
    return { buscar, enviar: () => criarCliente({ chave: 'SEGREDO', limite: Date.now() + 5000, buscar }).enviar(envio(1, { destinatarios: ['a', 'b'] })) };
  };

  it('envia só às inscrições indicadas, com a chave de idempotência', async () => {
    const { buscar, enviar } = comResposta(200, { id: 'os-1' });
    expect(await enviar()).toEqual({ situacao: 'aceito', id: 'os-1', invalidos: [] });
    const [url, init] = buscar.mock.calls[0];
    expect(url).toBe('https://api.onesignal.com/notifications');
    expect(init.headers).toMatchObject({ Authorization: 'Key SEGREDO' });
    expect(JSON.parse(String(init.body))).toEqual({
      app_id: '18bb0c47-0bc7-4b2e-8e62-95207f14a59a',
      include_subscription_ids: ['a', 'b'],
      idempotency_key: 'chave-1',
      headings: { en: 'T1' }, contents: { en: 'C' },
      url: 'https://frotagpm.vercel.app/',
      web_push_topic: 'gpm-recarga',
      chrome_web_icon: 'https://frotagpm.vercel.app/icons/icon-192.png',
      chrome_web_badge: 'https://frotagpm.vercel.app/icons/badge-mono.png',
      ttl: 86400, priority: 10,
    });
  });

  it('aceita em parte, informando as inscrições inválidas', async () => {
    expect(await comResposta(200, { id: 'os-1', errors: { invalid_player_ids: ['b'] } }).enviar())
      .toEqual({ situacao: 'aceito', id: 'os-1', invalidos: ['b'] });
  });

  it('sem id, foi rejeitado; se ninguém está inscrito, todas são inválidas', async () => {
    expect(await comResposta(200, { id: '', errors: ['All included players are not subscribed'] }).enviar())
      .toMatchObject({ situacao: 'rejeitado', invalidos: ['a', 'b'] });
    expect(await comResposta(200, { id: '', errors: { invalid_player_ids: ['a'] } }).enviar())
      .toMatchObject({ situacao: 'rejeitado', invalidos: ['a'] });
    expect(await comResposta(200, {}).enviar()).toMatchObject({ situacao: 'rejeitado', invalidos: [] });
  });

  it('distingue o que adianta repetir', async () => {
    expect(await comResposta(400, { errors: ['x'] }).enviar()).toMatchObject({ situacao: 'rejeitado' });
    for (const status of [401, 403, 500, 503]) {
      expect(await comResposta(status, { errors: ['x'] }).enviar()).toMatchObject({ situacao: 'repetir' });
    }
    expect(await comResposta(429, {}, { 'Retry-After': '100' }).enviar()).toMatchObject({ situacao: 'repetir', espera_ms: 100_000 });
  });

  it('falha de rede repete e não revela a chave', async () => {
    const buscar = vi.fn(async () => { throw new Error('conexão com SEGREDO recusada'); });
    const entrega = await criarCliente({ chave: 'SEGREDO', limite: Date.now() + 5000, buscar }).enviar(envio(1));
    expect(entrega.situacao).toBe('repetir');
    expect(JSON.stringify(entrega)).not.toContain('SEGREDO');
  });
});

describe('executar', () => {
  const VAZIO: Estado = { pendentes: [], estornadas: [], revisoes: {}, coordenacoes: {}, aparelhos: [] };

  function montar(o: {
    config?: Partial<Config> | null; estado?: Partial<Estado>; envios?: Envio[]; recentes?: Record<string, number>;
    entrega?: (e: Envio) => Entrega; semChave?: boolean; agora?: Date;
  } = {}) {
    const passos: string[] = [];
    const desfechos = new Map<number, Desfecho>();
    const enviados: Envio[] = [];
    const planos: [Plano, boolean][] = [];
    const repo: Repositorio = {
      reservar: async () => (o.config === null ? null : {
        modo: 'ativo', modo_desde: daqui(-999 * MIN), aparelhos_teste: [], silencio_de: '22:00', silencio_ate: '06:00', ...o.config,
      }),
      colherRecargas: async () => { passos.push('colher'); },
      lerEstado: async () => ({ ...VAZIO, ...o.estado }),
      gravarPlano: async (plano, simulado) => { passos.push('gravar'); planos.push([plano, simulado]); },
      lerEnvios: async () => o.envios ?? [],
      recentes: async () => o.recentes ?? {},
      desativar: vi.fn(async () => {}),
      registrar: vi.fn(async (e: Envio, d: Desfecho) => { desfechos.set(e.id, d); }),
      concluir: vi.fn(async () => {}),
    };
    const cliente = o.semChave ? null : {
      enviar: async (e: Envio) => {
        passos.push('enviar');
        enviados.push(e);
        return o.entrega?.(e) ?? { situacao: 'aceito' as const, id: `os-${e.id}`, invalidos: [] };
      },
    };
    return { rodar: () => executar({ repo, cliente, agora: () => o.agora ?? AGORA }), repo, passos, desfechos, enviados, planos };
  }
  const comPendente: Partial<Estado> = {
    pendentes: [{ id: 7, tipo: 'recarga', chave: '7', criado_em: daqui(-5 * MIN),
      payload: { placa: 'A', valor: 1, saldo: 1, em: daqui(-5 * MIN), compra_id: null } }],
    aparelhos: [{ inscricao_id: 'a', coordenacoes: [] }],
  };

  it('grava o plano antes de enviar', async () => {
    const m = montar({ estado: comPendente, envios: [envio(1)] });
    expect(await m.rodar()).toMatchObject({ situacao: 'ok', planejados: 1, aceitos: 1 });
    expect(m.passos).toEqual(['colher', 'gravar', 'enviar']);
    expect(m.planos[0][1]).toBe(false);
    expect(m.desfechos.get(1)).toMatchObject({ situacao: 'aceito', onesignal_id: 'os-1', tentou: true });
  });

  it('se o plano não foi gravado, nada sai', async () => {
    const m = montar({ estado: comPendente, envios: [envio(1)] });
    m.repo.gravarPlano = async () => { throw new Error('banco fora'); };
    expect(await m.rodar()).toMatchObject({ situacao: 'erro', erro: 'banco fora' });
    expect(m.enviados).toEqual([]);
    expect(m.repo.concluir).toHaveBeenCalled();
  });

  it('no silêncio só colhe as recargas', async () => {
    const m = montar({ estado: comPendente, envios: [envio(1)], agora: new Date('2026-12-24T02:00:00Z') });
    expect(await m.rodar()).toMatchObject({ situacao: 'silencio' });
    expect(m.passos).toEqual(['colher']);
  });

  it('modo silencioso simula e não envia nem o que estava pendente', async () => {
    const m = montar({ config: { modo: 'silencioso' }, estado: comPendente, envios: [envio(1)] });
    await m.rodar();
    expect(m.planos[0][1]).toBe(true);
    expect(m.enviados).toEqual([]);
  });

  it('sem a chave: simula no modo silencioso; nos outros, erro sem gastar tentativa', async () => {
    expect(await montar({ config: { modo: 'silencioso' }, semChave: true }).rodar()).toMatchObject({ situacao: 'ok' });
    const m = montar({ envios: [envio(1)], semChave: true });
    expect((await m.rodar()).erro).toContain('ONESIGNAL_GPM_REST_API_KEY');
    expect(m.desfechos.size).toBe(0);
  });

  it('se o registro falha depois do aceite, a passada seguinte repete a mesma chave e o mesmo corpo', async () => {
    const m = montar({ envios: [envio(1)] });
    m.repo.registrar = vi.fn().mockRejectedValueOnce(new Error('banco fora')).mockResolvedValue(undefined);
    expect(await m.rodar()).toMatchObject({ situacao: 'erro' });
    expect(await m.rodar()).toMatchObject({ situacao: 'ok' });
    expect(m.enviados).toHaveLength(2);
    expect(m.enviados[1]).toEqual(m.enviados[0]);
  });

  it.each([[0, 2], [1, 5], [2, 10], [3, 30]])('depois de %i tentativas, espera %i minutos', async (tentativas, minutos) => {
    const m = montar({ envios: [envio(1, { tentativas })], entrega: () => ({ situacao: 'repetir', motivo: 'HTTP 503' }) });
    await m.rodar();
    expect(m.desfechos.get(1)).toEqual({ situacao: 'pendente', erro: 'HTTP 503', proxima_tentativa_em: daqui(minutos * MIN), tentou: true });
  });

  it('respeita a espera pedida pela OneSignal quando é maior', async () => {
    const m = montar({ envios: [envio(1)], entrega: () => ({ situacao: 'repetir', motivo: 'HTTP 429', espera_ms: 9 * MIN }) });
    await m.rodar();
    expect(m.desfechos.get(1)?.proxima_tentativa_em).toBe(daqui(9 * MIN));
  });

  it('desiste na quinta tentativa', async () => {
    const m = montar({ envios: [envio(1, { tentativas: 4 })], entrega: () => ({ situacao: 'repetir', motivo: 'HTTP 503' }) });
    await m.rodar();
    expect(m.desfechos.get(1)).toMatchObject({ situacao: 'falha', erro: 'HTTP 503' });
  });

  it('um envio com problema não segura o seguinte, e as inválidas são desativadas', async () => {
    const m = montar({
      envios: [envio(1), envio(2)],
      entrega: (e) => (e.id === 1 ? { situacao: 'rejeitado', motivo: 'sem inscritos', invalidos: ['a'] } : { situacao: 'aceito', id: 'os', invalidos: [] }),
    });
    expect(await m.rodar()).toMatchObject({ aceitos: 1, rejeitados: 1 });
    expect(m.repo.desativar).toHaveBeenCalledWith(['a']);
  });

  it('para em 8 avisos por aparelho em 15 minutos, sem gastar tentativa', async () => {
    const m = montar({ envios: [envio(1), envio(2), envio(3, { destinatarios: ['b'] })], recentes: { a: 7 } });
    expect(await m.rodar()).toMatchObject({ aceitos: 2, adiados: 1 });
    expect(m.enviados.map((e) => e.id)).toEqual([1, 3]);
    expect(m.desfechos.has(2)).toBe(false);
  });

  it('abastecimento que passou de 24 horas na fila não sai', async () => {
    const m = montar({ envios: [envio(1, { expira_em: daqui(-1) })] });
    await m.rodar();
    expect(m.enviados).toEqual([]);
    expect(m.desfechos.get(1)).toEqual({ situacao: 'rejeitado', erro: 'mais de 24 horas', tentou: false });
  });

  it('não roda duas vezes ao mesmo tempo', async () => {
    const m = montar({ config: null });
    expect(await m.rodar()).toMatchObject({ situacao: 'ocupado' });
    expect(m.repo.concluir).not.toHaveBeenCalled();
  });
});
