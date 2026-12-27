import { addMonths, addYears, differenceInDays, differenceInMonths, differenceInYears, isValid, parseISO } from 'date-fns';

/** Para as planilhas e o PDF. Entrada com data futura conta como 0, nunca como dias negativos. */
export function diasNaOficina(entrada: string | null): string {
  if (!entrada) return 'Aguardando';
  const dias = Math.max(0, differenceInDays(new Date(), parseISO(entrada)));
  return `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

/** O cadastro escreve o tipo de mais de um jeito: 'PROPRIO', 'PROPRIA', 'Próprio'. */
export function tipoDeFrota(tipo: string | null): string {
  const normal = (tipo ?? '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return normal === 'PROPRIA' ? 'PROPRIO' : normal;
}

/** Tempo decorrido desde a data, por extenso: '1 ano, 2 meses e 3 dias'. */
export function formatDaysSince(iso: string | null | undefined): string {
  if (!iso) return 'data indisponível';
  const entry = parseISO(iso);
  if (!isValid(entry)) return 'data indisponível';

  const now = new Date();
  if (entry > now) return 'menos de 1 dia';

  const years = differenceInYears(now, entry);
  const afterYears = addYears(entry, years);
  const months = differenceInMonths(now, afterYears);
  const days = differenceInDays(now, addMonths(afterYears, months));

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'ano' : 'anos'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mês' : 'meses'}`);
  if (days > 0) parts.push(`${days} ${days === 1 ? 'dia' : 'dias'}`);

  if (parts.length === 0) return 'menos de 1 dia';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} e ${parts[1]}`;
  return `${parts[0]}, ${parts[1]} e ${parts[2]}`;
}
