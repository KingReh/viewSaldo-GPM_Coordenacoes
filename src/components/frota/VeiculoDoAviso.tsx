import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useVehicles } from '@/hooks/useVehicles';
import { lerLinkAviso, PARAMETROS_DO_AVISO } from '@/lib/linkAviso';
import { VehicleDetailModal } from './VehicleDetailModal';

/** Abre o veículo de um aviso push, esteja ou não no seletor de coordenações atual. */
export function VeiculoDoAviso() {
  const [params, setParams] = useSearchParams();
  const link = useMemo(() => lerLinkAviso(params), [params]);
  const { allVehicles, isSuccess } = useVehicles();
  const veiculo = link ? allVehicles.find((v) => v.plate === link.placa) ?? null : null;
  const ausente = link && isSuccess && !veiculo ? link.placa : null;

  const limpar = useCallback(() => {
    setParams((atuais) => {
      const restantes = new URLSearchParams(atuais);
      PARAMETROS_DO_AVISO.forEach((p) => restantes.delete(p));
      return restantes;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => {
    if (!ausente) return;
    toast.error(`Veículo ${ausente} não encontrado na frota`);
    limpar();
  }, [ausente, limpar]);

  return (
    <VehicleDetailModal
      vehicle={veiculo}
      open={Boolean(veiculo)}
      onOpenChange={(aberto) => { if (!aberto) limpar(); }}
      aviso={link ?? undefined}
    />
  );
}
