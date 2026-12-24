// Converte o texto cru da API da Neo em valores limpos. Mesmas regras da função neo-coletar (Frota Sul).
//
// A API devolve tudo como texto: números com vírgula ou ponto, ausência como 'None' ou vazio, datas em
// dd/MM/yyyy no horário de Recife.
import type { Abastecimento, Bruto } from './tipos.ts';

/** Dado da Neo fora do formato esperado. */
export class ErroDados extends Error {}

// Recife não tem horário de verão: fuso fixo.
const FUSO = '-03:00';
const FUSO_MS = -3 * 60 * 60 * 1000;

function texto(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === '' || s === 'None' ? null : s;
}

function numero(v: unknown): number | null {
  let s = texto(v);
  if (s === null) return null;
  // Com vírgula, ela é o decimal e os pontos separam milhares; sem vírgula, o ponto é o decimal.
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) throw new ErroDados(`número inválido: ${JSON.stringify(v)}`);
  return Number(s);
}

/** Campo que não identifica a compra: fora do formato vira null, para um registro ruim não prender a placa. */
function opcional(v: unknown, casas: number): number | null {
  try {
    const n = numero(v);
    return n === null ? null : Number(n.toFixed(casas));
  } catch (e) {
    if (e instanceof ErroDados) return null;
    throw e;
  }
}

const MAIOR_INTEIRO = 2_147_483_647;

/** A API usa 0 para "não informado". Acima do limite da coluna, a leitura é absurda. */
function km(v: unknown): number | null {
  const n = opcional(v, 0);
  return n !== null && n > 0 && n <= MAIOR_INTEIRO ? n : null;
}

export function placa(v: unknown): string {
  return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function dataHora(data: unknown, hora: unknown): string {
  const invalida = () => new ErroDados(`data ou hora inválida: ${JSON.stringify(data)} ${JSON.stringify(hora)}`);
  const d = texto(data)?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const h = texto(hora)?.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/);
  if (!d || !h) throw invalida();
  const p = (s: string) => s.padStart(2, '0');
  const local = `${d[3]}-${p(d[2])}-${p(d[1])}T${p(h[1])}:${p(h[2])}:${p(h[3])}`;
  // 31/02 e 25:00 não existem: a data tem de voltar igual.
  const t = new Date(`${local}Z`);
  if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 19) !== local) throw invalida();
  return local + FUSO;
}

/** O dia, em Recife, de um instante: 'AAAA-MM-DD'. */
export function dataRecife(d: Date): string {
  return new Date(d.getTime() + FUSO_MS).toISOString().slice(0, 10);
}

const PARTICULAS = new Set(['da', 'das', 'de', 'do', 'dos', 'e']);

function nomeCompleto(v: unknown): string | null {
  const partes = (texto(v) ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return null;
  return partes.map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : p[0].toUpperCase() + p.slice(1))).join(' ');
}

export function abastecimento(bruto: Bruto): Abastecimento {
  const cod = texto(bruto.codAbastecimento);
  try {
    const id = numero(cod);
    if (id === null) throw new ErroDados('sem codAbastecimento');
    const cartao = (texto(bruto.numeroCartao) ?? '').replace(/\D/g, '');
    return {
      id,
      placa: placa(bruto.placa),
      data_hora: dataHora(bruto.data, bruto.hora),
      posto: texto(bruto.posto),
      endereco: texto(bruto.endereco),
      bairro: texto(bruto.Bairro),
      cidade: texto(bruto.Cidade),
      uf: texto(bruto.estado),
      lat: opcional(bruto.latitude, 6),
      lng: opcional(bruto.longitude, 6),
      combustivel: texto(bruto.combustivel),
      litros: opcional(bruto.quantidadeLitros, 4),
      valor: numero(bruto.valor),
      preco_litro: opcional(bruto.valorLitro, 3),
      km: km(bruto.kmAtual),
      km_anterior: km(bruto.kmAnterior),
      condutor: nomeCompleto(bruto.condutor),
      cartao_final: cartao.slice(-4) || null,
      cartao_numero: cartao || null,
      tipo_venda: texto(bruto.TipoVenda),
    };
  } catch (e) {
    if (e instanceof ErroDados) throw new ErroDados(`abastecimento ${cod}: ${e.message}`);
    throw e;
  }
}
