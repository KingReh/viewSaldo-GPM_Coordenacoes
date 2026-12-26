import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AvisoColeta } from '@/components/layout/AvisoColeta';

const hoje = () => {
  const d = new Date();
  d.setHours(11, 3, 0, 0);
  return d;
};

const larguraPadrao = window.innerWidth;

describe('AvisoColeta', () => {
  afterEach(() => {
    window.innerWidth = larguraPadrao;
  });

  it.each([390, 768, 1920])('em %i px começa recolhida, com o título e o horário à vista', (largura) => {
    window.innerWidth = largura;
    render(<AvisoColeta interrupcao={{ causa: 'neo', desde: hoje() }} />);
    expect(screen.getByText('A NEO está temporariamente indisponível')).toBeInTheDocument();
    expect(screen.getByText('Parada desde 11:03')).toBeInTheDocument();
    expect(screen.queryByText(/coletados automaticamente/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    expect(screen.getByText(/coletados automaticamente/)).toBeInTheDocument();
  });

  it('não aparece com a coleta em dia', () => {
    const { container } = render(<AvisoColeta interrupcao={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('explica a queda da Neo e desde quando', () => {
    render(<AvisoColeta interrupcao={{ causa: 'neo', desde: hoje() }} />);
    expect(screen.getByRole('status')).toHaveTextContent('A NEO está temporariamente indisponível');
    expect(screen.getByText('Parada desde 11:03')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    expect(screen.getByText(/coletados automaticamente do sistema da NEO a cada minuto/)).toBeInTheDocument();
    expect(screen.getByText('Não é necessário realizar nenhuma ação.')).toBeInTheDocument();
    expect(screen.getByText(/este aviso desaparecerá automaticamente/)).toBeInTheDocument();
  });

  it('mostra a data quando a parada não começou hoje', () => {
    render(<AvisoColeta interrupcao={{ causa: 'neo', desde: new Date(2026, 0, 5, 14, 30) }} />);
    expect(screen.getByText('Parada desde 05/01 às 14:30')).toBeInTheDocument();
  });

  it('recolhe os detalhes, mas nunca some', () => {
    render(<AvisoColeta interrupcao={{ causa: 'neo', desde: hoje() }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Recolher detalhes' }));
    expect(screen.queryByText(/coletados automaticamente/)).not.toBeInTheDocument();
    expect(screen.getByText('A NEO está temporariamente indisponível')).toBeInTheDocument();
    expect(screen.getByText('Parada desde 11:03')).toBeInTheDocument();
  });

  it('nas outras causas não diz que a Neo está fora do ar', () => {
    const { rerender } = render(<AvisoColeta interrupcao={{ causa: 'limite', desde: hoje() }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    expect(screen.getByText('A NEO está limitando as consultas')).toBeInTheDocument();
    expect(screen.queryByText(/indisponível|fora do ar/)).not.toBeInTheDocument();
    rerender(<AvisoColeta interrupcao={{ causa: 'interna', desde: hoje() }} />);
    expect(screen.getByText('Atualização dos saldos interrompida')).toBeInTheDocument();
    expect(screen.queryByText(/indisponível|fora do ar/)).not.toBeInTheDocument();
  });
});
