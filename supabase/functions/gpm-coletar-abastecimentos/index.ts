// Função gpm-coletar-abastecimentos: abastecimentos de toda a frota, para o Dashboard deste site.
//
// O agendamento do banco a chama a cada minuto. Ela exige o segredo que só ele conhece: cada chamada gasta o
// limite de requisições da Neo, dividido com neo-coletar.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { executar, mensagemDeErro } from './coleta.ts';
import type { Resultado } from './coleta.ts';
import { criarCliente } from './neo.ts';
import { conferirSegredo, criarRepositorio } from './repositorio.ts';

/** Nenhuma chamada nova à Neo depois disso: no minuto seguinte a vez é do coletor de saldos. */
const PRAZO_MS = 50_000;

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const json = (corpo: unknown, status: number) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);

  const inicio = Date.now();
  const codigo = (Deno.env.get('SISATEC_CODIGO') ?? '').trim();
  const chave = (Deno.env.get('SISATEC_KEY') ?? '').trim();
  let resultado: Resultado;
  try {
    const segredo = req.headers.get('x-gpm-segredo');
    if (!segredo || !(await conferirSegredo(sb, segredo))) return json({ erro: 'não autorizado' }, 401);
    if (!codigo || !chave) throw new Error('SISATEC_CODIGO ou SISATEC_KEY ausente');

    resultado = await executar({
      repo: criarRepositorio(sb),
      cliente: criarCliente({ codigo, chave, prazo: inicio + PRAZO_MS }),
      chave,
      agora: () => new Date(),
      dormir: (ms) => new Promise((r) => setTimeout(r, ms)),
    });
  } catch (e) {
    resultado = { situacao: 'erro', placas: [], gravados: 0, apagados: 0, erro: mensagemDeErro(e, chave) };
  }

  console.log(JSON.stringify({ evento: 'gpm-coletar-abastecimentos', duracao_ms: Date.now() - inicio, ...resultado }));
  return json(resultado, resultado.situacao === 'erro' ? 500 : 200);
});
