// Onde abastecer: postos já usados pela frota, com o preço da compra mais recente.
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import { lerTudo } from '@/lib/abastecimentos';
import { agrupar, DIA_MS, type Abastecimento } from '@/lib/consumo';
import type { Ponto } from '@/lib/mapa';

/** Preço mais antigo que isto já não ajuda a escolher. */
export const DIAS_PRECO = 30;

export type CompraPosto = Pick<Abastecimento,
  'id' | 'data_hora' | 'posto' | 'endereco' | 'bairro' | 'cidade' | 'uf' | 'lat' | 'lng' | 'combustivel' | 'preco_litro'>;

export interface PostoPreco {
  chave: string;
  nome: string;
  endereco: string | null;
  regiao: string;
  ponto: Ponto | null;
  preco: number;
  /** Data da compra que deu o preço. */
  em: string;
  /** Em linha reta. Nula sem a localização do aparelho ou do posto. */
  distanciaKm: number | null;
}
export type OrdemPostos = 'preco' | 'distancia';

export async function buscarComprasDosPostos(agora: Date): Promise<CompraPosto[]> {
  if (!isSupabaseConfigured) return [];
  const desde = new Date(agora.getTime() - DIAS_PRECO * DIA_MS).toISOString();
  return lerTudo<CompraPosto>((de, ate) => supabase.from('gpm_abastecimentos')
    .select('id, data_hora, posto, endereco, bairro, cidade, uf, lat, lng, combustivel, preco_litro')
    .gte('data_hora', desde).order('data_hora', { ascending: false }).order('id', { ascending: false }).range(de, ate));
}

/** Do mais comprado para o menos comprado. */
export function combustiveisDisponiveis(compras: CompraPosto[]): string[] {
  const validas = compras.filter((c) => c.combustivel && c.posto && c.preco_litro);
  return [...agrupar(validas, (c) => c.combustivel!)]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).map(([nome]) => nome);
}

export function distanciaKm(a: Ponto, b: Ponto): number {
  const rad = (graus: number) => (graus * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function postosPorPreco(compras: CompraPosto[], combustivel: string, ordem: OrdemPostos, aqui: Ponto | null): PostoPreco[] {
  const validas = compras.filter((c) => c.combustivel === combustivel && c.posto && c.preco_litro);
  // O mesmo nome pode ser de postos em cidades diferentes.
  return [...agrupar(validas, (c) => [c.posto, c.cidade, c.endereco].join('|'))]
    .map(([chave, grupo]) => {
      const c = grupo.reduce((u, x) => (Date.parse(x.data_hora) > Date.parse(u.data_hora) ? x : u));
      const ponto = c.lat !== null && c.lng !== null ? { lat: c.lat, lng: c.lng } : null;
      return {
        chave, nome: c.posto!, endereco: c.endereco, ponto, preco: c.preco_litro!, em: c.data_hora,
        regiao: [c.bairro, [c.cidade, c.uf].filter(Boolean).join('/')].filter(Boolean).join(' · '),
        distanciaKm: aqui && ponto ? distanciaKm(aqui, ponto) : null,
      };
    })
    .sort((a, b) => {
      const preco = a.preco - b.preco;
      const distancia = (a.distanciaKm ?? Infinity) === (b.distanciaKm ?? Infinity) ? 0 : (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity);
      return (ordem === 'preco' ? preco || distancia : distancia || preco) || a.nome.localeCompare(b.nome);
    });
}
