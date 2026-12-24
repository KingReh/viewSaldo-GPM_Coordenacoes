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
