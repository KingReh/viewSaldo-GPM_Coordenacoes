// Regras da solicitação de transferência e de saldo novo. Só funções puras.
export interface TransferItem {
  fromPlate: string;
  toPlate: string;
  value: string;
}

export interface BalanceRequestItem {
  plate: string;
  value: string;
}

export interface Solicitacao {
  querTransferir: boolean;
  querSaldo: boolean;
  transferencias: TransferItem[];
  pedidos: BalanceRequestItem[];
}

/** Com vírgula, ela é o decimal. Sem vírgula, um ponto seguido de 1 ou 2 algarismos no fim também é: '150.50'. */
export function lerValor(texto: string): number {
  const limpo = texto.replace(/[^\d.,]/g, '');
  const normal = !limpo.includes(',') && /^\d+\.\d{1,2}$/.test(limpo)
    ? limpo
    : limpo.replace(/\./g, '').replace(',', '.');
  const valor = parseFloat(normal);
  return isNaN(valor) ? 0 : valor;
}

export const transferenciaValida = (t: TransferItem) =>
  Boolean(t.fromPlate && t.toPlate && t.fromPlate !== t.toPlate && lerValor(t.value) > 0);
export const pedidoValido = (p: BalanceRequestItem) => Boolean(p.plate && lerValor(p.value) > 0);

/** Quanto o saldo de cada placa muda. O tipo de solicitação desmarcado não conta. */
export function calcularVariacoes({ querTransferir, querSaldo, transferencias, pedidos }: Solicitacao): Record<string, number> {
  const variacoes: Record<string, number> = {};
  const somar = (placa: string, valor: number) => {
    if (placa && valor !== 0) variacoes[placa] = (variacoes[placa] ?? 0) + valor;
  };
  if (querTransferir) {
    for (const t of transferencias) {
      const valor = lerValor(t.value);
      somar(t.fromPlate, -valor);
      somar(t.toPlate, valor);
    }
  }
  if (querSaldo) for (const p of pedidos) somar(p.plate, lerValor(p.value));
  return variacoes;
}

/** O que impede a solicitação de seguir, ou nulo se ela pode ser enviada. */
export function problemaDaSolicitacao(s: Solicitacao, saldos: Record<string, number>): string | null {
  if (!s.querTransferir && !s.querSaldo) return 'Escolha o tipo de solicitação';

  // Linha em branco é ignorada; pela metade, ficaria fora da mensagem sem ninguém notar.
  const transferencias = s.querTransferir ? s.transferencias.filter((t) => t.fromPlate || t.toPlate || t.value.trim()) : [];
  const pedidos = s.querSaldo ? s.pedidos.filter((p) => p.plate || p.value.trim()) : [];
  if (s.querTransferir && transferencias.length === 0) return 'Preencha ao menos uma transferência';
  if (s.querSaldo && pedidos.length === 0) return 'Preencha ao menos uma solicitação de saldo';
  if (!transferencias.every(transferenciaValida)) return 'Há uma transferência incompleta: preencha origem, valor e destino, ou remova-a';
  if (!pedidos.every(pedidoValido)) return 'Há uma solicitação de saldo incompleta: preencha veículo e valor, ou remova-a';

  const variacoes = calcularVariacoes(s);
  // Em centavos: a soma de decimais não pode recusar uma transferência do saldo exato.
  const negativa = transferencias.map((t) => t.fromPlate)
    .find((placa) => Math.round(((saldos[placa] ?? 0) + (variacoes[placa] ?? 0)) * 100) < 0);
  return negativa ? `Saldo insuficiente: ${negativa} ficaria com saldo negativo` : null;
}
