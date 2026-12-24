import { useMemo } from 'react';
import { useVehicles } from '@/hooks/useVehicles';
import { parseBalance } from '@/lib/balance';

interface CoordinationAgg {
  name: string;
  color: string;
  count: number;
  totalBalance: number;
}

interface NameCount {
  name: string;
  count: number;
}

export interface VehicleBalanceRow {
  coordination: string;
  plate: string;
  balance: number;
}

export interface DashboardData {
  totalVehicles: number;
  ownedCount: number;
  rentedCount: number;
  distinctModels: number;
  distinctFuelTypes: number;
  distinctManufacturers: number;
  zeroBalanceCount: number;
  positiveBalanceCount: number;
  byCoordination: CoordinationAgg[];
  byFleetType: NameCount[];
  byFuelType: NameCount[];
  byModel: NameCount[];
  byManufacturer: NameCount[];
  /** Por ano de fabricação, do mais antigo ao mais novo. */
  byYear: NameCount[];
  vehicleBalances: VehicleBalanceRow[];
  isLoading: boolean;
}

const SEM_COORDENACAO = 'Sem coordenação';

export function useDashboardData(selectedCoordinations: string[]) {
  const { allVehicles, isLoading } = useVehicles();

  const result = useMemo((): Omit<DashboardData, 'isLoading'> => {
    const filtered = selectedCoordinations.length > 0
      ? allVehicles.filter(v => v.coordination && selectedCoordinations.includes(v.coordination.id))
      : allVehicles;

    // Aggregations
    let ownedCount = 0;
    let rentedCount = 0;
    let zeroBalanceCount = 0;
    let positiveBalanceCount = 0;
    const modelMap = new Map<string, number>();
    const manufacturerMap = new Map<string, number>();
    const fuelTypeMap = new Map<string, number>();
    const coordMap = new Map<string, { name: string; color: string; count: number; totalBalance: number }>();
    const fleetTypeMap = new Map<string, number>();
    const yearMap = new Map<string, number>();
    const vehicleBalances: { coordination: string; plate: string; balance: number }[] = [];

    for (const d of filtered) {
      // Balance classification
      const balNum = parseBalance(d.balance);
      if (balNum === 0) zeroBalanceCount++;
      else if (balNum > 0) positiveBalanceCount++;

      // Fleet type
      const ft = (d.fleet_type || '').toUpperCase();
      if (ft === 'PROPRIO' || ft === 'PROPRIA') ownedCount++;
      else if (ft === 'LOCADO') rentedCount++;
      if (ft) fleetTypeMap.set(ft === 'PROPRIA' ? 'PROPRIO' : ft, (fleetTypeMap.get(ft === 'PROPRIA' ? 'PROPRIO' : ft) || 0) + 1);

      // Model
      const model = d.model?.trim();
      if (model) modelMap.set(model, (modelMap.get(model) || 0) + 1);

      // Manufacturer
      const mfr = d.manufacturer?.trim();
      if (mfr) manufacturerMap.set(mfr, (manufacturerMap.get(mfr) || 0) + 1);

      // Year: 'fabricação/modelo'
      const year = d.year?.split('/')[0].trim() || 'Não informado';
      yearMap.set(year, (yearMap.get(year) || 0) + 1);

      // Fuel type
      const fuelType = d.fuel_type?.trim();
      if (fuelType) fuelTypeMap.set(fuelType, (fuelTypeMap.get(fuelType) || 0) + 1);

      // Coordination
      // Quem não tem coordenação entra em um grupo próprio, para a soma fechar com o total da frota.
      const key = d.coordination?.name || SEM_COORDENACAO;
      const existing = coordMap.get(key) || { name: key, color: d.coordination?.color || '#94a3b8', count: 0, totalBalance: 0 };
      existing.count++;
      existing.totalBalance += balNum;
      coordMap.set(key, existing);

      // Collect vehicle balance row
      vehicleBalances.push({
        coordination: key,
        plate: d.plate,
        balance: balNum,
      });
    }

    const toSorted = (map: Map<string, number>): NameCount[] =>
      Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

    return {
      totalVehicles: filtered.length,
      ownedCount,
      rentedCount,
      distinctModels: modelMap.size,
      distinctFuelTypes: fuelTypeMap.size,
      distinctManufacturers: manufacturerMap.size,
      zeroBalanceCount,
      positiveBalanceCount,
      byCoordination: Array.from(coordMap.values()).sort((a, b) => b.count - a.count),
      byFleetType: toSorted(fleetTypeMap),
      byFuelType: toSorted(fuelTypeMap),
      byModel: toSorted(modelMap),
      byManufacturer: toSorted(manufacturerMap),
      // Os anos vêm antes de 'Não informado' na ordem alfabética.
      byYear: toSorted(yearMap).sort((a, b) => a.name.localeCompare(b.name)),
      vehicleBalances: vehicleBalances.sort((a, b) => a.coordination.localeCompare(b.coordination) || a.plate.localeCompare(b.plate)),
    };
  }, [allVehicles, selectedCoordinations]);

  return {
    ...result,
    isLoading,
  };
}
