import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimularManutencao, SimularTransferencia } from '@/components/guia/Simulacoes';
import { ConviteGuia } from '@/components/guia/ConviteGuia';
import Tutorial from '@/components/guia/Tutorial';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import { criarBusca } from '@/guia/busca';
import { BUSCAS, COBERTURA } from '@/guia/cobertura';
import { POPULARES, SECOES, TOPICOS } from '@/guia/conteudo';
import { guia, lerProgresso } from '@/guia/estado';
import { posicionarBalao } from '@/guia/posicao';
import GuiaPage from '@/pages/Guia';

// O localStorage do jsdom não existe nas versões recentes do Node.
const guardado = new Map<string, string>();
beforeEach(() => {
  guardado.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => { guardado.set(k, v); } });
});

const ids = TOPICOS.map((t) => t.id);

function alvosNoCodigo(pasta = 'src'): Set<string> {
  const achados = new Set<string>();
  for (const e of readdirSync(pasta, { withFileTypes: true })) {
    const caminho = join(pasta, e.name);
    if (e.isDirectory()) alvosNoCodigo(caminho).forEach((a) => achados.add(a));
    else if (/\.tsx$/.test(e.name) && !caminho.includes('test')) {
      for (const m of readFileSync(caminho, 'utf8').matchAll(/data-guia="([a-z-]+)"/g)) achados.add(m[1]);
    }
  }
  return achados;
}

describe('conteúdo do guia', () => {
  it('ids únicos, seções existentes e com tópicos', () => {
    expect(new Set(ids).size).toBe(ids.length);
    const secoes = SECOES.map((s) => s.id);
    expect(TOPICOS.filter((t) => !secoes.includes(t.secao))).toEqual([]);
    expect(secoes.filter((s) => !TOPICOS.some((t) => t.secao === s))).toEqual([]);
  });

  it('os tópicos seguem a ordem das seções: o percurso é a ordem do arquivo', () => {
    const ordem = TOPICOS.map((t) => SECOES.findIndex((s) => s.id === t.secao));
    expect(ordem).toEqual([...ordem].sort((a, b) => a - b));
  });

  it('todo link leva a um tópico que existe', () => {
    const links = [...POPULARES, ...TOPICOS.flatMap((t) => t.relacionados ?? []), ...COBERTURA.flatMap((c) => c.topico ?? [])];
    expect(links.filter((id) => !ids.includes(id))).toEqual([]);
    expect(TOPICOS.filter((t) => t.relacionados?.includes(t.id))).toEqual([]);
  });

  it('todo alvo existe no código, e toda marcação é usada', () => {
    const usados = new Set(TOPICOS.flatMap((t) => [t.alvo, ...(t.passos ?? []).map((p) => p.alvo)]).filter(Boolean));
    const marcados = alvosNoCodigo();
    expect([...usados].filter((a) => !marcados.has(a))).toEqual([]);
    expect([...marcados].filter((a) => !usados.has(a))).toEqual([]);
  });

  it('quem aponta para a tela diz em qual, e todo tutorial tem conclusão', () => {
    expect(TOPICOS.filter((t) => (t.alvo || t.passos) && !t.rota)).toEqual([]);
    expect(TOPICOS.filter((t) => t.passos && !t.resultado)).toEqual([]);
  });

  it('todo item do inventário tem tópico ou justificativa', () => {
    expect(COBERTURA.filter((c) => !c.topico && !c.justificativa)).toEqual([]);
  });

  it('todo tópico tem ao menos uma busca esperada', () => {
    expect(ids.filter((id) => !BUSCAS.some(([, t]) => t === id))).toEqual([]);
  });
});

describe('busca do guia', () => {
  const buscar = criarBusca(TOPICOS);
  it.each(BUSCAS)('"%s" → %s', (consulta, topico) => {
    const achados = buscar(consulta, 3).map((t) => t.id);
    if (topico === null) expect(achados).toEqual([]);
    else expect(achados).toContain(topico);
  });
  it.each(['', '  ', 'como', '???'])('"%s" não busca nada', (c) => expect(buscar(c)).toEqual([]));
});

describe('posição do balão', () => {
  const pc = { left: 0, top: 0, width: 1280, height: 800 }, celular = { left: 0, top: 0, width: 360, height: 640 };
  const cobre = (a: typeof pc, b: typeof pc) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
  it.each([
    [{ left: 600, top: 100, width: 100, height: 40 }, pc], [{ left: 1200, top: 730, width: 56, height: 56 }, pc],
    [{ left: 0, top: 80, width: 800, height: 700 }, pc], [{ left: 10, top: 100, width: 340, height: 60 }, celular],
    [{ left: 290, top: 520, width: 56, height: 56 }, celular],
  ])('não cobre %o nem sai da tela', (alvo, tela) => {
    const b = posicionarBalao(alvo, 220, tela);
    expect(cobre(b, alvo)).toBe(false);
    expect(b.left >= 0 && b.top >= 0 && b.left + b.width <= tela.width && b.top + b.height <= tela.height).toBe(true);
  });
});

describe('progresso', () => {
  it.each(['{', 'null', '{"concluidos":5,"parados":{"a":"x"}}'])('armazenamento inválido %s não quebra', (texto) => {
    localStorage.setItem('frota-gpm-guia', texto);
    expect(lerProgresso()).toEqual({ concluidos: [], parados: {}, ultimo: null, conviteDispensado: false });
  });
});

