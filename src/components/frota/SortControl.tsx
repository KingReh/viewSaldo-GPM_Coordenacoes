import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowDownAZ, ArrowUpAZ, ArrowDownUp, DollarSign, Building2, Car } from "lucide-react";
import type { SortOption } from "@/types/vehicle";
import { cn } from "@/lib/utils";

interface SortControlProps {
    currentSort: SortOption;
    onSortChange: (option: SortOption) => void;
    className?: string;
}

export function SortControl({ currentSort, onSortChange, className }: SortControlProps) {
    const [open, setOpen] = useState(false);

    const getSortLabel = (sort: SortOption) => {
        switch (sort) {
            case 'balance_desc': return 'Saldo (Maior)';
            case 'balance_asc': return 'Saldo (Menor)';
            case 'plate_asc': return 'Placa (A-Z)';
            case 'plate_desc': return 'Placa (Z-A)';
            case 'coordination_asc': return 'Coordenação (A-Z)';
            case 'coordination_desc': return 'Coordenação (Z-A)';
            default: return 'Saldo (Maior)';
        }
    };

    const getSortIcon = (sort: SortOption) => {
        if (sort.includes('balance')) return <DollarSign className="hidden min-[360px]:block w-3.5 h-3.5 mr-2 text-primary shrink-0" />;
        if (sort.includes('plate')) return <Car className="hidden min-[360px]:block w-3.5 h-3.5 mr-2 shrink-0" />;
        if (sort.includes('coordination')) return <Building2 className="hidden min-[360px]:block w-3.5 h-3.5 mr-2 shrink-0" />;
        return <DollarSign className="hidden min-[360px]:block w-3.5 h-3.5 mr-2 text-primary shrink-0" />;
    };

    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    size="sm" data-guia="ordenar"
                    className={cn(
                        "h-10 bg-card border-border text-foreground hover:text-primary hover:bg-muted/50 transition-all gap-2 px-2 sm:px-4 text-xs w-auto max-w-full justify-between select-none shadow-sm touch-manipulation",
                        className
                    )}
                >
                    <div className="flex items-center min-w-0">
                        {getSortIcon(currentSort)}
                        <span className="text-[11px] sm:text-xs font-medium truncate">{getSortLabel(currentSort)}</span>
                    </div>
                    <ArrowDownUp className="hidden min-[360px]:block w-3 h-3 opacity-50 shrink-0" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" data-guia="ordenar-lista" className="w-[220px] bg-popover/95 backdrop-blur-xl border-border text-popover-foreground shadow-2xl">
                <DropdownMenuLabel className="text-xs uppercase tracking-widest text-muted-foreground font-bold">Ordenar por</DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-border" />

                <DropdownMenuItem
                    onClick={() => onSortChange('balance_desc')}
                    className={cn("focus:bg-muted focus:text-foreground cursor-pointer gap-2", currentSort === 'balance_desc' && "text-primary font-bold bg-primary/10")}
                >
                    <DollarSign className="w-4 h-4" />
                    <span>Saldo (Maior para menor)</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => onSortChange('balance_asc')}
                    className={cn("focus:bg-muted focus:text-foreground cursor-pointer gap-2", currentSort === 'balance_asc' && "text-primary font-bold bg-primary/10")}
                >
                    <DollarSign className="w-4 h-4" />
                    <span>Saldo (Menor para maior)</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-border" />

                <DropdownMenuItem
                    onClick={() => onSortChange('plate_asc')}
                    className={cn("focus:bg-muted focus:text-foreground cursor-pointer gap-2", currentSort === 'plate_asc' && "text-primary font-bold bg-primary/10")}
                >
                    <ArrowDownAZ className="w-4 h-4" />
                    <span>Placa (A-Z)</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => onSortChange('plate_desc')}
                    className={cn("focus:bg-muted focus:text-foreground cursor-pointer gap-2", currentSort === 'plate_desc' && "text-primary font-bold bg-primary/10")}
                >
                    <ArrowUpAZ className="w-4 h-4" />
                    <span>Placa (Z-A)</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-border" />

                <DropdownMenuItem
                    onClick={() => onSortChange('coordination_asc')}
                    className={cn("focus:bg-muted focus:text-foreground cursor-pointer gap-2", currentSort === 'coordination_asc' && "text-primary font-bold bg-primary/10")}
                >
                    <Building2 className="w-4 h-4" />
                    <span>Coordenação (A-Z)</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                    onClick={() => onSortChange('coordination_desc')}
                    className={cn("focus:bg-muted focus:text-foreground cursor-pointer gap-2", currentSort === 'coordination_desc' && "text-primary font-bold bg-primary/10")}
                >
                    <Building2 className="w-4 h-4" />
                    <span>Coordenação (Z-A)</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
