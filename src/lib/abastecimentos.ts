// Leitura dos abastecimentos da frota.
//
// Quem consulta a Neo é a função gpm-coletar-abastecimentos, a cada minuto; aqui só se lê. As recargas e as
// quedas de saldo vêm de gpm_saldo_eventos, que existe desde 26/11/2026.
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import type { Abastecimento, EventoSaldo } from '@/lib/consumo';

export interface DadosAbastecimento {
  compras: Abastecimento[];
  eventos: EventoSaldo[];
  /** Vem do cadastro, e não da frota atual: inclui veículos que já saíram. */
  coordenacaoPorPlaca: Record<string, { id: string; nome: string; cor: string }>;
  /** Última consulta bem-sucedida de cada placa à Neo. */
  revisoes: Record<string, string>;
  coleta: { ultimoSucessoEm: string | null; pendentes: number | null };
}

const VAZIO: DadosAbastecimento = {
  compras: [], eventos: [], coordenacaoPorPlaca: {}, revisoes: {}, coleta: { ultimoSucessoEm: null, pendentes: null },
};

type Pagina<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/** O Supabase devolve no máximo 1.000 linhas por consulta. */
export async function lerTudo<T>(pagina: (de: number, ate: number) => Pagina<T>, tamanho = 1000): Promise<T[]> {
  const todas: T[] = [];
  for (let de = 0; ; de += tamanho) {
    const { data, error } = await pagina(de, de + tamanho - 1);
    if (error) throw error;
    todas.push(...(data ?? []));
    if ((data ?? []).length < tamanho) return todas;
  }
}

/** Com `placa`, lê só aquele veículo. */
export async function buscarAbastecimentos(desde: Date, placa?: string): Promise<DadosAbastecimento> {
  if (!isSupabaseConfigured) return VAZIO;
  const inicio = desde.toISOString();
  const daPlaca = placa ? { placa } : {};

  const [compras, eventos, cadastro, revisoes, coleta] = await Promise.all([
    lerTudo<Abastecimento>((de, ate) => supabase.from('gpm_abastecimentos')
      .select('id, placa, data_hora, posto, endereco, bairro, cidade, uf, lat, lng, combustivel, litros, valor, preco_litro, km, km_anterior, condutor, cartao_numero')
      .match(daPlaca).gte('data_hora', inicio).order('data_hora', { ascending: false }).order('id', { ascending: false }).range(de, ate)),
    lerTudo<EventoSaldo>((de, ate) => supabase.from('gpm_saldo_eventos')
      .select('id, placa, em, saldo_anterior, saldo').match(daPlaca).gte('em', inicio).order('id').range(de, ate)),
    supabase.from('vehicles').select('plate, coordinations (id, name, color)').match(placa ? { plate: placa } : {}),
    supabase.from('gpm_abastecimento_placas').select('placa, revisado_em').match(daPlaca).not('revisado_em', 'is', null),
    supabase.from('gpm_abastecimento_coleta').select('ultimo_sucesso_em, placas_pendentes').eq('id', 1).maybeSingle(),
  ]);
  if (cadastro.error) throw cadastro.error;
  if (revisoes.error) throw revisoes.error;
  if (coleta.error) throw coleta.error;

  const linhas = (cadastro.data ?? []) as unknown as
    { plate: string; coordinations: { id: string; name: string; color: string } | null }[];
  return {
    compras,
    eventos,
    coordenacaoPorPlaca: Object.fromEntries(linhas.filter((v) => v.coordinations)
      .map((v) => [v.plate, { id: v.coordinations!.id, nome: v.coordinations!.name, cor: v.coordinations!.color }])),
    revisoes: Object.fromEntries((revisoes.data ?? []).map((r) => [r.placa, r.revisado_em!])),
    coleta: { ultimoSucessoEm: coleta.data?.ultimo_sucesso_em ?? null, pendentes: coleta.data?.placas_pendentes ?? null },
  };
}
