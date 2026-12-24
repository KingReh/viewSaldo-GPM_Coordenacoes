import { describe, expect, it } from 'vitest';
import { linkRota } from '@/lib/mapa';
import { combustiveisDisponiveis, distanciaKm, postosPorPreco, type CompraPosto } from '@/lib/postos';

let id = 0;
const compra = (extra: Partial<CompraPosto> = {}): CompraPosto => ({
  id: ++id, data_hora: '2026-12-20T12:00:00Z', posto: 'POSTO A', endereco: 'RUA 1', bairro: 'CENTRO', cidade: 'RECIFE', uf: 'PE',
  lat: -8.05, lng: -34.9, combustivel: 'GASOLINA', preco_litro: 7, ...extra,
});
const RECIFE = { lat: -8.05, lng: -34.9 };

describe('postosPorPreco', () => {
  it('usa o preço mais recente, e não o menor', () => {
    const [p] = postosPorPreco([compra({ preco_litro: 6, data_hora: '2026-12-01T12:00:00Z' }), compra({ preco_litro: 7 })], 'GASOLINA', 'preco', null);
    expect(p).toMatchObject({ nome: 'POSTO A', preco: 7, regiao: 'CENTRO · RECIFE/PE', distanciaKm: null });
  });
  it('ordena por preço ou por distância; sem localização fica no fim', () => {
    const compras = [
      compra(), compra({ posto: 'POSTO B', preco_litro: 6, lat: -8.5 }), compra({ posto: 'POSTO C', preco_litro: 6.5, lat: null, lng: null }),
    ];
    expect(postosPorPreco(compras, 'GASOLINA', 'preco', null).map((p) => p.nome)).toEqual(['POSTO B', 'POSTO C', 'POSTO A']);
    expect(postosPorPreco(compras, 'GASOLINA', 'distancia', RECIFE).map((p) => p.nome)).toEqual(['POSTO A', 'POSTO B', 'POSTO C']);
  });
  it('separa postos de mesmo nome em cidades diferentes e ignora outro combustível', () => {
    const compras = [compra(), compra({ cidade: 'BARREIROS', endereco: 'RUA 2' }), compra({ combustivel: 'GNV' }), compra({ preco_litro: null, posto: 'Z' })];
    expect(postosPorPreco(compras, 'GASOLINA', 'preco', null)).toHaveLength(2);
  });
});

it('combustíveis do mais comprado para o menos', () => {
  expect(combustiveisDisponiveis([compra({ combustivel: 'GNV' }), compra(), compra(), compra({ combustivel: null })])).toEqual(['GASOLINA', 'GNV']);
});

it('distância em linha reta: um grau de latitude são cerca de 111 km', () => {
  expect(distanciaKm(RECIFE, { ...RECIFE, lat: -9.05 })).toBeCloseTo(111.2, 1);
  expect(distanciaKm(RECIFE, RECIFE)).toBe(0);
});

it('a rota leva só o destino', () => {
  expect(linkRota(RECIFE)).toBe('https://www.google.com/maps/dir/?api=1&destination=-8.05%2C-34.9');
});
