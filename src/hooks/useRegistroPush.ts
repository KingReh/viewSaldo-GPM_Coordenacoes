import { useEffect } from 'react';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { registrarAparelho } from '@/lib/push';

/** Só o que se usa do SDK da OneSignal. */
export interface OneSignalSDK {
  User: {
    PushSubscription: {
      /** Nulo até o navegador ter uma inscrição. */
      id?: string | null;
      optedIn?: boolean;
      addEventListener(evento: 'change', ouvinte: () => void): void;
      removeEventListener(evento: 'change', ouvinte: () => void): void;
    };
  };
}

/** Marcar várias coordenações seguidas vira um registro só. */
const ESPERA_MS = 1000;

/** Mantém no servidor a inscrição deste navegador e o seletor de coordenações dele. */
export function useRegistroPush(oneSignal: OneSignalSDK | null): void {
  const { preferences } = useUserPreferences();
  const selecao = JSON.stringify(preferences.selectedCoordinations);

  useEffect(() => {
    if (!oneSignal) return;
    const inscricao = oneSignal.User.PushSubscription;
    let espera: ReturnType<typeof setTimeout> | null = null;
    let falhou = false;

    const cancelar = () => {
      if (espera) clearTimeout(espera);
      espera = null;
    };
    const registrar = async () => {
      cancelar();
      if (!inscricao.id) return;
      try {
        await registrarAparelho(inscricao.id, JSON.parse(selecao), Boolean(inscricao.optedIn));
        falhou = false;
      } catch (e) {
        falhou = true;
        console.warn('Registro dos avisos adiado:', e);
      }
    };
    const agendar = () => {
      cancelar();
      espera = setTimeout(registrar, ESPERA_MS);
    };
    const aoReconectar = () => { if (falhou) agendar(); };
    // O celular pode encerrar o painel antes de a espera terminar.
    const aoSair = () => { if (document.visibilityState === 'hidden' && espera) registrar(); };

    agendar();
    inscricao.addEventListener('change', agendar);
    window.addEventListener('online', aoReconectar);
    document.addEventListener('visibilitychange', aoSair);
    return () => {
      cancelar();
      inscricao.removeEventListener('change', agendar);
      window.removeEventListener('online', aoReconectar);
      document.removeEventListener('visibilitychange', aoSair);
    };
  }, [oneSignal, selecao]);
}
