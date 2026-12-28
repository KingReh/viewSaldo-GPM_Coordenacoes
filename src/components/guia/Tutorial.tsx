import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { Button } from '@/components/ui/button';
import { guia, useProgresso, useTutorialAtivo } from '@/guia/estado';
import { TOPICOS, topicoPorId } from '@/guia/conteudo';
import { posicionarBalao, LARGURA_CELULAR, type Caixa } from '@/guia/posicao';
import type { Passo, Topico } from '@/guia/tipos';
import { Rico } from './TextoGuia';

/** Tempo até admitir que o alvo não está na tela. Ao trocar de tela, os dados ainda precisam carregar. */
const ESPERA_MS = 2500;
const ESPERA_TROCA_MS = 8000;
const CABECALHO = 80;
const JANELAS = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';
const CAMADAS = `${JANELAS}, [role="menu"][data-state="open"], [role="listbox"][data-state="open"]`;

type Situacao = 'procurando' | 'achou' | 'ausente' | 'coberto' | 'janela-aberta' | 'sem-alvo';
interface Medida { situacao: Situacao; alvo: Caixa | null; balao: Caixa; escurecer: boolean }

const visivel = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
// O Radix marca com aria-hidden o que fica atrás de uma janela aberta.
const atras = (el: Element) => Boolean(el.closest('[aria-hidden="true"]'));

/** O mesmo alvo pode existir na versão de celular e na de computador, ou em vários itens de uma lista. */
function acharAlvo(nome?: string): HTMLElement | null {
  if (!nome) return null;
  const todos = [...document.querySelectorAll<HTMLElement>(`[data-guia="${nome}"]`)].filter(visivel);
  const naFrente = todos.filter((el) => !atras(el));
  // No carrossel, os cartões vizinhos ficam para fora dos lados da tela.
  const nosLados = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.left < 0 || r.right > window.innerWidth;
  };
  return naFrente.find((el) => !nosLados(el)) ?? naFrente[0] ?? todos[0] ?? null;
}

const estaCoberto = (el: Element) => atras(el) && [...document.querySelectorAll(JANELAS)].some((j) => !j.contains(el));

function areaVisivel(): Caixa {
  const v = window.visualViewport;
  return v ? { left: v.offsetLeft, top: v.offsetTop, width: v.width, height: v.height }
    : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
}

/** Menor caixa que contém as duas. */
function unir(a: Caixa | null, b: Caixa): Caixa {
  if (!a) return b;
  const left = Math.min(a.left, b.left), top = Math.min(a.top, b.top);
  return {
    left, top,
    width: Math.max(a.left + a.width, b.left + b.width) - left,
    height: Math.max(a.top + a.height, b.top + b.height) - top,
  };
}

/** Avisos fixos, como o convite Instalar App, podem ficar por cima do alvo. O próprio balão não conta: ele se desvia. */
function tapado(el: HTMLElement, r: DOMRect, balao: HTMLElement | null): boolean {
  const topo = document.elementFromPoint?.(r.left + r.width / 2, r.top + r.height / 2);
  return Boolean(topo && !el.contains(topo) && !topo.contains(el) && !balao?.contains(topo));
}

function rolarAte(el: HTMLElement) {
  const { height } = el.getBoundingClientRect();
  const noTopo = window.innerWidth < LARGURA_CELULAR || height > window.innerHeight * 0.4;
  if (!el.closest('#smooth-content')) return el.scrollIntoView({ block: noTopo ? 'start' : 'center' });
  const rolagem = ScrollSmoother.get();
  if (rolagem) rolagem.scrollTo(el, false, noTopo ? `top ${CABECALHO + 16}px` : 'center center');
  else window.scrollBy({ top: el.getBoundingClientRect().top - (noTopo ? CABECALHO + 16 : (window.innerHeight - height) / 2) });
}

const foraDaVista = (r: DOMRect) => {
  const folga = Math.min(r.height, window.innerHeight * 0.3);
  return r.top + folga > window.innerHeight || r.top < 0 || r.bottom < CABECALHO;
};

