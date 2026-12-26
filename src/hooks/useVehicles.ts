import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { VehicleWithDetails } from '@/types/vehicle';
import { parseBalance } from '@/lib/balance';
import { buscarFrota, buscarUltimaColeta, causaDaInterrupcao, coletaAtrasada, houveRecarga, montarColeta, type Interrupcao } from '@/lib/neoFleet';
import { MOCK_ALL_VEHICLES } from '@/lib/mockData';

interface UseVehiclesOptions {
  selectedCoordinations?: string[];
  onRealtimeUpdate?: () => void;
  enableRealtime?: boolean;
}

const FLEET_KEY = ['vehicles'];
const COLLECTION_KEY = ['neo-coleta'];
/** Uma coleta grava vários veículos: espera a rajada de eventos terminar para reler uma vez só. */
const REALTIME_DEBOUNCE_MS = 1000;
/** Não há botão de atualizar: depois de uma falha, tenta de novo sozinho. */
const ERROR_RETRY_MS = 30 * 1000;
const CLOCK_TICK_MS = 30 * 1000;
const OUTDATED_RETRY_MS = 60 * 1000;
const EMPTY: VehicleWithDetails[] = [];

export function useVehicles({ selectedCoordinations = [], onRealtimeUpdate, enableRealtime = false }: UseVehiclesOptions = {}) {
  const queryClient = useQueryClient();
  const previousFleetRef = useRef<VehicleWithDetails[] | null>(null);

  const query = useQuery({
    queryKey: FLEET_KEY,
    // Dados de demonstração só quando não há banco configurado: numa falha, saldo fictício passaria por real.
    queryFn: () => (isSupabaseConfigured ? buscarFrota() : MOCK_ALL_VEHICLES),
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: (q) => (q.state.status === 'error' ? ERROR_RETRY_MS : false),
  });

  const collection = useQuery({
    queryKey: COLLECTION_KEY,
    queryFn: () => (isSupabaseConfigured ? buscarUltimaColeta() : montarColeta({ ultimo_sucesso_em: new Date().toISOString() })),
    staleTime: 30 * 1000,
    refetchInterval: (q) => (q.state.status === 'error' ? ERROR_RETRY_MS : false),
  });

  const fleet = query.data ?? EMPTY;

  // Avisa só em recargas: abastecimentos atualizam a tela em silêncio.
  useEffect(() => {
    if (!enableRealtime || !query.data) return;
    const previous = previousFleetRef.current;
    previousFleetRef.current = query.data;
    if (!previous || !houveRecarga(previous, query.data)) return;

    toast.success('Saldo recarregado', {
      description: 'Há veículos da frota com novo saldo disponível.',
      duration: 3000,
    });
    onRealtimeUpdate?.();
  }, [enableRealtime, query.data, onRealtimeUpdate]);

  useEffect(() => {
    if (!enableRealtime || !query.isError) return;
    toast.error('Não foi possível carregar os saldos', {
      id: 'fleet-error',
      description: 'Uma nova tentativa será feita automaticamente em 30 segundos.',
      duration: Infinity,
    });
  }, [enableRealtime, query.isError]);

  useEffect(() => {
    if (enableRealtime && query.isSuccess) toast.dismiss('fleet-error');
  }, [enableRealtime, query.isSuccess]);

  useEffect(() => {
    if (!enableRealtime || !isSupabaseConfigured) return;

    let debounce: ReturnType<typeof setTimeout> | null = null;
    const refreshAll = () => {
      queryClient.invalidateQueries({ queryKey: FLEET_KEY });
      queryClient.invalidateQueries({ queryKey: COLLECTION_KEY });
    };

    const channel = supabase
      .channel(`neo_saldos_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'neo_disponiveis' }, () => {
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(() => queryClient.invalidateQueries({ queryKey: FLEET_KEY }), REALTIME_DEBOUNCE_MS);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'neo_coleta' }, (payload) => {
        const coleta = montarColeta(payload.new);
        if (coleta.ultimoSucessoEm) queryClient.setQueryData(COLLECTION_KEY, coleta);
      })
      // Ao (re)conectar, relê o que pode ter mudado enquanto o canal esteve fora.
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') refreshAll();
      });

    // O celular suspende a conexão em segundo plano: ao voltar, os eventos do intervalo se perderam.
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshAll();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refreshAll);

    return () => {
      if (debounce) clearTimeout(debounce);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refreshAll);
      supabase.removeChannel(channel);
    };
  }, [enableRealtime, queryClient]);

  const derived = useMemo(() => {
    const withCoordination = fleet.filter(v => !!v.coordination);
    return {
      vehicles: selectedCoordinations.length > 0
        ? withCoordination.filter(v => selectedCoordinations.includes(v.coordination!.id))
        : withCoordination,
      undefinedVehicles: fleet.filter(v => !v.coordination),
      // Total balance of ALL vehicles (General GPM Balance)
      totalFleetBalance: fleet.reduce((acc, v) => acc + parseBalance(v.balance), 0),
    };
  }, [fleet, selectedCoordinations]);

  const lastSuccess = collection.data?.ultimoSucessoEm;
  const lastUpdated = useMemo(() => (lastSuccess ? new Date(lastSuccess) : null), [lastSuccess]);

  // O atraso aparece pela passagem do tempo, mesmo sem nenhum evento chegar.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enableRealtime) return;
    const clock = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(clock);
  }, [enableRealtime]);
  const isOutdated = enableRealtime && isSupabaseConfigured && coletaAtrasada(lastUpdated, now);
  const interrupcao: Interrupcao | null = isOutdated && collection.data && lastUpdated
    ? { causa: causaDaInterrupcao(collection.data, now), desde: lastUpdated }
    : null;

  // O atraso pode ser do tempo real, e não da Neo: relê direto do banco até normalizar.
  useEffect(() => {
    if (!isOutdated) return;
    const reread = () => {
      queryClient.invalidateQueries({ queryKey: FLEET_KEY });
      queryClient.invalidateQueries({ queryKey: COLLECTION_KEY });
    };
    reread();
    const timer = setInterval(reread, OUTDATED_RETRY_MS);
    return () => clearInterval(timer);
  }, [isOutdated, queryClient]);

  return {
    ...query,
    // Depois de uma falha sem nenhum dado ainda se está carregando: 'nenhum veículo' seria falso.
    isLoading: !query.data,
    data: derived.vehicles,
    allVehicles: fleet,
    undefinedVehicles: derived.undefinedVehicles,
    lastUpdated,
    isOutdated,
    interrupcao,
    totalFleetBalance: derived.totalFleetBalance,
  };
}
