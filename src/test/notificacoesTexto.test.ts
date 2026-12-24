import { describe, expect, it } from 'vitest';
import { deAbastecimento, deEstorno, deLote, deRecarga } from '../../supabase/functions/gpm-notificar/texto.ts';
import type { Compra, Recarga } from '../../supabase/functions/gpm-notificar/tipos.ts';

const PAINEL = 'https://frotagpm.vercel.app/';
const compra: Compra = {
  placa: 'RZO3G50', valor: 300, litros: 39.631, combustivel: 'DIESEL S10', posto: 'POSTO DE COMBUSTIVEL SANTO ANTONIO',
  cidade: 'CABO DE SANTO AGOSTINHO', data_hora: '2026-10-20T15:00:00Z',
};
const recarga = (placa: string, valor: number, saldo = valor): Recarga =>
  ({ placa, valor, saldo, em: '2026-12-23T12:00:00Z', conferir: false });

describe('deAbastecimento', () => {
  it('leva placa e valor no título; quantidade, combustível, posto e cidade no corpo', () => {
    expect(deAbastecimento('14418', compra)).toEqual({
      titulo: 'RZO3G50 abasteceu R$ 300,00',
      corpo: '39,6 L de Diesel S10 · Posto Santo Antônio — Cabo de Santo Agostinho',
      url: `${PAINEL}?placa=RZO3G50&abastecimento=14418`,
      topico: 'gpm-abastecimento',
    });
  });

  it('mede GNV em metros cúbicos', () => {
    expect(deAbastecimento('1', { ...compra, combustivel: 'GNV', litros: 12.34 }).corpo).toMatch(/^12,3 m³ de GNV · /);
  });

  it('devolve o acento aos nomes conhecidos e usa iniciais maiúsculas nos outros', () => {
    expect(deAbastecimento('1', { ...compra, combustivel: 'ALCOOL', posto: 'POSTO BOM DA SERRA', cidade: 'VITORIA DE SANTO ANTAO' }).corpo)
      .toBe('39,6 L de Álcool · Posto Bom da Serra — Vitória de Santo Antão');
  });

  it('omite o campo ausente com o separador dele', () => {
    expect(deAbastecimento('1', { ...compra, litros: null, cidade: null }).corpo).toBe('Diesel S10 · Posto Santo Antônio');
    expect(deAbastecimento('1', { ...compra, combustivel: null, posto: null }).corpo).toBe('39,6 L · Cabo de Santo Agostinho');
    expect(deAbastecimento('1', { ...compra, valor: null }).titulo).toBe('RZO3G50 abasteceu');
    expect(deAbastecimento('1', { ...compra, litros: null, combustivel: null, posto: null, cidade: null }).corpo)
      .toBe('Abastecimento registrado no cartão');
  });
});

describe('deEstorno', () => {
  it('usa o dia de Recife, e não o de UTC', () => {
    expect(deEstorno('14418', { ...compra, data_hora: '2026-10-21T02:30:00Z' })).toEqual({
      titulo: 'Abastecimento cancelado — RZO3G50',
      corpo: 'R$ 300,00 de 20/10 · o saldo foi devolvido ao cartão',
      url: `${PAINEL}?placa=RZO3G50&abastecimento=14418&cancelado=1`,
      topico: 'gpm-estorno',
    });
  });

  it('sem valor, mantém a data', () => {
    expect(deEstorno('1', { ...compra, valor: null }).corpo).toBe('Compra de 20/10 · o saldo foi devolvido ao cartão');
  });
});

describe('recargas', () => {
  it('individual', () => {
    expect(deRecarga(recarga('MAQ0003', 150, 152.36))).toEqual({
      titulo: 'MAQ0003 recebeu R$ 150,00 da gestão', corpo: 'Saldo atual: R$ 152,36', url: PAINEL, topico: 'gpm-recarga',
    });
  });

  it('lote: uma linha por cartão, em ordem de placa', () => {
    const lote = deLote([
      recarga('RZO3G50', 1234.5), recarga('MAQ0003', 200), recarga('PEX4A21', 100), recarga('KLM8B32', 180), recarga('JHG2C11', 120),
    ]);
    expect(lote).toEqual({
      titulo: '5 cartões recarregados:',
      corpo: 'JHG2C11 — R$ 120,00\nKLM8B32 — R$ 180,00\nMAQ0003 — R$ 200,00\nPEX4A21 — R$ 100,00\nRZO3G50 — R$ 1.234,50',
      url: PAINEL, topico: 'gpm-recarga',
    });
  });

  it('lote mostra até oito cartões', () => {
    const linhas = (n: number) => deLote(Array.from({ length: n }, (_, i) => recarga(`AAA${1000 + i}`, 10))).corpo.split('\n');
    expect(linhas(8)).toHaveLength(8);
    expect(linhas(8)[7]).toBe('AAA1007 — R$ 10,00');
    expect(linhas(10)).toHaveLength(9);
    expect(linhas(10)[8]).toBe('e mais 2');
  });
});
