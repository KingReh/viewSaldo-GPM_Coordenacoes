import { Car, BarChart3 } from "lucide-react";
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

                {/* Dashboard Link - hidden on mobile */}
                <Link
                    to="/dashboard"
                    className="hidden md:flex w-9 h-9 rounded-xl bg-muted/40 border border-border/70 items-center justify-center hover:bg-primary/20 hover:border-primary/30 transition-all duration-300"
                    title="Dashboard"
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
