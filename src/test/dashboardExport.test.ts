import { describe, expect, it } from 'vitest';
import { montarPainel } from '@/hooks/useAbastecimentos';
import type { DashboardData } from '@/hooks/useDashboardData';
import { buildWorkbook } from '@/lib/dashboardExport';
import { criarPeriodo } from '@/lib/periodo';

const AGORA = new Date('2026-12-23T12:00:00Z');
const dashboard: Omit<DashboardData, 'isLoading'> = {
  totalVehicles: 0, ownedCount: 0, rentedCount: 0, distinctModels: 0, distinctFuelTypes: 0, distinctManufacturers: 0,
  zeroBalanceCount: 0, positiveBalanceCount: 0, byCoordination: [], byFleetType: [], byFuelType: [], byModel: [],
  byManufacturer: [], byYear: [], vehicleBalances: [],
};
const painel = (pendentes = 0) => montarPainel({
  compras: [{
    id: 1, placa: 'ABC1D23', data_hora: '2026-12-22T01:00:00Z', posto: 'POSTO X', cidade: 'RECIFE', endereco: null, bairro: null, uf: null, lat: null, lng: null, combustivel: 'GASOLINA', litros: 50,
    valor: 1300.5, preco_litro: 6, km: 1500, km_anterior: 1000, condutor: 'Jose da Silva', cartao_numero: '6035000011112222',
  }],
  eventos: [{ id: 1, placa: 'ABC1D23', em: '2026-12-20T12:00:00Z', saldo_anterior: 500, saldo: 100 }],
  coordenacaoPorPlaca: { ABC1D23: { id: 'c1', nome: 'CMA SUL', cor: '#000' } },
  revisoes: { ABC1D23: '2026-12-23T11:50:00Z' },
  coleta: { ultimoSucessoEm: AGORA.toISOString(), pendentes },
}, [], [], criarPeriodo('mes', AGORA), AGORA);
const montar = (abastecimentos: ReturnType<typeof painel> | null) =>
  buildWorkbook({ dashboard, filterLabel: 'Todas as coordenações', abastecimentos });

describe('exportação do Dashboard', () => {
  it('acrescenta consumo, abastecimentos e ajustes', () => {
    const wb = montar(painel());
    expect(wb.SheetNames.slice(-4)).toEqual(['Consumo', 'Abastecimentos', 'Ajustes de Crédito', 'Para conferir']);
    const aba = wb.Sheets['Abastecimentos'];
    expect(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'].map((c) => aba[`${c}1`].v)).toEqual([
      'Data', 'Placa', 'Coordenação', 'Combustível', 'Litros', 'Valor (R$)', 'Preço/L (R$)', 'Posto', 'Cidade', 'KM', 'Condutor', 'Cartão',
    ]);
    expect([aba.A2.v, aba.B2.v, aba.C2.v, aba.K2.v]).toEqual(['21/12/2026 22:00', 'ABC1D23', 'CMA SUL', 'Jose da Silva']);
    const ajustes = wb.Sheets['Ajustes de Crédito'];
    expect([ajustes.B2.v, ajustes.D2.v, ajustes.E2.v]).toEqual(['ABC1D23', 400, 100]);
  });

  it('cartão é texto e valores são números', () => {
    const aba = montar(painel()).Sheets['Abastecimentos'];
    expect(aba.L2).toMatchObject({ t: 's', v: '6035000011112222' });
    expect(aba.E2).toMatchObject({ t: 'n', v: 50 });
    expect(aba.F2).toMatchObject({ t: 'n', v: 1300.5 });
  });

  it('registra no arquivo que o histórico está incompleto', () => {
    const texto = (n: number) => JSON.stringify(montar(painel(n)).Sheets['Consumo']);
    expect(texto(12)).toContain('Histórico em carregamento: 12 veículo(s) pendente(s)');
    expect(texto(0)).not.toContain('Histórico em carregamento');
    expect(JSON.stringify(montar({ ...painel(), atrasados: 2 }).Sheets['Consumo'])).toContain('2 veículo(s) sem atualização há mais de 2 horas');
  });

  it('sem os abastecimentos mantém as abas atuais', () => {
    expect(montar(null).SheetNames).toEqual([
      'Resumo', 'Coordenações', 'Saldo por Veículo', 'Tipo de Frota', 'Combustível', 'Modelos', 'Fabricantes', 'Manutenção',
    ]);
  });
});
