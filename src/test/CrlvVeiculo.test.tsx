import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CrlvVeiculo } from '@/components/frota/CrlvVeiculo';
import { posicaoAmpliada } from '@/lib/crlv';

const ID_A = 'idFicticioDocumentoAAAAAAAAAAAAA1';
const ID_B = 'idFicticioDocumentoBBBBBBBBBBBBB2';
const com = (placa: string, id: string, ano: string | null = '2026') =>
  ({ placa, disponivel: true, ano, id, consultadoEm: '2026-12-24T12:00:00Z' });

let consulta: (placa: string) => Promise<Response>;
let arquivo: () => Promise<Response>;
let pedidos: string[];
let precarregadas: string[];

const montar = (placa: string) => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tela = (p: string) => <QueryClientProvider client={cliente}><CrlvVeiculo key={p} placa={p} /></QueryClientProvider>;
  const { rerender } = render(tela(placa));
  return (p: string) => rerender(tela(p));
};
const abrir = async () => {
  const botao = await screen.findByRole('button', { name: 'Visualizar CRLV' });
  botao.focus();
  fireEvent.click(botao);
  return screen.findByRole('dialog');
};
const definir = (nome: string, valor: unknown) => Object.defineProperty(navigator, nome, { configurable: true, value: valor });

beforeEach(() => {
  pedidos = [];
  precarregadas = [];
  consulta = async (placa) => Response.json(com(placa, ID_A));
  arquivo = async () => new Response('%PDF-1.7', { headers: { 'Content-Type': 'application/pdf' } });
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    pedidos.push(url);
    return url.startsWith('/api/crlv/arquivo') ? arquivo() : consulta(new URL(url, 'https://x.test').searchParams.get('placa')!);
  }));
  vi.stubGlobal('Image', class { referrerPolicy = ''; set src(v: string) { precarregadas.push(v); } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const nome of ['share', 'canShare', 'connection', 'onLine']) delete (navigator as unknown as Record<string, unknown>)[nome];
});

