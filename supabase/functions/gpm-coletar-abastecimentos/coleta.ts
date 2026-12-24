// Uma execução do coletor: escolhe até três placas, consulta a Neo e grava só o que mudou.
import { ErroNeo, mascarar } from './neo.ts';
import type { Cliente } from './neo.ts';
import * as normalizar from './normalizar.ts';
import { diferencas, emEspera, escolherPlacas, inicioDaJanela, juntarConferencias, somarDias } from './regras.ts';
import type { Controle, Repositorio } from './tipos.ts';

const UNIDADE = '71';
const RESERVA_MS = 120_000;
/** Os dois coletores são acionados no mesmo segundo: espera o de saldos reservar a vez dele. */
const ESPERA_INICIAL_MS = 8_000;
const INTERVALO_MS = 3_000;
const LIMITE_ESPERA_MS = 35_000;
const ESPERA_ERRO_MS = 10 * 60_000;
const ESPERA_AUSENTE_MS = 60 * 60_000;
/** O limite da Neo é dividido com neo-coletar, que atende outros sites: depois de um 429, este para um pouco. */
const PAUSA_LIMITE_MS = 10 * 60_000;
const QUEDAS_MS = 60 * 60_000;

export type Resultado = {
  situacao: 'ok' | 'ocupado' | 'cedeu' | 'erro';
  placas: string[];
  gravados: number;
  apagados: number;
  erro?: string;
};

export type Dependencias = {
  repo: Repositorio;
  cliente: Cliente;
  chave: string;
  agora: () => Date;
  dormir: (ms: number) => Promise<void>;
};

export function mensagemDeErro(e: unknown, chave: string): string {
  return mascarar(e instanceof Error ? e.message : String(e), chave).slice(0, 300);
}

const novoControle = (placa: string): Controle =>
  ({ placa, placa_api: null, carga_em: null, revisado_em: null, erro: null, proxima_tentativa_em: null });

