const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moedaCurta = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Recife', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
});

const dataHoraCheia = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Recife', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export const reais = (v: number) => moeda.format(v);
/** Sem centavos, para indicadores e eixos. */
export const reaisCurto = (v: number) => moedaCurta.format(v);
export const decimal = (v: number, casas = 1) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
/** GNV é medido em metros cúbicos; os demais combustíveis, em litros. */
export const unidadeDe = (combustivel: string | null) => (combustivel?.trim().toUpperCase() === 'GNV' ? 'm³' : 'L');
/** 'dd/mm hh:mm' em Recife. */
export const dataHoraCurta = (instante: string) => dataHora.format(new Date(instante)).replace(',', '');
/** 'dd/mm/aaaa hh:mm' em Recife. */
export const dataHoraCompleta = (instante: string) => dataHoraCheia.format(new Date(instante)).replace(',', '');
/** 'AAAA-MM-DD' vira 'dd/mm'. */
export const diaCurto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

export function previsaoSaldo(saldo: number, diasRestantes: number | null): string {
  if (saldo <= 0) return 'Sem saldo';
  if (diasRestantes === null) return 'Sem estimativa';
  if (diasRestantes === 0) return 'Acaba hoje';
  return `≈ ${diasRestantes} ${diasRestantes === 1 ? 'dia' : 'dias'}`;
}
