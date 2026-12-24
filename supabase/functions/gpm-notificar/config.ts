// Constantes do envio. O que muda com a operação (modo e silêncio) fica em gpm_notificacao_config.
// As razões estão em docs/superpowers/specs/2026-12-23-notificacoes-push-design.md.

const MINUTO_MS = 60_000;

/** App "Frota GPM COMPESA". Não é segredo: o SDK o publica no navegador. */
export const APP_ID = '18bb0c47-0bc7-4b2e-8e62-95207f14a59a';
/** Nome próprio: ONESIGNAL_REST_API_KEY já existe no projeto e pode ser de outro app. */
export const CHAVE_ENV = 'ONESIGNAL_GPM_REST_API_KEY';
export const ONESIGNAL_URL = 'https://api.onesignal.com/notifications';
export const PAINEL_URL = 'https://frotagpm.vercel.app';

/** Recife não tem horário de verão: fuso fixo. */
export const FUSO_MS = -180 * MINUTO_MS;

export const AGRUPAR_MS = 3 * MINUTO_MS;
export const LOTE_MIN = 3;
export const LINHAS_MAX = 8;
export const VALIDADE_MS = 24 * 60 * MINUTO_MS;

/** A Neo leva até 5 minutos para mostrar uma mudança: antes disso, a revisão da placa não prova nada. */
export const CONFERIR_MS = 6 * MINUTO_MS;
export const RETER_MAX_MS = 20 * MINUTO_MS;

/** A OneSignal desativa o app acima de 10 mensagens por inscrição em 15 minutos. */
export const TETO_POR_APARELHO = 8;
export const JANELA_TETO_MS = 15 * MINUTO_MS;

export const TENTATIVAS_MAX = 5;
export const ESPERAS_MS = [2, 5, 10, 30].map((m) => m * MINUTO_MS);

export const RESERVA_MS = MINUTO_MS;
/** Nenhuma chamada nova à OneSignal depois disso. */
export const PRAZO_MS = 25_000;
/** Toda chamada termina até aqui, antes de a reserva vencer. */
export const LIMITE_MS = 45_000;
