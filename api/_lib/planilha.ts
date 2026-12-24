import Papa from 'papaparse';

/** Documento de um veículo, como está na planilha da CGF. */
export interface Documento {
  id: string;
  ano: string | null;
}

/** Placas com CRLV anexado. As demais não têm documento. */
export type Documentos = Record<string, Documento>;

const COLUNA_PLACA = 'PLACA';
const COLUNA_ANO = 'STATUS CRLV';
const COLUNA_LINK = 'ANEXO CRLV';
const HOSTS_DO_DRIVE = ['drive.google.com', 'drive.usercontent.google.com'];

export const normalizarPlaca = (texto: string) => texto.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Padrão antigo (ABC1234) ou Mercosul (ABC1D23), já normalizado. */
export const placaValida = (placa: string) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa);

/** Id do arquivo em links `/d/ID` ou `?id=ID` do Google Drive; nulo para qualquer outro endereço. */
export function extrairIdDrive(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !HOSTS_DO_DRIVE.includes(url.hostname)) return null;
  const id = url.pathname.match(/\/d\/([^/]+)/)?.[1] ?? url.searchParams.get('id') ?? '';
  return /^[\w-]{20,100}$/.test(id) ? id : null;
}

/**
 * Lê o CSV pelo nome das colunas. Lança erro se ele não for a planilha esperada, para que uma página de erro
 * nunca seja confundida com "nenhum veículo tem documento".
 */
export function lerPlanilha(csv: string): Documentos {
  const linhas = Papa.parse<string[]>(csv.replace(/^\uFEFF/, ''), { delimiter: ',' }).data
    .map((linha) => linha.map((celula) => celula.trim()));

  const inicio = linhas.findIndex((l) => l.includes(COLUNA_PLACA) && l.includes(COLUNA_LINK));
  if (inicio < 0) throw new Error('planilha sem o cabeçalho esperado');
  const cabecalho = linhas[inicio];
  const [placaEm, anoEm, linkEm] = [COLUNA_PLACA, COLUNA_ANO, COLUNA_LINK].map((c) => cabecalho.indexOf(c));
  if (anoEm < 0) throw new Error(`planilha sem a coluna ${COLUNA_ANO}`);

  const documentos: Documentos = {};
  const linksInvalidos: string[] = [];
  let veiculos = 0;
  for (const linha of linhas.slice(inicio + 1)) {
    const placa = normalizarPlaca(linha[placaEm] ?? '');
    if (!placaValida(placa)) continue;
    veiculos++;
    const link = linha[linkEm] ?? '';
    if (!link) continue;
    const id = extrairIdDrive(link);
    if (!id) {
      linksInvalidos.push(placa);
      continue;
    }
    const ano = linha[anoEm] ?? '';
    documentos[placa] = { id, ano: /^\d{4}$/.test(ano) ? ano : null };
  }

  if (!veiculos) throw new Error('planilha sem nenhum veículo');
  if (linksInvalidos.length) {
    console.warn(JSON.stringify({ evento: 'crlv-link-invalido', total: linksInvalidos.length, placas: linksInvalidos.slice(0, 20) }));
  }
  return documentos;
}