export async function executar({ repo, cliente, chave, agora, dormir }: Dependencias): Promise<Resultado> {
  const inicio = agora();
  const daqui = (ms: number) => new Date(agora().getTime() + ms).toISOString();
  const resultado: Resultado = { situacao: 'ok', placas: [], gravados: 0, apagados: 0 };
  if (!(await repo.reservar(inicio, new Date(inicio.getTime() + RESERVA_MS)))) return { ...resultado, situacao: 'ocupado' };

  const errosDePlaca: string[] = [];
  let pendentes: number | undefined;
  let pausar_ate: string | undefined;
  try {
    await dormir(ESPERA_INICIAL_MS);
    for (;;) {
      const ate = await repo.neoOcupadoAte();
      if (!ate || Date.parse(ate) <= agora().getTime()) break;
      if (agora().getTime() - inicio.getTime() + INTERVALO_MS > LIMITE_ESPERA_MS) {
        await repo.concluir({ ok: true, erro: null, verificado_em: agora().toISOString() });
        return { ...resultado, situacao: 'cedeu' };
      }
      await dormir(INTERVALO_MS);
    }

    const placas = await repo.lerPlacas();
    const controle = new Map((await repo.lerControle()).map((c) => [c.placa, c]));
    const contarPendentes = () => placas.filter((p) => !controle.get(p)?.carga_em).length;
    pendentes = contarPendentes();

    const guardar = async (linhas: Controle[]) => {
      if (linhas.length === 0) return;
      await repo.gravarControle(linhas);
      for (const linha of linhas) controle.set(linha.placa, linha);
      pendentes = contarPendentes();
    };

    const placasNaApi = async () => new Map((await cliente.veiculos(UNIDADE))
      .map((v) => [normalizar.placa(v.placa_veiculo), String(v.placa_veiculo).trim()]));

    // Veículo novo: descobre como a API escreve a placa dele.
    const semNome = placas.filter((p) => !controle.get(p)?.placa_api && !emEspera(controle.get(p), agora()));
    if (semNome.length > 0) {
      const naApi = await placasNaApi();
      await guardar(semNome.map((p) => {
        const base = controle.get(p) ?? novoControle(p);
        const placa_api = naApi.get(p);
        return placa_api
          ? { ...base, placa_api, erro: null, proxima_tentativa_em: null }
          : { ...base, erro: 'placa ausente na Neo', proxima_tentativa_em: daqui(ESPERA_AUSENTE_MS) };
      }));
    }

    // As retidas só servem aos avisos: sem elas, a coleta segue.
    const retidas = await repo.lerRetidas().catch((e) => {
      console.warn(JSON.stringify({ evento: 'gpm-coletar-abastecimentos', aviso: mensagemDeErro(e, chave) }));
      return [];
    });
    const quedas = juntarConferencias(await repo.lerQuedas(new Date(inicio.getTime() - QUEDAS_MS)), retidas);
    for (const placa of escolherPlacas(placas, [...controle.values()], quedas, agora())) {
      let atual = controle.get(placa)!;
      try {
        const momento = agora();
        const hoje = normalizar.dataRecife(momento);
        const desde = inicioDaJanela(atual, momento);
        // Tudo é lido antes de gravar: se uma página falhar, nada é tomado por cancelado.
        const consultar = async () => (await cliente.abastecimentos(atual.placa_api!, desde, hoje))
          .filter((b) => normalizar.placa(b.placa) === placa).map(normalizar.abastecimento);
        let novos = await consultar();
        const existentes = await repo.lerAbastecimentos(placa, `${desde}T00:00:00-03:00`, `${somarDias(hoje, 1)}T00:00:00-03:00`);
        // Vazio pode ser cancelamento, ou a Neo ter mudado a escrita da placa: confere antes de apagar.
        if (novos.length === 0 && existentes.length > 0) {
          const placa_api = (await placasNaApi()).get(placa);
          if (!placa_api) throw new Error('placa ausente na Neo');
          if (placa_api !== atual.placa_api) {
            atual = { ...atual, placa_api };
            novos = await consultar();
          }
        }
        const { gravar, apagarIds } = diferencas(existentes, novos);
        if (gravar.length > 0 || apagarIds.length > 0) await repo.gravarAbastecimentos(gravar, apagarIds);
        // O instante anterior à consulta: uma queda durante ela ainda será conferida.
        const revisado_em = momento.toISOString();
        await guardar([{ ...atual, carga_em: atual.carga_em ?? revisado_em, revisado_em, erro: null, proxima_tentativa_em: null }]);
        resultado.placas.push(placa);
        resultado.gravados += gravar.length;
        resultado.apagados += apagarIds.length;
      } catch (e) {
        const encerra = e instanceof ErroNeo && (e.limite || e.prazo);
        // No fim do tempo ou do limite a culpa não é da placa; mas uma carga longa demais travaria a fila.
        if (!encerra || (e.prazo && !atual.carga_em)) {
          await guardar([{ ...atual, erro: mensagemDeErro(e, chave), proxima_tentativa_em: daqui(ESPERA_ERRO_MS) }]);
        }
        if (encerra) throw e;
        errosDePlaca.push(mensagemDeErro(e, chave));
      }
    }
  } catch (e) {
    if (e instanceof ErroNeo && e.limite) pausar_ate = daqui(PAUSA_LIMITE_MS);
    resultado.situacao = 'erro';
    resultado.erro = mensagemDeErro(e, chave);
  }

  if (errosDePlaca.length > 0 && !resultado.erro) resultado.erro = errosDePlaca.join(' | ').slice(0, 300);
  const fim = agora().toISOString();
  await repo.concluir({
    ok: !resultado.erro, erro: resultado.erro ?? null, verificado_em: fim,
    ...(resultado.placas.length > 0 ? { ultimo_sucesso_em: fim } : {}),
    ...(pendentes !== undefined ? { placas_pendentes: pendentes } : {}),
    ...(pausar_ate ? { pausar_ate } : {}),
  });
  return resultado;
}
