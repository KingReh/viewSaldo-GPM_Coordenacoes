import { useState } from 'react';
import { Car, Truck, Fuel, Wrench, Factory, LayoutGrid, BarChart3, AlertTriangle, CircleDollarSign, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useAbastecimentos } from '@/hooks/useAbastecimentos';
import type { PeriodoId } from '@/lib/periodo';
import { useCoordinations } from '@/hooks/useCoordinations';
import { useVehicles } from '@/hooks/useVehicles';
import { FabMenu } from '@/components/frota/FabMenu';
import { DrivingTipsToast } from '@/components/ui/DrivingTipsToast';
import { EndOfMonthAlert } from '@/components/ui/EndOfMonthAlert';
import { CoordinationFilters } from '@/components/frota/CoordinationFilters';
import { StatCard } from '@/components/dashboard/StatCard';
import { FleetTypeChart } from '@/components/dashboard/FleetTypeChart';
import { FuelTypeChart } from '@/components/dashboard/FuelTypeChart';
import { CoordinationBarChart } from '@/components/dashboard/CoordinationBarChart';
import { ModelBarChart } from '@/components/dashboard/ModelBarChart';
import { ManufacturerBarChart } from '@/components/dashboard/ManufacturerBarChart';
import { CoordinationBalanceLineChart } from '@/components/dashboard/CoordinationBalanceLineChart';
import { PainelAbastecimentos } from '@/components/dashboard/abastecimentos/PainelAbastecimentos';
import { DetailTable } from '@/components/dashboard/DetailTable';
import { Skeleton } from '@/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { exportToXLSX, exportToODS, exportToPDF } from '@/lib/dashboardExport';
import { useVehicleMaintenance } from '@/hooks/useVehicleMaintenance';
import { toast } from 'sonner';
import { AvisoColeta } from '@/components/layout/AvisoColeta';
import { SyncStatus } from '@/components/layout/SyncStatus';
import { Footer } from '@/components/layout/Footer';
import { ThemeToggleButton } from '@/components/theme/ThemeToggleButton';
import { NavSecoes } from '@/components/layout/NavSecoes';
import { ACOES_DA_BARRA, BARRA_LATERAL, BOTAO_DA_BARRA, RECUO_DA_BARRA } from '@/components/layout/barraLateral';
import { SmoothScrollContainer } from '@/components/layout/SmoothScrollContainer';
import { Parallax, RevealOnScroll } from '@/components/layout/Parallax';

