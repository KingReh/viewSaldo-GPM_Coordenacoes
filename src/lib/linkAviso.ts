// O endereço que o toque em um aviso abre: /?placa=RZO3G50&abastecimento=14418[&cancelado=1].
// Quem o monta é supabase/functions/gpm-notificar/texto.ts.
export interface LinkAviso {
  placa: string;
  abastecimentoId: number | null;
  cancelado: boolean;
}

export const PARAMETROS_DO_AVISO = ['placa', 'abastecimento', 'cancelado'];

export function lerLinkAviso(params: URLSearchParams): LinkAviso | null {
  const placa = (params.get('placa') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!placa) return null;
  const id = params.get('abastecimento') ?? '';
  return { placa, abastecimentoId: /^\d+$/.test(id) ? Number(id) : null, cancelado: params.get('cancelado') === '1' };
}
