// Acesso ao banco com a chave de serviço. Grava só em gpm_push_aparelhos e gpm_notificac*.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { Aparelho, Compra, Config, Envio, Estado, Notificacao, Repositorio } from './tipos.ts';

/** O Supabase devolve no máximo 1.000 linhas por consulta. */
const PAGINA = 1000;
/** Folgado: os que esperam o teto por aparelho não podem esconder os que já podem sair. */
const ENVIOS_POR_VEZ = 500;
/** Uma compra só é conferida como estorno por até 7 dias. */
const ESTORNOS_MS = 7 * 24 * 60 * 60_000;

type Resposta = { data: unknown; error: { message: string } | null };

function conferir<T>(oQue: string, { data, error }: Resposta): T {
  if (error) throw new Error(`banco: ${oQue}: ${error.message}`);
  return data as T;
}

export function criarRepositorio(sb: SupabaseClient): Repositorio {
  return {
    async reservar(agora, ate) {
      // Uma única instrução: só reserva quem encontrar a vez livre ou vencida.
      const linhas = conferir<Config[]>('reservar a vez', await sb.from('gpm_notificacao_config')
        .update({ executando_ate: ate.toISOString() })
        .eq('id', 1)
        .or(`executando_ate.is.null,executando_ate.lt."${agora.toISOString()}"`)
        .select('modo, modo_desde, aparelhos_teste, silencio_de, silencio_ate'));
      return linhas[0] ?? null;
    },

    async colherRecargas() {
      conferir('colher recargas', await sb.rpc('gpm_colher_recargas'));
    },

    async lerEstado(agora) {
      const pendentes = conferir<Notificacao[]>('ler a fila', await sb.from('gpm_notificacoes')
        .select('id, tipo, chave, payload, criado_em').is('resolvida_em', null).order('id').limit(PAGINA));
      const estado: Estado = { pendentes, estornos: [], revisoes: {}, coordenacoes: {}, aparelhos: [] };
      if (pendentes.length === 0) return estado;

      // As revisões antes dos estornos: o coletor grava o estorno e depois a revisão. Uma revisão nova lida sem o estorno
      // liberaria a devolução como recarga.
      estado.revisoes = Object.fromEntries(conferir<{ placa: string; revisado_em: string }[]>('ler revisões',
        await sb.from('gpm_abastecimento_placas').select('placa, revisado_em').not('revisado_em', 'is', null).limit(PAGINA))
        .map((p) => [p.placa, p.revisado_em]));

      const [estornos, usados, veiculos, aparelhos] = await Promise.all([
        sb.from('gpm_notificacoes').select('id, chave, payload, criado_em').eq('tipo', 'estorno')
          .gte('criado_em', new Date(agora.getTime() - ESTORNOS_MS).toISOString()).order('id', { ascending: false }).limit(PAGINA),
        sb.from('gpm_notificacoes').select('estorno_id').not('estorno_id', 'is', null)
          .order('estorno_id', { ascending: false }).limit(PAGINA),
        sb.from('vehicles').select('plate, coordination_id').not('coordination_id', 'is', null).limit(PAGINA),
        sb.from('gpm_push_aparelhos').select('inscricao_id, coordenacoes').eq('ativo', true).order('inscricao_id').limit(PAGINA),
      ]);
      const jaUsados = new Set(conferir<{ estorno_id: number }[]>('ler estornos usados', usados).map((u) => u.estorno_id));
      estado.estornos = conferir<{ id: number; chave: string; payload: Compra; criado_em: string }[]>('ler estornos', estornos)
        .map(({ id, chave, payload: { placa, valor, data_hora }, criado_em }) =>
          ({ id, chave, placa, valor, data_hora, criado_em, usado: jaUsados.has(id) }));
      estado.coordenacoes = Object.fromEntries(conferir<{ plate: string; coordination_id: string }[]>('ler veículos', veiculos)
        .map((v) => [v.plate, v.coordination_id]));
      estado.aparelhos = conferir<Aparelho[]>('ler aparelhos', aparelhos);
      return estado;
    },

    async gravarPlano(plano, simulado) {
      conferir('gravar o plano', await sb.rpc('gpm_gravar_plano', { p_plano: plano, p_simulado: simulado }));
    },

    async lerEnvios(agora) {
      return conferir<Envio[]>('ler envios', await sb.from('gpm_notificacao_envios')
        .select('id, chave_idempotencia, tentativas, tipo, notificacoes, destinatarios, mensagem, expira_em')
        .eq('situacao', 'pendente')
        .or(`proxima_tentativa_em.is.null,proxima_tentativa_em.lte."${agora.toISOString()}"`)
        .order('id').limit(ENVIOS_POR_VEZ));
    },

    async recentes(desde) {
      const envios = conferir<{ destinatarios: string[] }[]>('ler envios recentes', await sb.from('gpm_notificacao_envios')
        .select('destinatarios').gte('ultima_tentativa_em', desde.toISOString()).limit(PAGINA));
      const total: Record<string, number> = {};
      for (const { destinatarios } of envios) for (const d of destinatarios) total[d] = (total[d] ?? 0) + 1;
      return total;
    },

    async desativar(inscricoes) {
      conferir('desativar inscrições', await sb.from('gpm_push_aparelhos').update({ ativo: false }).in('inscricao_id', inscricoes));
    },

    async registrar(envio, { tentou, situacao, ...campos }, agora) {
      conferir('registrar o envio', await sb.from('gpm_notificacao_envios').update({
        situacao,
        onesignal_id: campos.onesignal_id ?? null,
        erro: campos.erro ?? null,
        proxima_tentativa_em: campos.proxima_tentativa_em ?? null,
        ...(tentou ? { tentativas: envio.tentativas + 1, ultima_tentativa_em: agora.toISOString() } : {}),
      }).eq('id', envio.id));
    },

    async concluir() {
      conferir('liberar a vez', await sb.from('gpm_notificacao_config').update({ executando_ate: null }).eq('id', 1));
    },
  };
}

/** O mesmo segredo do coletor de abastecimentos: só os agendamentos deste site o conhecem. */
export async function conferirSegredo(sb: SupabaseClient, segredo: string): Promise<boolean> {
  return conferir<boolean>('conferir o segredo', await sb.rpc('gpm_conferir_segredo', { p_segredo: segredo })) === true;
}
