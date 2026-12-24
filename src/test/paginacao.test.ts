import { describe, expect, it } from 'vitest';
import { pontoDaPosicao } from '@/lib/paginacao';

describe('pontoDaPosicao', () => {
  it('acende um ponto por item quando todos cabem', () => {
    expect([0, 1, 2].map((i) => pontoDaPosicao(i, 3, 3))).toEqual([0, 1, 2]);
  });

  it('sempre acende um ponto existente quando há mais itens que pontos', () => {
    const acesos = Array.from({ length: 65 }, (_, i) => pontoDaPosicao(i, 65, 12));
    expect(acesos[0]).toBe(0);
    expect(acesos[64]).toBe(11);
    expect(new Set(acesos).size).toBe(12);
  });

  it('não quebra com a lista vazia', () => {
    expect(pontoDaPosicao(0, 0, 0)).toBe(0);
  });
});
