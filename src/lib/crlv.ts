/** Consulta e endereços do CRLV. O documento de cada placa vem da planilha da CGF, pelas rotas /api/crlv. */
export interface Crlv {
  placa: string;
  id: string;
  ano: string | null;
}

const LIMITE_CONSULTA_MS = 25_000;
const LIMITE_ARQUIVO_MS = 30_000;

export const urlImagem = (id: string) => `https://lh3.googleusercontent.com/d/${id}=w1600-rw`;
export const urlPrevia = (id: string) => `https://drive.google.com/file/d/${id}/preview`;
export const urlDrive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

/** `fetch` que desiste sozinho depois de um tempo ou quando quem pediu não precisa mais da resposta. */
async function buscar<T>(url: string, limite: number, sinal: AbortSignal | undefined, ler: (r: Response) => Promise<T>) {
  const controle = new AbortController();
  const cancelar = () => controle.abort();
  if (sinal?.aborted) cancelar();
  sinal?.addEventListener('abort', cancelar);
  const relogio = setTimeout(cancelar, limite);
  try {
    return await ler(await fetch(url, { signal: controle.signal, cache: 'no-store' }));
  } finally {
    clearTimeout(relogio);
    sinal?.removeEventListener('abort', cancelar);
  }
}

/** Documento da placa, ou nulo se ela não tem um. Falha na consulta é erro, nunca "sem documento". */
export function buscarCrlv(placa: string, sinal?: AbortSignal): Promise<Crlv | null> {
  return buscar(`/api/crlv?placa=${encodeURIComponent(placa)}`, LIMITE_CONSULTA_MS, sinal, async (resposta) => {
    if (resposta.status === 400) return null; // identificação que não é placa: tentar de novo não muda nada
    if (!resposta.ok) throw new Error(`Consulta do CRLV respondeu ${resposta.status}`);
    const dados = await resposta.json();
    if (typeof dados?.disponivel !== 'boolean' || dados.placa !== placa.toUpperCase().replace(/[^A-Z0-9]/g, '')) {
      throw new Error('Resposta inesperada na consulta do CRLV');
    }
    return dados.disponivel ? { placa: dados.placa, id: dados.id, ano: dados.ano } : null;
  });
}

export function baixarPdf(placa: string, sinal?: AbortSignal): Promise<File> {
  return buscar(`/api/crlv/arquivo?placa=${encodeURIComponent(placa)}`, LIMITE_ARQUIVO_MS, sinal, async (resposta) => {
    if (!resposta.ok) throw new Error(`PDF do CRLV respondeu ${resposta.status}`);
    return new File([await resposta.blob()], `CRLV-${placa}.pdf`, { type: 'application/pdf' });
  });
}

export const economiaDeDados = () =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** Como o aparelho compartilha: o PDF, só o link ou de nenhum jeito. */
export function modoDeCompartilhar(): 'arquivo' | 'link' | null {
  if (typeof navigator.share !== 'function') return null;
  try {
    const amostra = new File(['%PDF-'], 'CRLV.pdf', { type: 'application/pdf' });
    return navigator.canShare?.({ files: [amostra] }) ? 'arquivo' : 'link';
  } catch {
    return 'link';
  }
}

const AMPLIACAO = 2.5;
const entre0e1 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Largura da página ampliada e a rolagem que mantém sob o dedo o ponto tocado. No tamanho normal, a página aparece
 * inteira e centralizada na área. Sem ponto (teclado), mostra o alto da página.
 */
export function posicaoAmpliada(
  area: { left: number; top: number; width: number; height: number },
  pagina: { width: number; height: number },
  ponto: { x: number; y: number } | null,
) {
  const escala = Math.min(area.width / pagina.width, area.height / pagina.height);
  const [w, h] = [pagina.width * escala, pagina.height * escala];
  // Com o celular deitado a página normal fica estreita: ampliada, ela ocupa ao menos a largura da área.
  const largura = Math.max(w * AMPLIACAO, area.width);
  const altura = h * (largura / w);
  if (!ponto) return { largura, rolagem: { left: Math.max(0, (largura - area.width) / 2), top: 0 } };

  const [x, y] = [ponto.x - area.left, ponto.y - area.top];
  const rx = entre0e1((x - (area.width - w) / 2) / w);
  const ry = entre0e1((y - (area.height - h) / 2) / h);
  return { largura, rolagem: { left: Math.max(0, rx * largura - x), top: Math.max(0, ry * altura - y) } };
}
