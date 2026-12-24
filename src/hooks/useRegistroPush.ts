import { useEffect, useRef } from 'react';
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
  const selecaoAtual = useRef(selecao);
  const agendarRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!oneSignal) return;
    const inscricao = oneSignal.User.PushSubscription;
    let espera: ReturnType<typeof setTimeout> | null = null;
    let falhou = false;
    let enviando = false;
    let repetir = false;
    let ativo = true;

    const cancelar = () => {
      if (espera) clearTimeout(espera);
      espera = null;
    };
    const registrar = async () => {
      cancelar();
      // Uma chamada por vez: fora de ordem, a seleção antiga poderia ficar no servidor.
      if (enviando) {
        repetir = true;
        return;
      }
      enviando = true;
      do {
        repetir = false;
        if (!inscricao.id) break;
        try {
          await registrarAparelho(inscricao.id, JSON.parse(selecaoAtual.current), Boolean(inscricao.optedIn));
          falhou = false;
        } catch (e) {
          falhou = true;
          console.warn('Registro dos avisos adiado:', e);
        }
      } while (repetir && ativo);
      enviando = false;
    };
    const agendar = () => {
      cancelar();
      espera = setTimeout(registrar, ESPERA_MS);
    };
    const tentarDeNovo = () => { if (falhou) agendar(); };
    const aoMudarVisibilidade = () => {
      if (document.visibilityState !== 'hidden') tentarDeNovo();
      // O celular pode encerrar o painel antes de a espera terminar.
      else if (espera || falhou) registrar();
    };

    agendarRef.current = agendar;
    agendar();
    inscricao.addEventListener('change', agendar);
    window.addEventListener('online', tentarDeNovo);
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    return () => {
      ativo = false;
      agendarRef.current = null;
      cancelar();
      inscricao.removeEventListener('change', agendar);
      window.removeEventListener('online', tentarDeNovo);
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    };
  }, [oneSignal]);

  useEffect(() => {
    if (selecaoAtual.current === selecao) return;
    selecaoAtual.current = selecao;
    agendarRef.current?.();
  }, [selecao]);
}
