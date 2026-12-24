const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moedaCurta = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Recife', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
});

export const reais = (v: number) => moeda.format(v);
/** Sem centavos, para indicadores e eixos. */
export const reaisCurto = (v: number) => moedaCurta.format(v);
export const decimal = (v: number, casas = 1) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
/** 'dd/mm hh:mm' em Recife. */
export const dataHoraCurta = (instante: string) => dataHora.format(new Date(instante)).replace(',', '');
/** 'AAAA-MM-DD' vira 'dd/mm'. */
export const diaCurto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
