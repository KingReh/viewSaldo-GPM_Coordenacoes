import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronRight, Circle, CheckCircle2, Crosshair, MapPin, Play, RotateCcw, Search, X,
  GraduationCap,
} from 'lucide-react';
import { Demonstracao } from '@/components/guia/Demonstracoes';
import { Rico, TextoGuia } from '@/components/guia/TextoGuia';
import { Footer } from '@/components/layout/Footer';
import { NavSecoes } from '@/components/layout/NavSecoes';
import { ACOES_DA_BARRA, BARRA_LATERAL, BOTAO_DA_BARRA, RECUO_DA_BARRA } from '@/components/layout/barraLateral';
import { ThemeToggleButton } from '@/components/theme/ThemeToggleButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { criarBusca } from '@/guia/busca';
import { POPULARES, SECOES, TOPICOS, topicoPorId } from '@/guia/conteudo';
import { guia, useProgresso } from '@/guia/estado';
import type { Topico } from '@/guia/tipos';
import { cn } from '@/lib/utils';

const buscar = criarBusca(TOPICOS);
const endereco = (id: string) => `/guia?topico=${id}`;
const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function Caminho({ topico }: { topico: Topico }) {
  return (
    <span className="flex items-start gap-1 text-xs text-muted-foreground">
      <MapPin aria-hidden className="mt-0.5 h-3 w-3 shrink-0" />
      <span><span className="sr-only">Onde fica: </span>{topico.caminho.join(' › ')}</span>
    </span>
  );
}

function ItemTopico({ topico, atual }: { topico: Topico; atual?: boolean }) {
  const { concluidos } = useProgresso();
  const lido = concluidos.includes(topico.id);
  const Icone = lido ? CheckCircle2 : Circle;
  return (
    <Link
      to={endereco(topico.id)}
      aria-current={atual ? 'page' : undefined}
      className={cn('flex min-h-11 items-center gap-2 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/60', foco, atual && 'bg-muted/60 font-semibold')}
    >
      <Icone aria-hidden className={cn('h-4 w-4 shrink-0', lido ? 'text-[hsl(var(--balance-high))]' : 'text-muted-foreground')} />
      <span className="min-w-0 flex-1 text-foreground">{topico.titulo}{lido && <span className="sr-only"> (lido)</span>}</span>
      {topico.passos && !atual && (
        <span className="flex shrink-0 items-center gap-1 text-xs font-normal text-muted-foreground"><Play aria-hidden className="h-3 w-3" /> Tutorial</span>
      )}
    </Link>
  );
}

