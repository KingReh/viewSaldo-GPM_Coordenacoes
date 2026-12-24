// Acesso ao banco com a chave de serviço. Só grava em gpm_abastecimento*; de neo_*, gpm_saldo_* e gpm_notificacoes apenas lê.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { Abastecimento, Controle, Queda, Repositorio } from './tipos.ts';

/** O Supabase devolve no máximo 1.000 linhas por consulta. */
const PAGINA = 1000;
const COLUNAS = 'id, placa, data_hora, posto, endereco, bairro, cidade, uf, lat, lng, combustivel, litros, valor, preco_litro, ' +
  'km, km_anterior, condutor, cartao_final, cartao_numero, tipo_venda';

type Resposta = { data: unknown; error: { message: string } | null };

function conferir(oQue: string, { data, error }: Resposta): unknown {
  if (error) throw new Error(`banco: ${oQue}: ${error.message}`);
  return data;
}

async function lerTudo<T>(oQue: string, pagina: (de: number, ate: number) => PromiseLike<Resposta>): Promise<T[]> {
  const todas: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const linhas = (conferir(oQue, await pagina(de, de + PAGINA - 1)) ?? []) as T[];
    todas.push(...linhas);
    if (linhas.length < PAGINA) return todas;
  }
}

export function criarRepositorio(sb: SupabaseClient): Repositorio {
  return {
    async reservar(agora, ate) {
      // Uma única instrução: só reserva quem encontrar a vez livre ou vencida.
      const linhas = conferir('reservar a vez', await sb.from('gpm_abastecimento_coleta')
        .update({ executando_ate: ate.toISOString() })
        .eq('id', 1)
        .or(`executando_ate.is.null,executando_ate.lt."${agora.toISOString()}"`)
        .select('id'));
      return ((linhas ?? []) as unknown[]).length > 0;
    },

    async neoOcupadoAte() {
      const linha = conferir('ler neo_coleta', await sb.from('neo_coleta').select('executando_ate').eq('id', 1).maybeSingle());
      return (linha as { executando_ate: string | null } | null)?.executando_ate ?? null;
    },

    async lerPlacas() {
      const linhas = await lerTudo<{ placa: string }>('ler veículos', (de, ate) =>
        sb.from('neo_disponiveis').select('placa').order('placa').range(de, ate));
      return linhas.map((l) => l.placa);
    },

    lerControle: () => lerTudo<Controle>('ler controle', (de, ate) => sb.from('gpm_abastecimento_placas')
      .select('placa, placa_api, carga_em, revisado_em, erro, proxima_tentativa_em').order('placa').range(de, ate)),

    async lerQuedas(desde) {
      const eventos = await lerTudo<Queda & { saldo: number; saldo_anterior: number }>('ler eventos de saldo', (de, ate) =>
        sb.from('gpm_saldo_eventos').select('id, placa, em, saldo, saldo_anterior')
          .gte('em', desde.toISOString()).order('id').range(de, ate));
      // Em ordem crescente, a última de cada placa prevalece.
      const ultimas = new Map<string, Queda>();
      for (const e of eventos) if (e.saldo < e.saldo_anterior) ultimas.set(e.placa, { placa: e.placa, em: e.em });
      return [...ultimas.values()];
    },

    async lerRetidas() {
      const linhas = conferir('ler recargas retidas', await sb.from('gpm_notificacoes').select('payload')
        .eq('tipo', 'recarga').is('resolvida_em', null).not('payload->>compra_id', 'is', null).order('id').limit(PAGINA));
      return ((linhas ?? []) as { payload: Queda }[]).map(({ payload }) => ({ placa: payload.placa, em: payload.em }));
    },

    lerAbastecimentos: (placa, de, ate) => lerTudo<Abastecimento>('ler abastecimentos', (primeira, ultima) =>
      sb.from('gpm_abastecimentos').select(COLUNAS).eq('placa', placa).gte('data_hora', de).lt('data_hora', ate)
        .order('id').range(primeira, ultima)),

    async gravarAbastecimentos(gravar, apagarIds) {
      if (gravar.length > 0) {
        conferir('gravar abastecimentos', await sb.from('gpm_abastecimentos').upsert(gravar, { onConflict: 'id' }));
      }
      if (apagarIds.length > 0) {
        conferir('apagar abastecimentos', await sb.from('gpm_abastecimentos').delete().in('id', apagarIds));
      }
    },

    async gravarControle(linhas) {
      conferir('gravar controle', await sb.from('gpm_abastecimento_placas').upsert(linhas, { onConflict: 'placa' }));
    },

    async concluir({ pausar_ate, ...campos }) {
      conferir('registrar a situação', await sb.from('gpm_abastecimento_coleta')
        .update({ ...campos, executando_ate: pausar_ate ?? null }).eq('id', 1));
    },
  };
}

/** Confere, no cofre do banco, o segredo que o agendamento envia. */
export async function conferirSegredo(sb: SupabaseClient, segredo: string): Promise<boolean> {
  return conferir('conferir o segredo', await sb.rpc('gpm_conferir_segredo', { p_segredo: segredo })) === true;
}
