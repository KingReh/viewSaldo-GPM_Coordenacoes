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
  /** Compra recente de mesmo valor: o aumento pode ser a devolução dela. */
  compra_id: number | null;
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
  /** Chaves das compras com estorno registrado. */
  estornadas: string[];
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
  resolvidas: { id: number; motivo: string | null }[];
};
