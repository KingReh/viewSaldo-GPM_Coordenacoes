import { Car } from "lucide-react";
import { SyncStatus } from "./SyncStatus";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";
import { NavSecoes } from "./NavSecoes";
import { ACOES_DA_BARRA, BARRA_LATERAL, BOTAO_DA_BARRA } from "./barraLateral";
import { cn } from "@/lib/utils";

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
        <header className={cn("fixed top-0 left-0 right-0 z-50 px-2 sm:px-4 flex items-center justify-between glass-panel border-b border-border/60 gap-2 h-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:h-[calc(4rem+env(safe-area-inset-top,0px))] pt-safe", BARRA_LATERAL)}>
            {/* Marca: em telas estreitas o nome cede lugar aos botões. Abaixo de 360 px fica só o ícone. */}
            <div className="flex items-center gap-2 sm:gap-4 lg:gap-2 min-w-0">
                <div className="relative shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg shadow-primary/20 hover:scale-105 transition-transform duration-300">
                    <Car className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
                    {recentlyUpdated && (
                        <span className="absolute -top-1 -right-1 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-primary" />
                        </span>
                    )}
                </div>
                <div className="flex flex-col max-[359px]:sr-only">
                    <h1 className="text-base max-[374px]:text-sm max-[374px]:leading-none sm:text-lg font-bold tracking-tight leading-none text-foreground">
                        COMPESA
                        <span className="text-primary ml-1 max-[411px]:ml-0 max-[411px]:mt-1 max-[411px]:block">GPM</span>
                    </h1>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-mono max-[411px]:hidden">
                        Controle da Frota
                    </span>
                </div>
            </div>

            <div className={cn("flex items-center gap-2 shrink-0", ACOES_DA_BARRA)}>
                {/* Theme Selector Button */}
                <ThemeToggleButton showLabel={true} className={cn(BOTAO_DA_BARRA, "lg:order-1 lg:mt-auto")} />

                <NavSecoes />

                <div className="lg:order-2 lg:pt-2">
                    <SyncStatus isSynced={isSynced} isOutdated={isOutdated} lastUpdated={lastUpdated} />
                </div>
            </div>
        </header>
    );
};
