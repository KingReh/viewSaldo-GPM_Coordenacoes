// O que fazer com a fila: quem recebe o quê, o que espera e o que é descartado. Só funções puras.
import { AGRUPAR_MS, CONFERIR_MS, FUSO_MS, LOTE_MIN, RETER_MAX_MS, VALIDADE_MS } from './config.ts';
import * as texto from './texto.ts';
import type { Aparelho, Config, Estado, Notificacao, NovoEnvio, Plano, Recarga } from './tipos.ts';

type NotificacaoDeRecarga = Extract<Notificacao, { tipo: 'recarga' }>;
type NotificacaoDeCompra = Exclude<Notificacao, NotificacaoDeRecarga>;

const centavos = (valor: number) => Math.round(valor * 100);

/** A janela é no horário de Recife e pode atravessar a meia-noite. O silêncio adia, não descarta. */
export function emSilencio(agora: Date, { silencio_de, silencio_ate }: Config): boolean {
  const hora = new Date(agora.getTime() + FUSO_MS).toISOString().slice(11, 16);
  const de = silencio_de.slice(0, 5);
  const ate = silencio_ate.slice(0, 5);
  return de <= ate ? hora >= de && hora < ate : hora >= de || hora < ate;
}

/** Várias recargas do mesmo cartão viram uma: valores somados e o saldo da última. */
function porCartao(recargas: NotificacaoDeRecarga[]): { ids: number[]; recarga: Recarga }[] {
  const cartoes = new Map<string, { ids: number[]; recarga: Recarga }>();
  for (const { id, payload } of recargas) {
    const atual = cartoes.get(payload.placa);
    cartoes.set(payload.placa, atual
      ? { ids: [...atual.ids, id], recarga: { ...payload, valor: atual.recarga.valor + payload.valor } }
      : { ids: [id], recarga: payload });
  }
  return [...cartoes.values()];
}

export function planejar(estado: Estado, config: Config, agora: Date): Plano {
  const { revisoes, coordenacoes } = estado;
  const estornadas = new Set(estado.estornos.map((e) => e.chave));
  /** Um estorno devolve o valor uma vez: explica uma recarga só. */
  const usados = new Set(estado.estornos.filter((e) => e.usado).map((e) => e.id));
  // Pela placa e pelo valor: com compras iguais, não há como saber qual delas o aumento devolveu.
  const estornoQueExplica = ({ placa, valor, em }: Recarga) => {
    const ate = Date.parse(em);
    return estado.estornos.find((e) => !usados.has(e.id) && e.placa === placa && e.valor !== null
      && centavos(e.valor) === centavos(valor) && Date.parse(e.data_hora) <= ate
      && Math.max(Date.parse(e.data_hora), Date.parse(e.criado_em)) >= ate - VALIDADE_MS);
  };
  const aparelhos = config.modo === 'teste'
    ? estado.aparelhos.filter((a) => config.aparelhos_teste.includes(a.inscricao_id))
    : estado.aparelhos;
  const idade = (iso: string) => agora.getTime() - Date.parse(iso);
  const acompanha = (a: Aparelho, placa: string) =>
    a.coordenacoes.length === 0 || a.coordenacoes.includes(coordenacoes[placa]);

  const plano: Plano = { envios: [], resolvidas: [] };
  const resolver = (id: number, motivo: string | null) => { plano.resolvidas.push({ id, motivo }); };
  const compras: NotificacaoDeCompra[] = [];
  const recargas: NotificacaoDeRecarga[] = [];

  for (const n of estado.pendentes) {
    // A recarga vale pela hora do aumento: ela pode ser colhida bem depois.
    if (Date.parse(n.tipo === 'recarga' ? n.payload.em : n.criado_em) < Date.parse(config.modo_desde)) {
      resolver(n.id, 'anterior à ativação');
    } else if (n.tipo === 'recarga') {
      const { conferir, em, placa } = n.payload;
      const estorno = estornoQueExplica(n.payload);
      const conferida = revisoes[placa] && Date.parse(revisoes[placa]) >= Date.parse(em) + CONFERIR_MS;
      if (estorno) {
        usados.add(estorno.id);
        plano.resolvidas.push({ id: n.id, motivo: 'explicada por estorno', estorno_id: estorno.id });
      } else if (!conferir || conferida || idade(em) >= RETER_MAX_MS) {
        recargas.push(n);
      }
    } else if (n.tipo === 'abastecimento' && estornadas.has(n.chave)) {
      resolver(n.id, 'cancelado antes do aviso');
    } else if (n.tipo === 'abastecimento' && idade(n.payload.data_hora) > VALIDADE_MS) {
      resolver(n.id, 'mais de 24 horas');
    } else {
      compras.push(n);
    }
  }

  for (const n of compras) {
    const destinatarios = aparelhos.filter((a) => acompanha(a, n.payload.placa)).map((a) => a.inscricao_id);
    resolver(n.id, destinatarios.length > 0 ? null : 'nenhum aparelho acompanha');
    if (destinatarios.length === 0) continue;
    const abastecimento = n.tipo === 'abastecimento';
    plano.envios.push({
      tipo: n.tipo,
      notificacoes: [n.id],
      destinatarios,
      mensagem: abastecimento ? texto.deAbastecimento(n.chave, n.payload) : texto.deEstorno(n.chave, n.payload),
      expira_em: abastecimento ? new Date(Date.parse(n.payload.data_hora) + VALIDADE_MS).toISOString() : null,
    });
  }

  if (recargas.some((n) => idade(n.payload.em) >= AGRUPAR_MS)) {
    // Aparelhos que acompanham os mesmos cartões recebem a mesma mensagem, em um envio só.
    const envios = new Map<string, NovoEnvio>();
    for (const aparelho of aparelhos) {
      const cartoes = porCartao(recargas.filter((n) => acompanha(aparelho, n.payload.placa)));
      const mensagens = cartoes.length >= LOTE_MIN
        ? [{ ids: cartoes.flatMap((c) => c.ids).sort((a, b) => a - b), mensagem: texto.deLote(cartoes.map((c) => c.recarga)) }]
        : cartoes.map((c) => ({ ids: c.ids, mensagem: texto.deRecarga(c.recarga) }));
      for (const { ids, mensagem } of mensagens) {
        const chave = ids.join();
        const envio = envios.get(chave);
        if (envio) envio.destinatarios.push(aparelho.inscricao_id);
        else envios.set(chave, { tipo: 'recarga', notificacoes: ids, destinatarios: [aparelho.inscricao_id], mensagem, expira_em: null });
      }
    }
    plano.envios.push(...envios.values());
    const enviadas = new Set([...envios.values()].flatMap((e) => e.notificacoes));
    for (const n of recargas) resolver(n.id, enviadas.has(n.id) ? null : 'nenhum aparelho acompanha');
  }
  return plano;
}
