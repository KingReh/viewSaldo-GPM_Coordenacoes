// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';

const MIGRATION = readFileSync('supabase/migrations/20261224120000_gpm_notificacoes.sql', 'utf8');
// O mínimo do banco de produção de que a migration depende, com as permissões padrão do Supabase.
const BASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  create table gpm_abastecimentos (id bigint primary key, placa text not null, data_hora timestamptz not null, posto text, cidade text,
    combustivel text, litros numeric, valor numeric);
  create table gpm_abastecimento_placas (placa text primary key, carga_em timestamptz, revisado_em timestamptz);
  create table gpm_saldo_eventos (id bigint generated always as identity primary key, placa text not null, em timestamptz not null default now(),
    saldo_anterior numeric not null, saldo numeric not null);
  insert into gpm_abastecimento_placas values ('AAA1A11', now(), now()), ('NOVA000', null, null);
  insert into gpm_saldo_eventos (placa, saldo_anterior, saldo) values ('AAA1A11', 0, 999);`;

const A = '00000000-0000-4000-8000-00000000000a';
const SUL = '00000000-0000-4000-8000-0000000000c1';

describe('banco das notificações', () => {
  let db: PGlite;
  const linhas = async (sql: string, params: unknown[] = []) => (await db.query<Record<string, any>>(sql, params)).rows;
  const como = async (papel: string, sql: string) => {
    await db.exec(`set role ${papel}`);
    try { return await linhas(sql); } finally { await db.exec('reset role'); }
  };
  const comprar = (id: number, extra: { placa?: string; valor?: number; ha?: string } = {}) => db.query(
    `insert into gpm_abastecimentos (id, placa, data_hora, valor, litros) values ($1, $2, now() - $3::interval, $4, 40)
     on conflict (id) do update set litros = 41`, [id, extra.placa ?? 'AAA1A11', extra.ha ?? '1 hour', extra.valor ?? 300]);
  const saldo = (antes: number, depois: number, placa = 'AAA1A11') =>
    db.query('insert into gpm_saldo_eventos (placa, saldo_anterior, saldo) values ($1, $2, $3)', [placa, antes, depois]);
  const fila = (tipo: string) => linhas('select id, chave, payload from gpm_notificacoes where tipo = $1 order by id', [tipo]);

  beforeEach(async () => {
    db = new PGlite();
    await db.exec(BASE);
    await db.exec(MIGRATION);
  }, 30_000);

  describe('permissões', () => {
    it.each(['anon', 'authenticated'])('%s não lê as tabelas nem aciona o envio', async (papel) => {
      for (const t of ['gpm_push_aparelhos', 'gpm_notificacoes', 'gpm_notificacao_envios', 'gpm_notificacao_config']) {
        await expect(como(papel, `select * from ${t}`)).rejects.toThrow(/permission denied/);
      }
      for (const f of ['gpm_colher_recargas()', `gpm_gravar_plano('{}', false)`, `gpm_definir_modo_avisos('ativo')`]) {
        await expect(como(papel, `select ${f}`)).rejects.toThrow(/permission denied/);
      }
    });

    it('a chave de serviço lê a fila e grava o plano, mas não muda o modo', async () => {
      await como('service_role', 'select gpm_colher_recargas()');
      await como('service_role', `select gpm_gravar_plano('{"envios":[],"resolvidas":[]}', false)`);
      expect(await como('service_role', 'select modo from gpm_notificacao_config')).toEqual([{ modo: 'silencioso' }]);
      await expect(como('service_role', `select gpm_definir_modo_avisos('ativo')`)).rejects.toThrow(/permission denied/);
    });
  });

  describe('registro do aparelho', () => {
    const registrar = (coordenacoes: string, ativo = true, id = A) =>
      como('anon', `select gpm_registrar_aparelho('${id}', ${coordenacoes}, ${ativo})`);
    const aparelhos = () => linhas('select inscricao_id, coordenacoes, ativo from gpm_push_aparelhos');

    it('o visitante registra e atualiza, inclusive com coordenação que não existe mais', async () => {
      await registrar(`array['${SUL}']::uuid[]`);
      expect(await aparelhos()).toEqual([{ inscricao_id: A, coordenacoes: [SUL], ativo: true }]);
      await registrar(`'{}'`);
      expect(await aparelhos()).toEqual([{ inscricao_id: A, coordenacoes: [], ativo: true }]);
    });

    it('recusa filtro ausente, com nulo ou longo demais', async () => {
      await expect(registrar('null')).rejects.toThrow();
      await expect(registrar('array[null]::uuid[]')).rejects.toThrow();
      await expect(registrar(`array_fill('${SUL}'::uuid, array[51])`)).rejects.toThrow();
      expect(await aparelhos()).toEqual([]);
    });

    it('desativa só quem existe, e volta a ativar', async () => {
      await registrar(`'{}'`, false);
      expect(await aparelhos()).toEqual([]);
      await registrar(`'{}'`);
      await registrar(`array['${SUL}']::uuid[]`, false);
      expect(await aparelhos()).toMatchObject([{ ativo: false }]);
      await registrar(`'{}'`);
      expect(await aparelhos()).toMatchObject([{ ativo: true }]);
    });

    it('com a tabela cheia, só atualiza', async () => {
      await registrar(`'{}'`);
      await db.exec(`insert into gpm_push_aparelhos (inscricao_id, coordenacoes) select gen_random_uuid(), '{}' from generate_series(1, 499)`);
      await expect(registrar(`'{}'`, true, SUL)).rejects.toThrow(/limite/);
      await registrar(`array['${SUL}']::uuid[]`);
      expect(await linhas('select coordenacoes from gpm_push_aparelhos where inscricao_id = $1', [A])).toEqual([{ coordenacoes: [SUL] }]);
    });
  });

  describe('compras', () => {
    it('compra nova entra uma vez, mesmo corrigida depois', async () => {
      await comprar(1);
      await comprar(1);
      const [n, ...resto] = await fila('abastecimento');
      expect(resto).toEqual([]);
      expect(n).toMatchObject({ chave: '1', payload: { placa: 'AAA1A11', valor: 300, litros: 40, posto: null } });
      expect(Object.keys(n.payload).sort()).toEqual(['cidade', 'combustivel', 'data_hora', 'litros', 'placa', 'posto', 'valor']);
    });

    it('carga inicial e compra antiga não avisam', async () => {
      await comprar(1, { placa: 'NOVA000' });
      await comprar(2, { ha: '25 hours' });
      expect(await fila('abastecimento')).toEqual([]);
    });

    it('compra apagada vira estorno; limpeza e compra antiga, não', async () => {
      await comprar(1);
      await db.exec('delete from gpm_abastecimentos where id = 1');
      expect(await fila('estorno')).toMatchObject([{ chave: '1', payload: { placa: 'AAA1A11', valor: 300 } }]);

      for (let id = 10; id < 16; id++) await comprar(id);
      await db.exec('delete from gpm_abastecimentos where id >= 10');
      await comprar(20, { ha: '8 days' });
      await db.exec('delete from gpm_abastecimentos where id = 20');
      expect(await fila('estorno')).toHaveLength(1);
    });

    it('falha no aviso não impede gravar nem apagar a compra', async () => {
      await db.exec('alter table gpm_notificacoes rename to outra');
      await comprar(1);
      expect(await linhas('select id from gpm_abastecimentos')).toHaveLength(1);
      await db.exec('delete from gpm_abastecimentos');
      expect(await linhas('select id from gpm_abastecimentos')).toEqual([]);
    });
  });

  describe('recargas', () => {
    const colher = () => db.exec('select gpm_colher_recargas()');

    it('colhe só aumentos posteriores à instalação, uma vez cada', async () => {
      await saldo(0, 150);
      await saldo(150, 50);
      await colher();
      await colher();
      expect(await fila('recarga')).toMatchObject([{ payload: { placa: 'AAA1A11', valor: 150, saldo: 150, conferir: false } }]);
    });

    it('manda conferir quando há compra de mesmo valor nas últimas 24 horas', async () => {
      await comprar(1, { ha: '25 hours', valor: 70 });
      await comprar(2, { ha: '3 hours' });
      await comprar(3, { ha: '2 hours' });
      await saldo(0, 300);
      await saldo(0, 70);
      await saldo(0, 300, 'NOVA000');
      await colher();
      expect((await fila('recarga')).map((n) => n.payload.conferir)).toEqual([true, false, false]);
    });
  });

  describe('plano e modo', () => {
    const plano = (ids: number[]) => JSON.stringify({
      envios: [{ tipo: 'recarga', notificacoes: ids, destinatarios: [A], mensagem: { titulo: 'T' }, expira_em: null }],
      resolvidas: ids.map((id) => ({ id, motivo: null })),
    });
    const gravar = (ids: number[], simulado = false) => db.query('select gpm_gravar_plano($1::jsonb, $2)', [plano(ids), simulado]);

    beforeEach(async () => {
      await saldo(0, 1);
      await db.exec('select gpm_colher_recargas()');
    });

    it('grava o envio e tira da fila; repetido, não duplica', async () => {
      const [{ id }] = await fila('recarga');
      await gravar([id]);
      await gravar([id]);
      expect(await linhas('select situacao, notificacoes, destinatarios, tentativas from gpm_notificacao_envios'))
        .toEqual([{ situacao: 'pendente', notificacoes: [id], destinatarios: [A], tentativas: 0 }]);
      expect(await linhas('select 1 from gpm_notificacoes where resolvida_em is null')).toEqual([]);
    });

    it('guarda qual estorno explicou a recarga, e só uma vez', async () => {
      await comprar(1);
      await db.exec('delete from gpm_abastecimentos');
      const [[r], [e]] = [await fila('recarga'), await fila('estorno')];
      const explicar = (id: number) => db.query('select gpm_gravar_plano($1::jsonb, false)',
        [JSON.stringify({ envios: [], resolvidas: [{ id, motivo: 'explicada por estorno', estorno_id: e.id }] })]);
      await explicar(r.id);
      expect(await linhas('select motivo, estorno_id from gpm_notificacoes where id = $1', [r.id]))
        .toEqual([{ motivo: 'explicada por estorno', estorno_id: e.id }]);
      await saldo(0, 2);
      await db.exec('select gpm_colher_recargas()');
      await expect(explicar((await fila('recarga'))[1].id)).rejects.toThrow(/unique/);
    });

    it('simulado não fica pendente', async () => {
      await gravar([(await fila('recarga'))[0].id], true);
      expect(await linhas('select situacao from gpm_notificacao_envios')).toEqual([{ situacao: 'simulado' }]);
    });

    it('trocar de modo encerra os envios pendentes e recomeça a contagem', async () => {
      await gravar([(await fila('recarga'))[0].id]);
      const [antes] = await linhas('select modo_desde from gpm_notificacao_config');
      await db.exec(`select gpm_definir_modo_avisos('teste', array['${A}']::uuid[])`);
      const [depois] = await linhas('select modo, modo_desde, aparelhos_teste from gpm_notificacao_config');
      expect(depois).toMatchObject({ modo: 'teste', aparelhos_teste: [A] });
      expect(depois.modo_desde > antes.modo_desde).toBe(true);
      expect(await linhas('select situacao, erro from gpm_notificacao_envios')).toEqual([{ situacao: 'rejeitado', erro: 'modo alterado' }]);
      await expect(db.exec(`select gpm_definir_modo_avisos('teste')`)).rejects.toThrow(/aparelho/);
      await expect(db.exec(`select gpm_definir_modo_avisos('outro')`)).rejects.toThrow();
    });
  });
});
