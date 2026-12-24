// Função gpm-notificar: avisos de abastecimento, recarga e estorno, por coordenação.
//
// O agendamento do banco a chama a cada minuto. Ela exige o segredo que só ele conhece: a chave pública do site
// não pode disparar push.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { CHAVE_ENV, LIMITE_MS } from './config.ts';
import { executar } from './envio.ts';
import { criarCliente } from './onesignal.ts';
import { conferirSegredo, criarRepositorio } from './repositorio.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const json = (corpo: unknown, status: number) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);

  const inicio = Date.now();
  try {
    const segredo = req.headers.get('x-gpm-segredo');
    if (!segredo || !(await conferirSegredo(sb, segredo))) return json({ erro: 'não autorizado' }, 401);

    const chave = (Deno.env.get(CHAVE_ENV) ?? '').trim();
    const resultado = await executar({
      repo: criarRepositorio(sb),
      cliente: chave ? criarCliente({ chave, limite: inicio + LIMITE_MS }) : null,
      agora: () => new Date(),
    });
    console.log(JSON.stringify({ evento: 'gpm-notificar', duracao_ms: Date.now() - inicio, ...resultado }));
    return json(resultado, resultado.situacao === 'erro' ? 500 : 200);
  } catch (e) {
    const erro = e instanceof Error ? e.message : String(e);
    console.error(JSON.stringify({ evento: 'gpm-notificar', duracao_ms: Date.now() - inicio, situacao: 'erro', erro }));
    return json({ situacao: 'erro' }, 500);
  }
});
