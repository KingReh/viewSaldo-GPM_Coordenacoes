// Cálculos do painel de abastecimentos. Só funções puras.
//
// Consumo é a soma das compras, nunca das quedas de saldo: parte das quedas é retirada de crédito.
import { diaRecife, type Periodo } from '@/lib/periodo';

export interface Abastecimento {
  id: number;
  placa: string;
  data_hora: string;
  posto: string | null;
  endereco: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  lat: number | null;
  lng: number | null;
  combustivel: string | null;
  litros: number | null;
  valor: number | null;
  preco_litro: number | null;
  km: number | null;
  km_anterior: number | null;
  condutor: string | null;
  cartao_numero: string | null;
}

export interface EventoSaldo { id: number; placa: string; em: string; saldo_anterior: number; saldo: number }
export interface Ajuste { id: number; placa: string; em: string; valor: number; saldo: number }
export interface Totais { consumo: number; litros: number; precoMedio: number | null; compras: number }
export interface PorDia { dia: string; consumo: number; recarregado: number }
export interface Grupo { nome: string; cor?: string; consumo: number; litros: number; compras: number }
export interface GrupoPreco { nome: string; combustivel: string; consumo: number; compras: number; precoMedio: number | null }
export interface Rendimento { placa: string; kmPorLitro: number; km: number; litros: number }
export interface Atencao { placa: string; saldo: number; ultimaRecarga: string | null; diasRestantes: number | null }

export const SALDO_BAIXO = 100;
const MINUTO_MS = 60_000;
export const DIA_MS = 86_400_000;
const DIAS_ESTIMATIVA = 30;
const MIN_COMPRAS_ESTIMATIVA = 3;
const KM_POR_LITRO = { min: 1, max: 60 };
const NAO_INFORMADO = 'Não informado';

const centavos = (v: number) => Math.round(v * 100) / 100;

export function totais(compras: Abastecimento[]): Totais {
  let consumo = 0, litros = 0, valorComLitros = 0;
  for (const c of compras) {
    consumo += c.valor ?? 0;
    if (c.valor !== null && c.litros) {
      litros += c.litros;
      valorComLitros += c.valor;
    }
  }
  return { consumo: centavos(consumo), litros, precoMedio: litros > 0 ? valorComLitros / litros : null, compras: compras.length };
}

export function recarregado(eventos: EventoSaldo[]): number {
  return centavos(eventos.reduce((soma, e) => soma + Math.max(0, e.saldo - e.saldo_anterior), 0));
}

export function agrupar<T>(itens: T[], chave: (item: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const item of itens) {
    const k = chave(item);
    const grupo = grupos.get(k);
    if (grupo) grupo.push(item);
    else grupos.set(k, [item]);
  }
  return grupos;
}

export function porDia(compras: Abastecimento[], eventos: EventoSaldo[], periodo: Periodo, agora: Date): PorDia[] {
  const comprasDoDia = agrupar(compras, (c) => diaRecife(c.data_hora));
  const eventosDoDia = agrupar(eventos, (e) => diaRecife(e.em));
  const dias: PorDia[] = [];
  const fim = Math.min(periodo.fim.getTime(), agora.getTime() + 1);
  for (let t = periodo.inicio.getTime(); t < fim; t += DIA_MS) {
    const dia = diaRecife(new Date(t));
    dias.push({ dia, consumo: totais(comprasDoDia.get(dia) ?? []).consumo, recarregado: recarregado(eventosDoDia.get(dia) ?? []) });
  }
  return dias;
}

const porConsumo = (a: { consumo: number; nome: string }, b: { consumo: number; nome: string }) =>
  b.consumo - a.consumo || a.nome.localeCompare(b.nome);

export function porChave(compras: Abastecimento[], chave: (c: Abastecimento) => { nome: string; cor?: string }): Grupo[] {
  return [...agrupar(compras, (c) => chave(c).nome).values()]
    .map((grupo) => {
      const { consumo, litros, compras: quantidade } = totais(grupo);
      return { ...chave(grupo[0]), consumo, litros, compras: quantidade };
    })
    .sort(porConsumo);
}

function comPreco(compras: Abastecimento[], nome: (c: Abastecimento) => string): GrupoPreco[] {
  const combustivel = (c: Abastecimento) => c.combustivel ?? NAO_INFORMADO;
  return [...agrupar(compras, (c) => `${nome(c)}|${combustivel(c)}`).values()]
    .map((grupo) => {
      const { consumo, precoMedio, compras: quantidade } = totais(grupo);
      return { nome: nome(grupo[0]), combustivel: combustivel(grupo[0]), consumo, compras: quantidade, precoMedio };
    })
    .sort(porConsumo);
}

/** Um posto aparece uma vez por combustível: preço de diesel e de gasolina não se misturam. */
export const porPosto = (compras: Abastecimento[]) => comPreco(compras, (c) => c.posto ?? NAO_INFORMADO);
export const porCombustivel = (compras: Abastecimento[]) => comPreco(compras, (c) => c.combustivel ?? NAO_INFORMADO);