function DashboardPage() {
  const [selectedCoordinations, setSelectedCoordinations] = useState<string[]>([]);
  const { data: coordinations = [] } = useCoordinations();
  const { data: vehicles = [], undefinedVehicles, lastUpdated, isOutdated, interrupcao, isSuccess: isSynced } = useVehicles({ selectedCoordinations, enableRealtime: true });
  const dashboard = useDashboardData(selectedCoordinations);
  const [periodoId, setPeriodoId] = useState<PeriodoId>('mes');
  const abastecimentos = useAbastecimentos(selectedCoordinations, periodoId);
  const { records: maintenanceRecords, isError: manutencaoFalhou } = useVehicleMaintenance();

  const handleToggle = (id: string) => {
    setSelectedCoordinations(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const filterLabel = selectedCoordinations.length === 0
    ? 'Todas as coordenações'
    : coordinations
        .filter(c => selectedCoordinations.includes(c.id))
        .map(c => c.name)
        .join(', ');

  // Filter maintenance records by selected coordinations (centralized rule)
  const filteredMaintenance = (() => {
    if (selectedCoordinations.length === 0) return maintenanceRecords;
    const allowed = new Set(
      vehicles
        .filter(v => v.coordination && selectedCoordinations.includes(v.coordination.id))
        .map(v => v.plate)
    );
    return maintenanceRecords.filter(r => allowed.has(r.plate));
  })();

  // Map plate -> coordination name for export labelling
  const coordinationMap: Record<string, string> = {};
  vehicles.forEach(v => {
    if (v.coordination) coordinationMap[v.plate] = v.coordination.name;
  });

  const handleExport = async (format: 'xlsx' | 'ods' | 'pdf') => {
    const exportOpts = {
      dashboard,
      filterLabel,
      maintenance: filteredMaintenance,
      coordinationMap,
      abastecimentos: abastecimentos.painel,
    };
    try {
      toast.loading('Gerando arquivo...', { id: 'export' });
      if (format === 'xlsx') exportToXLSX(exportOpts);
      else if (format === 'ods') exportToODS(exportOpts);
      else await exportToPDF(exportOpts);
      const ausentes = [!abastecimentos.painel && 'os abastecimentos', manutencaoFalhou && 'a manutenção'].filter(Boolean);
      if (ausentes.length === 0) toast.success('Arquivo exportado com sucesso!', { id: 'export' });
      else toast.warning(`Exportado sem ${ausentes.join(' e ')}: não foi possível carregar`, { id: 'export' });
    } catch (err) {
      console.error(err);
      toast.error('Erro ao exportar. Tente novamente.', { id: 'export' });
    }
  };

  if (dashboard.isLoading) {
    return (
      <div className="min-h-screen bg-background mesh-bg p-4 pt-20 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  const coordTableRows = dashboard.byCoordination.map(c => ({
    name: c.name,
    count: c.count,
    balance: `R$ ${c.totalBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
  }));

  const modelTableRows = dashboard.byModel.map(m => ({
    name: m.name,
    count: m.count,
  }));

  const mfrTableRows = dashboard.byManufacturer.map(m => ({
    name: m.name,
    count: m.count,
  }));

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Background with subtle parallax depth */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div data-speed="0.8" className="absolute inset-0 mesh-bg will-change-transform" />
        <div
          id="dashboard-grid-overlay"
          data-speed="0.85"
          className="absolute inset-0 opacity-[0.16] bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none will-change-transform"
        />
      </div>

      {/* Fixed Header */}
      <header className={cn("fixed top-0 left-0 right-0 h-[calc(4rem+env(safe-area-inset-top,0px))] pt-safe z-50 px-2 md:px-6 flex items-center justify-between gap-2 glass-panel border-b border-border/60", BARRA_LATERAL)}>
        <div className="flex items-center gap-2 sm:gap-4 lg:gap-2 min-w-0">
          <div className="hidden sm:flex shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/60 items-center justify-center shadow-lg shadow-primary/20">
            <BarChart3 aria-hidden className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-base max-[359px]:text-sm sm:text-lg font-bold tracking-tight leading-none text-foreground">
              Dashboard
            </h1>
            <span className="text-[10px] text-muted-foreground uppercase sm:tracking-wider font-mono whitespace-nowrap max-[374px]:hidden">
              Painel de Inteligência
            </span>
          </div>
        </div>

        {/* Export + Theme + Sync Status */}
        <div className={cn("flex items-center gap-2 shrink-0", ACOES_DA_BARRA)}>
          {/* Theme Selector */}
          <ThemeToggleButton showLabel={true} className={cn(BOTAO_DA_BARRA, "lg:order-1 lg:mt-auto")} />

          <NavSecoes />

          {/* Export button - desktop only, in the sidebar */}
          <div className="hidden lg:block">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 w-full justify-start gap-2 px-4 border-border/40 bg-surface-overlay/50 hover:bg-surface-interactive text-foreground text-xs" data-guia="exportar-dashboard"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44" data-guia="exportar-lista">
                <DropdownMenuItem onClick={() => handleExport('xlsx')} className="gap-2 cursor-pointer">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                  Exportar XLSX
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('ods')} className="gap-2 cursor-pointer">
                  <FileSpreadsheet className="w-4 h-4 text-blue-500" />
                  Exportar ODS
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('pdf')} className="gap-2 cursor-pointer">
                  <FileText className="w-4 h-4 text-red-500" />
                  Exportar PDF
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="lg:order-2 lg:pt-2">
            <SyncStatus isSynced={isSynced} isOutdated={isOutdated} lastUpdated={lastUpdated} />
          </div>
        </div>
      </header>

      {/* Smooth Scroll Content Area */}
      <SmoothScrollContainer contentKey={selectedCoordinations.join(',')} className={`relative z-10 ${RECUO_DA_BARRA}`}>
        <main className="pt-[calc(5rem+env(safe-area-inset-top,0px))] lg:pt-8 pb-10 px-2 md:px-6 lg:px-8 max-w-[1400px] mx-auto space-y-4 md:space-y-6 w-full">
          {/* End of month alert */}
          <EndOfMonthAlert />
          <AvisoColeta interrupcao={interrupcao} />
          {/* Filters + Export (mobile) */}
          <div className="flex items-center gap-2 flex-wrap">
            <CoordinationFilters
              coordinations={coordinations}
              selectedIds={selectedCoordinations}
              onToggle={handleToggle}
              onClear={() => setSelectedCoordinations([])}
              onSelectAll={(ids) => setSelectedCoordinations(ids)}
            />
            {/* Export button - mobile and tablet, next to filters */}
            <div className="lg:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 gap-2 px-2 sm:px-4 border-white/10 bg-black/40 backdrop-blur-md text-muted-foreground hover:bg-white/5 text-xs sm:text-sm" data-guia="exportar-dashboard"
                  >
                    <Download className="w-4 h-4" />
                    Exportar
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44" data-guia="exportar-lista">
                  <DropdownMenuItem onClick={() => handleExport('xlsx')} className="gap-2 cursor-pointer">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                    Exportar XLSX
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport('ods')} className="gap-2 cursor-pointer">
                    <FileSpreadsheet className="w-4 h-4 text-blue-500" />
                    Exportar ODS
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport('pdf')} className="gap-2 cursor-pointer">
                    <FileText className="w-4 h-4 text-red-500" />
                    Exportar PDF
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <PainelAbastecimentos
            {...abastecimentos}
            porAno={dashboard.byYear}
            periodoId={periodoId}
            onPeriodo={setPeriodoId}
          />

          {/* Stat Cards */}
          <RevealOnScroll delay={0.05} yOffset={16}>
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2 md:gap-4" data-guia="dash-resumo">
              <StatCard label="Total de Veículos" value={dashboard.totalVehicles} icon={Car} delay={0} tooltip="Quantidade total de veículos cadastrados na frota." />
              <StatCard label="Próprios" value={dashboard.ownedCount} icon={Truck} accentColor="hsl(207, 100%, 35%)" delay={50} tooltip="Veículos que são patrimônio próprio da empresa." />
              <StatCard label="Locados" value={dashboard.rentedCount} icon={Truck} accentColor="hsl(190, 100%, 50%)" delay={100} tooltip="Veículos alugados de terceiros para uso da frota." />
              <StatCard label="Modelos" value={dashboard.distinctModels} icon={LayoutGrid} accentColor="hsl(207, 80%, 50%)" delay={150} tooltip="Quantidade de modelos distintos presentes na frota." />
              <StatCard label="Combustíveis" value={dashboard.distinctFuelTypes} icon={Fuel} accentColor="hsl(25, 95%, 53%)" delay={200} tooltip="Tipos diferentes de combustível utilizados pela frota." />
              <StatCard label="Fabricantes" value={dashboard.distinctManufacturers} icon={Factory} accentColor="hsl(207, 60%, 65%)" delay={250} tooltip="Quantidade de fabricantes distintos dos veículos." />
              <StatCard label="Saldo Zero" value={dashboard.zeroBalanceCount} icon={AlertTriangle} accentColor="hsl(0, 84%, 60%)" delay={300} tooltip="Veículos cujo saldo de abastecimento está zerado." />
              <StatCard label="Saldo Positivo" value={dashboard.positiveBalanceCount} icon={CircleDollarSign} accentColor="hsl(142, 71%, 45%)" delay={350} tooltip="Veículos que ainda possuem saldo disponível para abastecimento." />
            </div>
          </RevealOnScroll>

          {/* Charts Row 1: Donuts + Coordination Bar with subtle depth */}
          <Parallax speed={1.02}>
            <RevealOnScroll delay={0.08} yOffset={20}>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-guia="dash-graficos">
                <FleetTypeChart data={dashboard.byFleetType} />
                <FuelTypeChart data={dashboard.byFuelType} />
                <CoordinationBarChart data={dashboard.byCoordination} />
              </div>
            </RevealOnScroll>
          </Parallax>

          {/* Charts Row 2: Models + Manufacturers + Balance Line with complementary depth */}
          <Parallax speed={0.98}>
            <RevealOnScroll delay={0.12} yOffset={20}>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <ModelBarChart data={dashboard.byModel} />
                <ManufacturerBarChart data={dashboard.byManufacturer} />
                <CoordinationBalanceLineChart data={dashboard.byCoordination} />
              </div>
            </RevealOnScroll>
          </Parallax>

          {/* Detail Tables */}
          <RevealOnScroll delay={0.16} yOffset={24}>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <DetailTable
                title="Coordenações"
                columns={[
                  { key: 'name', label: 'Coordenação' },
                  { key: 'count', label: 'Veículos', align: 'right' },
                  { key: 'balance', label: 'Saldo Total', align: 'right' },
                ]}
                rows={coordTableRows}
                delay={800}
              />
              <DetailTable
                title="Modelos"
                columns={[
                  { key: 'name', label: 'Modelo' },
                  { key: 'count', label: 'Quantidade', align: 'right' },
                ]}
                rows={modelTableRows}
                delay={900}
              />
              <DetailTable
                title="Fabricantes"
                columns={[
                  { key: 'name', label: 'Fabricante' },
                  { key: 'count', label: 'Quantidade', align: 'right' },
                ]}
                rows={mfrTableRows}
                delay={1000}
              />
            </div>
          </RevealOnScroll>
        </main>

        <Footer />
      </SmoothScrollContainer>

      {/* Fixed Overlays */}
      <DrivingTipsToast />
      <FabMenu
        vehicles={[...vehicles, ...undefinedVehicles]}
        coordinations={coordinations}
        selectedCoordinations={selectedCoordinations}
      />
    </div>
  );
}

export default DashboardPage;
