import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format, parseISO, differenceInDays } from 'date-fns';

import type { DashboardData } from '@/hooks/useDashboardData';
import type { PainelAbastecimentos } from '@/hooks/useAbastecimentos';
import { dataHoraCompleta } from '@/lib/formato';
import { diaRecife } from '@/lib/periodo';
import type { VehicleMaintenance } from '@/hooks/useVehicleMaintenance';

export type CoordinationMap = Record<string, string>;

interface ExportOptions {
  dashboard: Omit<DashboardData, 'isLoading'>;
  filterLabel: string;
  maintenance?: VehicleMaintenance[];
  coordinationMap?: CoordinationMap;
  /** Ausente quando a leitura falhou: o arquivo sai sem estas seções. */
  abastecimentos?: PainelAbastecimentos | null;
}

type Celula = string | number | null;

const COMPRA_HEADERS = ['Data', 'Placa', 'Coordenação', 'Combustível', 'Litros', 'Valor (R$)', 'Preço/L (R$)', 'Posto', 'Cidade', 'KM', 'Condutor', 'Cartão'];
const AJUSTE_HEADERS = ['Data', 'Placa', 'Coordenação', 'Valor (R$)', 'Saldo após (R$)'];

const CONFERENCIA_HEADERS = ['Data', 'Placa', 'Coordenação', 'Valor (R$)', 'Posto', 'Condutor', 'Motivo'];

function linhasConsumo(p: PainelAbastecimentos): Celula[][] {
  const dia = (d: Date) => diaRecife(d).split('-').reverse().join('/');
  return [
    ['Período', `${p.periodo.rotulo}: ${dia(p.periodo.inicio)} a ${dia(new Date(p.periodo.fim.getTime() - 1))}`],
    ...(p.pendentes > 0 ? [['Atenção', `Histórico em carregamento: ${p.pendentes} veículo(s) pendente(s)`]] : []),
    ...(p.atrasados > 0 ? [['Atenção', `${p.atrasados} veículo(s) sem atualização há mais de 2 horas`]] : []),
    ['Consumo (R$)', p.totais.consumo],
    ['Compras', p.totais.compras],
    ['Litros', Number(p.totais.litros.toFixed(2))],
    ['Preço médio por litro (R$)', p.totais.precoMedio === null ? null : Number(p.totais.precoMedio.toFixed(3))],
    ['Recarregado (R$), desde 26/11/2026', p.recarregado],
    ['Saldo total atual (R$)', Number(p.saldoTotal.toFixed(2))],
    ['Veículos abaixo de R$ 100', p.saldoBaixo],
  ];
}

const coordenacaoDe = (p: PainelAbastecimentos, placa: string) => p.coordenacaoPorPlaca[placa]?.nome ?? 'Sem coordenação';

function linhasCompras(p: PainelAbastecimentos): Celula[][] {
  return p.compras.map((c) => [
    dataHoraCompleta(c.data_hora), c.placa, coordenacaoDe(p, c.placa), c.combustivel, c.litros, c.valor, c.preco_litro,
    c.posto, c.cidade, c.km, c.condutor, c.cartao_numero,
  ]);
}

function linhasAjustes(p: PainelAbastecimentos): Celula[][] {
  return p.ajustes.map((a) => [dataHoraCompleta(a.em), a.placa, coordenacaoDe(p, a.placa), a.valor, a.saldo]);
}

function linhasConferencia(p: PainelAbastecimentos): Celula[][] {
  return p.conferencia.map(({ compra: c, motivos }) => [
    dataHoraCompleta(c.data_hora), c.placa, coordenacaoDe(p, c.placa), c.valor, c.posto, c.condutor, motivos.map((m) => m.texto).join('; '),
  ]);
}

const MAINT_HEADERS = [
  'Placa',
  'Coordenação',
  'Modelo',
  'Tipo Frota',
  'OS',
  'Problemas Identificados',
  'Data Solicitação',
  'Atendimento GAD',
  'Entrada Oficina',
  'Dias na Oficina',
];

function fmtDate(date: string | null): string {
  if (!date) return '—';
  try { return format(parseISO(date), 'dd/MM/yyyy'); } catch { return '—'; }
}