describe('tela do guia', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn() as never;
    act(() => { guia.sair(); guia.reiniciar(); });
  });
  afterEach(() => { act(() => guia.sair()); document.querySelectorAll('.alvo-teste').forEach((e) => e.remove()); });

  const abrir = (rota = '/guia') => render(
    <ThemeProvider><TooltipProvider><MemoryRouter initialEntries={[rota]}><GuiaPage /><Tutorial /></MemoryRouter></TooltipProvider></ThemeProvider>,
  );

  it('todo tópico abre pelo próprio endereço', () => {
    for (const t of TOPICOS) {
      const { unmount } = abrir(`/guia?topico=${t.id}`);
      expect(screen.getByRole('heading', { level: 2, name: t.titulo })).toBeTruthy();
      unmount();
    }
  }, 30_000);

  it('tópico inexistente mostra o índice com um recado', () => {
    abrir('/guia?topico=nao-existe');
    expect(screen.getByRole('alert').textContent).toContain('não existe mais');
  });

  it('busca, abre o resultado e sai da busca', () => {
    abrir();
    fireEvent.change(screen.getByLabelText('Buscar no guia'), { target: { value: 'documento do carro' } });
    fireEvent.click(within(screen.getByLabelText('Resultados da busca')).getByRole('link', { name: /CRLV/ }));
    expect(screen.getByRole('heading', { level: 2, name: 'Ver e compartilhar o CRLV' })).toBeTruthy();
    expect(screen.queryByLabelText('Resultados da busca')).toBeNull();
  });

  it('marcar como lido guarda o progresso, e abrir não marca', () => {
    abrir('/guia?topico=o-que-e');
    expect(lerProgresso()).toMatchObject({ concluidos: [], ultimo: 'o-que-e' });
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como lido' }));
    expect(lerProgresso().concluidos).toEqual(['o-que-e']);
  });

  it('sair do tutorial guarda o passo, e o tópico oferece continuar dele', () => {
    abrir('/guia?topico=consultar-saldo');
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar tutorial' }));
    fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    expect(screen.getByText('Passo 2 de 4')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sair do tutorial' }));
    expect(screen.queryByRole('group', { name: /Tutorial/ })).toBeNull();
    expect(lerProgresso().parados).toEqual({ 'consultar-saldo': 1 });
    // O tutorial levou à página inicial; volta-se ao tópico.
    cleanup();
    abrir('/guia?topico=consultar-saldo');
    expect(screen.getByRole('button', { name: 'Continuar do passo 2' })).toBeTruthy();
  });

  it('concluir marca o tópico e limpa o ponto de parada', () => {
    abrir('/guia?topico=ordenar');
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar tutorial' }));
    fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(screen.getByText('Tutorial concluído')).toBeTruthy();
    expect(lerProgresso()).toMatchObject({ concluidos: ['ordenar'], parados: {} });
  });

  it('Avançar não aciona o elemento destacado', async () => {
    const botao = document.createElement('button');
    botao.className = 'alvo-teste';
    botao.dataset.guia = 'ordenar';
    botao.getBoundingClientRect = () => ({ left: 10, top: 100, width: 80, height: 40, right: 90, bottom: 140 }) as DOMRect;
    const clique = vi.fn();
    botao.onclick = clique;
    document.body.append(botao);
    abrir('/guia?topico=ordenar');
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar tutorial' }));
    fireEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    await waitFor(() => expect(screen.getByText('Passo 2 de 2')).toBeTruthy());
    expect(clique).not.toHaveBeenCalled();
  });

  it('convite dispensado não volta', () => {
    const { unmount } = render(<MemoryRouter><ConviteGuia /></MemoryRouter>);
    if (screen.queryByRole('button', { name: 'Dispensar convite' })) fireEvent.click(screen.getByRole('button', { name: 'Dispensar convite' }));
    unmount();
    render(<MemoryRouter><ConviteGuia /></MemoryRouter>);
    expect(screen.queryByText('Primeira vez aqui?')).toBeNull();
    expect(lerProgresso().conviteDispensado).toBe(true);
  });
});

describe('simulações', () => {
  it('não importam nada que grave, envie ou leia dados da frota', () => {
    const codigo = readFileSync('src/components/guia/Simulacoes.tsx', 'utf8');
    expect(codigo).not.toMatch(/supabase|@\/hooks|whatsapp'|fetch\(|localStorage|window\.open/);
  });

  it('manutenção: do registro ao retorno', () => {
    render(<SimularManutencao />);
    const adicionar = screen.getByRole('button', { name: 'Adicionar' }) as HTMLButtonElement;
    expect(adicionar.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Veículo'), { target: { value: 'ABC1D23' } });
    fireEvent.change(screen.getByLabelText('Data Solicitada à GAD'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Problemas Identificados *'), { target: { value: 'Freio' } });
    fireEvent.click(adicionar);
    expect(screen.getByText('Aguardando entrada na oficina')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Retorno' }));
    expect(screen.getByRole('status').textContent).toContain('foi apagado');
  });

  it('transferência: recusa valor acima do saldo', () => {
    render(<SimularTransferencia />);
    fireEvent.change(screen.getByLabelText('Origem'), { target: { value: 'ABC1D23' } });
    fireEvent.change(screen.getByLabelText('Destino'), { target: { value: 'XYZ4E56' } });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '500' } });
    expect(screen.getByRole('status').textContent).toContain('Saldo insuficiente');
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(screen.getByText(/ABC1D23 = R\$\s100,00/)).toBeTruthy();
  });
});
