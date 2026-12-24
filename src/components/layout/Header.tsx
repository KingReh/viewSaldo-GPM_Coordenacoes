import { Car, RefreshCw, Clock, BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { format, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";

interface HeaderProps {
    viewMode: "table" | "card" | "carousel";
    setViewMode: (mode: "table" | "card" | "carousel") => void;
    isSynced?: boolean;
    lastUpdated?: Date | null;
    recentlyUpdated?: boolean;
    onRefresh?: () => void;
}

export const Header = ({ isSynced = true, lastUpdated, recentlyUpdated, onRefresh }: HeaderProps) => {
    return (
        <header className="fixed top-0 left-0 right-0 z-50 px-1.5 sm:px-3 md:px-6 lg:px-8 flex items-center justify-between glass-panel border-b border-border/60 h-14 sm:h-16 pt-safe">
            {/* Brand Identity */}
            <div className="flex items-center gap-2 sm:gap-3">
                <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg shadow-primary/20 hover:scale-105 transition-transform duration-300">
                    <Car className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
                    {recentlyUpdated && (
                        <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-primary" />
                        </span>
                    )}
                </div>
                <div className="flex flex-col">
                    <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none text-foreground">
                        COMPESA
                        <span className="text-primary ml-1">GPM</span>
                    </h1>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-mono">
                        Controle da Frota
                    </span>
                </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3">
                {/* Theme Selector Button */}
                <ThemeToggleButton showLabel={true} />

                {/* Atualizar Saldo - desktop only */}
                <button
                    onClick={onRefresh}
                    className="hidden md:flex items-center gap-2 h-9 px-3 rounded-xl bg-muted/40 border border-border/70 hover:bg-primary/20 hover:border-primary/30 transition-all duration-300 group"
                    title="Atualizar Saldo"
                >
                    <RefreshCw className={cn("w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors", !isSynced && "animate-spin")} />
                    <span className="text-xs font-medium text-muted-foreground group-hover:text-primary transition-colors">Atualizar Saldo</span>
                </button>

                {/* Dashboard Link - hidden on mobile */}
                <Link
                    to="/dashboard"
                    className="hidden md:flex w-9 h-9 rounded-xl bg-muted/40 border border-border/70 items-center justify-center hover:bg-primary/20 hover:border-primary/30 transition-all duration-300"
                    title="Dashboard"
                >
                    <BarChart3 className="w-4 h-4 text-muted-foreground" />
                </Link>

                {/* Sync Status - Adaptive Layout */}
                <div className="flex flex-col items-end mr-0 sm:mr-1 md:mr-2">
                    {/* Desktop: Full Status */}
                    <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground">
                        <RefreshCw
                            className={cn(
                                "w-3 h-3",
                                isSynced ? "text-emerald-500" : "animate-spin text-amber-500"
                            )}
                        />
                        <span className={cn(
                            "font-mono uppercase tracking-wider text-[10px]",
                            isSynced ? "text-emerald-500/80" : "text-amber-500/80"
                        )}>
                            {isSynced ? 'VOCÊ ESTÁ ONLINE' : 'SINCRONIZANDO...'}
                        </span>
                    </div>

                    {/* Mobile: Compact Status Indicator */}
                    <div className="md:hidden flex items-center gap-1 mb-0.5">
                        <div className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            isSynced ? "bg-emerald-500 shadow-[0_0_5px_theme(colors.emerald.500)]" : "bg-amber-500 animate-pulse"
                        )} />
                        <span className="text-[9px] font-mono text-muted-foreground uppercase">
                            {isSynced ? 'ONLINE' : 'SINCRONIZANDO...'}
                        </span>
                    </div>

                    {lastUpdated && (
                        <div className="flex items-center gap-1 text-[9px] md:text-[10px] text-muted-foreground/60">
                            <Clock className="w-2 md:w-2.5 h-2 md:h-2.5" />
                            <span className="whitespace-nowrap">
                                {isToday(lastUpdated)
                                    ? `Atualizado às ${format(lastUpdated, 'HH:mm', { locale: ptBR })}`
                                    : (() => {
                                        const isMobile = window.innerWidth < 768;
                                        const pattern = isMobile
                                            ? "EEE - dd/MM/yy 'às' HH:mm"
                                            : "EEEE - dd/MM/yyyy 'às' HH:mm";
                                        const formattedDate = format(lastUpdated, pattern, { locale: ptBR });
                                        const capitalized = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
                                        return `Atualizado ${capitalized}`;
                                    })()
                                }
                            </span>
                        </div>
                    )}
                </div>

            </div>
        </header>
    );
};