function daysLabel(entryDate: string | null): string {
  if (!entryDate) return 'Aguardando';
  const days = differenceInDays(new Date(), parseISO(entryDate));
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

function buildMaintRows(records: VehicleMaintenance[], coordMap: CoordinationMap = {}): string[][] {
  return records.map((r) => [
    r.plate,
    coordMap[r.plate] ?? '—',
    r.model ?? '—',
    r.fleet_type ?? '—',
    r.os_number ? String(r.os_number) : '—',
    r.identified_problems || '—',
    fmtDate(r.requested_date),
    fmtDate(r.gad_service_date),
    fmtDate(r.workshop_entry_date),
    daysLabel(r.workshop_entry_date),
  ]);
}

export function buildWorkbook(opts: ExportOptions) {
  const { dashboard, filterLabel } = opts;
  const wb = XLSX.utils.book_new();

  // Sheet 1: Resumo
  const summaryData = [
    ['Painel de Inteligência - Frota'],
    ['Filtro aplicado:', filterLabel],
    ['Data de exportação:', new Date().toLocaleString('pt-BR')],
    [],
    ['Métrica', 'Valor'],
    ['Total de Veículos', dashboard.totalVehicles],
    ['Próprios', dashboard.ownedCount],
    ['Locados', dashboard.rentedCount],
    ['Modelos Distintos', dashboard.distinctModels],
    ['Tipos de Combustível', dashboard.distinctFuelTypes],
    ['Fabricantes Distintos', dashboard.distinctManufacturers],
    ['Saldo Zero', dashboard.zeroBalanceCount],
    ['Saldo Positivo', dashboard.positiveBalanceCount],
  ];
  const wsResumo = XLSX.utils.aoa_to_sheet(summaryData);
  wsResumo['!cols'] = [{ wch: 25 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo');

  // Sheet 2: Coordenações
  const coordHeader = ['Coordenação', 'Veículos', 'Saldo Total (R$)'];
  const coordRows = dashboard.byCoordination.map(c => [
    c.name,
    c.count,
    c.totalBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
  ]);
  const wsCoord = XLSX.utils.aoa_to_sheet([coordHeader, ...coordRows]);
  wsCoord['!cols'] = [{ wch: 30 }, { wch: 12 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsCoord, 'Coordenações');

  // Sheet 3: Saldo por Veículo
  const balHeader = ['Unidade', 'Placa', 'Saldo Atual'];
  const balRows = dashboard.vehicleBalances.map(v => [
    v.coordination,
    v.plate,
    v.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
  ]);
  const wsBal = XLSX.utils.aoa_to_sheet([balHeader, ...balRows]);
  wsBal['!cols'] = [{ wch: 30 }, { wch: 14 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsBal, 'Saldo por Veículo');

  // Sheet 4: Tipo de Frota
  const fleetHeader = ['Tipo de Frota', 'Quantidade'];
  const fleetRows = dashboard.byFleetType.map(f => [f.name, f.count]);
  const wsFleet = XLSX.utils.aoa_to_sheet([fleetHeader, ...fleetRows]);
  wsFleet['!cols'] = [{ wch: 20 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsFleet, 'Tipo de Frota');

  // Sheet 5: Combustível
  const fuelHeader = ['Combustível', 'Quantidade'];
  const fuelRows = dashboard.byFuelType.map(f => [f.name, f.count]);
  const wsFuel = XLSX.utils.aoa_to_sheet([fuelHeader, ...fuelRows]);
  wsFuel['!cols'] = [{ wch: 20 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsFuel, 'Combustível');

  // Sheet 6: Modelos
  const modelHeader = ['Modelo', 'Quantidade'];
  const modelRows = dashboard.byModel.map(m => [m.name, m.count]);
  const wsModel = XLSX.utils.aoa_to_sheet([modelHeader, ...modelRows]);
  wsModel['!cols'] = [{ wch: 30 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsModel, 'Modelos');

  // Sheet 7: Fabricantes
  const mfrHeader = ['Fabricante', 'Quantidade'];
  const mfrRows = dashboard.byManufacturer.map(m => [m.name, m.count]);
  const wsMfr = XLSX.utils.aoa_to_sheet([mfrHeader, ...mfrRows]);
  wsMfr['!cols'] = [{ wch: 25 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsMfr, 'Fabricantes');

  // Sheet 8: Manutenção (já filtrada pela coordenação no caller)
  const maintenance = opts.maintenance ?? [];
  const coordMap = opts.coordinationMap ?? {};
  const maintRows = buildMaintRows(maintenance, coordMap);
  const wsMaint = XLSX.utils.aoa_to_sheet([MAINT_HEADERS, ...maintRows]);
  wsMaint['!cols'] = [
    { wch: 12 }, { wch: 20 }, { wch: 20 }, { wch: 12 }, { wch: 8 },
    { wch: 40 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMaint, 'Manutenção');

  if (opts.abastecimentos) {
    const anexar = (nome: string, linhas: Celula[][], larguras: number[]) => {
      const ws = XLSX.utils.aoa_to_sheet(linhas);
      ws['!cols'] = larguras.map((wch) => ({ wch }));
      XLSX.utils.book_append_sheet(wb, ws, nome);
    };
    anexar('Consumo', [['Métrica', 'Valor'], ...linhasConsumo(opts.abastecimentos)], [36, 44]);
    anexar('Abastecimentos', [COMPRA_HEADERS, ...linhasCompras(opts.abastecimentos)], [18, 10, 20, 16, 10, 12, 12, 36, 20, 10, 30, 22]);
    anexar('Ajustes de Crédito', [AJUSTE_HEADERS, ...linhasAjustes(opts.abastecimentos)], [18, 10, 20, 14, 16]);
    anexar('Para conferir', [CONFERENCIA_HEADERS, ...linhasConferencia(opts.abastecimentos)], [18, 10, 20, 12, 36, 30, 80]);
  }

  return wb;
}

export function exportToXLSX(opts: ExportOptions) {
  const wb = buildWorkbook(opts);
  XLSX.writeFile(wb, `dashboard-frota-${Date.now()}.xlsx`);
}

export function exportToODS(opts: ExportOptions) {
  const wb = buildWorkbook(opts);
  XLSX.writeFile(wb, `dashboard-frota-${Date.now()}.ods`, { bookType: 'ods' });
}

export async function exportToPDF(opts: ExportOptions) {
  const { dashboard, filterLabel } = opts;
  const doc = new jsPDF('landscape', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Painel de Inteligência - Frota', pageWidth / 2, 15, { align: 'center' });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(120);
  doc.text(`Filtro: ${filterLabel}  |  Exportado em ${new Date().toLocaleString('pt-BR')}`, pageWidth / 2, 22, { align: 'center' });
  doc.setTextColor(0);

  // Summary cards
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Resumo', 14, 32);

  autoTable(doc, {
    startY: 35,
    head: [['Métrica', 'Valor']],
    body: [
      ['Total de Veículos', String(dashboard.totalVehicles)],
      ['Próprios', String(dashboard.ownedCount)],
      ['Locados', String(dashboard.rentedCount)],
      ['Modelos Distintos', String(dashboard.distinctModels)],
      ['Tipos de Combustível', String(dashboard.distinctFuelTypes)],
      ['Fabricantes Distintos', String(dashboard.distinctManufacturers)],
      ['Saldo Zero', String(dashboard.zeroBalanceCount)],
      ['Saldo Positivo', String(dashboard.positiveBalanceCount)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 14, right: pageWidth / 2 + 5 },
  });

  // Coordenações table (right side)
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Coordenações', pageWidth / 2 + 5, 32);

  autoTable(doc, {
    startY: 35,
    head: [['Coordenação', 'Veículos', 'Saldo Total (R$)']],
    body: dashboard.byCoordination.map(c => [
      c.name,
      String(c.count),
      c.totalBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    margin: { left: pageWidth / 2 + 5, right: 14 },
  });

  // Page 2: Fleet type + Fuel type
  doc.addPage();

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Tipo de Frota', 14, 15);

  autoTable(doc, {
    startY: 18,
    head: [['Tipo', 'Quantidade']],
    body: dashboard.byFleetType.map(f => [f.name, String(f.count)]),
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 14, right: pageWidth / 2 + 5 },
  });

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Combustível', pageWidth / 2 + 5, 15);

  autoTable(doc, {
    startY: 18,
    head: [['Combustível', 'Quantidade']],
    body: dashboard.byFuelType.map(f => [f.name, String(f.count)]),
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: pageWidth / 2 + 5, right: 14 },
  });

  // Page 3: Models + Manufacturers
  doc.addPage();

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Modelos', 14, 15);

  autoTable(doc, {
    startY: 18,
    head: [['Modelo', 'Quantidade']],
    body: dashboard.byModel.map(m => [m.name, String(m.count)]),
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 14, right: pageWidth / 2 + 5 },
  });

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Fabricantes', pageWidth / 2 + 5, 15);

  autoTable(doc, {
    startY: 18,
    head: [['Fabricante', 'Quantidade']],
    body: dashboard.byManufacturer.map(m => [m.name, String(m.count)]),
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: pageWidth / 2 + 5, right: 14 },
  });

  // Page 4: Saldo por Veículo
  doc.addPage();

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Saldo por Veículo', pageWidth / 2, 15, { align: 'center' });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(120);
  doc.text(`Total de veículos: ${dashboard.vehicleBalances.length}`, pageWidth / 2, 21, { align: 'center' });
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 25,
    head: [['Unidade', 'Placa', 'Saldo Atual (R$)']],
    body: dashboard.vehicleBalances.map(v => [
      v.coordination,
      v.plate,
      v.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 2: { halign: 'right' } },
    margin: { left: 14, right: 14 },
    didParseCell: (data) => {
      // Highlight zero/negative balances in red
      if (data.section === 'body' && data.column.index === 2) {
        const raw = dashboard.vehicleBalances[data.row.index];
        if (raw && raw.balance <= 0) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  // Page 5: Manutenção
  const maintenance = opts.maintenance ?? [];
  const coordMap = opts.coordinationMap ?? {};
  if (maintenance.length > 0) {
    doc.addPage();
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('GPM Manutenção', pageWidth / 2, 15, { align: 'center' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120);
    doc.text(
      `${maintenance.length} veículo(s) em manutenção  |  Filtro: ${filterLabel}`,
      pageWidth / 2, 21, { align: 'center' }
    );
    doc.setTextColor(0);

    autoTable(doc, {
      startY: 26,
      head: [MAINT_HEADERS],
      body: buildMaintRows(maintenance, coordMap),
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 28 },
        4: { halign: 'center', cellWidth: 12 },
        5: { cellWidth: 50 },
        6: { halign: 'center', cellWidth: 22 },
        7: { halign: 'center', cellWidth: 22 },
        8: { halign: 'center', cellWidth: 22 },
        9: { halign: 'center', cellWidth: 20 },
      },
      margin: { left: 10, right: 10 },
    });
  }

  // Abastecimentos: consumo, compras e ajustes do período
  if (opts.abastecimentos) {
    const painel = opts.abastecimentos;
    const texto = (v: string | number | null) =>
      (v === null ? '—' : typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) : v);
    const secao = (titulo: string, head: string[], body: Celula[][], fontSize: number) => {
      doc.addPage();
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(titulo, pageWidth / 2, 15, { align: 'center' });
      autoTable(doc, {
        startY: 22,
        head: [head],
        body: body.length > 0 ? body.map((linha) => linha.map(texto)) : [['Nenhum registro no período']],
        theme: 'striped',
        headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize },
        bodyStyles: { fontSize },
        margin: { left: 14, right: 14 },
      });
    };
    secao(`Consumo — ${painel.periodo.rotulo}`, ['Métrica', 'Valor'], linhasConsumo(painel), 9);
    secao('Abastecimentos', COMPRA_HEADERS, linhasCompras(painel), 7);
    secao('Ajustes de Crédito', AJUSTE_HEADERS, linhasAjustes(painel), 9);
    secao('Abastecimentos para conferir', CONFERENCIA_HEADERS, linhasConferencia(painel), 7);
  }

  doc.save(`dashboard-frota-${Date.now()}.pdf`);
}
