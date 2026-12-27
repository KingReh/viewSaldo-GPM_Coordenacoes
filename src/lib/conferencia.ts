// Abastecimentos que fogem do padrão e merecem conferência. São indícios, não prova de irregularidade.
//
// Os limites foram calibrados com as compras de nov. e dez./2026. O preço é comparado com o da frota inteira:
// passe todas as compras lidas e filtre coordenação e período só no resultado.
import { agrupar, DIA_MS, ehEquipamento, type Abastecimento } from '@/lib/consumo';
import { decimal, reais, unidadeDe } from '@/lib/formato';

export type TipoMotivo = 'hodometro' | 'proximas' | 'rendimento' | 'preco';
export interface Motivo { tipo: TipoMotivo; texto: string }
export interface Conferencia { compra: Abastecimento; motivos: Motivo[] }

export const TIPOS_MOTIVO: { id: TipoMotivo; rotulo: string }[] = [
  { id: 'hodometro', rotulo: 'Hodômetro' },
  { id: 'proximas', rotulo: 'Compras próximas' },
  { id: 'rendimento', rotulo: 'Rendimento' },
  { id: 'preco', rotulo: 'Preço' },
];

const HORA_MS = 3_600_000;
const INTERVALO_PROXIMAS_MS = 6 * HORA_MS;
const KM_POR_LITRO = { min: 1, max: 60 };
/** Uma compra só oscila muito, porque o tanque nem sempre é completado: o rendimento olha três seguidas. */
const JANELA_RENDIMENTO = 3;
const MIN_LEITURAS = 6;
const FRACAO_RENDIMENTO = 0.7;
const JANELA_PRECO_MS = 15 * DIA_MS;
const MIN_PRECOS = 5;
const EXCESSO_PRECO = 1.1;

export function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(v.length / 2);
  return v.length % 2 ? v[meio] : (v[meio - 1] + v[meio]) / 2;
}

/** S10 e comum, ou aditivada e comum, servem ao mesmo motor. */
const familia = (combustivel: string | null) => combustivel?.trim().toUpperCase().split(' ')[0] ?? null;
const km = (v: number) => decimal(v, 0);

function duracao(ms: number): string {
  const minutos = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(minutos / 60), min = minutos % 60;
  return [h > 0 && `${h} h`, min > 0 && `${min} min`].filter(Boolean).join(' ');
}

function motivoHodometro(c: Abastecimento, recemAbastecido: boolean): string | null {
  if (c.km === null || c.km_anterior === null) return null;
  const avanco = c.km - c.km_anterior;
  if (avanco < 0) return `Hodômetro voltou de ${km(c.km_anterior)} para ${km(c.km)} km`;
  if (!c.litros) return null;
  const kmPorLitro = avanco / c.litros;
  if (kmPorLitro > KM_POR_LITRO.max) return `Hodômetro saltou ${km(avanco)} km para ${decimal(c.litros)} ${unidadeDe(c.combustivel)}`;
  // Quem completa o tanque logo depois da compra anterior quase não rodou mesmo.
  if (kmPorLitro >= KM_POR_LITRO.min || recemAbastecido) return null;
  return avanco === 0 ? 'Hodômetro não avançou desde a compra anterior' : `Hodômetro avançou só ${km(avanco)} km para ${decimal(c.litros)} ${unidadeDe(c.combustivel)}`;
}

