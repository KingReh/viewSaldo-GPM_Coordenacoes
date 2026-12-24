import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { VehicleWithDetails } from '@/types/vehicle';
import { parseBalance } from '@/lib/balance';
import { buscarFrota, buscarUltimaColeta, saldosMudaram } from '@/lib/neoFleet';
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
const EMPTY: VehicleWithDetails[] = [];

export function useVehicles({ selectedCoordinations = [], onRealtimeUpdate, enableRealtime = false }: UseVehiclesOptions = {}) {
  const queryClient = useQueryClient();
  const previousFleetRef = useRef<VehicleWithDetails[] | null>(null);

  const query = useQuery({
    queryKey: FLEET_KEY,
    // Dados de demonstração só quando não há banco configurado: numa falha, saldo fictício passaria por real.
    queryFn: () => (isSupabaseConfigured ? buscarFrota() : MOCK_ALL_VEHICLES),
    staleTime: 30 * 1000, // 30 seconds
  });

  const collection = useQuery({
    queryKey: COLLECTION_KEY,
    queryFn: () => (isSupabaseConfigured ? buscarUltimaColeta() : new Date().toISOString()),
    staleTime: 30 * 1000,
  });

  const fleet = query.data ?? EMPTY;

  // Avisa só quando um saldo mudou de fato: a coleta também grava outras mudanças do veículo.
  useEffect(() => {
    if (!enableRealtime || !query.data) return;
    const previous = previousFleetRef.current;
    previousFleetRef.current = query.data;
    if (!previous || !saldosMudaram(previous, query.data)) return;

    toast.success('Saldos da frota atualizados', {
      description: 'Novos dados recebidos via satélite.',
      duration: 3000,
      icon: '📡',
    });
    onRealtimeUpdate?.();
  }, [enableRealtime, query.data, onRealtimeUpdate]);

  useEffect(() => {
    if (!enableRealtime || !query.isError) return;
    toast.error('Não foi possível carregar os saldos', {
      id: 'fleet-error',
      description: 'Verifique a conexão e tente novamente.',
    });
  }, [enableRealtime, query.isError]);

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
        const instant = (payload.new as { ultimo_sucesso_em?: string | null }).ultimo_sucesso_em;
        if (instant) queryClient.setQueryData(COLLECTION_KEY, instant);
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

  const lastUpdated = useMemo(() => (collection.data ? new Date(collection.data) : null), [collection.data]);

  return {
    ...query,
    data: derived.vehicles,
    allVehicles: fleet,
    undefinedVehicles: derived.undefinedVehicles,
    lastUpdated,
    totalFleetBalance: derived.totalFleetBalance,
  };
}
