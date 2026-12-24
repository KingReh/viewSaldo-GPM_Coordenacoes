// Diz ao servidor quais coordenações este navegador acompanha: é por elas que gpm-notificar escolhe os avisos.
import { isSupabaseConfigured, supabase } from '@/integrations/supabase/client';

/** `inscricao` é o ID da inscrição na OneSignal. Lista vazia: toda a frota. */
export async function registrarAparelho(inscricao: string, coordenacoes: string[], ativo: boolean): Promise<void> {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.rpc('gpm_registrar_aparelho', {
    p_inscricao: inscricao, p_coordenacoes: coordenacoes, p_ativo: ativo,
  });
  if (error) throw error;
}