/** Compras em que o rendimento caiu abaixo do normal do veículo. A queda é apontada uma vez, quando começa. */
function quedasDeRendimento(compras: Abastecimento[]): Map<number, string> {
  const leituras = compras.flatMap((c) => {
    if (c.km === null || c.km_anterior === null || !c.litros) return [];
    const rodado = c.km - c.km_anterior, kmPorLitro = rodado / c.litros;
    return kmPorLitro >= KM_POR_LITRO.min && kmPorLitro <= KM_POR_LITRO.max
      ? [{ id: c.id, rodado, litros: c.litros, kmPorLitro }] : [];
  });
  const quedas = new Map<number, string>();
  // Com GNV e álcool no mesmo carro, os quilômetros não pertencem a um combustível só.
  if (leituras.length < MIN_LEITURAS || new Set(compras.map((c) => familia(c.combustivel))).size > 1) return quedas;

  const normal = mediana(leituras.map((l) => l.kmPorLitro));
  let emQueda = false;
  for (let i = JANELA_RENDIMENTO - 1; i < leituras.length; i++) {
    const janela = leituras.slice(i - JANELA_RENDIMENTO + 1, i + 1);
    const atual = janela.reduce((s, l) => s + l.rodado, 0) / janela.reduce((s, l) => s + l.litros, 0);
    const baixo = atual < normal * FRACAO_RENDIMENTO;
    if (baixo && !emQueda) {
      quedas.set(leituras[i].id, `Rendimento de ${decimal(atual)} km/l nas últimas ${JANELA_RENDIMENTO} compras; o normal é ${decimal(normal)}`);
    }
    emQueda = baixo;
  }
  return quedas;
}

function motivoPreco(c: Abastecimento, mesmoCombustivel: Abastecimento[]): string | null {
  if (c.preco_litro === null || c.combustivel === null) return null;
  const quando = Date.parse(c.data_hora);
  const precos = mesmoCombustivel.flatMap((o) =>
    o.preco_litro !== null && Math.abs(Date.parse(o.data_hora) - quando) <= JANELA_PRECO_MS ? [o.preco_litro] : []);
  if (precos.length < MIN_PRECOS) return null;
  const usual = mediana(precos);
  if (c.preco_litro <= usual * EXCESSO_PRECO) return null;
  return `${reais(c.preco_litro)}/${unidadeDe(c.combustivel)}, ${decimal((c.preco_litro / usual - 1) * 100, 0)}% acima do usual na frota (${reais(usual)})`;
}

/** Da mais recente para a mais antiga. Máquinas e geradores só entram pelo preço: não têm hodômetro. */
export function conferencia(compras: Abastecimento[]): Conferencia[] {
  const porCombustivel = agrupar(compras, (c) => c.combustivel ?? '');
  const itens: Conferencia[] = [];

  for (const [placa, grupo] of agrupar(compras, (c) => c.placa)) {
    const doVeiculo = [...grupo].sort((a, b) => Date.parse(a.data_hora) - Date.parse(b.data_hora) || a.id - b.id);
    const equipamento = ehEquipamento(placa);
    const quedas = equipamento ? new Map<number, string>() : quedasDeRendimento(doVeiculo);

    doVeiculo.forEach((compra, i) => {
      const motivos: Motivo[] = [];
      const incluir = (tipo: TipoMotivo, texto: string | null | undefined) => { if (texto) motivos.push({ tipo, texto }); };

      if (!equipamento) {
        const anterior = doVeiculo[i - 1];
        const intervalo = anterior ? Date.parse(compra.data_hora) - Date.parse(anterior.data_hora) : Infinity;
        const recente = intervalo <= INTERVALO_PROXIMAS_MS;
        const combustivel = familia(compra.combustivel);
        incluir('hodometro', motivoHodometro(compra, recente));
        // O cilindro de GNV é pequeno: abastecer mais de uma vez por dia é rotina.
        if (recente && combustivel !== null && combustivel !== 'GNV' && combustivel === familia(anterior.combustivel)) {
          incluir('proximas', `Segunda compra em ${duracao(intervalo)}`);
        }
        incluir('rendimento', quedas.get(compra.id));
      }
      incluir('preco', motivoPreco(compra, porCombustivel.get(compra.combustivel ?? '') ?? []));
      if (motivos.length > 0) itens.push({ compra, motivos });
    });
  }
  return itens.sort((a, b) => Date.parse(b.compra.data_hora) - Date.parse(a.compra.data_hora) || b.compra.id - a.compra.id);
}
