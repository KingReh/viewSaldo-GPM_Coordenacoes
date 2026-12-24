// O texto de cada aviso e o endereço que o toque abre. Só funções puras.
//
// A Neo escreve em maiúsculas e sem acento. Iniciais maiúsculas resolvem a caixa; o acento só volta pelos dicionários.
import { FUSO_MS, LINHAS_MAX, PAINEL_URL } from './config.ts';
import type { Compra, Mensagem, Recarga } from './tipos.ts';

const PARTICULAS = new Set(['da', 'das', 'de', 'do', 'dos', 'e']);

const POSTOS: Record<string, string> = {
  'POSTO DE COMBUSTIVEL SANTO ANTONIO': 'Posto Santo Antônio',
  'POSTO COSTA DOURADA LTDA': 'Posto Costa Dourada',
  'TACARUNA PETROLEO': 'Tacaruna Petróleo',
  'POSTO BR VITORIA': 'Posto BR Vitória',
  'AUTO POSTO SAO LUCAS': 'Auto Posto São Lucas',
  'AUTO POSTO SAO PEDRO': 'Auto Posto São Pedro',
  'POSTO MAURICEA': 'Posto Mauricéa',
  'POSTO SAO JANUARIO': 'Posto São Januário',
};

const CIDADES: Record<string, string> = {
  'JABOATAO DOS GUARARAPES': 'Jaboatão dos Guararapes',
  'RIBEIRAO': 'Ribeirão',
  'SIRINHAEM': 'Sirinhaém',
  'VITORIA DE SANTO ANTAO': 'Vitória de Santo Antão',
  'SAO LOURENCO DA MATA': 'São Lourenço da Mata',
  'NAZARE DA MATA': 'Nazaré da Mata',
  'GRAVATA': 'Gravatá',
  'TIMBAUBA': 'Timbaúba',
};

const COMBUSTIVEIS: Record<string, string> = {
  'GASOLINA ADITIVADA': 'Gasolina aditivada',
  'ALCOOL': 'Álcool',
  'GNV': 'GNV',
};

function nomear(dicionario: Record<string, string>, v: string | null): string | null {
  const partes = (v ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return null;
  return dicionario[partes.join(' ').toUpperCase()] ?? partes
    .map((p) => p.toLowerCase())
    .map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : p[0].toUpperCase() + p.slice(1)))
    .join(' ');
}

// Escrito à mão, sem Intl: o texto não depende dos dados de localização do ambiente da função.
function reais(n: number): string {
  const [inteiro, centavos] = n.toFixed(2).split('.');
  return `R$ ${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${centavos}`;
}

function quantidade(c: Compra): string | null {
  if (c.litros === null) return null;
  const unidade = c.combustivel?.trim().toUpperCase() === 'GNV' ? 'm³' : 'L';
  return `${c.litros.toFixed(1).replace('.', ',')} ${unidade}`;
}

function diaMes(iso: string): string {
  const [, mes, dia] = new Date(Date.parse(iso) + FUSO_MS).toISOString().slice(0, 10).split('-');
  return `${dia}/${mes}`;
}

const juntar = (partes: (string | null)[], separador: string) => partes.filter(Boolean).join(separador);
const linkDaCompra = (id: string, c: Compra) =>
  `${PAINEL_URL}/?placa=${encodeURIComponent(c.placa)}&abastecimento=${encodeURIComponent(id)}`;

/** Sem condutor nem cartão: o aviso aparece na tela bloqueada. */
export function deAbastecimento(id: string, c: Compra): Mensagem {
  const quanto = juntar([quantidade(c), nomear(COMBUSTIVEIS, c.combustivel)], ' de ');
  const onde = juntar([nomear(POSTOS, c.posto), nomear(CIDADES, c.cidade)], ' — ');
  return {
    titulo: juntar([`${c.placa} abasteceu`, c.valor === null ? null : reais(c.valor)], ' '),
    corpo: juntar([quanto, onde], ' · ') || 'Abastecimento registrado no cartão',
    url: linkDaCompra(id, c),
    topico: 'gpm-abastecimento',
  };
}

export function deEstorno(id: string, c: Compra): Mensagem {
  return {
    titulo: `Abastecimento cancelado — ${c.placa}`,
    corpo: `${c.valor === null ? 'Compra' : reais(c.valor)} de ${diaMes(c.data_hora)} · o saldo foi devolvido ao cartão`,
    url: `${linkDaCompra(id, c)}&cancelado=1`,
    topico: 'gpm-estorno',
  };
}

export function deRecarga(r: Recarga): Mensagem {
  return {
    titulo: `${r.placa} recebeu ${reais(r.valor)} da gestão`,
    corpo: `Saldo atual: ${reais(r.saldo)}`,
    url: `${PAINEL_URL}/`,
    topico: 'gpm-recarga',
  };
}

/** Espera uma recarga por placa. */
export function deLote(recargas: Recarga[]): Mensagem {
  const linhas = [...recargas].sort((a, b) => a.placa.localeCompare(b.placa)).map((r) => `${r.placa} — ${reais(r.valor)}`);
  const restantes = linhas.length - LINHAS_MAX;
  return {
    titulo: `${recargas.length} cartões recarregados:`,
    corpo: [...linhas.slice(0, LINHAS_MAX), ...(restantes > 0 ? [`e mais ${restantes}`] : [])].join('\n'),
    url: `${PAINEL_URL}/`,
    topico: 'gpm-recarga',
  };
}
