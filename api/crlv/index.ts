// GET /api/crlv?placa=ABC1D23: diz se o veículo tem CRLV na planilha da CGF e qual é o arquivo.
import { obterDocumentos, type Copia } from '../_lib/documentos.js';
import { json, placaInvalida, placaPedida, planilhaIndisponivel } from '../_lib/resposta.js';

export async function GET(req: Request): Promise<Response> {
  const placa = placaPedida(req);
  if (!placa) return placaInvalida();

  let copia: Copia;
  try {
    copia = await obterDocumentos();
  } catch {
    return planilhaIndisponivel(); // já registrado por obterDocumentos
  }

  const { consultadoEm, documentos } = copia;
  const documento = documentos[placa];
  if (!documento) return json({ placa, disponivel: false, consultadoEm });
  return json({ placa, disponivel: true, ano: documento.ano, id: documento.id, consultadoEm });
}
