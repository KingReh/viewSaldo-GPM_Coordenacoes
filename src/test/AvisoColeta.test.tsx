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
    expect(screen.getByText('Os saldos deste site estão desatualizados')).toBeInTheDocument();
    expect(screen.getByText('Última atualização: hoje às 11:03')).toBeInTheDocument();
    expect(screen.getByText('Para saber o saldo de agora, fale com a GPM.')).toBeInTheDocument();
    expect(screen.queryByText(/recebe os saldos da NEO/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    expect(screen.getByText(/recebe os saldos da NEO/)).toBeInTheDocument();
  });

  it('não aparece com a coleta em dia', () => {
    const { container } = render(<AvisoColeta interrupcao={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('explica a queda da Neo e desde quando', () => {
    render(<AvisoColeta interrupcao={{ causa: 'neo', desde: hoje() }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Os saldos deste site estão desatualizados');
    expect(screen.getByText('Última atualização: hoje às 11:03')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    expect(screen.getByText('O que aconteceu?')).toBeInTheDocument();
    expect(screen.getByText(/Se o portal ou o aplicativo oficial da NEO estiver funcionando/)).toBeInTheDocument();
    // O site não verifica o portal: o aviso não pode garantir que ele, ou a transferência, funciona.
    expect(screen.getByText(/Se a NEO também estiver fora do ar, será preciso esperar ela voltar/)).toBeInTheDocument();
    expect(screen.queryByText(/funcionando normalmente/)).not.toBeInTheDocument();
    expect(screen.getByText(/este aviso some sozinho. Isso significa que você já pode confiar no saldo daqui/)).toBeInTheDocument();
  });

  it('mostra a data quando a parada não começou hoje', () => {
    render(<AvisoColeta interrupcao={{ causa: 'neo', desde: new Date(2026, 0, 5, 14, 30) }} />);
    expect(screen.getByText('Última atualização: 05/01 às 14:30')).toBeInTheDocument();
  });

  it('recolhe os detalhes, mas nunca some', () => {
    render(<AvisoColeta interrupcao={{ causa: 'neo', desde: hoje() }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Recolher detalhes' }));
    expect(screen.queryByText(/recebe os saldos da NEO/)).not.toBeInTheDocument();
    expect(screen.getByText('Os saldos deste site estão desatualizados')).toBeInTheDocument();
    expect(screen.getByText('Última atualização: hoje às 11:03')).toBeInTheDocument();
  });

  it('nas outras causas não culpa a Neo nem manda consultar a GPM pelo saldo', () => {
    const { rerender } = render(<AvisoColeta interrupcao={{ causa: 'limite', desde: hoje() }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar detalhes' }));
    expect(screen.getByText(/muitas vezes em pouco tempo/)).toBeInTheDocument();
    expect(screen.queryByText(/recebe os saldos da NEO|fale com a GPM/)).not.toBeInTheDocument();
    rerender(<AvisoColeta interrupcao={{ causa: 'interna', desde: hoje() }} />);
    expect(screen.getByText('Verifique se a sua internet está funcionando.')).toBeInTheDocument();
    expect(screen.queryByText(/NEO|fale com a GPM/)).not.toBeInTheDocument();
  });
});
