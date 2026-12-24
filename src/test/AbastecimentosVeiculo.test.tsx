import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DadosAbastecimento } from '@/lib/abastecimentos';
import type { Abastecimento } from '@/lib/consumo';
import { dataHoraCurta } from '@/lib/formato';
import type { VehicleWithDetails } from '@/types/vehicle';

const fonte = vi.hoisted(() => ({ buscar: vi.fn() }));
vi.mock('@/lib/abastecimentos', async (original) => ({
  ...(await original<typeof import('@/lib/abastecimentos')>()), buscarAbastecimentos: fonte.buscar,
}));

import { AbastecimentosVeiculo } from '@/components/frota/AbastecimentosVeiculo';

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

const horasAtras = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const RECARGA = horasAtras(50);
const compra = (id: number, extra: Partial<Abastecimento> = {}): Abastecimento => ({
  id, placa: 'ABC1D23', data_hora: horasAtras(24 * id), posto: `POSTO ${id}`, cidade: null, combustivel: 'DIESEL', litros: 50, valor: 300,
  preco_litro: 6.25, km: 10500, km_anterior: 10000, condutor: 'Jose da Silva', cartao_numero: '6035', ...extra,
});
const dados = (extra: Partial<DadosAbastecimento> = {}, placa = 'ABC1D23'): DadosAbastecimento => ({
  compras: [1, 2, 3].map((id) => compra(id, { placa })),
  eventos: [{ id: 1, placa, em: RECARGA, saldo_anterior: 0, saldo: 400 }],
  coordenacaoPorPlaca: {}, revisoes: { [placa]: horasAtras(0) }, coleta: { ultimoSucessoEm: horasAtras(0), pendentes: 0 }, ...extra,
});
const queda = { id: 2, placa: 'ABC1D23', em: horasAtras(5), saldo_anterior: 400, saldo: 277 };

function montar({ balance = '3.000,00', plate = 'ABC1D23', ocultarSaldo = false } = {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AbastecimentosVeiculo veiculo={{ plate, balance } as unknown as VehicleWithDetails} ocultarSaldo={ocultarSaldo} />
    </QueryClientProvider>,
  );
}
const lista = async () => within(await screen.findByRole('region', { name: 'Abastecimentos' }));

describe('AbastecimentosVeiculo', () => {
  beforeEach(() => { fonte.buscar.mockReset().mockResolvedValue(dados()); });

  it('abre em 30 dias com os indicadores', async () => {
    montar();
    await lista();
    expect(screen.getByRole('button', { name: '30 dias' })).toHaveAttribute('aria-pressed', 'true');
    for (const texto of ['Consumo', 'Litros', 'Preço médio/L', 'Rendimento']) expect(screen.getAllByText(texto).length).toBeGreaterThan(0);
    expect(screen.getByText(/^R\$\s900$/)).toBeInTheDocument();
    expect(screen.getByText('150')).toBeInTheDocument();
    expect(screen.getByText('10,0 km/l')).toBeInTheDocument();
  });

  it('mostra previsão e última recarga', async () => {
    montar();
    expect(await screen.findByText('≈ 100 dias')).toBeInTheDocument();
    expect(screen.getByText(dataHoraCurta(RECARGA), { exact: false })).toHaveTextContent(/R\$\s400,00/);
  });

  it('diz quando não há saldo ou como estimar', async () => {
    montar({ balance: '0,00' });
    expect(await screen.findByText('Sem saldo')).toBeInTheDocument();
  });

  it('sem compras não estima e avisa', async () => {
    fonte.buscar.mockResolvedValue(dados({ compras: [], eventos: [] }));
    montar();
    expect(await screen.findByText('Sem estimativa')).toBeInTheDocument();
    expect(screen.getByText('Sem recarga recente')).toBeInTheDocument();
    expect(screen.getAllByText('Nenhum abastecimento no período').length).toBeGreaterThan(0);
  });

  it('equipamento não tem rendimento', async () => {
    fonte.buscar.mockResolvedValue(dados({}, 'MAQ001'));
    montar({ plate: 'MAQ001' });
    await lista();
    expect(screen.queryByText('Rendimento')).not.toBeInTheDocument();
  });

  it('compra mostra preço por litro, km e condutor, sem repetir a placa', async () => {
    montar();
    const l = await lista();
    expect(l.getAllByText(/^R\$\s6,25$/)).toHaveLength(3);
    expect(l.getAllByText('10.500')).toHaveLength(3);
    expect(l.getAllByText('Jose da Silva')).toHaveLength(3);
    expect(l.queryByText('ABC1D23')).not.toBeInTheDocument();
  });

  it('ajustes só aparecem quando existem', async () => {
    montar();
    await lista();
    expect(screen.queryByRole('region', { name: 'Ajustes de crédito' })).not.toBeInTheDocument();
  });

  it('mostra o ajuste do veículo', async () => {
    fonte.buscar.mockResolvedValue(dados({ eventos: [queda] }));
    montar();
    expect(within(await screen.findByRole('region', { name: 'Ajustes de crédito' })).getByText(/R\$\s123,00/)).toBeInTheDocument();
  });

  it('saldo oculto não vaza por previsão, recarga, ajuste nem gráfico', async () => {
    fonte.buscar.mockResolvedValue(dados({ eventos: [...dados().eventos, queda] }));
    montar({ ocultarSaldo: true });
    await lista();
    for (const texto of [/Previsão/, /recarga em/i, /Última recarga/]) expect(screen.queryByText(texto)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ajustes de crédito' })).not.toBeInTheDocument();
    expect(screen.getByText(/Total recarregado/)).toHaveTextContent(/Total recarregado: R\$\s0\./);
  });

  it('veículo ainda não consultado não aparece com consumo zero', async () => {
    fonte.buscar.mockResolvedValue(dados({ compras: [], revisoes: {} }));
    montar();
    expect(await screen.findByText('O histórico deste veículo ainda não foi carregado')).toBeInTheDocument();
    expect(screen.queryByText('Consumo')).not.toBeInTheDocument();
  });

  it('avisa quando o veículo está sem atualização', async () => {
    fonte.buscar.mockResolvedValue(dados({ revisoes: { ABC1D23: horasAtras(3) } }));
    montar();
    expect(await screen.findByText(/Veículo sem atualização há mais de 2 horas/)).toBeInTheDocument();
  });

  it('na falha avisa, sem indicadores', async () => {
    fonte.buscar.mockRejectedValue(new Error('fora do ar'));
    montar();
    expect(await screen.findByText('Não foi possível carregar os abastecimentos')).toBeInTheDocument();
    expect(screen.queryByText('Consumo')).not.toBeInTheDocument();
  });

  it('troca o período', async () => {
    fonte.buscar.mockResolvedValue(dados({ compras: [compra(1), compra(20)] }));
    montar();
    expect((await lista()).getByText('POSTO 20')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '7 dias' }));
    expect((await lista()).queryByText('POSTO 20')).not.toBeInTheDocument();
  });
});
