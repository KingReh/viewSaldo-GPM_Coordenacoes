import { useMemo } from 'react'; // rebuilt
import { TrendingUp, Wallet, Car } from 'lucide-react';
import { parseBalance } from '@/lib/balance';
import { cn } from '@/lib/utils';
import { InfoTooltip } from '@/components/ui/InfoTooltip';
import { VehicleWithDetails } from '@/types/vehicle';

interface TotalBalanceStatsProps {
    vehicles: VehicleWithDetails[];
    totalFleetBalance: number;
}

export function TotalBalanceStats({ vehicles, totalFleetBalance }: TotalBalanceStatsProps) {
    const stats = useMemo(() => {
        const selectedTotal = vehicles.reduce((acc, vehicle) => {
            return acc + parseBalance(vehicle.balance);
        }, 0);

        const byCoordination = vehicles.reduce((acc, vehicle) => {
            if (!vehicle.coordination) return acc;
            const balance = parseBalance(vehicle.balance);
            const name = vehicle.coordination.name;
            const color = vehicle.coordination.color;
            if (!acc[name]) acc[name] = { total: 0, count: 0, color };
            acc[name].total += balance;
            acc[name].count += 1;
            return acc;
        }, {} as Record<string, { total: number; count: number; color: string }>);

        return { selectedTotal, byCoordination };
    }, [vehicles]);

    const coordinations = Object.entries(stats.byCoordination);

    const formatCurrency = (value: number) => {
        return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    };

    if (vehicles.length === 0 && totalFleetBalance === 0) return null;

    return (
        <div className="p-2 sm:p-4 md:p-6 lg:p-8 mesh-bg rounded-2xl overflow-hidden border border-border/50" data-guia="somatorio">
            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-8">
                {/* Main Dashboard Card */}
                <div className={cn("min-w-0 md:col-span-2 glass-panel p-4 sm:p-6 lg:p-8 rounded-2xl relative overflow-hidden group border-l-4 border-l-primary shadow-lg", coordinations.length === 0 && "md:col-span-full")}>
                    <div className="absolute right-[-20px] top-[-20px] opacity-5 group-hover:opacity-10 transition-opacity duration-700">
                        <Wallet className="w-48 h-48 rotate-12 text-foreground" />
                    </div>

                    <div className="relative z-10 space-y-4 sm:space-y-6">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <div className="p-2 bg-primary/10 rounded-lg">
                                    <Wallet className="w-5 h-5 text-primary" />
                                </div>
                                <p className="text-xs uppercase tracking-wider sm:tracking-[0.2em] text-muted-foreground font-bold font-mono">
                                    Somatório da Frota GPM
                                </p>
                            </div>
                            <h3 className="text-2xl sm:text-3xl md:text-3xl xl:text-5xl font-mono font-bold text-foreground tracking-tighter break-all sm:break-normal">
                                {formatCurrency(totalFleetBalance)}
                            </h3>
                            <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-wide sm:tracking-widest leading-relaxed">
                                Esse somatório inclui os veículos indefinidos, reservas e toda a frota das coordenações.
                            </p>
                        </div>

                        <div className="pt-4 border-t border-border/60 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Saldo dos veículos listados</p>
                                <span className="whitespace-nowrap text-sm font-bold text-foreground font-mono bg-muted/60 border border-border/50 px-2 py-0.5 rounded">
                                    {formatCurrency(stats.selectedTotal)}
                                </span>
                            </div>

                            <div className="flex items-center gap-2 px-2 py-2 bg-emerald-500/10 rounded-full border border-emerald-500/20 w-fit">
                                <TrendingUp className="w-3 h-3 text-emerald-500" />
                                <span className="text-xs font-bold text-emerald-500 font-mono">{vehicles.length}</span>
                                <span className="text-[10px] text-emerald-600/90 dark:text-emerald-400/80 uppercase tracking-widest font-bold">{vehicles.length === 1 ? 'Veículo listado' : 'Veículos listados'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="absolute bottom-4 right-4 opacity-20 invisible md:visible">
                        <div className="w-16 h-1 border-t border-r border-border/60 rounded-tr-lg" />
                    </div>
                </div>

                {/* Saldo por coordenação: na aba Indefinidos não há nenhuma para mostrar */}
                {coordinations.length > 0 && (
                <div className="min-w-0 md:col-span-2 lg:col-span-3 flex flex-col gap-2 sm:gap-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                            <div className="w-1.5 h-6 bg-primary rounded-full shrink-0" />
                            <h4 className="text-[10px] md:text-xs uppercase tracking-widest md:tracking-[0.3em] font-bold text-foreground/80 leading-tight break-words">Saldo por Coordenação</h4>
                        </div>
                        <span className="text-[10px] font-mono text-muted-foreground bg-muted/60 px-2 py-1 rounded border border-border/50 whitespace-nowrap shrink-0 ml-2">
                            {coordinations.length} {coordinations.length === 1 ? 'Coordenação' : 'Coordenações'}
                        </span>
                    </div>

                    <div className="flex gap-2 sm:gap-4 overflow-x-auto py-2 px-2 sm:px-4 -mx-2 sm:-mx-4 custom-scrollbar-thin">
                        {coordinations.map(([name, data]) => (
                            <div
                                key={name}
                                className="min-w-[176px] sm:min-w-[240px] glass-panel p-4 sm:p-6 rounded-2xl border border-border/50 flex flex-col justify-between group/card relative"
                            >
                                <div className="flex items-center justify-between gap-2 mb-2 sm:mb-4">
                                    <div className="flex items-center gap-2">
                                        <div
                                            className="w-3 h-3 rounded-full"
                                            style={{ backgroundColor: data.color }}
                                        />
                                        <span className="text-xs font-bold text-foreground uppercase tracking-wider truncate max-w-[120px]" title={name}>
                                            {name}
                                        </span>
                                    </div>
                                    <InfoTooltip text={`Saldo total e quantidade de veículos da coordenação ${name}`} />
                                </div>

                                <div className="space-y-1">
                                    <p className={cn(
                                        "text-xl font-mono font-bold tracking-tighter",
                                        data.total > 0 ? "text-foreground" : "text-destructive"
                                    )}>
                                        {formatCurrency(data.total)}
                                    </p>
                                    <div className="flex items-center justify-between pt-2">
                                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider sm:tracking-[0.2em] font-bold whitespace-nowrap">
                                            {data.count} {data.count === 1 ? 'Veículo' : 'Veículos'}
                                        </p>
                                        <div className="h-0.5 flex-1 ml-4 bg-muted/60 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full transition-all duration-1000"
                                                style={{
                                                    width: `${Math.min((data.total / Math.max(stats.selectedTotal, 1)) * 100, 100)}%`,
                                                    backgroundColor: data.color
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                )}
            </div>
        </div>
    );
}
