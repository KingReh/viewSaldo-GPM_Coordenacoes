// Progresso do guia e tutorial em andamento. O progresso fica só neste navegador.
import { useSyncExternalStore } from 'react';

const CHAVE = 'frota-gpm-guia';

export interface Progresso {
  concluidos: string[];
  /** Passo em que cada tutorial foi interrompido. */
  parados: Record<string, number>;
  /** Último tópico aberto, para "Continuar de onde parei". */
  ultimo: string | null;
  conviteDispensado: boolean;
}

export interface Ativo {
  topicoId: string;
  passo: number;
  /** 'mostrar' só aponta o elemento do tópico na tela: não conta como tutorial. */
  modo: 'tutorial' | 'mostrar';
}

interface Estado { progresso: Progresso; ativo: Ativo | null }

const VAZIO: Progresso = { concluidos: [], parados: {}, ultimo: null, conviteDispensado: false };

export function lerProgresso(): Progresso {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') ?? {};
    return {
      concluidos: Array.isArray(p.concluidos) ? p.concluidos.filter((i: unknown) => typeof i === 'string') : [],
      parados: Object.fromEntries(Object.entries(p.parados ?? {}).filter(([, n]) => Number.isInteger(n) && (n as number) >= 0)) as Record<string, number>,
      ultimo: typeof p.ultimo === 'string' ? p.ultimo : null,
      conviteDispensado: p.conviteDispensado === true,
    };
  } catch {
    return VAZIO;
  }
}

let estado: Estado = { progresso: lerProgresso(), ativo: null };
const ouvintes = new Set<() => void>();

function mudar(parte: Partial<Estado>) {
  estado = { ...estado, ...parte };
  ouvintes.forEach((f) => f());
}

function mudarProgresso(parte: Partial<Progresso>) {
  const progresso = { ...estado.progresso, ...parte };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(progresso));
  } catch {
    // Sem armazenamento, o progresso vale só até a página ser fechada.
  }
  mudar({ progresso });
}

const semParada = (id: string) => {
  const { [id]: _, ...parados } = estado.progresso.parados;
  return parados;
};

export const guia = {
  abrirTopico: (id: string) => { if (estado.progresso.ultimo !== id) mudarProgresso({ ultimo: id }); },
  dispensarConvite: () => { if (!estado.progresso.conviteDispensado) mudarProgresso({ conviteDispensado: true }); },
  alternarConcluido: (id: string) => {
    const { concluidos } = estado.progresso;
    mudarProgresso({ concluidos: concluidos.includes(id) ? concluidos.filter((c) => c !== id) : [...concluidos, id] });
  },
  reiniciar: () => mudarProgresso({ concluidos: [], parados: {}, ultimo: null }),

  iniciar: (topicoId: string, passo = 0) => mudar({ ativo: { topicoId, passo, modo: 'tutorial' } }),
  mostrar: (topicoId: string) => mudar({ ativo: { topicoId, passo: 0, modo: 'mostrar' } }),
  irPara: (passo: number) => {
    const { ativo, progresso } = estado;
    if (!ativo) return;
    mudar({ ativo: { ...ativo, passo } });
    // Guardado a cada passo: recarregar a página não perde o lugar.
    if (ativo.modo === 'tutorial') mudarProgresso({ parados: { ...progresso.parados, [ativo.topicoId]: passo } });
  },
  concluir: (id: string) => mudarProgresso({
    concluidos: [...new Set([...estado.progresso.concluidos, id])],
    parados: semParada(id),
  }),
  sair: () => mudar({ ativo: null }),
};

const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => { ouvintes.delete(f); };
};

export const useProgresso = () => useSyncExternalStore(assinar, () => estado.progresso);
export const useTutorialAtivo = () => useSyncExternalStore(assinar, () => estado.ativo);
