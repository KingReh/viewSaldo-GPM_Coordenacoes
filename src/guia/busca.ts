// Busca do guia, em português e sem dependências. Tolera acento, plural, conjugação e um erro de digitação.
import type { Topico } from './tipos';

/** Palavras que valem umas pelas outras no vocabulário da frota. */
const SINONIMOS = [
  ['cadastrar', 'adicionar', 'criar', 'incluir', 'inserir', 'registrar', 'novo'],
  ['editar', 'alterar', 'modificar', 'mudar', 'corrigir', 'trocar'],
  ['excluir', 'apagar', 'remover', 'deletar', 'tirar'],
  ['consultar', 'ver', 'visualizar', 'olhar', 'conferir'],
  ['pesquisar', 'buscar', 'procurar', 'achar', 'localizar'],
  ['exportar', 'baixar', 'download', 'planilha', 'excel', 'relatorio'],
  ['compartilhar', 'enviar', 'mandar', 'copiar'],
  ['veiculo', 'carro', 'viatura', 'automovel'],
  ['saldo', 'credito', 'dinheiro'],
  ['manutencao', 'oficina', 'conserto', 'quebrado', 'defeito'],
  ['transferir', 'transferencia', 'passar'],
  ['solicitar', 'pedir', 'solicitacao', 'pedido'],
  ['coordenacao', 'setor', 'unidade', 'lotacao'],
  ['aviso', 'notificacao', 'alerta'],
  ['tema', 'cor', 'aparencia'],
  ['favorito', 'estrela', 'preferido'],
  ['consumo', 'gasto'],
  ['motorista', 'condutor'],
  ['hodometro', 'odometro', 'quilometragem', 'km'],
];

const VAZIAS = new Set(
  ('a o as os um uma uns umas de do da dos das em no na nos nas para pra por pelo pela com sem e ou que se '
    + 'eu me meu minha meus minhas como onde qual quais quando quem posso consigo quero preciso devo faco fazer faz '
    + 'encontro encontrar encontra fica ficam serve servem utilizo utilizar uso usar este esta esse essa isso isto '
    + 'ser estar tem ter ha ao aos algum alguma aqui favor porque foi sao nao').split(' '),
);

export const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const SUFIXOS = [
  'amentos', 'imentos', 'amento', 'imento', 'ando', 'endo', 'indo', 'acoes', 'acao',
  'ados', 'adas', 'idos', 'idas', 'ado', 'ada', 'ido', 'ida', 'oes', 'ais', 'eis',
  'amos', 'emos', 'imos', 'ar', 'er', 'ir', 'am', 'em', 'ao', 'al', 'el', 'os', 'as', 'es', 'a', 'e', 'o', 's',
];

function radical(palavra: string): string {
  const sufixo = SUFIXOS.find((s) => palavra.endsWith(s) && palavra.length - s.length >= 3);
  return sufixo ? palavra.slice(0, -sufixo.length) : palavra;
}

const uteis = (t = '') => normalizar(t).split(/[^a-z0-9]+/).filter((p) => p && !VAZIAS.has(p)).map(radical);

/** No máximo uma troca, falta, sobra ou inversão de letras. */
function quaseIgual(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1)
    || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

function semelhanca(q: string, t: string): number {
  if (q === t) return 1;
  if (q.length >= 3 && t.startsWith(q)) return 0.75;
  if (q.length >= 5 && t.length >= 5 && quaseIgual(q, t)) return 0.6;
  return 0;
}

const PESOS = { titulo: 5, termos: 4, perguntas: 3, caminho: 2.5, resumo: 2, passos: 1, corpo: 1 };
type Campos = Record<keyof typeof PESOS, string[]>;

export function criarBusca(topicos: Topico[]): (consulta: string, limite?: number) => Topico[] {
  const grupos = SINONIMOS.map((g) => new Set(g.map((p) => radical(normalizar(p)))));
  const indice = topicos.map((topico) => ({
    topico,
    campos: {
      titulo: uteis(topico.titulo),
      termos: uteis(topico.termos?.join(' ')),
      perguntas: uteis(topico.perguntas?.join(' ')),
      caminho: uteis(topico.caminho.join(' ')),
      resumo: uteis(topico.resumo),
      passos: uteis(topico.passos?.map((p) => `${p.titulo} ${p.texto}`).join(' ')),
      corpo: uteis(topico.corpo),
    } as Campos,
  }));

  const nota = (q: string, campos: Campos) => {
    const equivalentes = new Set(grupos.filter((g) => g.has(q)).flatMap((g) => [...g]));
    let melhor = 0;
    for (const campo of Object.keys(PESOS) as (keyof Campos)[]) {
      for (const t of campos[campo]) {
        melhor = Math.max(melhor, Math.max(semelhanca(q, t), equivalentes.has(t) ? 0.7 : 0) * PESOS[campo]);
      }
    }
    return melhor;
  };

  return (consulta, limite = 8) => {
    const q = [...new Set(uteis(consulta))];
    if (q.length === 0) return [];
    const notas = indice.map((d) => q.map((p) => nota(p, d.campos)));
    // Palavra que aparece em poucos tópicos distingue mais do que a que aparece em todos.
    const raridade = q.map((_, i) => Math.log(1 + indice.length / (notas.filter((n) => n[i] > 0).length || 1)));
    return indice
      .map(({ topico }, k) => {
        const cobertura = notas[k].filter((n) => n > 0).length / q.length;
        return { topico, cobertura, pontos: notas[k].reduce((s, n, i) => s + n * raridade[i], 0) * cobertura };
      })
      // Metade não basta: "emitir nota fiscal do veículo" não é uma pergunta sobre veículos.
      .filter((r) => r.pontos > 0 && r.cobertura > 0.5)
      .sort((a, b) => b.pontos - a.pontos)
      .slice(0, limite)
      .map((r) => r.topico);
  };
}
