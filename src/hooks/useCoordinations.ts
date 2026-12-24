import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import type { Coordination } from '@/types/vehicle';
import { MOCK_COORDINATIONS } from '@/lib/mockData';

export function useCoordinations() {
  return useQuery({
    queryKey: ['coordinations'],
    // Demonstração só sem banco configurado: numa falha, os filtros fictícios não achariam nenhum veículo.
    queryFn: async (): Promise<Coordination[]> => {
      if (!isSupabaseConfigured) return MOCK_COORDINATIONS;
      const { data, error } = await supabase
        .from('coordinations')
        .select('id, name, color, font_color, order_index')
        .order('order_index', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: (q) => (q.state.status === 'error' ? 30 * 1000 : false),
  });
}
