export type Bruto = Record<string, unknown>;

export interface Abastecimento {
  id: number;
  placa: string;
  data_hora: string;
  posto: string | null;
  endereco: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  lat: number | null;
  lng: number | null;
  combustivel: string | null;
  litros: number | null;
  valor: number | null;
  preco_litro: number | null;
  km: number | null;
  km_anterior: number | null;
  condutor: string | null;
  cartao_final: string | null;
  cartao_numero: string | null;
  tipo_venda: string | null;
}

export interface Controle {
  placa: string;
  /** A placa como a API a devolve: as antigas têm hífen, e a consulta só as reconhece assim. */
  placa_api: string | null;
  /** Nulo enquanto a placa aguarda a carga inicial. */
  carga_em: string | null;
  revisado_em: string | null;
  erro: string | null;
  proxima_tentativa_em: string | null;
}

export interface Queda {
  placa: string;
  em: string;
}

export interface Conclusao {
  ok: boolean;
  erro: string | null;
  verificado_em: string;
  ultimo_sucesso_em?: string;
  placas_pendentes?: number;
  /** Mantém a vez ocupada até este instante: nenhuma execução roda antes. */
  pausar_ate?: string;
}

export interface Repositorio {
  reservar(agora: Date, ate: Date): Promise<boolean>;
  /** Até quando o coletor de saldos (neo-coletar) reservou a vez dele. */
  neoOcupadoAte(): Promise<string | null>;
  lerPlacas(): Promise<string[]>;
  lerControle(): Promise<Controle[]>;
  /** A queda de saldo mais recente de cada placa, a partir de `desde`. */
  lerQuedas(desde: Date): Promise<Queda[]>;
  /** Recargas que o aviso segura até saber se devolvem uma compra cancelada. */
  lerRetidas(): Promise<Queda[]>;
  lerAbastecimentos(placa: string, de: string, ate: string): Promise<Abastecimento[]>;
  gravarAbastecimentos(gravar: Abastecimento[], apagarIds: number[]): Promise<void>;
  gravarControle(linhas: Controle[]): Promise<void>;
  /** Registra a situação e libera a vez, a menos que haja pausa. */
  concluir(campos: Conclusao): Promise<void>;
}