/** Máquinas e geradores usam horímetro, não hodômetro. */
export const ehEquipamento = (placa: string) => /^(MAQ|GER)/.test(placa);

export function rendimento(compras: Abastecimento[]): Rendimento[] {
  const validas = compras.filter((c) => {
    if (ehEquipamento(c.placa) || c.km === null || c.km_anterior === null || !c.litros) return false;
    const kmPorLitro = (c.km - c.km_anterior) / c.litros;
    return kmPorLitro >= KM_POR_LITRO.min && kmPorLitro <= KM_POR_LITRO.max;
  });
  return [...agrupar(validas, (c) => c.placa)]
    .map(([placa, grupo]) => {
      const km = grupo.reduce((s, c) => s + c.km! - c.km_anterior!, 0);
      const litros = grupo.reduce((s, c) => s + c.litros!, 0);
      return { placa, kmPorLitro: km / litros, km, litros };
    })
    .sort((a, b) => b.kmPorLitro - a.kmPorLitro);
}

/** A Neo leva alguns minutos para listar uma compra: só uma revisão posterior a isso prova que ela não existe. */
const ESPERA_COMPRA_MS = 6 * MINUTO_MS;

/**
 * Quedas de saldo que nenhuma compra explica: retirada ou correção de crédito. `revisoes` traz a última
 * consulta bem-sucedida de cada placa; sem uma posterior à queda, a compra pode só não ter sido coletada.
 */
export function ajustes(eventos: EventoSaldo[], compras: Abastecimento[], revisoes: Record<string, string>, agora: Date): Ajuste[] {
  const limite = agora.getTime() - 10 * MINUTO_MS;
  const quedas = eventos.filter((e) => {
    const em = Date.parse(e.em);
    return e.saldo < e.saldo_anterior && em <= limite && Date.parse(revisoes[e.placa]) >= em + ESPERA_COMPRA_MS;
  });
  const comprasDaPlaca = agrupar(compras, (c) => c.placa);

  const pares = quedas.flatMap((queda) => {
    const em = Date.parse(queda.em);
    return (comprasDaPlaca.get(queda.placa) ?? []).flatMap((compra) => {
      const quando = Date.parse(compra.data_hora);
      const mesmoValor = compra.valor !== null && Math.abs(queda.saldo_anterior - queda.saldo - compra.valor) < 0.02;
      const noIntervalo = quando >= em - 180 * MINUTO_MS && quando <= em + 10 * MINUTO_MS;
      return mesmoValor && noIntervalo ? [{ queda: queda.id, compra: compra.id, distancia: Math.abs(em - quando) }] : [];
    });
  }).sort((a, b) => a.distancia - b.distancia);

  const explicadas = new Set<number>(), usadas = new Set<number>();
  for (const par of pares) {
    if (explicadas.has(par.queda) || usadas.has(par.compra)) continue;
    explicadas.add(par.queda);
    usadas.add(par.compra);
  }
  return quedas.filter((q) => !explicadas.has(q.id))
    .map((q) => ({ id: q.id, placa: q.placa, em: q.em, valor: centavos(q.saldo_anterior - q.saldo), saldo: q.saldo }))
    .sort((a, b) => Date.parse(b.em) - Date.parse(a.em));
}

/** Dias até o saldo acabar, pelo consumo dos últimos 30 dias. Nulo quando há poucas compras para estimar. */
export function diasDeSaldo(saldo: number, compras: Abastecimento[], agora: Date): number | null {
  if (saldo <= 0) return 0;
  const desde = agora.getTime() - DIAS_ESTIMATIVA * DIA_MS;
  const recentes = compras.filter((c) => Date.parse(c.data_hora) >= desde);
  const { consumo } = totais(recentes);
  if (recentes.length < MIN_COMPRAS_ESTIMATIVA || consumo <= 0) return null;
  return Math.floor(saldo / (consumo / DIAS_ESTIMATIVA));
}

export function ultimaRecarga(eventos: EventoSaldo[]): { em: string; valor: number } | null {
  const ultima = eventos.filter((e) => e.saldo > e.saldo_anterior)
    .reduce<EventoSaldo | null>((u, e) => (u === null || Date.parse(e.em) > Date.parse(u.em) ? e : u), null);
  return ultima && { em: ultima.em, valor: centavos(ultima.saldo - ultima.saldo_anterior) };
}

export function atencao(
  saldos: { placa: string; saldo: number }[], compras: Abastecimento[], eventos: EventoSaldo[], agora: Date,
): Atencao[] {
  const comprasDaPlaca = agrupar(compras, (c) => c.placa);
  const eventosDaPlaca = agrupar(eventos, (e) => e.placa);

  return saldos.filter((s) => s.saldo < SALDO_BAIXO)
    .map(({ placa, saldo }) => ({
      placa,
      saldo,
      ultimaRecarga: ultimaRecarga(eventosDaPlaca.get(placa) ?? [])?.em ?? null,
      diasRestantes: diasDeSaldo(saldo, comprasDaPlaca.get(placa) ?? [], agora),
    }))
    .sort((a, b) => a.saldo - b.saldo || a.placa.localeCompare(b.placa));
}
