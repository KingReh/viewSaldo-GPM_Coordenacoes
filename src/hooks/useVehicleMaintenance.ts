import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import { MOCK_MAINTENANCE_RECORDS } from '@/lib/mockData';

export interface VehicleMaintenance {
  id: string;
  plate: string;
  fleet_type: string | null;
  model: string | null;
  os_number: number | null;
  requested_date: string;
  gad_service_date: string | null;
  workshop_entry_date: string | null;
  identified_problems: string;
  created_at: string;
}

interface InsertPayload {
  plate: string;
  fleet_type?: string | null;
  model?: string | null;
  os_number?: number | null;
  requested_date: string;
  identified_problems: string;
}

interface UpdatePayload {
  gad_service_date?: string | null;
  workshop_entry_date?: string | null;
  identified_problems?: string;
}

const QUERY_KEY = ['vehicle_maintenance'];
const LOCAL_STORAGE_KEY = 'local_vehicle_maintenance';

// Registros locais: só na demonstração, sem banco configurado.
function getLocalRecords(): VehicleMaintenance[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return MOCK_MAINTENANCE_RECORDS;
}

function saveLocalRecords(records: VehicleMaintenance[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

const semResposta = () => new Error('O registro não está mais na lista de manutenção');

export function useVehicleMaintenance() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<VehicleMaintenance[]> => {
      if (!isSupabaseConfigured) return getLocalRecords();
      const { data, error } = await supabase
        .from('vehicle_maintenance')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: (q) => (q.state.status === 'error' ? 30 * 1000 : false),
  });

  // Também depois de um erro: outra pessoa pode ter mudado a lista.
  const onSettled = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const addMutation = useMutation({
    mutationFn: async (payload: InsertPayload) => {
      if (isSupabaseConfigured) {
        const { error } = await supabase.from('vehicle_maintenance').insert(payload);
        if (error) throw error;
        return;
      }
      const newRec: VehicleMaintenance = {
        id: 'm-' + Math.random().toString(36).substring(2, 9),
        plate: payload.plate,
        fleet_type: payload.fleet_type || null,
        model: payload.model || null,
        os_number: payload.os_number || null,
        requested_date: payload.requested_date,
        gad_service_date: null,
        workshop_entry_date: null,
        identified_problems: payload.identified_problems,
        created_at: new Date().toISOString(),
      };
      saveLocalRecords([newRec, ...getLocalRecords()]);
    },
    onSettled,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...payload }: UpdatePayload & { id: string }) => {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.from('vehicle_maintenance').update(payload).eq('id', id).select('id');
        if (error) throw error;
        // O banco não acusa erro quando o registro já foi removido.
        if (!data?.length) throw semResposta();
        return;
      }
      saveLocalRecords(getLocalRecords().map(item => item.id === id ? { ...item, ...payload } : item));
    },
    onSettled,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (isSupabaseConfigured) {
        const { error } = await supabase.from('vehicle_maintenance').delete().eq('id', id);
        if (error) throw error;
        return;
      }
      saveLocalRecords(getLocalRecords().filter(item => item.id !== id));
    },
    onSettled,
  });

  return {
    records: query.data ?? [],
    isLoading: query.isLoading,
    /** A lista não pôde ser lida: vazia aqui não quer dizer que não há veículo em manutenção. */
    isError: query.isError && !query.data,
    add: addMutation.mutateAsync,
    isAdding: addMutation.isPending,
    update: updateMutation.mutateAsync,
    remove: deleteMutation.mutateAsync,
  };
}
