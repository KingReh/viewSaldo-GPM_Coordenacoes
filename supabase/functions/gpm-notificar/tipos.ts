export type Tipo = 'abastecimento' | 'recarga' | 'estorno';

export type Compra = {
  placa: string;
  valor: number | null;
  /** Para GNV, metros cúbicos. */
  litros: number | null;
  combustivel: string | null;
  posto: string | null;
  cidade: string | null;
  data_hora: string;
};

export type Recarga = {
  placa: string;
  valor: number;
  saldo: number;
  em: string;
  /** Há compra de mesmo valor nas 24 horas anteriores: o aumento pode ser a devolução dela. */
  conferir: boolean;
};

type Base = {
  id: number;
  /** O id da compra ou, na recarga, o do evento de saldo. */
  chave: string;
  criado_em: string;
};

export type Notificacao = Base & (
  | { tipo: 'abastecimento' | 'estorno'; payload: Compra }
  | { tipo: 'recarga'; payload: Recarga }
);

export type Estorno = {
  id: number;
  /** O id da compra cancelada. */
  chave: string;
  placa: string;
  valor: number | null;
  data_hora: string;
  criado_em: string;
  /** Já explicou uma recarga. */
  usado: boolean;
};

export type Mensagem = { titulo: string; corpo: string; url: string; topico: string };

export type Modo = 'silencioso' | 'teste' | 'ativo';

export type Config = {
  modo: Modo;
  /** O que foi registrado antes deste instante não é enviado. */
  modo_desde: string;
  aparelhos_teste: string[];
  silencio_de: string;
  silencio_ate: string;
};

export type Aparelho = {
  inscricao_id: string;
  /** Vazio: toda a frota. */
  coordenacoes: string[];
};

export type Estado = {
  /** Da mais antiga para a mais nova. */
  pendentes: Notificacao[];
  estornos: Estorno[];
  /** Placa → última consulta bem-sucedida à Neo. */
  revisoes: Record<string, string>;
  /** Placa → coordenação do cadastro. */
  coordenacoes: Record<string, string>;
  aparelhos: Aparelho[];
};

export type NovoEnvio = {
  tipo: Tipo;
  notificacoes: number[];
  destinatarios: string[];
  mensagem: Mensagem;
  expira_em: string | null;
};

export type Plano = {
  envios: NovoEnvio[];
  /** Saem da fila. Sem motivo: entraram em algum envio. */
  resolvidas: { id: number; motivo: string | null; estorno_id?: number }[];
};

export type Envio = NovoEnvio & { id: number; chave_idempotencia: string; tentativas: number };

/** O que a OneSignal respondeu. Aceito não quer dizer entregue. */
export type Entrega =
  | { situacao: 'aceito'; id: string; invalidos: string[] }
  | { situacao: 'rejeitado'; motivo: string; invalidos: string[] }
  | { situacao: 'repetir'; motivo: string; espera_ms?: number };

export type Desfecho = {
  situacao: 'aceito' | 'rejeitado' | 'falha' | 'pendente';
  /** Houve chamada à OneSignal: conta como tentativa. */
  tentou: boolean;
  onesignal_id?: string;
  erro?: string;
  proxima_tentativa_em?: string;
};

export type Cliente = { enviar(envio: Envio): Promise<Entrega> };

export type Resultado = {
  situacao: 'ok' | 'silencio' | 'ocupado' | 'erro';
  planejados: number;
  aceitos: number;
  rejeitados: number;
  falhas: number;
  /** Esperam o teto por aparelho ou a próxima execução. */
  adiados: number;
  erro?: string;
};

export interface Repositorio {
  /** Nulo quando outra execução está com a vez. */
  reservar(agora: Date, ate: Date): Promise<Config | null>;
  /** Traz para a fila os aumentos de saldo ainda não lidos. */
  colherRecargas(): Promise<void>;
  lerEstado(agora: Date): Promise<Estado>;
  /** Grava os envios e tira as notificações da fila, em uma transação. */
  gravarPlano(plano: Plano, simulado: boolean): Promise<void>;
  /** Pendentes cuja espera já venceu, do mais antigo ao mais novo. */
  lerEnvios(agora: Date): Promise<Envio[]>;
  /** Inscrição → chamadas feitas a ela desde o instante. */
  recentes(desde: Date): Promise<Record<string, number>>;
  /** Só na nossa tabela: a inscrição na OneSignal não é tocada. */
  desativar(inscricoes: string[]): Promise<void>;
  registrar(envio: Envio, desfecho: Desfecho, agora: Date): Promise<void>;
  concluir(): Promise<void>;
}
