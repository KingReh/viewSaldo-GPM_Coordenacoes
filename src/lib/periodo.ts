// Períodos do painel, em dias de Recife. Recife não tem horário de verão: o deslocamento é fixo, e o
// resultado não depende do fuso do aparelho.
const DIA_MS = 86_400_000;
const FUSO_MS = -3 * 60 * 60 * 1000;

/** O registro das mudanças de saldo começou neste dia (Recife). */
export const INICIO_SALDOS = Date.parse('2026-11-26T00:00:00-03:00');

export type PeriodoId = '7d' | '30d' | 'mes' | 'mes-anterior';

/** De `inicio` (inclusive) a `fim` (exclusive). */
export interface Periodo {
  id: PeriodoId;
  rotulo: string;
  inicio: Date;
  fim: Date;
}

export const PERIODOS: { id: PeriodoId; rotulo: string }[] = [
  { id: '7d', rotulo: '7 dias' },
  { id: '30d', rotulo: '30 dias' },
  { id: 'mes', rotulo: 'Mês atual' },
  { id: 'mes-anterior', rotulo: 'Mês anterior' },
];

export function diaRecife(d: Date | string): string {
  return new Date(new Date(d).getTime() + FUSO_MS).toISOString().slice(0, 10);
}

/** Meia-noite em Recife. Aceita mês e dia fora da faixa: mês 0 é dezembro do ano anterior. */
const meiaNoite = (ano: number, mes: number, dia: number) => new Date(Date.UTC(ano, mes - 1, dia) - FUSO_MS);

export function criarPeriodo(id: PeriodoId, agora: Date): Periodo {
  const [ano, mes, dia] = diaRecife(agora).split('-').map(Number);
  const rotulo = PERIODOS.find((p) => p.id === id)!.rotulo;
  const fim = meiaNoite(ano, mes, dia + 1);
  switch (id) {
    case '7d': return { id, rotulo, inicio: meiaNoite(ano, mes, dia - 6), fim };
    case '30d': return { id, rotulo, inicio: meiaNoite(ano, mes, dia - 29), fim };
    case 'mes': return { id, rotulo, inicio: meiaNoite(ano, mes, 1), fim };
    case 'mes-anterior': return { id, rotulo, inicio: meiaNoite(ano, mes - 1, 1), fim: meiaNoite(ano, mes, 1) };
  }
}

/** Cobre todos os períodos e os 30 dias da estimativa, com um dia de folga para casar quedas e compras. */
export function inicioDaLeitura(agora: Date): Date {
  const [ano, mes, dia] = diaRecife(agora).split('-').map(Number);
  const maisAntigo = Math.min(meiaNoite(ano, mes - 1, 1).getTime(), meiaNoite(ano, mes, dia - 30).getTime());
  return new Date(maisAntigo - DIA_MS);
}
