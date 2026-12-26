// Saldos da frota vindos da Neo.
//
// O navegador não fala com a Neo: a função neo-coletar (projeto Frota Sul), acionada a cada minuto pelo
// banco, consulta a API com as credenciais guardadas no servidor e grava em neo_disponiveis e neo_coleta.
// Aqui só se lê — é a mesma fonte do Gestão Frota GPM. Nada deste app escreve nessas tabelas.
import { supabase } from '@/integrations/supabase/client';
import { parseBalance } from '@/lib/balance';
import type { Coordination, VehicleWithDetails } from '@/types/vehicle';

export interface VeiculoNeo {
  placa: string;
  marca: string | null;
  modelo: string | null;
  frota: string | null;
  combustivel: string | null;
  ano: string | null;
  saldo: number | null;
}

export interface VeiculoCadastro {
  id: string;
  plate: string;
  coordination_id: string | null;
  fuel_type: string | null;
  description: string | null;
  coordinations: Coordination | null;
}

export interface FotoVeiculo {
  vehicle_id: string;
  image_url: string;
}

/** Saldo no formato de texto que o app usa ('1.187,20'), lido de volta por parseBalance. */
export function formatarSaldo(saldo: number | null): string | null {
  if (saldo === null) return null;
  return saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Une os saldos da Neo ao cadastro (coordenação, foto, descrição). Sem cadastro, o veículo fica indefinido. */
export function montarFrota(neo: VeiculoNeo[], cadastro: VeiculoCadastro[], fotos: FotoVeiculo[]): VehicleWithDetails[] {
  const cadastroPorPlaca = new Map(cadastro.map((v) => [v.plate, v]));
  const fotoPorVeiculo = new Map(fotos.map((f) => [f.vehicle_id, f.image_url]));

  return neo.map((n) => {
    const veiculo = cadastroPorPlaca.get(n.placa);
    return {
      plate: n.placa,
      model: n.modelo,
      manufacturer: n.marca,
      year: n.ano,
      fleet_type: n.frota,
      balance: formatarSaldo(n.saldo),
      vehicle_id: veiculo?.id ?? null,
      coordination: veiculo?.coordinations ?? null,
      image_url: veiculo ? fotoPorVeiculo.get(veiculo.id) ?? null : null,
      fuel_type: veiculo?.fuel_type || n.combustivel,
      description: veiculo?.description ?? null,
    };
  });
}

/** Algum saldo aumentou: a mesma regra do push (gpm_notificar_saldos). Abastecimento não conta. */
export function houveRecarga(antes: VehicleWithDetails[], depois: VehicleWithDetails[]): boolean {
  const saldos = new Map(antes.map((v) => [v.plate, v.balance]));
  return depois.some((v) => {
    const anterior = saldos.get(v.plate);
    // Sem saldo anterior conhecido não dá para dizer que aumentou.
    return anterior != null && parseBalance(v.balance) > parseBalance(anterior);
  });
}

const ATRASO_MAXIMO_MS = 10 * 60 * 1000;

/** A coleta é a cada minuto: passado o limite, o saldo na tela pode não ser o atual. */
export function coletaAtrasada(ultima: Date | null, agora: number): boolean {
  return ultima !== null && agora - ultima.getTime() > ATRASO_MAXIMO_MS;
}

export interface Coleta {
  ultimoSucessoEm: string | null;
  /** Última tentativa, com ou sem sucesso. */
  verificadoEm: string | null;
  erro: string | null;
}

export type CausaInterrupcao = 'neo' | 'limite' | 'interna';

export interface Interrupcao {
  causa: CausaInterrupcao;
  desde: Date;
}

/** Por que a coleta parou. Só culpa a Neo quando o erro gravado pelo coletor mostra que foi ela. */
export function causaDaInterrupcao({ verificadoEm, erro }: Coleta, agora: number): CausaInterrupcao {
  // Sem tentativas recentes, o erro gravado é antigo: quem parou foi o nosso coletor.
  if (!verificadoEm || coletaAtrasada(new Date(verificadoEm), agora)) return 'interna';
  if (!erro || erro.startsWith('erro interno')) return 'interna';
  if (erro.includes('limite de requisições')) return 'limite';
  return /HTTP 5\d\d|TimeoutError|AbortError|TypeError|não é JSON/.test(erro) ? 'neo' : 'interna';
}

export async function buscarFrota(): Promise<VehicleWithDetails[]> {
  const [neo, cadastro, fotos] = await Promise.all([
    supabase.from('neo_disponiveis').select('placa, marca, modelo, frota, combustivel, ano, saldo').order('placa'),
    supabase.from('vehicles').select(
      'id, plate, coordination_id, fuel_type, description, coordinations (id, name, color, font_color, order_index)',
    ),
    supabase.from('vehicle_images').select('vehicle_id, image_url'),
  ]);
  if (neo.error) throw neo.error;
  if (cadastro.error) throw cadastro.error;
  // Sem as fotos o saldo continua útil.
  if (fotos.error) console.warn('Fotos dos veículos indisponíveis:', fotos.error.message);

  return montarFrota(neo.data ?? [], (cadastro.data ?? []) as unknown as VeiculoCadastro[], fotos.data ?? []);
}

interface LinhaColeta {
  ultimo_sucesso_em?: string | null;
  verificado_em?: string | null;
  erro?: string | null;
}

export function montarColeta(linha: LinhaColeta | null): Coleta {
  return {
    ultimoSucessoEm: linha?.ultimo_sucesso_em ?? null,
    verificadoEm: linha?.verificado_em ?? null,
    erro: linha?.erro ?? null,
  };
}

/** A situação da última consulta à Neo. */
export async function buscarUltimaColeta(): Promise<Coleta> {
  const { data, error } = await supabase.from('neo_coleta').select('ultimo_sucesso_em, verificado_em, erro').eq('id', 1).maybeSingle();
  if (error) throw error;
  return montarColeta(data);
}
