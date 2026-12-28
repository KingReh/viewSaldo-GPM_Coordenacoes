import { BarChart3, GraduationCap, Home, type LucideIcon } from 'lucide-react';
import { Link, useLocation, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { BOTAO_DA_BARRA } from './barraLateral';

interface BotaoProps extends LinkProps {
  nome: string;
  titulo?: string;
  icone: LucideIcon;
}

function Botao({ nome, titulo = nome, icone: Icone, ...link }: BotaoProps) {
  return (
    <Link
      {...link}
      className={cn("flex items-center justify-center gap-2 h-10 min-w-10 px-2 sm:px-4 shrink-0 rounded-xl bg-muted/40 border border-border/70 hover:bg-primary/15 hover:border-primary/40 hover:shadow-[0_0_12px_hsl(var(--primary)/0.2)] transition-all duration-300 group active:scale-95 shadow-sm", BOTAO_DA_BARRA)}
      title={titulo}
      aria-label={titulo}
    >
      <Icone aria-hidden className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors duration-300" />
      <span className="text-xs font-semibold text-foreground/90 group-hover:text-primary transition-colors hidden sm:inline">
        {nome}
      </span>
    </Link>
  );
}

/** Acesso às seções, igual em todos os cabeçalhos. A tela atual fica de fora. Seção nova entra aqui. */
export function NavSecoes() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Seções" className="flex items-center gap-2 shrink-0 lg:flex-col lg:items-stretch">
      {pathname !== '/' && <Botao to="/" nome="Início" titulo="Página inicial" icone={Home} />}
      {pathname !== '/guia' && <Botao to="/guia" nome="Guia" titulo="Guia para Iniciantes" icone={GraduationCap} data-guia="abrir-guia" />}
      {pathname !== '/dashboard' && <Botao to="/dashboard" nome="Dashboard" icone={BarChart3} data-guia="link-dashboard" />}
    </nav>
  );
}
