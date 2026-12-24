import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PainelAbastecimentos } from '@/components/dashboard/abastecimentos/PainelAbastecimentos';
import { montarPainel } from '@/hooks/useAbastecimentos';
import type { DadosAbastecimento } from '@/lib/abastecimentos';
import type { Abastecimento } from '@/lib/consumo';
import { criarPeriodo, type PeriodoId } from '@/lib/periodo';

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

const AGORA = new Date('2026-12-23T12:00:00Z');
const compra = (id: number, extra: Partial<Abastecimento> = {}): Abastecimento => ({
  id, placa: 'ABC1D23', data_hora: '2026-12-22T01:00:00Z', posto: 'POSTO BOA VIAGEM', cidade: 'RECIFE', endereco: null, bairro: null, uf: null, lat: null, lng: null, combustivel: 'GASOLINA',
  litros: 50, valor: 300, preco_litro: 6, km: null, km_anterior: null, condutor: 'Jose da Silva', cartao_numero: '6035000011112222', ...extra,
});
const painel = (d: Partial<DadosAbastecimento> = {}, periodo: PeriodoId = 'mes') => montarPainel({
  compras: [compra(1)], eventos: [], coordenacaoPorPlaca: {}, revisoes: {},
  coleta: { ultimoSucessoEm: AGORA.toISOString(), pendentes: 0 }, ...d,
}, [], [], criarPeriodo(periodo, AGORA), AGORA);

function montar(props: Partial<Parameters<typeof PainelAbastecimentos>[0]> = {}) {
  const onPeriodo = vi.fn();
  render(<PainelAbastecimentos painel={painel()} isLoading={false} isError={false} porAno={[{ name: '2024', count: 3 }]}
    periodoId="mes" onPeriodo={onPeriodo} {...props} />);
  return { onPeriodo };
}

describe('PainelAbastecimentos', () => {
  it('na falha avisa e mantém o seletor', () => {
    montar({ painel: null, isError: true });
    expect(screen.getByText('Não foi possível carregar os abastecimentos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '7 dias' })).toBeInTheDocument();
  });

  it('informa a carga em andamento', () => {
    montar({ painel: painel({ coleta: { ultimoSucessoEm: null, pendentes: 12 } }) });
    expect(screen.getByText('Histórico em carregamento: faltam 12 veículos')).toBeInTheDocument();
  });

  it('usa o singular para um veículo', () => {
    montar({ painel: painel({ coleta: { ultimoSucessoEm: null, pendentes: 1 } }) });
    expect(screen.getByText('Histórico em carregamento: falta 1 veículo')).toBeInTheDocument();
  });

  it('sem compras mostra mensagem, e não gráfico vazio', () => {
    montar({ painel: painel({ compras: [] }) });
    expect(screen.getAllByText('Nenhum abastecimento no período').length).toBeGreaterThan(0);
  });

  it('acusa dados desatualizados', () => {
    montar({ painel: painel({ coleta: { ultimoSucessoEm: '2026-12-23T10:00:00Z', pendentes: 0 } }) });
    expect(screen.getByText('Abastecimentos desatualizados')).toBeInTheDocument();
  });

  it('avisa quando há veículos sem atualização', () => {
    montar({ painel: { ...painel(), atrasados: 2 } });
    expect(screen.getByText('2 veículos sem atualização há mais de 2 horas: os números podem estar incompletos')).toBeInTheDocument();
  });

  it('a compra mostra data de Recife, placa, posto, condutor e cartão', () => {
    montar();
    const lista = within(screen.getByRole('region', { name: 'Últimos abastecimentos' }));
    for (const texto of ['21/12 22:00', 'ABC1D23', 'POSTO BOA VIAGEM', 'Jose da Silva', '6035000011112222']) {
      expect(lista.getByText(texto)).toBeInTheDocument();
    }
  });

  it('abre a lista de 20 em 20', () => {
    montar({ painel: painel({ compras: Array.from({ length: 25 }, (_, i) => compra(i + 1, { condutor: `Condutor ${i}` })) }) });
    expect(screen.getAllByText(/^Condutor /)).toHaveLength(20);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mais 5' }));
    expect(screen.getAllByText(/^Condutor /)).toHaveLength(25);
  });

  it('mostra todos os anos da frota', () => {
    montar({ porAno: Array.from({ length: 13 }, (_, i) => ({ name: String(2014 + i), count: 1 })) });
    const bloco = within(screen.getByRole('region', { name: 'Frota por ano' }));
    expect(bloco.getByText('2026')).toBeInTheDocument();
    expect(bloco.queryByText(/maiores de/)).not.toBeInTheDocument();
  });

  it('troca o período', () => {
    const { onPeriodo } = montar();
    expect(screen.getByRole('button', { name: 'Mês atual' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '7 dias' }));
    expect(onPeriodo).toHaveBeenCalledWith('7d');
  });

  it('avisa quando o período começa antes do registro de saldos', () => {
    montar({ painel: painel({}, 'mes-anterior') });
    expect(screen.getByText('Recargas e ajustes disponíveis desde 26/11/2026')).toBeInTheDocument();
  });

  it('não avisa quando o período está todo coberto', () => {
    montar();
    expect(screen.queryByText(/Recargas e ajustes disponíveis/)).not.toBeInTheDocument();
  });

  it('lista o que conferir, com motivo e filtro', () => {
    montar({ painel: painel({ compras: [
      compra(1, { km: 900, km_anterior: 1000 }),
      compra(2, { placa: 'XYZ9A87' }),
      compra(3, { placa: 'XYZ9A87', data_hora: '2026-12-22T02:00:00Z' }),
    ] }) });
    const bloco = within(screen.getByRole('region', { name: 'Para conferir' }));
    expect(bloco.getByText('Hodômetro voltou de 1.000 para 900 km')).toBeInTheDocument();
    fireEvent.click(bloco.getByRole('button', { name: 'Compras próximas 1' }));
    expect(bloco.getByText('Segunda compra em 1 h')).toBeInTheDocument();
    expect(bloco.queryByText(/voltou/)).not.toBeInTheDocument();
    fireEvent.click(bloco.getByRole('button', { name: /XYZ9A87/ }));
    expect(bloco.getByText('Local do abastecimento')).toBeInTheDocument();
  });
});