function Busca({ consulta, onConsulta }: { consulta: string; onConsulta: (c: string) => void }) {
  return (
    <div role="search" className="relative">
      <Search aria-hidden className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="text"
        enterKeyHint="search"
        aria-label="Buscar no guia"
        placeholder="O que você quer fazer?"
        value={consulta}
        onChange={(e) => onConsulta(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') onConsulta(''); }}
        className="h-12 rounded-xl bg-card pl-10 pr-12 text-base"
      />
      {consulta && (
        <Button variant="ghost" size="icon" aria-label="Limpar busca" className="absolute right-0 top-0 h-12 w-12 text-muted-foreground" onClick={() => onConsulta('')}>
          <X aria-hidden className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

const Atalhos = () => (
  <div className="flex flex-wrap gap-2">
    {POPULARES.map((id) => topicoPorId(id)).map((t) => (
      <Button key={t.id} asChild variant="outline" size="sm" className="h-auto min-h-11 whitespace-normal rounded-xl bg-card text-left text-xs sm:text-sm">
        <Link to={endereco(t.id)}>{t.titulo}</Link>
      </Button>
    ))}
  </div>
);

function Resultados({ consulta }: { consulta: string }) {
  const achados = useMemo(() => buscar(consulta), [consulta]);
  return (
    <section aria-label="Resultados da busca">
      <p role="status" className="mb-4 text-sm text-muted-foreground">
        {achados.length === 0
          ? `Nada encontrado para "${consulta.trim()}". Tente outras palavras ou veja estes tópicos:`
          : `${achados.length} ${achados.length === 1 ? 'resultado' : 'resultados'}`}
      </p>
      {achados.length === 0 ? <Atalhos /> : (
        <ul className="glass-panel divide-y divide-border rounded-2xl">
          {achados.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 p-4 sm:flex-nowrap sm:gap-4">
              <Link to={endereco(t.id)} className={cn('group min-w-0 flex-1 basis-64 space-y-1 rounded-sm', foco)}>
                <span className="block text-xs text-muted-foreground">{SECOES.find((s) => s.id === t.secao).titulo}</span>
                <span className="block font-semibold text-foreground group-hover:underline">{t.titulo}</span>
                <span className="block text-sm text-muted-foreground">{t.resumo}</span>
                <Caminho topico={t} />
              </Link>
              <AcaoNaTela topico={t} compacta />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Leva à tela real: tutorial, quando o tópico tem passos, ou só o destaque do elemento. */
function AcaoNaTela({ topico, compacta }: { topico: Topico; compacta?: boolean }) {
  const { parados, concluidos } = useProgresso();
  const parado = parados[topico.id] ?? 0;
  if (!topico.passos) {
    if (!topico.alvo) return null;
    return (
      <Button variant="outline" className="h-11 shrink-0 gap-2" onClick={() => guia.mostrar(topico.id)}>
        <Crosshair aria-hidden className="h-4 w-4" /> Mostrar na tela
      </Button>
    );
  }
  const continua = parado > 0 && parado < topico.passos.length;
  return (
    <>
      <Button variant={compacta ? 'outline' : 'default'} className="h-11 shrink-0 gap-2" onClick={() => guia.iniciar(topico.id, continua ? parado : 0)}>
        <Play aria-hidden className="h-4 w-4" />
        {continua ? `Continuar do passo ${parado + 1}` : concluidos.includes(topico.id) ? 'Refazer tutorial' : 'Iniciar tutorial'}
      </Button>
      {continua && !compacta && (
        <Button variant="outline" className="h-11 gap-2" onClick={() => guia.iniciar(topico.id)}>
          <RotateCcw aria-hidden className="h-4 w-4" /> Do início
        </Button>
      )}
    </>
  );
}

function Inicio() {
  const { concluidos, ultimo } = useProgresso();
  const feitos = TOPICOS.filter((t) => concluidos.includes(t.id)).length;
  const pendente = TOPICOS.find((t) => !concluidos.includes(t.id));
  const parado = topicoPorId(ultimo);
  const seguinte = parado && !concluidos.includes(parado.id) ? parado : pendente;

  return (
    <div className="space-y-6">
      <section aria-label="Seu progresso" className="glass-panel rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="text-lg font-semibold text-foreground">
              {feitos === 0 ? 'Aprenda a usar o painel do zero' : seguinte ? 'Continuar de onde parei' : 'Você concluiu o guia'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {seguinte
                ? <>{feitos === 0 ? 'Comece por' : 'Próximo tópico'}: <strong className="font-semibold text-foreground">{seguinte.titulo}</strong></>
                : 'Volte sempre que precisar tirar uma dúvida.'}
            </p>
          </div>
          {seguinte && (
            <Button asChild className="h-11 gap-2">
              <Link to={endereco(seguinte.id)}>{feitos === 0 && !parado ? 'Começar' : 'Continuar'} <ArrowRight aria-hidden className="h-4 w-4" /></Link>
            </Button>
          )}
        </div>
        <div className="mt-4 flex items-center gap-4">
          <div role="progressbar" aria-label="Tópicos lidos" aria-valuemin={0} aria-valuemax={TOPICOS.length} aria-valuenow={feitos}
            className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-secondary transition-[width] motion-reduce:transition-none" style={{ width: `${(feitos / TOPICOS.length) * 100}%` }} />
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">{feitos} de {TOPICOS.length}</span>
          {feitos > 0 && (
            <Button variant="ghost" size="sm" className="h-11 px-2 text-xs text-muted-foreground" onClick={guia.reiniciar}>Reiniciar</Button>
          )}
        </div>
      </section>

      <section aria-label="Mais procurados" className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Mais procurados</h2>
        <Atalhos />
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SECOES.map((s) => {
          const topicos = TOPICOS.filter((t) => t.secao === s.id);
          return (
            <section key={s.id} aria-label={s.titulo} className="glass-panel rounded-2xl p-4">
              <div className="px-2 pb-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-foreground">{s.titulo}</h2>
                  <span className="shrink-0 text-xs text-muted-foreground">{topicos.filter((t) => concluidos.includes(t.id)).length} de {topicos.length}</span>
                </div>
                <p className="text-sm text-muted-foreground">{s.resumo}</p>
              </div>
              <ul>{topicos.map((t) => <li key={t.id}><ItemTopico topico={t} /></li>)}</ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function PaginaTopico({ topico }: { topico: Topico }) {
  const { concluidos } = useProgresso();
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const lido = concluidos.includes(topico.id);
  const secao = SECOES.find((s) => s.id === topico.secao);
  const posicao = TOPICOS.indexOf(topico);
  const vizinhos = [TOPICOS[posicao - 1], TOPICOS[posicao + 1]];

  useEffect(() => {
    guia.abrirTopico(topico.id);
    window.scrollTo(0, 0);
    tituloRef.current?.focus({ preventScroll: true });
  }, [topico.id]);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <nav aria-label="Tópicos desta seção" className="glass-panel sticky top-8 hidden max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-2xl p-2 lg:block">
        <p className="px-2 py-2 text-sm font-semibold text-foreground">{secao.titulo}</p>
        <ul>{TOPICOS.filter((t) => t.secao === topico.secao).map((t) => <li key={t.id}><ItemTopico topico={t} atual={t === topico} /></li>)}</ul>
      </nav>

      <article className="min-w-0 max-w-3xl space-y-6">
        <header className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 h-11 gap-2 px-2 text-muted-foreground">
            <Link to="/guia"><ArrowLeft aria-hidden className="h-4 w-4" /> Todos os tópicos</Link>
          </Button>
          <h2 ref={tituloRef} tabIndex={-1} className="text-balance text-2xl font-bold tracking-tight text-foreground focus:outline-none sm:text-3xl">{topico.titulo}</h2>
          <p className="text-base text-muted-foreground">{topico.resumo}</p>
          <Caminho topico={topico} />
        </header>

        {(topico.passos || topico.alvo) && <div className="flex flex-wrap gap-2"><AcaoNaTela topico={topico} /></div>}
        {topico.corpo && <TextoGuia texto={topico.corpo} />}
        {topico.demos?.filter((d) => !d.startsWith('simular')).map((d) => <Demonstracao key={d} id={d} />)}

        {topico.passos && (
          <section aria-label="Passo a passo" className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">Passo a passo</h3>
            <ol className="space-y-4">
              {topico.passos.map((p, i) => (
                <li key={p.titulo} className="flex gap-4">
                  <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-sm font-semibold text-foreground">{i + 1}</span>
                  <div className="min-w-0 flex-1 space-y-1 pt-1">
                    <p className="font-semibold text-foreground">{p.titulo}</p>
                    <p className="text-sm leading-6 text-foreground/90"><Rico>{p.texto}</Rico></p>
                    {p.acaoReal && (
                      <p className="flex gap-2 rounded-lg border border-[hsl(var(--balance-medium)/0.25)] bg-[hsl(var(--balance-medium)/0.12)] p-2 text-sm text-foreground">
                        <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--balance-medium))]" />
                        <span><strong className="font-semibold">Ação real.</strong> {p.acaoReal}</span>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {topico.demos?.filter((d) => d.startsWith('simular')).map((d) => <Demonstracao key={d} id={d} />)}

        <Button variant={lido ? 'outline' : 'default'} className="h-11 gap-2" aria-pressed={lido} onClick={() => guia.alternarConcluido(topico.id)}>
          <Check aria-hidden className="h-4 w-4" /> {lido ? 'Lido' : 'Marcar como lido'}
        </Button>

        {topico.relacionados && (
          <section aria-label="Tópicos relacionados" className="border-t border-border pt-6">
            <h3 className="mb-2 text-sm font-semibold text-foreground">Veja também</h3>
            <ul className="-mx-2">{topico.relacionados.map((id) => topicoPorId(id)).map((t) => <li key={t.id}><ItemTopico topico={t} /></li>)}</ul>
          </section>
        )}

        <nav aria-label="Percurso" className="grid gap-2 border-t border-border pt-6 sm:grid-cols-2">
          {vizinhos.map((t, i) => t && (
            <Link key={t.id} to={endereco(t.id)} className={cn('flex min-h-16 items-center gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/60', foco, i === 1 && 'justify-end text-right sm:col-start-2')}>
              {i === 0 && <ArrowLeft aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />}
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">{i === 0 ? 'Anterior' : 'Próximo'}</span>
                <span className="block text-sm font-semibold text-foreground">{t.titulo}</span>
              </span>
              {i === 1 && <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />}
            </Link>
          ))}
        </nav>
      </article>
    </div>
  );
}

export default function GuiaPage() {
  const [params] = useSearchParams();
  const { key } = useLocation();
  const [consulta, setConsulta] = useState('');
  const id = params.get('topico');
  const topico = topicoPorId(id);

  useEffect(() => {
    guia.dispensarConvite();
    // O tutorial começa sem espera, mesmo com internet lenta.
    import('@/components/guia/Tutorial').catch(() => {});
  }, []);

  // Seguir um resultado, ou usar o botão voltar do navegador, sai da busca.
  useEffect(() => {
    setConsulta('');
    if (!id) window.scrollTo(0, 0);
  }, [key, id]);

  return (
    <div className="min-h-screen bg-background">
      <header className={cn("glass-panel fixed left-0 right-0 top-0 z-50 flex h-[calc(4rem+env(safe-area-inset-top,0px))] items-center justify-between gap-2 border-b border-border/60 px-2 pt-safe md:px-6", BARRA_LATERAL)}>
        <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-2">
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/60 shadow-lg shadow-primary/20 sm:flex">
            <GraduationCap aria-hidden className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex min-w-0 flex-col">
            <h1 className="text-base font-bold leading-none tracking-tight text-foreground sm:text-lg lg:whitespace-nowrap lg:text-base lg:leading-7">Guia para Iniciantes</h1>
            <span className="font-mono text-[10px] uppercase text-muted-foreground sm:tracking-wider">Aprenda passo a passo</span>
          </div>
        </div>
        <div className={cn("flex shrink-0 items-center gap-2", ACOES_DA_BARRA)}>
          <ThemeToggleButton showLabel className={cn(BOTAO_DA_BARRA, "lg:order-1 lg:mt-auto")} />
          <NavSecoes />
        </div>
      </header>

      <div className={RECUO_DA_BARRA}>
      <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 pb-8 pt-[calc(5rem+env(safe-area-inset-top,0px))] lg:pt-8 md:px-6 lg:px-8">
        <Busca consulta={consulta} onConsulta={setConsulta} />
        {consulta.trim() ? <Resultados consulta={consulta} />
          : topico ? <PaginaTopico key={topico.id} topico={topico} />
          : (
            <>
              {id && <p role="alert" className="text-sm text-foreground">Este tópico não existe mais. Veja abaixo todos os tópicos do guia.</p>}
              <Inicio />
            </>
          )}
      </main>
      <Footer />
      </div>
    </div>
  );
}
