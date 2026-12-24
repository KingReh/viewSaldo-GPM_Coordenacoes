// Saldos da frota vindos da Neo.
//
// O navegador não fala com a Neo: a função neo-coletar (projeto Frota Sul), acionada a cada minuto pelo
// banco, consulta a API com as credenciais guardadas no servidor e grava em neo_disponiveis e neo_coleta.
// Aqui só se lê — é a mesma fonte do Gestão Frota GPM. Nada deste app escreve nessas tabelas.
import { supabase } from '@/integrations/supabase/client';
import type { Coordination, VehicleWithDetails } from '@/types/vehicle';

export interface VeiculoNeo {
  placa: string;
  marca: string | null;
  modelo: string | null;
  frota: string | null;
  combustivel: string | null;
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
      fleet_type: n.frota,
      balance: formatarSaldo(n.saldo),
      // A coleta da Neo não traz estes campos, que vinham da planilha da Ticket Log.
      fleet_number: null,
      card_number: null,
      current_limit: null,
      next_period_limit: null,
      used_value: null,
      reserved_value: null,
      vehicle_id: veiculo?.id ?? null,
      coordination: veiculo?.coordinations ?? null,
      image_url: veiculo ? fotoPorVeiculo.get(veiculo.id) ?? null : null,
      fuel_type: veiculo?.fuel_type || n.combustivel,
      description: veiculo?.description ?? null,
    };
  });
}

/** Algum saldo mudou, ou algum veículo entrou ou saiu da frota. */
export function saldosMudaram(antes: VehicleWithDetails[], depois: VehicleWithDetails[]): boolean {
  if (antes.length !== depois.length) return true;
  const saldos = new Map(antes.map((v) => [v.plate, v.balance]));
  return depois.some((v) => !saldos.has(v.plate) || saldos.get(v.plate) !== v.balance);
}

export async function buscarFrota(): Promise<VehicleWithDetails[]> {
  const [neo, cadastro, fotos] = await Promise.all([
    supabase.from('neo_disponiveis').select('placa, marca, modelo, frota, combustivel, saldo').order('placa'),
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

/** O instante da última consulta à Neo que deu certo. */
export async function buscarUltimaColeta(): Promise<string | null> {
  const { data, error } = await supabase.from('neo_coleta').select('ultimo_sucesso_em').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data?.ultimo_sucesso_em ?? null;
}
