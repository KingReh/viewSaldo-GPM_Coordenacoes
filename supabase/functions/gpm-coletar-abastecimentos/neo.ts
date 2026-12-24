// Cliente da API da Neo (web services da Sisatec).
//
// O código do cliente e a chave fazem parte da URL: nenhuma mensagem sai daqui sem passar por `mascarar`.
// O limite de chamadas é dividido com neo-coletar; por isso um 429 aqui não é repetido.
import type { Bruto } from './tipos.ts';

const BASE = 'https://ws.sisatec.com.br/api/';
const TEMPO_LIMITE_MS = 15_000;
const PAUSA_MS = 3_000;
const MAX_PAGINAS = 200;

/** Falha de rede, de HTTP ou resposta fora da estrutura esperada. A mensagem nunca contém a chave. */
export class ErroNeo extends Error {
  /** A Neo recusou por excesso de chamadas. */
  readonly limite: boolean;
  /** Acabou o tempo desta execução. */
  readonly prazo: boolean;
  constructor(mensagem: string, motivo: { limite?: boolean; prazo?: boolean } = {}) {
    super(mensagem);
    this.limite = motivo.limite ?? false;
    this.prazo = motivo.prazo ?? false;
  }
}

export function mascarar(mensagem: string, chave: string): string {
  const semUrl = mensagem.replace(/https?:\/\/\S+/g, '<url>');
  return chave ? semUrl.split(chave).join('***') : semUrl;
}

export interface Cliente {
  veiculos(unidade: string): Promise<Bruto[]>;
  /** Abastecimentos ativos da placa, de todas as páginas. Datas 'AAAA-MM-DD'. */
  abastecimentos(placaApi: string, inicio: string, fim: string): Promise<Bruto[]>;
}

export interface OpcoesCliente {
  codigo: string;
  chave: string;
  /** Instante (ms) a partir do qual nenhuma chamada nova é feita. */
  prazo: number;
  buscar?: (url: string) => Promise<{ status: number; texto: string }>;
  dormir?: (ms: number) => Promise<void>;
  agora?: () => number;
}

async function buscarHttp(url: string) {
  const resposta = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
  });
  return { status: resposta.status, texto: await resposta.text() };
}

const ehObjeto = (v: unknown): v is Bruto => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 'AAAA-MM-DD' vira 'MM-DD-AAAA', o formato que a API espera. */
const dataDaApi = (d: string) => `${d.slice(5, 7)}-${d.slice(8, 10)}-${d.slice(0, 4)}`;

export function criarCliente(o: OpcoesCliente): Cliente {
  const buscar = o.buscar ?? buscarHttp;
  const dormir = o.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const agora = o.agora ?? Date.now;
  let jaChamou = false;

  const erro = (oQue: string, detalhe: string, motivo = {}) => new ErroNeo(mascarar(`${oQue}: ${detalhe}`, o.chave), motivo);

  async function json(caminho: string, oQue: string): Promise<unknown> {
    if (jaChamou) await dormir(PAUSA_MS);
    if (agora() >= o.prazo) throw erro(oQue, 'tempo da execução esgotado', { prazo: true });
    jaChamou = true;
    let resposta: { status: number; texto: string };
    try {
      resposta = await buscar(BASE + caminho);
    } catch (e) {
      throw erro(oQue, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    }
    if (resposta.status === 429) throw erro(oQue, 'limite de requisições da API atingido', { limite: true });
    if (resposta.status < 200 || resposta.status > 299) throw erro(oQue, `HTTP ${resposta.status}`);
    try {
      return JSON.parse(resposta.texto.replace(/^\uFEFF/, ''));
    } catch {
      throw erro(oQue, 'resposta não é JSON');
    }
  }

  return {
    async veiculos(unidade) {
      const dados = await json(`veiculo/${o.codigo}/${o.chave}?unidades=${encodeURIComponent(unidade)}`, 'veículos');
      if (!Array.isArray(dados) || !dados.every(ehObjeto)) throw erro('veículos', 'resposta fora da estrutura esperada');
      return dados;
    },

    async abastecimentos(placaApi, inicio, fim) {
      const oQue = `abastecimentos de ${placaApi}`;
      // O "1" fixo antes da placa é a situação "ativos".
      const raiz = `abastecimento/byDataAndStatusAndPlaca/${o.codigo}/${o.chave}/` +
        `${dataDaApi(inicio)}/${dataDaApi(fim)}/1/${encodeURIComponent(placaApi)}/`;
      const saida: Bruto[] = [];
      for (let pagina = 1, total = 1; pagina <= total; pagina++) {
        const dados = await json(raiz + pagina, oQue);
        if (!ehObjeto(dados) || !('abastecimentos' in dados)) throw erro(oQue, 'resposta fora da estrutura esperada');
        const lista = dados.abastecimentos ?? [];
        if (!Array.isArray(lista) || !lista.every(ehObjeto)) throw erro(oQue, 'lista de abastecimentos inválida');
        const informado = String(dados.total_paginas || '1').trim();
        if (!/^\d+$/.test(informado)) throw erro(oQue, 'total de páginas inválido');
        // Nunca diminui: uma página sem o total não pode encerrar a leitura antes da hora.
        total = Math.max(total, Number(informado));
        if (total > MAX_PAGINAS) throw erro(oQue, `${total} páginas num único período`);
        saida.push(...lista);
      }
      return saida;
    },
  };
}
