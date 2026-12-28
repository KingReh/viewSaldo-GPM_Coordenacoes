import { Car, BarChart3, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";
import { SyncStatus } from "./SyncStatus";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";

interface HeaderProps {
    viewMode: "table" | "card" | "carousel";
    setViewMode: (mode: "table" | "card" | "carousel") => void;
    isSynced?: boolean;
    lastUpdated?: Date | null;
    recentlyUpdated?: boolean;
    isOutdated?: boolean;
}

export const Header = ({ isSynced = true, lastUpdated, recentlyUpdated, isOutdated }: HeaderProps) => {
    return (
        <header className="fixed top-0 left-0 right-0 z-50 px-2 sm:px-4 md:px-6 lg:px-8 flex items-center justify-between glass-panel border-b border-border/60 gap-2 h-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:h-[calc(4rem+env(safe-area-inset-top,0px))] pt-safe">
            {/* Brand Identity */}
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                <div className="relative shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg shadow-primary/20 hover:scale-105 transition-transform duration-300">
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
                        <span className="text-primary ml-1 max-[359px]:ml-0 max-[359px]:mt-1 max-[359px]:block">GPM</span>
                    </h1>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-mono max-[359px]:hidden">
                        Controle da Frota
                    </span>
                </div>
            </div>

            <div className="flex items-center gap-2 md:gap-4 shrink-0">
                {/* Theme Selector Button */}
                <ThemeToggleButton showLabel={true} />

                {/* Guia para Iniciantes */}
                <Link
                    to="/guia" data-guia="abrir-guia"
                    className="flex items-center justify-center gap-2 h-10 min-w-10 px-2 sm:px-4 shrink-0 rounded-xl bg-muted/40 border border-border/70 hover:bg-primary/15 hover:border-primary/40 hover:shadow-[0_0_12px_hsl(var(--primary)/0.2)] transition-all duration-300 group active:scale-95 shadow-sm"
                    title="Guia para Iniciantes"
                    aria-label="Guia para Iniciantes"
                >
                    <GraduationCap className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors duration-300" />
                    <span className="text-xs font-semibold text-foreground/90 group-hover:text-primary transition-colors hidden sm:inline">
                        Guia
                    </span>
                </Link>

                {/* Dashboard Link - hidden on mobile */}
                <Link
                    to="/dashboard" data-guia="link-dashboard"
                    className="hidden md:flex w-10 h-10 rounded-xl bg-muted/40 border border-border/70 items-center justify-center hover:bg-primary/20 hover:border-primary/30 transition-all duration-300"
                    title="Dashboard"
                    aria-label="Dashboard"
                >
                    <BarChart3 className="w-4 h-4 text-muted-foreground" />
                </Link>

                <div className="mr-0 sm:mr-1 md:mr-2">
                    <SyncStatus isSynced={isSynced} isOutdated={isOutdated} lastUpdated={lastUpdated} />
                </div>
            </div>
        </header>
    );
};