/** Tutorial em andamento. Fica fora das rotas para acompanhar a pessoa de uma tela a outra. */
export default function Tutorial() {
  const ativo = useTutorialAtivo();
  const topico = topicoPorId(ativo?.topicoId);
  if (!ativo || !topico) return null;
  const passos: Passo[] = ativo.modo === 'tutorial' && topico.passos
    ? topico.passos
    : [{ titulo: topico.titulo, texto: topico.resumo, alvo: topico.alvo }];
  return <Conducao key={`${topico.id}-${ativo.modo}`} topico={topico} passos={passos} indice={Math.min(ativo.passo, passos.length - 1)} tutorial={ativo.modo === 'tutorial'} />;
}

function Conducao({ topico, passos, indice, tutorial }: { topico: Topico; passos: Passo[]; indice: number; tutorial: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { concluidos } = useProgresso();
  const [fim, setFim] = useState(false);
  const [medida, setMedida] = useState<Medida | null>(null);
  const balaoRef = useRef<HTMLDivElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const alvoRef = useRef<HTMLElement | null>(null);
  const trocouDeTela = useRef(false);

  const passo = passos[indice];
  const rota = passo.rota ?? topico.rota ?? pathname;
  const ultimo = indice === passos.length - 1;
  const proximo = TOPICOS.slice(TOPICOS.indexOf(topico) + 1).find((t) => !concluidos.includes(t.id));

  const ir = (n: number) => guia.irPara(n);

  // Uma janela aberta pode ter um formulário preenchido: nesse caso, a pessoa decide quando sair.
  useEffect(() => {
    if (fim || pathname === rota || document.querySelector(JANELAS)) return;
    trocouDeTela.current = true;
    navigate(rota);
  }, [fim, pathname, rota, navigate, medida?.situacao]);

  // Acompanha o alvo quadro a quadro: rolagem, animações, teclado virtual e listas que mudam.
  useEffect(() => {
    let quadro = 0;
    let anterior = '';
    let rolagens = 0;
    let ultimaRolagem = 0;
    const inicio = performance.now();
    const proximoAlvo = passo.clique ? passos[indice + 1]?.alvo : undefined;
    let proximoVisivel = Boolean(proximoAlvo && acharAlvo(proximoAlvo));

    const medir = () => {
      quadro = requestAnimationFrame(medir);
      const agora = performance.now();
      const naTela = window.location.pathname === rota;
      const el = fim || !naTela ? null : acharAlvo(passo.alvo);
      alvoRef.current = el;

      // O item clicado abriu o que o próximo passo mostra.
      if (proximoAlvo && naTela) {
        const v = Boolean(acharAlvo(proximoAlvo));
        if (v && !proximoVisivel) { guia.irPara(indice + 1); return; }
        proximoVisivel = v;
      }

      let situacao: Situacao = 'achou';
      if (fim || !passo.alvo) situacao = 'sem-alvo';
      else if (!naTela) situacao = document.querySelector(JANELAS) ? 'janela-aberta' : 'procurando';
      else if (!el) situacao = agora - inicio > (trocouDeTela.current ? ESPERA_TROCA_MS : ESPERA_MS) ? 'ausente' : 'procurando';
      else if (estaCoberto(el)) situacao = 'coberto';

      let alvo: Caixa | null = null;
      if (el && situacao === 'achou') {
        const r = el.getBoundingClientRect();
        if (rolagens < 3 && agora - ultimaRolagem > 700 && (foraDaVista(r) || tapado(el, r, balaoRef.current))) {
          rolagens++;
          ultimaRolagem = agora;
          rolarAte(el);
        }
        const top = Math.max(r.top - 4, 0), left = Math.max(r.left - 4, 0);
        alvo = {
          top, left,
          width: Math.min(r.right + 4, window.innerWidth) - left,
          height: Math.min(r.bottom + 4, window.innerHeight) - top,
        };
        if (alvo.height <= 0 || alvo.width <= 0) alvo = null;
      }
      const camada = document.querySelector('[data-radix-popper-content-wrapper]');
      const nova: Medida = {
        situacao, alvo,
        // O balão também desvia da lista de opções aberta.
        balao: posicionarBalao(camada ? unir(alvo, camada.getBoundingClientRect()) : alvo, balaoRef.current?.offsetHeight ?? 200, areaVisivel()),
        // Uma lista de opções aberta pela pessoa não pode ficar escurecida.
        escurecer: !camada || Boolean(el && camada.contains(el)),
      };
      const chave = JSON.stringify(nova);
      if (chave !== anterior) { anterior = chave; setMedida(nova); }
    };
    medir();
    return () => cancelAnimationFrame(quadro);
  }, [passo, passos, indice, rota, fim]);

  useEffect(() => {
    let espera = 0;
    const noBalao = (alvo: EventTarget | null) => alvo instanceof Node && Boolean(balaoRef.current?.contains(alvo));
    // As janelas do sistema fecham com clique fora e puxam o foco de volta. O balão não é "fora":
    // os eventos dele não chegam a elas.
    const isolar = (e: Event) => { if (noBalao(e.target)) e.stopPropagation(); };
    const aoSairFoco = (e: FocusEvent) => { if (noBalao(e.relatedTarget)) e.stopPropagation(); };
    const aoClicar = (e: MouseEvent) => {
      if (!passo.clique || fim || !alvoRef.current?.contains(e.target as Node)) return;
      // O alvo pode conter outros botões, como a estrela do cartão: só avança se o clique abriu algo.
      const seguinte = passos[indice + 1]?.alvo;
      clearTimeout(espera);
      espera = window.setTimeout(() => {
        if (!seguinte || acharAlvo(seguinte) || document.querySelector(CAMADAS)) guia.irPara(indice + 1);
      }, 400);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      const dentro = noBalao(document.activeElement);
      if (e.key === 'F6') {
        e.preventDefault();
        const alvo = alvoRef.current;
        const focavel = 'a[href], button:not([disabled]), input, select, textarea, [tabindex="0"]';
        if (!dentro) tituloRef.current?.focus();
        else (alvo?.matches(focavel) ? alvo : alvo?.querySelector<HTMLElement>(focavel))?.focus();
      } else if (e.key === 'Escape' && (dentro || !document.querySelector(CAMADAS))) {
        e.stopImmediatePropagation();
        guia.sair();
      }
    };
    const isolados = ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'wheel', 'focusin'];
    isolados.forEach((n) => window.addEventListener(n, isolar, true));
    window.addEventListener('focusout', aoSairFoco, true);
    window.addEventListener('click', aoClicar, true);
    window.addEventListener('keydown', aoTeclar, true);
    return () => {
      clearTimeout(espera);
      isolados.forEach((n) => window.removeEventListener(n, isolar, true));
      window.removeEventListener('focusout', aoSairFoco, true);
      window.removeEventListener('click', aoClicar, true);
      window.removeEventListener('keydown', aoTeclar, true);
    };
  }, [passo, passos, indice, fim]);

  // O foco vai para o balão ao começar e volta à origem ao sair.
  useLayoutEffect(() => {
    const origem = document.activeElement as HTMLElement | null;
    tituloRef.current?.focus({ preventScroll: true });
    return () => { if (origem?.isConnected) origem.focus({ preventScroll: true }); };
  }, []);

  const concluir = () => {
    if (!tutorial) return guia.sair();
    guia.concluir(topico.id);
    setFim(true);
    tituloRef.current?.focus({ preventScroll: true });
  };
  const abrirNoGuia = (id: string) => {
    guia.sair();
    navigate(`/guia?topico=${id}`);
  };

  const situacao = medida?.situacao ?? 'procurando';
  const { alvo, balao } = medida ?? { alvo: null, balao: posicionarBalao(null, 200, areaVisivel()) };
  const recado = {
    procurando: 'Procurando este item na tela…',
    ausente: passo.ausente ?? 'Este item não está na tela agora. Você pode seguir para o próximo passo.',
    coberto: 'Há uma janela aberta por cima deste item. Feche-a para vê-lo.',
    'janela-aberta': 'Este passo é em outra tela. Feche a janela aberta para o guia levar você até lá. O que foi preenchido nela e não foi salvo será perdido.',
  }[situacao as string];

  return createPortal(
    // aria-live também impede que as janelas do sistema escondam o balão dos leitores de tela.
    <div aria-live="polite" className="pointer-events-none fixed inset-0 z-[210]">
      {alvo && (
        <div
          aria-hidden
          className="absolute rounded-xl border-2 border-secondary"
          style={{ ...alvo, boxShadow: medida.escurecer ? '0 0 0 9999px hsl(0 0% 0% / 0.5)' : '0 0 0 4px hsl(var(--secondary) / 0.3)' }}
        />
      )}
      <div
        ref={balaoRef}
        role="group"
        aria-label={`Tutorial: ${topico.titulo}`}
        className="pointer-events-auto absolute rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-2xl"
        style={{ left: balao.left, top: balao.top, width: balao.width }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {fim ? 'Tutorial concluído' : tutorial ? `Passo ${indice + 1} de ${passos.length}` : 'Mostrando na tela'}
            </p>
            <h2 ref={tituloRef} tabIndex={-1} className="text-base font-semibold leading-6 focus:outline-none">
              {fim ? topico.titulo : passo.titulo}
            </h2>
          </div>
          <Button variant="ghost" size="icon" className="-mr-2 -mt-2 h-11 w-11 shrink-0 text-muted-foreground" aria-label="Sair do tutorial" onClick={guia.sair}>
            <X aria-hidden className="h-4 w-4" />
          </Button>
        </div>

        {fim ? (
          <>
            <p className="mt-2 flex gap-2 text-sm leading-6">
              <CheckCircle2 aria-hidden className="mt-1 h-4 w-4 shrink-0 text-[hsl(var(--balance-high))]" />
              {topico.resultado}
            </p>
            {document.querySelector(JANELAS) && (
              <p className="mt-2 text-xs text-muted-foreground">Voltar ao guia fecha a janela aberta. O que não foi salvo nela será perdido.</p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              {proximo && (
                <Button className="h-auto min-h-11 justify-between gap-2 whitespace-normal text-left" onClick={() => abrirNoGuia(proximo.id)}>
                  <span>Próximo: {proximo.titulo}</span> <ArrowRight aria-hidden className="h-4 w-4 shrink-0" />
                </Button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-11" onClick={() => abrirNoGuia(topico.id)}>Voltar ao guia</Button>
                <Button variant="outline" className="h-11" onClick={guia.sair}>Ficar aqui</Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm leading-6 text-popover-foreground/90"><Rico>{passo.texto}</Rico></p>
            {recado && <p className="mt-2 rounded-lg bg-muted/60 p-2 text-sm"><Rico>{recado}</Rico></p>}
            {passo.acaoReal && (
              <p className="mt-2 flex gap-2 rounded-lg border border-[hsl(var(--balance-medium)/0.25)] bg-[hsl(var(--balance-medium)/0.12)] p-2 text-sm">
                <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--balance-medium))]" />
                <span><strong className="font-semibold">Ação real.</strong> {passo.acaoReal}</span>
              </p>
            )}
            <div className="mt-4 flex items-center justify-between gap-2">
              {tutorial ? (
                <Button variant="outline" className="h-11 gap-2" disabled={indice === 0} onClick={() => ir(indice - 1)}>
                  <ArrowLeft aria-hidden className="h-4 w-4" /> Voltar
                </Button>
              ) : (
                <Button variant="outline" className="h-11" onClick={() => abrirNoGuia(topico.id)}>Voltar ao guia</Button>
              )}
              <Button className="h-11 gap-2" onClick={() => (ultimo ? concluir() : ir(indice + 1))}>
                {!tutorial ? 'Entendi' : ultimo ? 'Concluir' : <>Avançar <ArrowRight aria-hidden className="h-4 w-4" /></>}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
