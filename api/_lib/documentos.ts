import { getCache } from '@vercel/functions';
import { lerPlanilha, type Documentos } from './planilha.js';

const PLANILHA_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS4KEh8BbV2ta5a_GLcfuYDenLmG7q-g_zGjGER1NVL0mPZwgu3dnCMB0pMQ82YLqEN9oaWYyu6INdo/pub?gid=327588252&single=true&output=csv';
const LIMITE_MS = 10_000;
/** Por quanto tempo a cópia é usada sem reler a planilha. */
const VALIDADE_MS = 5 * 60_000;
/** Com a planilha fora do ar, intervalo mínimo entre as tentativas de quem já tem uma cópia. */
const PAUSA_APOS_FALHA_MS = 30_000;
/** Por quanto tempo a última cópia pode servir de reserva. A Vercel pode descartá-la antes. */
const RESERVA_S = 30 * 24 * 60 * 60;
const CHAVE = 'documentos-v1';

export interface Copia {
  /** Quando a planilha foi lida. */
  consultadoEm: string;
  documentos: Documentos;
}

// A memória dura enquanto esta instância da função existir; o Runtime Cache é dividido entre as instâncias.
let copia: Copia | null = null;
let falhouEm = 0;
let leitura: Promise<Copia> | null = null;

const idade = (c: Copia) => Date.now() - Date.parse(c.consultadoEm);
const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));
const cache = () => getCache({ namespace: 'frota-gpm-crlv' });

/** O Runtime Cache é só apoio: se ele falhar, a consulta segue. */
async function lerReserva(): Promise<Copia | null> {
  try {
    const guardada = (await cache().get(CHAVE)) as Copia | null | undefined;
    return guardada?.documentos && !Number.isNaN(idade(guardada)) ? guardada : null;
  } catch (e) {
    console.warn(JSON.stringify({ evento: 'crlv-cache', acao: 'ler', erro: mensagem(e) }));
    return null;
  }
}

async function guardarReserva(nova: Copia) {
  try {
    await cache().set(CHAVE, nova, { ttl: RESERVA_S });
  } catch (e) {
    console.warn(JSON.stringify({ evento: 'crlv-cache', acao: 'gravar', erro: mensagem(e) }));
  }
}

async function baixarPlanilha(): Promise<Copia> {
  const resposta = await fetch(PLANILHA_URL, { signal: AbortSignal.timeout(LIMITE_MS) });
  if (!resposta.ok) throw new Error(`planilha respondeu ${resposta.status}`);
  const documentos = lerPlanilha(await resposta.text());
  return { consultadoEm: new Date().toISOString(), documentos };
}

async function atualizar(): Promise<Copia> {
  const reserva = await lerReserva();
  if (reserva && (!copia || idade(reserva) < idade(copia))) copia = reserva;
  if (copia && idade(copia) < VALIDADE_MS) return copia;

  try {
    copia = await baixarPlanilha();
    falhouEm = 0;
    await guardarReserva(copia);
    return copia;
  } catch (e) {
    falhouEm = Date.now();
    console.error(JSON.stringify({ evento: 'crlv-planilha', erro: mensagem(e), copia_de: copia?.consultadoEm ?? null }));
    if (copia) return copia;
    throw e;
  }
}

/** Documentos da planilha, com até 5 minutos de idade; se ela falhar, a última cópia válida. */
export async function obterDocumentos(): Promise<Copia> {
  if (copia && (idade(copia) < VALIDADE_MS || Date.now() - falhouEm < PAUSA_APOS_FALHA_MS)) return copia;
  leitura ??= atualizar().finally(() => { leitura = null; });
  return leitura;
}