describe('disponibilidade', () => {
  it('mostra o botão e adianta a imagem quando há documento', async () => {
    montar('ABC1D23');
    expect(screen.queryByRole('button')).toBeNull();
    await screen.findByRole('button', { name: 'Visualizar CRLV' });
    expect(precarregadas).toEqual([`https://lh3.googleusercontent.com/d/${ID_A}=w1600-rw`]);
  });

  it('com economia de dados, não adianta a imagem', async () => {
    definir('connection', { saveData: true });
    montar('ABC1D23');
    await screen.findByRole('button', { name: 'Visualizar CRLV' });
    expect(precarregadas).toEqual([]);
  });

  it('sem documento, não mostra nada', async () => {
    consulta = async (placa) => Response.json({ placa, disponivel: false, consultadoEm: 'x' });
    montar('ABC1D23');
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(pedidos).toHaveLength(1);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each([
    ['erro 503', async () => Response.json({ erro: 'x' }, { status: 503 })],
    ['página HTML no lugar da resposta', async () => new Response('<html></html>')],
    ['resposta de outra placa', async () => Response.json(com('XYZ9Z99', ID_B))],
  ])('falha (%s) oferece tentar de novo', async (_nome, falha) => {
    consulta = falha;
    montar('ABC1D23');
    const tentar = await screen.findByRole('button', { name: /tentar novamente/i });
    consulta = async (placa) => Response.json(com(placa, ID_A));
    fireEvent.click(tentar);
    expect(await screen.findByRole('button', { name: 'Visualizar CRLV' })).toBeInTheDocument();
  });

  it('troca rápida: a resposta atrasada da primeira placa é descartada', async () => {
    const respostas: Record<string, (r: Response) => void> = {};
    consulta = (placa) => new Promise((ok) => { respostas[placa] = ok; });
    const trocar = montar('ABC1D23');
    await waitFor(() => expect(respostas.ABC1D23).toBeDefined());
    trocar('XYZ9Z99');
    await waitFor(() => expect(respostas.XYZ9Z99).toBeDefined());
    await act(async () => { respostas.XYZ9Z99(Response.json(com('XYZ9Z99', ID_B, '2025'))); });
    await act(async () => { respostas.ABC1D23(Response.json(com('ABC1D23', ID_A))); });
    const janela = await abrir();
    expect(janela).toHaveTextContent('XYZ9Z99');
    expect(janela).toHaveTextContent('2025');
    expect(janela.querySelector('img')!.src).toContain(ID_B);
    expect(janela.innerHTML).not.toContain(ID_A);
  });
});

describe('janela do documento', () => {
  it('mostra placa, ano, imagem e as ações', async () => {
    montar('ABC1D23');
    const janela = await abrir();
    expect(screen.getByRole('heading', { name: /CRLV.*ABC1D23/ })).toBeInTheDocument();
    expect(janela).toHaveTextContent('2026');
    expect(janela.querySelector('img')!.src).toBe(`https://lh3.googleusercontent.com/d/${ID_A}=w1600-rw`);
    expect(screen.getByRole('link', { name: /Abrir no Drive/ })).toHaveAttribute('href', `https://drive.google.com/file/d/${ID_A}/view`);
  });

  it('sem ano informado, não inventa um', async () => {
    consulta = async (placa) => Response.json(com(placa, ID_A, null));
    montar('ABC1D23');
    expect(await abrir()).not.toHaveTextContent(/null|20\d\d/);
  });

  it.each([
    ['botão', () => fireEvent.click(screen.getByRole('button', { name: 'Voltar aos detalhes' }))],
    ['Esc', () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' })],
  ])('fecha por %s e devolve o foco', async (_nome, fechar) => {
    montar('ABC1D23');
    await abrir();
    fechar();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Visualizar CRLV' })).toHaveFocus());
  });

  it('amplia e reduz', async () => {
    montar('ABC1D23');
    const janela = await abrir();
    fireEvent.load(janela.querySelector('img')!);
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar documento' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reduzir documento' }));
    expect(screen.getByRole('button', { name: 'Ampliar documento' })).toBeInTheDocument();
  });

  it('se a imagem falhar, usa a visualização do Drive', async () => {
    montar('ABC1D23');
    const janela = await abrir();
    fireEvent.error(janela.querySelector('img')!);
    expect(screen.getByTitle(/CRLV/)).toHaveAttribute('src', `https://drive.google.com/file/d/${ID_A}/preview`);
  });

  it('depois de 12 segundos sem resposta, avisa e permite tentar de novo', async () => {
    montar('ABC1D23');
    await screen.findByRole('button', { name: 'Visualizar CRLV' });
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Visualizar CRLV' }));
    act(() => { vi.advanceTimersByTime(11_000); });
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => { vi.advanceTimersByTime(1_500); });
    expect(screen.getByRole('alert')).toHaveTextContent(/demorando/);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.load(screen.getByRole('dialog').querySelector('img')!);
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('compartilhar', () => {
  it('envia o PDF preparado na abertura', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    definir('share', share);
    definir('canShare', () => true);
    montar('ABC1D23');
    await abrir();
    const botao = await screen.findByRole('button', { name: 'Compartilhar' });
    await waitFor(() => expect(botao).toBeEnabled());
    expect(pedidos).toContain('/api/crlv/arquivo?placa=ABC1D23');
    fireEvent.click(botao);
    const [dados] = share.mock.calls[0];
    expect(dados.files[0]).toMatchObject({ name: 'CRLV-ABC1D23.pdf', type: 'application/pdf' });
  });

  it.each([
    ['o aparelho não aceita arquivo', () => false, true],
    ['o PDF não pôde ser baixado', () => true, false],
  ])('compartilha o link quando %s', async (_nome, canShare, pdfOk) => {
    const share = vi.fn().mockResolvedValue(undefined);
    definir('share', share);
    definir('canShare', canShare);
    if (!pdfOk) arquivo = async () => Response.json({ erro: 'x' }, { status: 502 });
    montar('ABC1D23');
    await abrir();
    const botao = await screen.findByRole('button', { name: 'Compartilhar' });
    await waitFor(() => expect(botao).toBeEnabled());
    fireEvent.click(botao);
    expect(share).toHaveBeenCalledWith({ title: 'CRLV ABC1D23', url: `https://drive.google.com/file/d/${ID_A}/view` });
  });

  it('sem compartilhamento no aparelho, esconde o botão', async () => {
    montar('ABC1D23');
    await abrir();
    expect(screen.queryByRole('button', { name: /Compartilhar|Preparando/ })).toBeNull();
    expect(pedidos.some((u) => u.includes('arquivo'))).toBe(false);
  });

  it.each([['AbortError', false], ['NotAllowedError', true]])('%s mostra erro: %s', async (nome, mostra) => {
    definir('share', vi.fn().mockRejectedValue(new DOMException('x', nome)));
    definir('canShare', () => false);
    montar('ABC1D23');
    await abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Compartilhar' }));
    await act(async () => {});
    expect(Boolean(screen.queryByText(/Não foi possível compartilhar/))).toBe(mostra);
  });
});

describe('posicaoAmpliada', () => {
  // Área de 400×400 com uma página 1000×2000: ela aparece com 200×400, centralizada.
  const area = { left: 10, top: 20, width: 400, height: 400 };
  const pagina = { width: 1000, height: 2000 };

  it('mantém sob o dedo o ponto tocado', () => {
    const p = posicaoAmpliada(area, pagina, { x: 10 + 200, y: 20 + 300 });
    expect(p.largura).toBe(500);
    expect(p.rolagem).toEqual({ left: 250 - 200, top: 750 - 300 });
  });

  it('em área baixa (celular deitado), ocupa ao menos a largura toda', () => {
    expect(posicaoAmpliada({ left: 0, top: 0, width: 700, height: 160 }, pagina, null).largura).toBe(700);
  });

  it('toque fora da página usa a borda dela; sem toque (teclado), o alto da página', () => {
    expect(posicaoAmpliada(area, pagina, { x: 10, y: 20 }).rolagem).toEqual({ left: 0, top: 0 });
    expect(posicaoAmpliada(area, pagina, null).rolagem).toEqual({ left: 50, top: 0 });
  });
});
