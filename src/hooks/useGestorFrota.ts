import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';
import { MOCK_GESTOR_FROTA } from '@/lib/mockData';

export interface GestorFrota {
  name: string;
  telefone: string;
  email: string;
  status_telefone: boolean | null;
  status_email: boolean | null;
}

export function useGestorFrota() {
  return useQuery<GestorFrota | null>({
    queryKey: ['gestor-frota'],
    // Numa falha não há gestor: um contato fictício receberia a solicitação no lugar dele.
    queryFn: async () => {
      if (!isSupabaseConfigured) return MOCK_GESTOR_FROTA;
      const { data, error } = await supabase
        .from('gestor_frota')
        .select('name, telefone, email, status_telefone, status_email')
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: (q) => (q.state.status === 'error' ? 30 * 1000 : false),
  });
}
