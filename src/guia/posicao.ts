// Onde o balão do tutorial fica: perto do alvo, sem cobri-lo nem sair da tela. Só funções puras.
export interface Caixa { left: number; top: number; width: number; height: number }

const MARGEM = 8;
const FOLGA = 16;
export const LARGURA_BALAO = 352;
export const LARGURA_CELULAR = 768;

function sobreposicao(a: Caixa, b: Caixa): number {
  const x = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const y = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return x > 0 && y > 0 ? x * y : 0;
}

/** `tela` é a área visível: no celular, sem a parte coberta pelo teclado. */
export function posicionarBalao(alvo: Caixa | null, altura: number, tela: Caixa): Caixa {
  const celular = tela.width < LARGURA_CELULAR;
  const width = celular ? tela.width - 2 * MARGEM : LARGURA_BALAO;
  const esquerda = tela.left + MARGEM, topo = tela.top + MARGEM;
  const direita = tela.left + tela.width - width - MARGEM;
  const base = Math.max(topo, tela.top + tela.height - altura - MARGEM);
  const caixa = (left: number, top: number): Caixa => ({ left, top, width, height: altura });
  if (!alvo) return caixa(celular ? esquerda : tela.left + (tela.width - width) / 2, base);

  const noX = (x: number) => Math.min(Math.max(x, esquerda), direita);
  const noY = (y: number) => Math.min(Math.max(y, topo), base);
  const meioX = alvo.left + alvo.width / 2 - width / 2, meioY = alvo.top + alvo.height / 2 - altura / 2;
  const opcoes = celular
    ? [caixa(esquerda, base), caixa(esquerda, topo)]
    : [
      caixa(noX(meioX), noY(alvo.top + alvo.height + FOLGA)),
      caixa(noX(meioX), noY(alvo.top - altura - FOLGA)),
      caixa(noX(alvo.left + alvo.width + FOLGA), noY(meioY)),
      caixa(noX(alvo.left - width - FOLGA), noY(meioY)),
      caixa(direita, base), caixa(esquerda, base), caixa(direita, topo), caixa(esquerda, topo),
    ];
  // A primeira que não cobre o alvo; se todas cobrem, a que cobre menos.
  return opcoes.reduce((melhor, o) => (sobreposicao(o, alvo) < sobreposicao(melhor, alvo) ? o : melhor));
}
