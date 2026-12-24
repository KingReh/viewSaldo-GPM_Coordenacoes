// De quais placas buscar abastecimentos, em que janela, e o que mudou. Só funções puras.
import { dataRecife, ErroDados } from './normalizar.ts';
import type { Abastecimento, Controle, Queda } from './tipos.ts';

export const MAX_PLACAS = 3;
const CARGA_DIAS = 365;
const JANELA_DIAS = 7;
/** A Neo levou até 5 minutos para listar uma compra: a placa segue sendo consultada por 6. */
const ESPERA_COMPRA_MS = 6 * 60_000;
const DIA_MS = 86_400_000;

export function somarDias(data: string, dias: number): string {
  return new Date(Date.parse(`${data}T00:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10);
}

export function emEspera(c: Controle | undefined, agora: Date): boolean {
  return !!c?.proxima_tentativa_em && Date.parse(c.proxima_tentativa_em) > agora.getTime();
}

/** Placas a conferir logo: as que gastaram saldo e as que podem ter recebido um estorno. */
export function juntarConferencias(quedas: Queda[], retidas: Queda[]): Queda[] {
  const porPlaca = new Map<string, Queda>();
  for (const q of [...quedas, ...retidas]) {
    const atual = porPlaca.get(q.placa);
    if (!atual || Date.parse(q.em) > Date.parse(atual.em)) porPlaca.set(q.placa, q);
  }
  return [...porPlaca.values()];
}

/** Quem acabou de gastar saldo, depois uma carga inicial, depois a placa há mais tempo sem revisão. */
export function escolherPlacas(placas: string[], controle: Controle[], quedas: Queda[], agora: Date): string[] {
  const porPlaca = new Map(controle.map((c) => [c.placa, c]));
  const quedaDe = new Map(quedas.map((q) => [q.placa, Date.parse(q.em)]));
  const revisao = (p: string) => Date.parse(porPlaca.get(p)?.revisado_em ?? '') || 0;

  const aptas = placas.filter((p) => !emEspera(porPlaca.get(p), agora))
    .sort((a, b) => revisao(a) - revisao(b) || a.localeCompare(b));
  const carregadas = aptas.filter((p) => porPlaca.get(p)?.carga_em);
  const comQueda = carregadas.filter((p) => quedaDe.has(p) && revisao(p) < quedaDe.get(p)! + ESPERA_COMPRA_MS);
  const carga = aptas.filter((p) => !porPlaca.get(p)?.carga_em).slice(0, 1);
  const rodizio = carregadas.filter((p) => !comQueda.includes(p)).slice(0, 1);
  return [...comQueda, ...carga, ...rodizio].slice(0, MAX_PLACAS);
}

/** Primeiro dia a buscar. Depois de uma parada, recua até a última revisão, para nada se perder. */
export function inicioDaJanela(c: Controle | undefined, agora: Date): string {
  const carga = somarDias(dataRecife(agora), -CARGA_DIAS);
  if (!c?.carga_em || !c.revisado_em) return carga;
  const inicio = somarDias(dataRecife(new Date(c.revisado_em)), -JANELA_DIAS);
  return inicio > carga ? inicio : carga;
}

// O banco devolve data_hora em UTC e a normalização a escreve em -03:00: compara-se o instante.
const iguais = (a: Abastecimento, b: Abastecimento) => (Object.keys(b) as (keyof Abastecimento)[]).every((campo) =>
  campo === 'data_hora' ? Date.parse(a.data_hora) === Date.parse(b.data_hora) : a[campo] === b[campo]);

/** Compara a janela do banco com a da Neo. O que sumiu da Neo foi cancelado. */
export function diferencas(existentes: Abastecimento[], novos: Abastecimento[]): { gravar: Abastecimento[]; apagarIds: number[] } {
  const vistos = new Map<number, Abastecimento>();
  for (const novo of novos) {
    const repetido = vistos.get(novo.id);
    // Repetição idêntica é a mesma linha vinda em duas páginas; diferente, o id não identificaria a compra.
    if (repetido && !iguais(repetido, novo)) throw new ErroDados(`id de abastecimento repetido: ${novo.id}`);
    vistos.set(novo.id, novo);
  }
  const noBanco = new Map(existentes.map((e) => [e.id, e]));
  return {
    gravar: [...vistos.values()].filter((n) => !noBanco.has(n.id) || !iguais(noBanco.get(n.id)!, n)),
    apagarIds: existentes.filter((e) => !vistos.has(e.id)).map((e) => e.id),
  };
}
