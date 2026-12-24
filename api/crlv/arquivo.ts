// GET /api/crlv/arquivo?placa=ABC1D23: entrega o PDF original. O arquivo é sempre descoberto pela placa.
import { obterDocumentos, type Copia } from '../_lib/documentos.js';
import { json, placaInvalida, placaPedida, planilhaIndisponivel, SEM_CACHE } from '../_lib/resposta.js';

const LIMITE_MS = 20_000;
const ASSINATURA = '%PDF-';

/** Confere a assinatura nos primeiros bytes e repassa o resto sem guardar o arquivo inteiro na memória. */
async function abrirPdf(id: string): Promise<ReadableStream<Uint8Array>> {
  const url = `https://drive.usercontent.google.com/download?id=${id}&export=download`;
  const resposta = await fetch(url, { signal: AbortSignal.timeout(LIMITE_MS) });
  if (!resposta.ok || !resposta.body) throw new Error(`Drive respondeu ${resposta.status}`);

  const leitor = resposta.body.getReader();
  const inicio: Uint8Array[] = [];
  let lidos = 0;
  while (lidos < ASSINATURA.length) {
    const { done, value } = await leitor.read();
    if (done) break;
    inicio.push(value);
    lidos += value.length;
  }
  const bytes = inicio.flatMap((parte) => [...parte.subarray(0, ASSINATURA.length)]).slice(0, ASSINATURA.length);
  if (String.fromCharCode(...bytes) !== ASSINATURA) {
    await leitor.cancel();
    throw new Error('o arquivo do Drive não é um PDF');
  }

  return new ReadableStream<Uint8Array>({
    start(saida) {
      inicio.forEach((parte) => saida.enqueue(parte));
    },
    async pull(saida) {
      const { done, value } = await leitor.read();
      if (done) saida.close();
      else saida.enqueue(value);
    },
    cancel: (motivo) => leitor.cancel(motivo),
  });
}

export async function GET(req: Request): Promise<Response> {
  const placa = placaPedida(req);
  if (!placa) return placaInvalida();

  let copia: Copia;
  try {
    copia = await obterDocumentos();
  } catch {
    return planilhaIndisponivel(); // já registrado por obterDocumentos
  }

  const documento = copia.documentos[placa];
  if (!documento) return json({ erro: 'Este veículo não tem CRLV disponível.' }, 404);

  try {
    return new Response(await abrirPdf(documento.id), {
      headers: {
        ...SEM_CACHE,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="CRLV-${placa}.pdf"`,
      },
    });
  } catch (e) {
    console.error(JSON.stringify({ evento: 'crlv-arquivo', placa, erro: e instanceof Error ? e.message : String(e) }));
    return json({ erro: 'Não foi possível obter o arquivo do CRLV agora. Tente novamente.' }, 502);
  }
}
