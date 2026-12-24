import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListaAbastecimentos } from '@/components/dashboard/abastecimentos/ListaAbastecimentos';
import type { Abastecimento } from '@/lib/consumo';

const compra = (id: number, extra: Partial<Abastecimento> = {}): Abastecimento => ({
  id, placa: 'UHJ2C14', data_hora: '2026-12-22T01:00:00Z', posto: `POSTO ${id}`, endereco: 'PRESIDENTE GETULIO VARGAS', bairro: 'CENTRO',
  cidade: 'CABO DE SANTO AGOSTINHO', uf: 'PE', lat: -8.286326, lng: -35.038967, combustivel: 'Diesel S10', litros: 50, valor: 344.5,
  preco_litro: 6.89, km: 26926, km_anterior: null, condutor: 'Jose da Silva', cartao_numero: '0514193000000041', ...extra,
});
const mapas = () => document.querySelectorAll('iframe');
const larguraOriginal = window.innerWidth;

afterEach(() => {
  vi.restoreAllMocks();
  window.innerWidth = larguraOriginal;
});

describe.each([['tabela', 1280], ['celular', 375]])('detalhe do abastecimento (%s)', (_, largura) => {
  const montar = (compras: Abastecimento[], doVeiculo = false) => {
    window.innerWidth = largura;
    render(<ListaAbastecimentos compras={compras} doVeiculo={doVeiculo} />);
  };

  it.each([[false], [true]])('clicar na linha abre o mapa e os dados, e de novo fecha (doVeiculo=%s)', (doVeiculo) => {
    montar([compra(1)], doVeiculo);
    expect(mapas()).toHaveLength(0);
    const linha = screen.getByText('POSTO 1');
    fireEvent.click(linha);

    const src = new URL(screen.getByTitle<HTMLIFrameElement>('Mapa: POSTO 1').src);
    expect(src.host).toBe('www.openstreetmap.org');
    expect(src.searchParams.get('marker')).toBe('-8.286326,-35.038967');
    expect(src.searchParams.get('bbox')).toBe('-35.042967,-8.288326,-35.034967,-8.284326');
    for (const texto of ['PRESIDENTE GETULIO VARGAS', 'CENTRO · CABO DE SANTO AGOSTINHO/PE', '0514 1930 0000 0041', '26.926 km']) {
      expect(screen.getByText(texto)).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'Abrir no Google Maps' }))
      .toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=-8.286326%2C-35.038967');

    fireEvent.click(linha);
    expect(mapas()).toHaveLength(0);
  });

  it('o botão da linha alterna uma vez só e informa o estado', () => {
    montar([compra(1)]);
    const botao = screen.getByRole('button', { name: /^Detalhes do abastecimento/ });
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(botao);
    expect(botao).toHaveAttribute('aria-expanded', 'true');
  });

  it('abre um por vez, e clicar no detalhe não fecha', () => {
    montar([compra(1), compra(2)]);
    fireEvent.click(screen.getByText('POSTO 1'));
    fireEvent.click(screen.getByText('POSTO 2'));
    expect(mapas()).toHaveLength(1);
    fireEvent.click(screen.getByText('Local do abastecimento'));
    expect(screen.getByTitle('Mapa: POSTO 2')).toBeInTheDocument();
  });

  it('sem coordenadas, mostra os dados e não o mapa', () => {
    montar([compra(1, { lat: null, lng: null })]);
    fireEvent.click(screen.getByText('POSTO 1'));
    expect(screen.getByText('Localização não informada')).toBeInTheDocument();
    expect(mapas()).toHaveLength(0);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('selecionar texto da linha não abre o detalhe', () => {
    montar([compra(1)]);
    vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'POSTO' } as Selection);
    fireEvent.click(screen.getByText('POSTO 1'), { detail: 1 });
    expect(mapas()).toHaveLength(0);
  });
});
