import type { VehicleWithDetails } from '@/types/vehicle';

const semSeparador = (placa: string) => placa.replace(/[-\s]/g, '');

/** Busca por placa ou modelo. Na placa, hífen e espaço não contam: 'ABC-1D23' e 'ABC1D23' são a mesma. */
export function correspondeABusca({ plate, model }: Pick<VehicleWithDetails, 'plate' | 'model'>, busca: string): boolean {
  const termo = busca.trim().toUpperCase();
  if (!termo) return true;
  const placa = semSeparador(termo);
  return (placa !== '' && semSeparador(plate.toUpperCase()).includes(placa)) || (model ?? '').toUpperCase().includes(termo);
}
