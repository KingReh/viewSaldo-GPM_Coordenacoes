export type SecaoId = 'primeiros-passos' | 'interface' | 'telas' | 'na-pratica' | 'recursos' | 'duvidas';

export interface Secao {
  id: SecaoId;
  titulo: string;
  resumo: string;
}

export interface Passo {
  titulo: string;
  /** Aceita **negrito**. */
  texto: string;
  /** Tela do passo. Sem ela, vale a do tópico. */
  rota?: string;
  /** Valor do atributo `data-guia` do elemento real. */
  alvo?: string;
  /** O passo pede um clique no alvo: quando a pessoa clica, o tutorial avança. */
  clique?: boolean;
  /** Grava, envia ou exclui algo de verdade. O texto diz o que acontece. */
  acaoReal?: string;
  /** Por que o alvo pode não estar na tela, e como fazê-lo aparecer. */
  ausente?: string;
}

/** Ilustrações e simulações, em src/components/guia/Demonstracoes.tsx e Simulacoes.tsx. */
export type DemoId =
  | 'mapa-inicio' | 'cores-saldo' | 'situacao-dados' | 'visualizacoes'
  | 'fluxo-manutencao' | 'fluxo-transferencia' | 'simular-manutencao' | 'simular-transferencia';

export interface Topico {
  id: string;
  secao: SecaoId;
  titulo: string;
  resumo: string;
  /** Parágrafos separados por linha em branco; linhas com "- " viram lista; **negrito**. */
  corpo?: string;
  /** Onde o recurso fica, como a pessoa o encontra. */
  caminho: string[];
  rota?: string;
  alvo?: string;
  /** Palavras que a pessoa usaria e que não estão no título. */
  termos?: string[];
  perguntas?: string[];
  relacionados?: string[];
  passos?: Passo[];
  /** O que a pessoa sabe fazer ao concluir o tutorial. */
  resultado?: string;
  demos?: DemoId[];
}
