// Uma chamada de envio à OneSignal, sempre para inscrições indicadas uma a uma: nunca para um segmento.
import { APP_ID, ONESIGNAL_URL, PAINEL_URL } from './config.ts';
import type { Cliente, Envio } from './tipos.ts';

export interface OpcoesCliente {
  chave: string;
  /** Instante (ms) em que qualquer chamada é interrompida. */
  limite: number;
  buscar?: (url: string, init: RequestInit) => Promise<Response>;
}

type Corpo = { id?: unknown; errors?: unknown } | null;

const corpoDo = (e: Envio) => JSON.stringify({
  app_id: APP_ID,
  include_subscription_ids: e.destinatarios,
  // Repetida em cada tentativa: a OneSignal reconhece o envio já aceito e não o duplica.
  idempotency_key: e.chave_idempotencia,
  // 'en' é o idioma padrão exigido pela OneSignal; o texto é em português.
  headings: { en: e.mensagem.titulo },
  contents: { en: e.mensagem.corpo },
  url: e.mensagem.url,
  web_push_topic: e.mensagem.topico,
  chrome_web_icon: `${PAINEL_URL}/icons/icon-192.png`,
  chrome_web_badge: `${PAINEL_URL}/icons/badge-mono.png`,
  ttl: 86_400,
  priority: 10,
});

function invalidosDe(corpo: Corpo, destinatarios: string[]): string[] {
  const erros = corpo?.errors;
  if (Array.isArray(erros)) return erros.some((e) => /not subscribed/i.test(String(e))) ? destinatarios : [];
  const ids = (erros as { invalid_player_ids?: unknown } | undefined)?.invalid_player_ids;
  return Array.isArray(ids) ? ids.map(String) : [];
}

export function criarCliente({ chave, limite, buscar = fetch }: OpcoesCliente): Cliente {
  const limpar = (texto: string) => (chave ? texto.split(chave).join('***') : texto).slice(0, 300);

  return {
    async enviar(envio) {
      let resposta: Response;
      let corpo: Corpo = null;
      try {
        resposta = await buscar(ONESIGNAL_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Key ${chave}` },
          body: corpoDo(envio),
          signal: AbortSignal.timeout(Math.max(1, limite - Date.now())),
        });
        const texto = await resposta.text();
        try { corpo = JSON.parse(texto); } catch { /* resposta sem JSON: decide-se pelo status */ }
      } catch (e) {
        return { situacao: 'repetir', motivo: limpar(`sem resposta: ${e instanceof Error ? e.message : String(e)}`) };
      }

      const motivo = limpar(`HTTP ${resposta.status}: ${JSON.stringify(corpo?.errors ?? null)}`);
      if (resposta.ok) {
        const invalidos = invalidosDe(corpo, envio.destinatarios);
        return typeof corpo?.id === 'string' && corpo.id !== ''
          ? { situacao: 'aceito', id: corpo.id, invalidos }
          : { situacao: 'rejeitado', motivo, invalidos };
      }
      // Chave recusada se conserta no painel da OneSignal: vale tentar de novo.
      if ([401, 403, 408, 429].includes(resposta.status) || resposta.status >= 500) {
        const segundos = Number(resposta.headers.get('Retry-After'));
        return { situacao: 'repetir', motivo, ...(segundos > 0 ? { espera_ms: segundos * 1000 } : {}) };
      }
      return { situacao: 'rejeitado', motivo, invalidos: [] };
    },
  };
}
