import { normalizarPlaca, placaValida } from './planilha.js';

/** O cache fica só no servidor: guardar também no navegador atrasaria a troca de um link. */
export const SEM_CACHE = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export const json = (corpo: unknown, status = 200) => Response.json(corpo, { status, headers: SEM_CACHE });

/** Placa pedida, normalizada; nula se não tiver formato de placa. */
export function placaPedida(req: Request): string | null {
  const placa = normalizarPlaca(new URL(req.url).searchParams.get('placa') ?? '');
  return placaValida(placa) ? placa : null;
}

export const placaInvalida = () => json({ erro: 'Placa inválida.' }, 400);
export const planilhaIndisponivel = () =>
  json({ erro: 'Não foi possível consultar os documentos agora. Tente novamente.' }, 503);
