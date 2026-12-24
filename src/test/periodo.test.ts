import { describe, expect, it } from 'vitest';
import { criarPeriodo, diaRecife, inicioDaLeitura } from '@/lib/periodo';

const agora = new Date('2026-12-24T01:30:00Z'); // 23/12, 22:30 em Recife

describe('período', () => {
  it('usa o dia de Recife, não o UTC', () => {
    expect(diaRecife(agora)).toBe('2026-12-23');
  });

  it('mês atual vai do dia 1 ao fim de hoje', () => {
    const mes = criarPeriodo('mes', agora);
    expect(mes.inicio.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(mes.fim.toISOString()).toBe('2026-12-24T03:00:00.000Z');
  });

  it('7 e 30 dias incluem hoje', () => {
    expect(criarPeriodo('7d', agora).inicio.toISOString()).toBe('2026-12-17T03:00:00.000Z');
    expect(criarPeriodo('30d', agora).inicio.toISOString()).toBe('2026-11-24T03:00:00.000Z');
  });

  it('mês anterior atravessa a virada do ano', () => {
    const anterior = criarPeriodo('mes-anterior', new Date('2027-01-05T12:00:00Z'));
    expect(anterior.inicio.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(anterior.fim.toISOString()).toBe('2027-01-01T03:00:00.000Z');
  });

  it('a leitura cobre os 30 dias mesmo quando fevereiro é mais curto', () => {
    expect(inicioDaLeitura(new Date('2027-03-01T12:00:00Z')).toISOString()).toBe('2027-01-29T03:00:00.000Z');
    expect(inicioDaLeitura(agora).toISOString()).toBe('2026-10-31T03:00:00.000Z');
  });
});
