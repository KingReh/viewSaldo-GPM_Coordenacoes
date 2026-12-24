/** Qual ponto da paginação acender. Com mais itens que pontos, cada ponto vale por uma faixa de itens. */
export function pontoDaPosicao(indice: number, total: number, pontos: number): number {
  if (total <= 0) return 0;
  return Math.floor((indice * pontos) / total);
}
