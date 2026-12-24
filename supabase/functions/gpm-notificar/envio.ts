// Uma passada: traz as recargas, decide o que sai, grava os envios e só então chama a OneSignal.
import { CHAVE_ENV, ESPERAS_MS, JANELA_TETO_MS, PRAZO_MS, RESERVA_MS, TENTATIVAS_MAX, TETO_POR_APARELHO } from './config.ts';
import { emSilencio, planejar } from './regras.ts';
import type { Cliente, Desfecho, Entrega, Envio, Repositorio, Resultado } from './tipos.ts';

export type Dependencias = {
  repo: Repositorio;
  /** Nulo sem a chave da OneSignal: o modo silencioso funciona mesmo assim. */
  cliente: Cliente | null;
  agora: () => Date;
};

function desfechoDe(envio: Envio, entrega: Entrega, agora: Date): Desfecho {
  if (entrega.situacao === 'aceito') return { situacao: 'aceito', onesignal_id: entrega.id, tentou: true };
  if (entrega.situacao === 'rejeitado') return { situacao: 'rejeitado', erro: entrega.motivo, tentou: true };
  if (envio.tentativas + 1 >= TENTATIVAS_MAX) return { situacao: 'falha', erro: entrega.motivo, tentou: true };
  const espera = Math.max(ESPERAS_MS[envio.tentativas], entrega.espera_ms ?? 0);
  return {
    situacao: 'pendente', erro: entrega.motivo, proxima_tentativa_em: new Date(agora.getTime() + espera).toISOString(), tentou: true,
  };
}

async function enviarPendentes({ repo, cliente, agora }: Dependencias, inicio: Date, resultado: Resultado) {
  const envios = await repo.lerEnvios(inicio);
  if (envios.length === 0) return;
  if (!cliente) throw new Error(`${CHAVE_ENV} ausente`);
  const recentes = new Map(Object.entries(await repo.recentes(new Date(inicio.getTime() - JANELA_TETO_MS))));

  for (const envio of envios) {
    const momento = agora();
    if (envio.expira_em && Date.parse(envio.expira_em) <= momento.getTime()) {
      await repo.registrar(envio, { situacao: 'rejeitado', erro: 'mais de 24 horas', tentou: false }, momento);
      resultado.rejeitados++;
      continue;
    }
    const semTempo = momento.getTime() - inicio.getTime() >= PRAZO_MS;
    if (semTempo || envio.destinatarios.some((d) => (recentes.get(d) ?? 0) >= TETO_POR_APARELHO)) {
      resultado.adiados++;
      continue;
    }
    const entrega = await cliente.enviar(envio);
    for (const d of envio.destinatarios) recentes.set(d, (recentes.get(d) ?? 0) + 1);
    // Se este registro falhar, o envio segue pendente e será repetido com a mesma chave.
    const desfecho = desfechoDe(envio, entrega, agora());
    await repo.registrar(envio, desfecho, agora());
    if (entrega.situacao !== 'repetir' && entrega.invalidos.length > 0) await repo.desativar(entrega.invalidos);
    if (desfecho.situacao === 'aceito') resultado.aceitos++;
    else if (desfecho.situacao === 'rejeitado') resultado.rejeitados++;
    else resultado.falhas++;
  }
}

export async function executar(d: Dependencias): Promise<Resultado> {
  const { repo, agora } = d;
  const inicio = agora();
  const resultado: Resultado = { situacao: 'ok', planejados: 0, aceitos: 0, rejeitados: 0, falhas: 0, adiados: 0 };
  const config = await repo.reservar(inicio, new Date(inicio.getTime() + RESERVA_MS));
  if (!config) return { ...resultado, situacao: 'ocupado' };

  try {
    await repo.colherRecargas();
    if (emSilencio(inicio, config)) return { ...resultado, situacao: 'silencio' };

    const simulado = config.modo === 'silencioso';
    const plano = planejar(await repo.lerEstado(inicio), config, inicio);
    if (plano.resolvidas.length > 0) await repo.gravarPlano(plano, simulado);
    resultado.planejados = plano.envios.length;
    if (!simulado) await enviarPendentes(d, inicio, resultado);
    return resultado;
  } catch (e) {
    return { ...resultado, situacao: 'erro', erro: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  } finally {
    // Se falhar, a reserva vence sozinha em um minuto.
    await repo.concluir().catch(() => {});
  }
}
